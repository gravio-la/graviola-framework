/**
 * SPARQL CONSTRUCT query builder that operates on traversal schemas
 * (output of `buildTraversalSchema`: `$ref`s dereferenced, then projected).
 *
 * Key features:
 * - Assumes no surviving `$ref`s — walks `.properties` directly
 * - Uses @tpluscode/sparql-builder for safe query construction
 * - Prevents injection attacks through proper escaping
 * - Supports pagination with query-stage marking
 * - Cache-friendly: traversal schemas can be reused across queries
 */

import type { IRIToStringFn } from "@graviola/edb-core-types";
import type {
  GraphTraversalFilterOptions,
  OrderByClause,
  PaginationMetadata,
  PaginationOptions,
  Prefixes,
  ResolvedSparqlFeatureFlags,
  SparqlFeatureFlags,
  SPARQLFlavour,
} from "@graviola/edb-core-types";
import { resolveSparqlFeatures } from "@graviola/edb-core-utils";
import type { TraversalSchema } from "@graviola/edb-graph-traversal";
import {
  extractNestedFilterOptions,
  normalizeOrderBy,
} from "@graviola/edb-graph-traversal";
import { isJSONSchema } from "@graviola/json-schema-utils";
import {
  definitionNameFromRef,
  effectiveInverseMap,
  type InverseMap,
  resolveInverseForProperty,
} from "@graviola/json-schema-utils";
import { type FilterNode, parseWhere } from "@graviola/typed-query-types";
import df from "@rdfjs/data-model";
import type { NamedNode, Variable } from "@rdfjs/types";
import { rdf } from "@tpluscode/rdf-ns-builders";
import {
  SELECT,
  sparql,
  SparqlTemplateResult,
} from "@tpluscode/sparql-builder";
import { JSONSchema7 } from "json-schema";

import {
  isNilOrEmpty,
  OptionalStringOrStringArray,
  QUERY_RESULT_SUBJECT_IRI_NODE,
} from "@/base";
import {
  buildSubjectFilterSubselect,
  filterNodeToSparql,
} from "@/filters/filterNodeToSparql";
import { convertIRIToNode, createBindOrValuesPattern } from "@/utils";

import { toSparqlVariableName } from "../sparqlTerms";

/**
 * Context for query construction
 * Carries all necessary state through the recursion
 * Similar to ExtractionContext in graph-traversal
 */
export type QueryConstructionContext = {
  /** The current schema being processed */
  schema: TraversalSchema;
  /** Filter options (select, include, omit, where) carried through recursion */
  filterOptions: GraphTraversalFilterOptions;
  /** SPARQL engine profile id (for FilterContext / diagnostics) */
  flavour: SPARQLFlavour;
  /** Resolved dialect features — branch on these, not flavour */
  features: ResolvedSparqlFeatureFlags;
  /** Prefix mappings for property names */
  prefixMap: Prefixes;
  /** Current recursion depth */
  depth: number;
  /** Maximum recursion depth */
  maxRecursion: number;
  /** Properties to exclude from the query */
  excludedProperties: string[];
  /** Max depth at which inverse (x-inverseOf) properties are resolved. Default 0 = root only. */
  resolveInverseMaxDepth: number;
  /** Full schema document for inverse resolution (defaults to traversal root). */
  rootSchema: JSONSchema7;
  /** Merged legacy + side-schema inverse map. */
  inverseMap: InverseMap;
  /** Definition name of the schema node currently being walked. */
  typeName?: string;
  typeIRItoTypeName?: IRIToStringFn;
  /**
   * Shared mutable counter for generating globally unique SPARQL variable names.
   * Wrapped in an object so the reference is preserved across recursive calls.
   */
  varCounter: { value: number };
};

/**
 * Result of CONSTRUCT query generation
 */
export type ConstructResult = {
  /** CONSTRUCT clause patterns */
  constructPatterns: SparqlTemplateResult[];
  /** WHERE clause patterns */
  wherePatterns: SparqlTemplateResult[];
  /**
   * Pagination metadata for arrays. `_stage` is `"query"` when LATERAL
   * already sliced; `"extraction"` when the app layer must sort+slice.
   */
  paginationMetadata: Map<string, PaginationMetadata>;
};

/**
 * Tree structure for WHERE clause patterns
 * Allows proper nesting of OPTIONAL blocks
 */
export type WherePart = OptionalWherePart | RequiredWherePart;

export type OptionalWherePart = {
  required: false;
  whereTemplates: SparqlTemplateResult[];
  children?: WherePart[];
};

