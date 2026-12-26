/**
 * Filterable SPARQL query builder
 *
 * Builds SPARQL CONSTRUCT queries from JSON Schema + Prisma-style filter options.
 * WHERE clauses are parsed into a {@link FilterNode} (schema-driven) and emitted
 * into a root subject subselect so the shape CONSTRUCT always uses the UNION form.
 */

import type {
  IRIToStringFn,
  Prefixes,
  SparqlFeatureFlags,
  SPARQLFlavour,
} from "@graviola/edb-core-types";
import { buildTraversalSchema } from "@graviola/edb-graph-traversal";
import type { InverseMap } from "@graviola/json-schema-utils";
import {
  type FilterNode,
  type IncludeTree,
  parseWhere,
  resolveEffectiveMaxRecursion,
  type TypedGraphTraversalFilterOptions,
} from "@graviola/typed-query-types";
import type { JSONSchema7 } from "json-schema";

import { OptionalStringOrStringArray } from "@/base";

import { buildSPARQLConstructQuery } from "./buildSPARQLConstructQuery";
import type { ConstructResult } from "./traversalSchema2construct";
import { traversalSchema2construct } from "./traversalSchema2construct";

/**
 * Options for building filterable SPARQL queries
 *
 * @template T - Document shape used to type filter option bags (caller-supplied)
 */
export interface BuildFilterableSPARQLQueryOptions<
  T = any,
> extends TypedGraphTraversalFilterOptions<T> {
  /** Prefix mappings for the query (e.g., { "foaf": "http://xmlns.com/foaf/0.1/" }) */
  prefixMap?: Prefixes;
  /**
   * Maximum recursion depth for nested objects.
   * When omitted and an `include` tree is present, depth is derived from the
   * selection set (no silent truncation). When set lower than selection depth,
   * throws `SelectionTruncationError`. Historical default without include: 4.
   */
  maxRecursion?: number;
  /** Properties to explicitly exclude from the query */
  excludedProperties?: string[];
  /** Engine profile id (resolved to features via resolveSparqlFeatures) */
  flavour?: SPARQLFlavour;
  /** Partial feature overrides merged on top of the flavour defaults */
  sparqlFeatures?: Partial<SparqlFeatureFlags>;
  /** Entity definition name for inverse-map lookups on this query. */
  typeName?: string;
  /** Side-schema inverse map (merged with legacy `x-inverseOf` on rootSchema). */
  inverseMap?: InverseMap;
  /** Full schema document (for `$ref` / inverse resolution). Defaults to `schema`. */
  rootSchema?: JSONSchema7;
  typeIRItoTypeName?: IRIToStringFn;
  /** Root-level take (LIMIT). Alias of `limit` on StoreDocumentsSearchOptions. */
  take?: number;
  limit?: number;
  skip?: number;
}

/**
 * Result of filterable SPARQL query building
 */
export interface TypedSPARQLQueryResult {
  /** The complete SPARQL CONSTRUCT query string */
  query: string;
  /** Raw CONSTRUCT and WHERE patterns */
  constructResult: ConstructResult;
  /** The traversal schema used */
  traversalSchema: any;
  /** Parsed filter IR (undefined when no where was given) */
  filterNode?: FilterNode;
}

/**
 * Build a SPARQL CONSTRUCT query from JSON Schema with typed filter options.
 *
 * @throws {QueryParseError} If the where clause is invalid against the schema
 */
export function buildFilterableSPARQLQuery<T = any>(
  subjectIRI: OptionalStringOrStringArray,
  typeIRIs: OptionalStringOrStringArray | undefined,
  schema: JSONSchema7,
  options: BuildFilterableSPARQLQueryOptions<T> = {},
): TypedSPARQLQueryResult {
  const {
    prefixMap = {},
    maxRecursion: explicitMaxRecursion,
    excludedProperties = [],
    flavour,
    sparqlFeatures,
    typeName,
    inverseMap,
    rootSchema,
    typeIRItoTypeName,
    take,
    limit,
    skip,
    orderBy,
    where,
    ...filterOptions
  } = options;

  const maxRecursion = resolveEffectiveMaxRecursion({
    include: filterOptions.include as Record<string, IncludeTree> | undefined,
    maxRecursion: explicitMaxRecursion,
  });

  const jsonSchema: JSONSchema7 = schema;
  const effectiveRoot = rootSchema ?? jsonSchema;

  // Parse where against the schema — throws QueryParseError on unknown keys /
  // invalid operators. Shape projection does NOT see `where`, so a filter on a
  // relation no longer pulls that relation into the CONSTRUCT.
  const filterNode =
    where != null
      ? parseWhere(where, jsonSchema, {
          typeName,
          inverseMap,
          rootSchema: effectiveRoot,
        })
      : undefined;

  const traversalSchema = buildTraversalSchema(jsonSchema, {
    ...filterOptions,
    // where deliberately omitted from projection
  });

  const effectiveTake = take ?? limit;

  const constructResult = traversalSchema2construct(
    subjectIRI,
    typeIRIs,
    traversalSchema,
    {
      prefixMap,
      maxRecursion,
      excludedProperties,
      filterOptions: {
        ...filterOptions,
        // include.where still travels with include for nested child filters
      },
      flavour,
      sparqlFeatures,
      typeName,
      inverseMap,
      rootSchema: effectiveRoot,
      typeIRItoTypeName,
      filterNode,
      take: effectiveTake,
      skip,
      orderBy,
    },
  );

  const query = buildSPARQLConstructQuery(constructResult, prefixMap);

  return {
    query,
    constructResult,
    traversalSchema,
    filterNode,
  };
}
