/**
 * Emit SPARQL patterns from a {@link FilterNode}.
 *
 * One variable allocator, one predicate constructor. Filter variables never
 * leak into the shape CONSTRUCT — callers place the result in a root subselect
 * (filterMany) or as required WHERE patterns (filterOne).
 */

import type { Prefixes } from "@graviola/edb-core-types";
import type {
  EdgeRef,
  FilterNode,
  Scalar,
  ScalarOp,
} from "@graviola/typed-query-types";
import df from "@rdfjs/data-model";
import type { Variable } from "@rdfjs/types";
import { xsd } from "@tpluscode/rdf-ns-builders";
import { sparql, type SparqlTemplateResult } from "@tpluscode/sparql-builder";

import { toSparqlVariableName } from "../sparqlTerms";
import { convertIRIToNode } from "../utils/iriConverter";
import { castVariable } from "./utils/cast";
import { inferDatatype } from "./utils/datatype";

export type FilterSparqlResult = {
  patterns: SparqlTemplateResult[];
};

export type FilterEmitContext = {
  subject: Variable;
  prefixMap: Prefixes;
  /** Shared mutable counter for unique variable names. */
  varCounter: { value: number };
};

function uniqueVar(name: string, ctx: FilterEmitContext): Variable {
  return df.variable(`${toSparqlVariableName(name)}_${ctx.varCounter.value++}`);
}

function predicateFor(edge: EdgeRef, prefixMap: Prefixes) {
  const local = edge.inverse
    ? (edge.inversePredicate ?? edge.predicate)
    : edge.predicate;
  const defaultPrefix = prefixMap[""] || "";
  if (defaultPrefix && !local.includes(":")) {
    return convertIRIToNode(defaultPrefix + local, prefixMap);
  }
  return convertIRIToNode(local, prefixMap);
}

function edgeTriple(
  edge: EdgeRef,
  subject: Variable,
  object: Variable | ReturnType<typeof convertIRIToNode>,
  prefixMap: Prefixes,
): SparqlTemplateResult {
  const pred = predicateFor(edge, prefixMap);
  if (edge.inverse) {
    return sparql`${object} ${pred} ${subject} .`;
  }
  return sparql`${subject} ${pred} ${object} .`;
}

function literalFor(value: Scalar, datatype?: string) {
  return inferDatatype(value, datatype);
}

function joinPatterns(
  patterns: SparqlTemplateResult[],
): SparqlTemplateResult | null {
  if (patterns.length === 0) return null;
  return patterns.reduce((acc, pattern, idx) => {
    if (idx === 0) return pattern;
    return sparql`${acc}\n${pattern}`;
  }, patterns[0]!);
}

/** Join terms with ", " for IN (...) lists. Array interpolation alone emits no commas. */
function commaList(
  terms: Array<
    | SparqlTemplateResult
    | ReturnType<typeof df.literal>
    | ReturnType<typeof convertIRIToNode>
  >,
): SparqlTemplateResult {
  return terms.reduce<SparqlTemplateResult>(
    (acc, term, idx) => (idx === 0 ? sparql`${term}` : sparql`${acc}, ${term}`),
    sparql``,
  );
}

const isNumeric = (edge: EdgeRef) =>
  edge.datatype === "number" || edge.datatype === "integer";

/** Numeric literal by value: integers as xsd:integer, everything else as xsd:decimal. */
function numericLiteral(value: Scalar) {
  return Number.isInteger(value)
    ? df.literal(String(value), xsd.integer)
    : df.literal(String(value), xsd.decimal);
}