export type RequiredWherePart = {
  required: true;
  whereTemplates: SparqlTemplateResult[];
  children?: WherePart[];
  /**
   * The templates use a variable that a sibling part binds (a FILTER on a
   * property's object variable). Such a level cannot be turned into a UNION:
   * in a UNION every row carries the variables of one branch only.
   */
  usesSiblingBindings?: boolean;
  /**
   * The templates hold a LATERAL window (`take` / `skip` / `orderBy`). It must
   * not be repeated in a UNION branch, so the optional parts below such a part
   * keep their own block (see `materializeWhereParts`).
   */
  paginated?: boolean;
};

/**
 * Type guard to check if a WherePart is optional
 */
function isOptional(part: WherePart): part is OptionalWherePart {
  return part.required === false;
}

/**
 * Type guard to check if a WherePart is required
 */
function isRequired(part: WherePart): part is RequiredWherePart {
  return part.required === true;
}

/**
 * Helper function to create an OPTIONAL WHERE pattern
 * Makes code more readable by clearly indicating optional patterns
 */
function createOptionalWherePattern(
  pattern: SparqlTemplateResult,
): SparqlTemplateResult {
  return sparql`OPTIONAL { ${pattern} }`;
}

/**
 * Helper function to create a required WHERE pattern
 * For consistency with createOptionalWherePattern, though this is just a pass-through
 */
function createRequiredWherePattern(
  pattern: SparqlTemplateResult,
): SparqlTemplateResult {
  return pattern;
}

/**
 * Helper function to add a pattern to WHERE clause based on whether it's required
 */
function addWherePattern(
  wherePatterns: SparqlTemplateResult[],
  pattern: SparqlTemplateResult,
  isRequired: boolean,
): void {
  wherePatterns.push(
    isRequired
      ? createRequiredWherePattern(pattern)
      : createOptionalWherePattern(pattern),
  );
}

const joinPatterns = (patterns: SparqlTemplateResult[]): SparqlTemplateResult =>
  patterns.reduce((acc, pattern, idx) => {
    if (idx === 0) return pattern;
    return sparql`${acc}\n${pattern}`;
  }, patterns[0]);

/**
 * True if a level, or a required part below it, carries `usesSiblingBindings`.
 * Optional parts stay out of the search: they are materialized as their own level.
 */
function usesSiblingBindingsInSpine(parts: WherePart[]): boolean {
  return parts.some(
    (part) =>
      isRequired(part) &&
      (part.usesSiblingBindings ||
        (part.children !== undefined &&
          usesSiblingBindingsInSpine(part.children))),
  );
}

/**
 * Materialize WHERE tree structure into properly nested SPARQL patterns
 *
 * This function converts the tree structure of WhereParts into a flat array
 * of SparqlTemplateResults.
 *
 * Key behaviors:
 * - Required parts: patterns added directly, in order, children processed
 *   recursively. The required patterns of a level and of its required
 *   descendants (the "spine") all come first.
 * - Optional parts of one level, and the optional parts hanging under its
 *   required descendants, become the branches of ONE
 *   `OPTIONAL { { … } UNION { … } }` block after the spine
 * - Preserves semantic nesting from schema hierarchy
 *
 * Why a UNION and not one OPTIONAL per part: a chain of sibling OPTIONALs
 * yields one solution per *combination* of their matches. An entity with
 * five multi-valued properties of seven values each produces 7^5 = 16 807
 * solutions for 35 triples, and every further such property multiplies again.
 * With a UNION every solution carries the variables of one branch only, so
 * the number of solutions is the *sum* of the matches. A CONSTRUCT template
 * skips triples with unbound variables, so the constructed graph is the same.
 *
 * Why the optional parts of required descendants are lifted into the block of
 * the level: a required child (a back-reference such as `locatedIn`, which the
 * model marks as required) with optional properties of its own used to emit
 * its own `OPTIONAL` block in front of the block of the level. Two blocks in
 * one group multiply again, once per row of the spine, and the block under a
 * back-reference re-expands the whole parent entity. The branches only join on
 * variables the spine binds, and no required pattern reads a variable an
 * optional part binds, so moving the required patterns in front of the
 * optional ones changes neither the solutions that carry a branch nor the
 * constructed triples.
 *
 * Why a lifted branch restates the required path from the level's anchor to
 * its own variable (`?track :trackOf ?station . ?station :name ?n`): a UNION
 * whose branches have no variable in common is not evaluated with the bindings
 * of the spine pushed in. Oxigraph then scans the predicate of every branch
 * over the whole store (NormStatement, 38 branches, 2 lifted levels: 95 ms
 * against 4 ms with the restated path, 5-30 ms with nested blocks, and a
 * Betriebsstelle at depth 2 was killed at 4 GB), and QLever drops the rows of
 * the branches whose variable the others lack. With the anchor of the level in
 * every branch both engines push the spine in. The restated patterns are the
 * spine's own, so the join with the spine is the identity.
 *
 * A part with a LATERAL window (`paginated`) is not restated, a pagination
 * window must not be evaluated once per branch: the optional parts below it
 * are merged in a block of their own level, not in the block of this one.
 *
 * A level keeps the chain of OPTIONALs in part order when one of its parts uses
 * a variable that a sibling binds (`usesSiblingBindings`, a FILTER on a
 * property's value): there the row-wise combination is what the filter relies
 * on, and neither merging nor reordering is safe.
 *
 * @param parts - Array of WherePart nodes to materialize
 * @param indentLevel - Current indentation level (for debugging/readability)
 * @returns Flat array of properly nested SPARQL patterns
 */