function emitScalar(
  node: Extract<FilterNode, { kind: "scalar" }>,
  ctx: FilterEmitContext,
): SparqlTemplateResult[] {
  const { edge, op, value, insensitive } = node;
  const { subject, prefixMap } = ctx;

  const lit = (v: Scalar) =>
    isNumeric(edge)
      ? numericLiteral(v)
      : insensitive
        ? df.literal(String(v).toLowerCase())
        : literalFor(v, edge.datatype);
  const lhs = (v: Variable) =>
    insensitive ? sparql`LCASE(STR(${v}))` : sparql`${v}`;

  // Fast path: bind the literal directly in the triple — only for non-numeric,
  // case-sensitive equals. Numbers must be compared by value with FILTER
  // because stores may use xsd:integer / xsd:decimal / xsd:double.
  if (
    op === "equals" &&
    !Array.isArray(value) &&
    !isIriLike(value, edge) &&
    !isNumeric(edge) &&
    !insensitive
  ) {
    const bound = literalFor(value as Scalar, edge.datatype);
    return [edgeTriple(edge, subject, bound as any, prefixMap)];
  }

  if (op === "equals" && isNodeRefScalar(value)) {
    const iri = convertIRIToNode(
      typeof value === "string" ? value : String(value),
      prefixMap,
    );
    return [edgeTriple(edge, subject, iri, prefixMap)];
  }

  const propVar = uniqueVar(edge.property, ctx);
  const triple = edgeTriple(edge, subject, propVar, prefixMap);

  switch (op as ScalarOp) {
    case "equals":
      return [
        triple,
        sparql`FILTER(${lhs(propVar)} = ${lit(value as Scalar)})`,
      ];
    case "not":
      return [
        triple,
        sparql`FILTER(${lhs(propVar)} != ${lit(value as Scalar)})`,
      ];
    case "in": {
      const values = value as Scalar[];
      if (values.length === 0) return [sparql`FILTER(false)`];
      return [
        triple,
        sparql`FILTER(${lhs(propVar)} IN (${commaList(values.map(lit))}))`,
      ];
    }
    case "notIn": {
      const values = value as Scalar[];
      if (values.length === 0) return [];
      return [
        triple,
        sparql`FILTER(${lhs(propVar)} NOT IN (${commaList(values.map(lit))}))`,
      ];
    }
    case "gt":
    case "gte":
    case "lt":
    case "lte": {
      const symbol =
        op === "gt" ? ">" : op === "gte" ? ">=" : op === "lt" ? "<" : "<=";
      const castType =
        edge.datatype === "number" || edge.datatype === "integer"
          ? xsd.decimal
          : edge.datatype === "datetime" || edge.datatype === "date"
            ? xsd.dateTime
            : xsd.decimal;
      const castVar = castVariable(propVar, castType);
      const castLit = df.literal(String(value), castType);
      return [triple, sparql`FILTER(${castVar} ${symbol} ${castLit})`];
    }
    case "contains":
    case "startsWith":
    case "endsWith": {
      const func =
        op === "contains"
          ? "CONTAINS"
          : op === "startsWith"
            ? "STRSTARTS"
            : "STRENDS";
      const strLit = df.literal(String(value));
      const expr = insensitive
        ? sparql`FILTER(${func}(LCASE(STR(${propVar})), LCASE(${strLit})))`
        : sparql`FILTER(${func}(${propVar}, ${strLit}))`;
      return [triple, expr];
    }
    default:
      return [triple];
  }
}

function isNodeRefScalar(value: unknown): boolean {
  return typeof value === "string" && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value);
}

function isIriLike(value: unknown, edge: EdgeRef): boolean {
  return edge.datatype === undefined && typeof value === "string";
}

function emitId(
  node: Extract<FilterNode, { kind: "id" }>,
  ctx: FilterEmitContext,
): SparqlTemplateResult[] {
  const { subject, prefixMap } = ctx;
  if (node.op === "equals") {
    if (node.iris.length === 0) return [sparql`FILTER(false)`];
    const iri = convertIRIToNode(node.iris[0]!, prefixMap);
    return [sparql`FILTER(SAMETERM(${subject}, ${iri}))`];
  }
  if (node.op === "in") {
    if (node.iris.length === 0) return [sparql`FILTER(false)`];
    const nodes = node.iris.map((iri) => convertIRIToNode(iri, prefixMap));
    return [sparql`VALUES ${subject} { ${nodes} }`];
  }
  // notIn
  if (node.iris.length === 0) return [];
  const nodes = node.iris.map((iri) => convertIRIToNode(iri, prefixMap));
  return [sparql`FILTER(${subject} NOT IN (${commaList(nodes)}))`];
}

function emitRelation(
  node: Extract<FilterNode, { kind: "relation" }>,
  ctx: FilterEmitContext,
): SparqlTemplateResult[] {
  const { edge, quantifier, node: nested } = node;
  const related = uniqueVar(`${edge.property}_rel`, ctx);
  const link = edgeTriple(edge, ctx.subject, related, ctx.prefixMap);
  const nestedCtx: FilterEmitContext = {
    ...ctx,
    subject: related,
  };
  const nestedResult = filterNodeToSparql(nested, nestedCtx);
  const body = joinPatterns([link, ...nestedResult.patterns]);

  if (quantifier === "some") {
    return body ? [body] : [link];
  }

  if (quantifier === "none") {
    return [sparql`FILTER NOT EXISTS { ${body ?? link} }`];
  }

  // every (Prisma semantics, vacuously true): no related entity fails the nested filter.
  // The link triple must live ONLY inside NOT EXISTS. If it is also emitted outside,
  // ?related is already bound and only one row is checked.
  const nestedJoined = joinPatterns(nestedResult.patterns);
  if (!nestedJoined) return [];
  return [
    sparql`FILTER NOT EXISTS { ${link} FILTER NOT EXISTS { ${nestedJoined} } }`,
  ];
}

function emitExists(
  node: Extract<FilterNode, { kind: "exists" }>,
  ctx: FilterEmitContext,
): SparqlTemplateResult[] {
  const obj = uniqueVar(node.edge.property, ctx);
  const triple = edgeTriple(node.edge, ctx.subject, obj, ctx.prefixMap);
  if (node.negate) {
    return [sparql`FILTER NOT EXISTS { ${triple} }`];
  }
  return [triple];
}

/**
 * Convert a {@link FilterNode} into SPARQL WHERE patterns bound to `ctx.subject`.
 */