export function materializeWhereParts(
  parts: WherePart[],
  indentLevel: number = 0,
): SparqlTemplateResult[] {
  if (usesSiblingBindingsInSpine(parts)) {
    return materializeWherePartsInOrder(parts, indentLevel);
  }

  const required: SparqlTemplateResult[] = [];
  // `path`: required patterns from the anchor of this level to the part
  const branches: {
    path: SparqlTemplateResult[];
    body: SparqlTemplateResult[];
  }[] = [];

  const collect = (level: WherePart[], path: SparqlTemplateResult[]) => {
    for (const part of level) {
      if (isRequired(part)) {
        required.push(...part.whereTemplates);
        if (part.children && part.children.length > 0) {
          if (part.paginated) {
            required.push(...materializeWhereParts(part.children, indentLevel));
          } else {
            collect(part.children, [...path, ...part.whereTemplates]);
          }
        }
      } else {
        const body = [
          ...part.whereTemplates,
          ...(part.children && part.children.length > 0
            ? materializeWhereParts(part.children, indentLevel + 1)
            : []),
        ];
        if (body.length > 0) {
          branches.push({ path, body });
        }
      }
    }
  };
  collect(parts, []);

  const results = [...required];
  if (branches.length === 1) {
    // No UNION, nothing to anchor: the spine is already in front.
    results.push(sparql`OPTIONAL { ${joinPatterns(branches[0].body)} }`);
  } else if (branches.length > 1) {
    const union = branches
      .map(({ path, body }) => sparql`{ ${joinPatterns([...path, ...body])} }`)
      .reduce((acc, branch) => sparql`${acc}\nUNION\n${branch}`);
    results.push(sparql`OPTIONAL { ${union} }`);
  }
  return results;
}

/**
 * The row-wise form: required parts and optional parts in part order, one
 * OPTIONAL block per optional part. Only used for levels with
 * `usesSiblingBindings` (filters), see `materializeWhereParts`.
 */
function materializeWherePartsInOrder(
  parts: WherePart[],
  indentLevel: number,
): SparqlTemplateResult[] {
  const results: SparqlTemplateResult[] = [];
  for (const part of parts) {
    if (isRequired(part)) {
      results.push(...part.whereTemplates);
      if (part.children && part.children.length > 0) {
        results.push(...materializeWhereParts(part.children, indentLevel));
      }
    } else {
      const body = [
        ...part.whereTemplates,
        ...(part.children && part.children.length > 0
          ? materializeWhereParts(part.children, indentLevel + 1)
          : []),
      ];
      if (body.length > 0) {
        results.push(sparql`OPTIONAL { ${joinPatterns(body)} }`);
      }
    }
  }
  return results;
}

/**
 * Type for nested filter options object (from IncludePattern)
 */
type NestedFilterOptions = {
  include?: any;
  select?: any;
  omit?: any;
  where?: any;
  skip?: number;
  take?: number;
  orderBy?: any;
};

/**
 * Apply `include.<rel>.where` inside the relation's OPTIONAL branch.
 * Filters the related children only — does not drop parent entities.
 */
function applyIncludeWhere(
  whereClause: unknown,
  relatedSubjectVar: Variable,
  itemSchema: JSONSchema7,
  ctx: QueryConstructionContext,
): SparqlTemplateResult[] {
  const node = parseWhere(whereClause, itemSchema, {
    typeName: ctx.typeName,
    inverseMap: ctx.inverseMap,
    rootSchema: ctx.rootSchema,
  });
  return filterNodeToSparql(node, {
    subject: relatedSubjectVar,
    prefixMap: ctx.prefixMap,
    varCounter: ctx.varCounter,
  }).patterns;
}

/** Normalize root orderBy into `{ property, desc }[]` for the subject subselect. */
function normalizeRootOrderBy(
  orderBy: unknown,
): Array<{ property: string; desc?: boolean }> | undefined {
  if (!orderBy) return undefined;
  const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
  const out: Array<{ property: string; desc?: boolean }> = [];
  for (const clause of clauses) {
    if (!clause || typeof clause !== "object") continue;
    for (const [property, order] of Object.entries(
      clause as Record<string, unknown>,
    )) {
      if (!order) continue;
      out.push({ property, desc: order === "desc" });
    }
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Build nested query construction context with filter options
 * Increments depth and applies nested filter options
 */
function createNestedContext(
  ctx: QueryConstructionContext,
  propertyName: string,
  nestedSchema?: TraversalSchema,
): QueryConstructionContext {
  const includeValue = ctx.filterOptions.include?.[propertyName];
  const nestedFilterOptions: Partial<GraphTraversalFilterOptions> = {
    ...extractNestedFilterOptions(
      includeValue as boolean | Record<string, unknown> | undefined,
    ),
  };

  const branchMaxRecursion =
    typeof includeValue === "object" &&
    includeValue !== null &&
    typeof (includeValue as { maxRecursion?: number }).maxRecursion === "number"
      ? (includeValue as { maxRecursion: number }).maxRecursion
      : undefined;

  // Cap remaining walk depth for this include branch (relative to parent depth).
  // Always allow at least one level so the related entity's own scalars / orderBy
  // keys can be projected; `0` means no further named-entity expansion.
  const maxRecursion =
    branchMaxRecursion !== undefined
      ? Math.min(ctx.maxRecursion, ctx.depth + Math.max(branchMaxRecursion, 1))
      : ctx.maxRecursion;

  let childTypeName = ctx.typeName;
  if (nestedSchema?.$ref) {
    childTypeName = definitionNameFromRef(nestedSchema.$ref) ?? childTypeName;
  } else {
    const typeConst = nestedSchema?.properties?.["@type"] as
      | JSONSchema7
      | undefined;
    if (
      typeConst &&
      typeof typeConst === "object" &&
      "const" in typeConst &&
      typeof typeConst.const === "string" &&
      ctx.typeIRItoTypeName
    ) {
      childTypeName = ctx.typeIRItoTypeName(typeConst.const) ?? ctx.typeName;
    }
  }

  return {
    ...ctx,
    schema: nestedSchema || ctx.schema,
    // Do NOT spread parent include/select/omit/where — otherwise
    // include.contains { take } incorrectly paginates nested Place.contains
    // under partOf (LATERAL inside OPTIONAL → empty/wrong results).
    filterOptions: {
      ...nestedFilterOptions,
      ...(branchMaxRecursion === 0 ? { includeRelationsByDefault: false } : {}),
    },
    depth: ctx.depth + 1,
    maxRecursion,
    typeName: childTypeName,
  };
}

/**
 * Check if pagination has orderBy specified
 * Important: For blank nodes (unnamed nodes), orderBy is required for consistent pagination
 */
function hasOrderBy(paginationMeta: PaginationOptions | undefined): boolean {
  return paginationMeta && paginationMeta.orderBy !== undefined;
}

/**
 * Build the inner SELECT for a LATERAL per-parent window.
 *
 * Critical: project both the correlating anchor (`subject`) and the item
 * (`objectVar`). Non-projected anchors are renamed before LATERAL inject and
 * become unbound — the same global-LIMIT failure as a plain SUBSELECT.
 *
 * @see docs/sparql-lateral-windowing.md
 */
function createPaginatedLateralSelect(
  subject: Variable,
  objectVar: Variable,
  edgePattern: SparqlTemplateResult,
  paginationMeta: PaginationOptions | undefined,
  ctx: QueryConstructionContext,
): SparqlTemplateResult {
  // Project anchor + item so LATERAL inject scopes LIMIT per outer row
  let query = SELECT`${subject} ${objectVar}`.WHERE`${edgePattern}`;

  const orderByVars = new Map<string, Variable>();

  if (paginationMeta?.orderBy) {
    const normalized = normalizeOrderBy(paginationMeta.orderBy);

    for (const clause of normalized) {
      for (const property of Object.keys(clause)) {
        const propPredicate = createPredicate(property, ctx.prefixMap);
        const propVar = createUniqueVar(property, ctx);
        orderByVars.set(property, propVar);
        query = query.WHERE`OPTIONAL { ${objectVar} ${propPredicate} ${propVar} . }`;
      }
    }

    const orderEntries: Array<{ propVar: Variable; isDesc: boolean }> = [];
    for (const clause of normalized) {
      for (const [property, order] of Object.entries(clause)) {
        if (!order) continue;
        const propVar = orderByVars.get(property);
        if (!propVar) continue;
        orderEntries.push({ propVar, isDesc: order === "desc" });
      }
    }

    if (orderEntries.length > 0) {
      let orderedQuery = query
        .ORDER()
        .BY(orderEntries[0].propVar, orderEntries[0].isDesc);
      for (let i = 1; i < orderEntries.length; i++) {
        orderedQuery = orderedQuery.THEN.BY(
          orderEntries[i].propVar,
          orderEntries[i].isDesc,
        );
      }
      query = orderedQuery;
    }
  }

  if (paginationMeta?.take !== undefined) {
    query = query.LIMIT(paginationMeta.take);
  }

  if (paginationMeta?.skip !== undefined && paginationMeta.skip > 0) {
    query = query.OFFSET(paginationMeta.skip);
  }

  return sparql`${query}`;
}

/**
 * Generate SPARQL CONSTRUCT query from a traversal schema
 *
 *
 * @param subjectIRI - The IRI(s) of the subject(s) to construct (single IRI or array of IRIs) or undefined/null to construct all subjects
 * @param typeIRIs - The IRI(s) of the type(s) to construct (single IRI or array of IRIs) or undefined/null to construct all types
 * @param traversalSchema - Dereferenced + projected schema from `buildTraversalSchema`
 * @param options - Optional configuration
 * @returns CONSTRUCT and WHERE patterns with metadata
 */
export function traversalSchema2construct(
  subjectIRI: OptionalStringOrStringArray,
  typeIRIs: OptionalStringOrStringArray | undefined,
  traversalSchema: TraversalSchema,
  options?: {
    excludedProperties?: string[];
    maxRecursion?: number;
    resolveInverseMaxDepth?: number;
    prefixMap?: Prefixes;
    filterOptions?: GraphTraversalFilterOptions;
    flavour?: SPARQLFlavour;
    sparqlFeatures?: Partial<SparqlFeatureFlags>;
    typeName?: string;
    inverseMap?: InverseMap;
    rootSchema?: JSONSchema7;
    typeIRItoTypeName?: IRIToStringFn;
    /** Pre-parsed filter IR — emitted outside the shape UNION. */
    filterNode?: FilterNode;
    take?: number;
    skip?: number;
    orderBy?: unknown;
  },
): ConstructResult {
  const flavour = options?.flavour || "default";
  const features = resolveSparqlFeatures(flavour, options?.sparqlFeatures);
  const rootSchema = options?.rootSchema ?? traversalSchema;
  const ctx: QueryConstructionContext = {
    schema: traversalSchema,
    filterOptions: options?.filterOptions || {},
    flavour,
    features,
    prefixMap: options?.prefixMap || {},
    depth: 0,
    maxRecursion: options?.maxRecursion ?? 4,
    excludedProperties: options?.excludedProperties || [],
    resolveInverseMaxDepth: options?.resolveInverseMaxDepth ?? 0,
    varCounter: { value: 0 },
    rootSchema,
    inverseMap: effectiveInverseMap(rootSchema, options?.inverseMap),
    typeName: options?.typeName,
    typeIRItoTypeName: options?.typeIRItoTypeName,
  };

  const constructPatterns: SparqlTemplateResult[] = [];
  const whereParts: WherePart[] = [];
  const paginationMetadata = new Map<string, PaginationMetadata>();

  const subjectVar = df.variable("subject");
  const subject = subjectVar;
  const hasBoundSubjects = !isNilOrEmpty(subjectIRI);
  // Prefer an explicit FilterNode; fall back to parsing filterOptions.where
  // so older call sites / tests that still pass a raw where object keep working.
  // Parse against the full (unprojected) schema — the traversal schema may
  // omit relations that are only used for filtering.
  const whereSchema = options?.rootSchema ?? traversalSchema;
  const filterNode =
    options?.filterNode ??
    (options?.filterOptions?.where != null
      ? parseWhere(options.filterOptions.where, whereSchema, {
          typeName: options?.typeName,
          inverseMap: options?.inverseMap,
          rootSchema: whereSchema,
        })
      : undefined);

  // Root subject selection:
  // - filterMany (no subject IRI): subselect with type + filter + LIMIT
  // - filterOne / batch (subject IRI bound): VALUES + optional filter as required
  const orderByClauses = normalizeRootOrderBy(options?.orderBy);
  const useSubjectSubselect =
    !hasBoundSubjects &&
    (filterNode != null ||
      options?.take != null ||
      (options?.skip ?? 0) > 0 ||
      orderByClauses != null);
  if (useSubjectSubselect) {
    whereParts.push({
      required: true,
      whereTemplates: [
        buildSubjectFilterSubselect({
          subject: subjectVar,
          typeIRIs: typeIRIs as string | string[] | null | undefined,
          filter: filterNode,
          prefixMap: ctx.prefixMap,
          take: options?.take,
          skip: options?.skip,
          orderBy: orderByClauses,
        }),
      ],
    });
  } else if (hasBoundSubjects) {
    const subjectBindPattern = createBindOrValuesPattern(
      subjectIRI,
      subjectVar,
      {
        features,
        prefixMap: options?.prefixMap,
      },
    );
    whereParts.push({
      required: true,
      whereTemplates: [subjectBindPattern],
    });
    if (filterNode) {
      const emitted = filterNodeToSparql(filterNode, {
        subject: subjectVar,
        prefixMap: ctx.prefixMap,
        varCounter: ctx.varCounter,
      });
      if (emitted.patterns.length > 0) {
        whereParts.push({
          required: true,
          whereTemplates: emitted.patterns,
        });
      }
    }
  } else if (filterNode) {
    // No take and no subjects — still apply filter as required patterns with type
    const emitted = filterNodeToSparql(filterNode, {
      subject: subjectVar,
      prefixMap: ctx.prefixMap,
      varCounter: ctx.varCounter,
    });
    if (emitted.patterns.length > 0) {
      whereParts.push({
        required: true,
        whereTemplates: emitted.patterns,
      });
    }
  }

  // rdf:type for the shape (CONSTRUCT + WHERE). When the subselect already
  // constrained by type, this is a cheap re-join on the bound subject.
  const typeVar = df.variable("type");
  const typePattern = sparql`${subject} ${rdf.type} ${typeVar} .`;

  if (useSubjectSubselect) {
    // Type already constrained inside the subselect; keep OPTIONAL for shape.
    whereParts.push({
      required: false,
      whereTemplates: [typePattern],
    });
  } else if (!isNilOrEmpty(typeIRIs)) {
    const typeBindPattern = createBindOrValuesPattern(typeIRIs, typeVar, {
      features,
      prefixMap: options?.prefixMap,
    });
    whereParts.push({
      required: true,
      whereTemplates: [typeBindPattern, typePattern],
    });
  } else {
    whereParts.push({
      required: false,
      whereTemplates: [typePattern],
    });
  }
  constructPatterns.push(typePattern);

  const queryResultSubjectPattern = sparql`${subject} ${rdf.type} ${QUERY_RESULT_SUBJECT_IRI_NODE} .`;
  constructPatterns.push(queryResultSubjectPattern);

  // Walk through schema properties — shape only (no top-level where).
  if (traversalSchema.properties) {
    Object.entries(traversalSchema.properties).forEach(
      ([propertyName, propertySchema]) => {
        if (ctx.excludedProperties.includes(propertyName)) {
          return;
        }

        if (!isJSONSchema(propertySchema)) {
          return;
        }

        const propertyPatterns = createPropertyPatterns(
          subject,
          propertyName,
          propertySchema as JSONSchema7,
          ctx,
        );

        constructPatterns.push(...propertyPatterns.construct);
        whereParts.push(...propertyPatterns.whereParts);

        if (propertyPatterns.pagination) {
          paginationMetadata.set(propertyName, propertyPatterns.pagination);
        }
      },
    );
  }

  // Materialize WHERE parts into properly nested patterns
  const wherePatterns = materializeWhereParts(whereParts);

  return {
    constructPatterns,
    wherePatterns,
    paginationMetadata,
  };
}

function getInversePathFromContext(
  ctx: QueryConstructionContext,
  propertyName: string,
  propertySchema: JSONSchema7,
): string[] | null {
  const resolved = resolveInverseForProperty(
    ctx.typeName,
    propertyName,
    propertySchema,
    ctx.rootSchema,
    ctx.inverseMap,
  );
  return resolved?.[0]?.path ?? null;
}

/**
 * Create SPARQL patterns for a single property
 */
function createPropertyPatterns(
  subject: Variable,
  propertyName: string,
  propertySchema: JSONSchema7,
  ctx: QueryConstructionContext,
): {
  construct: SparqlTemplateResult[];
  whereParts: WherePart[];
  pagination?: PaginationMetadata;
  objectVar?: Variable;
} {
  const construct: SparqlTemplateResult[] = [];
  const whereParts: WherePart[] = [];

  // Stop if max recursion reached
  if (ctx.depth > ctx.maxRecursion) {
    return { construct, whereParts };
  }

  const predicate = createPredicate(propertyName, ctx.prefixMap);
  const objectVar = createUniqueVar(propertyName, ctx);

  // When property has x-inverseOf, triples are stored as (object inversePredicate subject). WHERE must use that pattern; CONSTRUCT still outputs (subject predicate object).
  const inversePath = getInversePathFromContext(
    ctx,
    propertyName,
    propertySchema,
  );
  const useInverseWhere = inversePath != null && inversePath.length > 0;
  const inversePredicate =
    useInverseWhere && inversePath
      ? inversePath.length === 1
        ? createPredicate(inversePath[0], ctx.prefixMap)
        : null
      : null;
  const inverseWherePattern =
    useInverseWhere && inversePredicate
      ? sparql`${objectVar} ${inversePredicate} ${subject} .`
      : null;

  // Skip inverse properties that are deeper than the allowed max depth
  if (useInverseWhere && ctx.depth > ctx.resolveInverseMaxDepth) {
    return { construct, whereParts };
  }

  // Create triple patterns (dots required by SPARQL syntax). CONSTRUCT always uses subject-predicate-object.
  const triplePattern = sparql`${subject} ${predicate} ${objectVar} .`;

  construct.push(triplePattern);

  // WHERE pattern: use inverse when available so we match stored triples (e.g. ?person :groups ?group)
  const whereTriplePattern = inverseWherePattern ?? triplePattern;

  // Handle different property types
  if (propertySchema.type === "array" && propertySchema.items) {
    // Get pagination and where filters from filter options (carried through context)
    const includeValue = ctx.filterOptions.include?.[propertyName];
    const paginationMeta: PaginationOptions | undefined =
      typeof includeValue === "object" && includeValue !== null
        ? {
            skip: includeValue.skip,
            take: includeValue.take,
            orderBy: includeValue.orderBy,
          }
        : undefined;

    // Extract WHERE clause for relationship filtering
    const whereClause =
      typeof includeValue === "object" && includeValue !== null
        ? includeValue.where
        : undefined;

    // Handle array items
    const itemSchema = Array.isArray(propertySchema.items)
      ? propertySchema.items[0]
      : propertySchema.items;

    // Check if we need LATERAL pagination (SEP-0006 feature).
    // Never emit an uncorrelated SPARQL 1.1 SUBSELECT — LIMIT would be global.
    const wantsPagination =
      paginationMeta !== undefined &&
      (paginationMeta.take !== undefined ||
        (paginationMeta.skip !== undefined && paginationMeta.skip > 0) ||
        hasOrderBy(paginationMeta));

    const useLateral =
      ctx.features.lateralNestedPagination && wantsPagination === true;

    const isRequired = ctx.schema.required?.includes(propertyName) || false;
    const relationshipPatterns: SparqlTemplateResult[] = [];

    if (useLateral) {
      // LATERAL { SELECT ?subject ?item WHERE { <edge> } ORDER BY … LIMIT }
      // Edge uses inverse WHERE when x-inverseOf is set.
      // Must be a required WherePart — OPTIONAL { LATERAL } has empty LHS.
      const lateralSelect = createPaginatedLateralSelect(
        subject,
        objectVar,
        whereTriplePattern,
        paginationMeta,
        ctx,
      );
      relationshipPatterns.push(sparql`LATERAL { ${lateralSelect} }`);
    } else {
      // Plain triple (or inverse). take/skip/orderBy handled at extraction.
      relationshipPatterns.push(whereTriplePattern);
    }

    // include.<rel>.where filters related children inside this branch only.
    if (whereClause && typeof itemSchema !== "boolean") {
      relationshipPatterns.push(
        ...applyIncludeWhere(
          whereClause,
          objectVar,
          itemSchema as JSONSchema7,
          ctx,
        ),
      );
    }

    // Build nested structure for array items
    const nestedWhereParts: WherePart[] = [];
    if (
      typeof itemSchema !== "boolean" &&
      (itemSchema as JSONSchema7).type === "object"
    ) {
      const nestedPatterns = handleNestedObject(
        objectVar,
        itemSchema as JSONSchema7,
        createNestedContext(ctx, propertyName, itemSchema as TraversalSchema),
      );
      construct.push(...nestedPatterns.construct);
      nestedWhereParts.push(...nestedPatterns.whereParts);
    }

    // LATERAL must not be wrapped in OPTIONAL (empty LHS → global LIMIT).
    // include.where does NOT promote the edge to required (parent stays).
    const wherePart: WherePart = {
      required: useLateral || isRequired,
      whereTemplates: relationshipPatterns,
      children: nestedWhereParts.length > 0 ? nestedWhereParts : undefined,
      paginated: useLateral,
    };

    const paginationWithStage: PaginationMetadata | undefined = paginationMeta
      ? {
          ...paginationMeta,
          _stage: useLateral ? "query" : "extraction",
        }
      : undefined;

    return {
      construct,
      whereParts: [wherePart],
      pagination: paginationWithStage,
      objectVar,
    };
  } else if (propertySchema.type === "object" && propertySchema.properties) {
    // Handle nested object - recurse into its properties
    const isRequired = ctx.schema.required?.includes(propertyName) || false;

    // Recurse into nested object with filter options
    const nestedPatterns = handleNestedObject(
      objectVar,
      propertySchema,
      createNestedContext(ctx, propertyName, propertySchema as TraversalSchema),
    );
    construct.push(...nestedPatterns.construct);

    // Create WHERE part with nested children (use inverse WHERE when x-inverseOf)
    const wherePart: WherePart = {
      required: isRequired,
      whereTemplates: [whereTriplePattern],
      children: nestedPatterns.whereParts,
    };

    return { construct, whereParts: [wherePart], objectVar };
  } else {
    // For primitive types (string, number, boolean), create simple WHERE part
    const isRequired = ctx.schema.required?.includes(propertyName) || false;
    const wherePart: WherePart = {
      required: isRequired,
      whereTemplates: [whereTriplePattern],
    };

    return { construct, whereParts: [wherePart], objectVar };
  }
}

/**
 * Handle nested object properties
 */
function handleNestedObject(
  subject: Variable,
  objectSchema: JSONSchema7,
  ctx: QueryConstructionContext,
): { construct: SparqlTemplateResult[]; whereParts: WherePart[] } {
  const construct: SparqlTemplateResult[] = [];
  const whereParts: WherePart[] = [];

  // Stop if max recursion reached
  if (ctx.depth > ctx.maxRecursion) {
    return { construct, whereParts };
  }

  const typeVar = createUniqueVar("__type", ctx);
  const nestedTypePattern = sparql`${subject} ${rdf.type} ${typeVar} .`;
  construct.push(nestedTypePattern);

  // Type pattern is always optional
  const typeWherePart: OptionalWherePart = {
    required: false,
    whereTemplates: [nestedTypePattern],
  };
  whereParts.push(typeWherePart);

  // Create a minimal TraversalSchema for nested property processing
  // This allows createPropertyPatterns to check for required properties
  const nestedTraversalSchema: TraversalSchema = {
    ...objectSchema,
    _traversalSchema: true,
  };

  // Walk through nested properties
  if (objectSchema.properties) {
    Object.entries(objectSchema.properties).forEach(
      ([nestedPropName, nestedPropSchema]) => {
        // Note: JSON-LD metadata properties should already be filtered during schema preparation
        if (!isJSONSchema(nestedPropSchema)) {
          return; // Skip boolean schemas
        }

        // Use createPropertyPatterns to handle all property types (including arrays with pagination)
        const nestedPatterns = createPropertyPatterns(
          subject,
          nestedPropName,
          nestedPropSchema as JSONSchema7,
          {
            ...ctx,
            schema: nestedTraversalSchema,
          },
        );

        construct.push(...nestedPatterns.construct);
        whereParts.push(...nestedPatterns.whereParts);
      },
    );
  }

  return { construct, whereParts };
}

/**
 * Create a predicate node from a property name
 *
 * Uses the shared convertIRIToNode utility for consistent IRI handling.
 *
 * @param propertyName - The property name from the schema
 * @param prefixMap - Prefix mappings (e.g., { "foaf": "http://xmlns.com/foaf/0.1/" })
 * @returns Predicate for SPARQL pattern
 */
function createPredicate(
  propertyName: string,
  prefixMap: Prefixes,
): string | NamedNode {
  return convertIRIToNode(propertyName, prefixMap);
}

/**
 * Single gateway for creating SPARQL variables with globally unique names.
 * Always routes through df.variable() to prevent injection from weird schema property names.
 */
function createUniqueVar(
  name: string,
  ctx: QueryConstructionContext,
): Variable {
  return df.variable(`${toSparqlVariableName(name)}_${ctx.varCounter.value++}`);
}