export function filterNodeToSparql(
  node: FilterNode,
  ctx: FilterEmitContext,
): FilterSparqlResult {
  switch (node.kind) {
    case "and": {
      if (node.nodes.length === 0) return { patterns: [] };
      const patterns: SparqlTemplateResult[] = [];
      for (const child of node.nodes) {
        patterns.push(...filterNodeToSparql(child, ctx).patterns);
      }
      return { patterns };
    }
    case "or": {
      const branches = node.nodes.map((child) =>
        joinPatterns(filterNodeToSparql(child, ctx).patterns),
      );
      // A branch without patterns is always true, so the whole OR is always true.
      if (branches.length === 0 || branches.some((b) => b == null)) {
        return { patterns: [] };
      }
      if (branches.length === 1) return { patterns: [branches[0]!] };
      // FILTER(EXISTS || EXISTS) instead of UNION: EXISTS sees the outer ?subject
      // binding, so branches made only of FILTERs (id, NOT, none) work.
      const disjunction = branches
        .map((b) => sparql`EXISTS { ${b!} }`)
        .reduce((acc, part, idx) =>
          idx === 0 ? part : sparql`${acc} || ${part}`,
        );
      return { patterns: [sparql`FILTER(${disjunction})`] };
    }
    case "not": {
      const inner = filterNodeToSparql(node.node, ctx);
      const joined = joinPatterns(inner.patterns);
      // Empty inner = NOT true → always false
      if (!joined) return { patterns: [sparql`FILTER(false)`] };
      return { patterns: [sparql`FILTER NOT EXISTS { ${joined} }`] };
    }
    case "id":
      return { patterns: emitId(node, ctx) };
    case "scalar":
      return { patterns: emitScalar(node, ctx) };
    case "exists":
      return { patterns: emitExists(node, ctx) };
    case "relation":
      return { patterns: emitRelation(node, ctx) };
  }
}

/**
 * Build a root subject-binding subselect that applies type + filter + paging.
 *
 * ```
 * { SELECT DISTINCT ?subject WHERE {
 *     VALUES ?type { <Type> }
 *     ?subject a ?type .
 *     <filter patterns>
 *   } ORDER BY ... LIMIT ... OFFSET ... }
 * ```
 */
export function buildSubjectFilterSubselect(args: {
  subject: Variable;
  typeIRIs?: string | string[] | null;
  filter?: FilterNode | null;
  prefixMap: Prefixes;
  take?: number;
  skip?: number;
  /** Simple root orderBy: property local name → asc|desc */
  orderBy?: Array<{ property: string; desc?: boolean }>;
}): SparqlTemplateResult {
  const { subject, typeIRIs, filter, prefixMap, take, skip, orderBy } = args;
  const varCounter = { value: 0 };
  const typeVar = df.variable("type");
  const whereParts: SparqlTemplateResult[] = [];

  if (typeIRIs != null && typeIRIs !== undefined) {
    const iris = Array.isArray(typeIRIs) ? typeIRIs : [typeIRIs];
    if (iris.length > 0) {
      const nodes = iris.map((iri) => convertIRIToNode(iri, prefixMap));
      whereParts.push(sparql`VALUES ${typeVar} { ${nodes} }`);
      whereParts.push(sparql`${subject} a ${typeVar} .`);
    }
  } else {
    whereParts.push(sparql`${subject} a ${typeVar} .`);
  }

  if (filter) {
    const emitted = filterNodeToSparql(filter, {
      subject,
      prefixMap,
      varCounter,
    });
    whereParts.push(...emitted.patterns);
  }

  // orderBy keys need OPTIONAL bindings inside the subselect
  const orderVars: Array<{ var: Variable; desc: boolean }> = [];
  if (orderBy) {
    for (const clause of orderBy) {
      const pred = convertIRIToNode(
        prefixMap[""] ? prefixMap[""] + clause.property : clause.property,
        prefixMap,
      );
      const v = uniqueVar(clause.property, {
        subject,
        prefixMap,
        varCounter,
      });
      whereParts.push(sparql`OPTIONAL { ${subject} ${pred} ${v} . }`);
      orderVars.push({ var: v, desc: Boolean(clause.desc) });
    }
  }

  let body = joinPatterns(whereParts) ?? sparql``;
  let query = sparql`{ SELECT DISTINCT ${subject} WHERE { ${body} }`;

  if (orderVars.length > 0) {
    const orderClause = orderVars
      .map(({ var: v, desc }) => (desc ? sparql`DESC(${v})` : sparql`${v}`))
      .reduce((acc, part, idx) => (idx === 0 ? part : sparql`${acc} ${part}`));
    query = sparql`${query} ORDER BY ${orderClause}`;
  }
  if (typeof take === "number") {
    query = sparql`${query} LIMIT ${take}`;
  }
  if (typeof skip === "number" && skip > 0) {
    query = sparql`${query} OFFSET ${skip}`;
  }
  return sparql`${query} }`;
}
