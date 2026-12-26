/**
 * Reference semantics for {@link FilterNode} over plain JSON documents.
 *
 * Used by the in-memory test store and as the behavioural oracle for contract
 * tests. SPARQL / Prisma emitters must match these semantics.
 */

import { type FilterNode, isPlainObject, type Scalar } from "./filter-ir";

function readEdge(doc: Record<string, unknown>, property: string): unknown {
  return doc[property];
}

function asArray(value: unknown): unknown[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function scalarEquals(a: unknown, b: Scalar): boolean {
  if (b instanceof Date) {
    if (a instanceof Date) return a.getTime() === b.getTime();
    if (typeof a === "string") return a === b.toISOString();
    return false;
  }
  return a === b;
}

function matchScalar(
  actual: unknown,
  op: string,
  expected: Scalar | Scalar[],
  insensitive?: boolean,
): boolean {
  const norm = (v: unknown) =>
    insensitive && typeof v === "string" ? v.toLowerCase() : v;
  const left = norm(actual);

  switch (op) {
    case "equals":
      return scalarEquals(left, norm(expected as Scalar) as Scalar);
    case "not":
      return !scalarEquals(left, norm(expected as Scalar) as Scalar);
    case "in":
      return (expected as Scalar[]).some((item) =>
        scalarEquals(left, norm(item) as Scalar),
      );
    case "notIn":
      return !(expected as Scalar[]).some((item) =>
        scalarEquals(left, norm(item) as Scalar),
      );
    case "lt":
      if (left == null) return false;
      return (left as number | string) < (expected as number | string);
    case "lte":
      if (left == null) return false;
      return (left as number | string) <= (expected as number | string);
    case "gt":
      if (left == null) return false;
      return (left as number | string) > (expected as number | string);
    case "gte":
      if (left == null) return false;
      return (left as number | string) >= (expected as number | string);
    case "contains": {
      if (typeof left !== "string" || typeof expected !== "string")
        return false;
      return (norm(left) as string).includes(norm(expected) as string);
    }
    case "startsWith": {
      if (typeof left !== "string" || typeof expected !== "string")
        return false;
      return (norm(left) as string).startsWith(norm(expected) as string);
    }
    case "endsWith": {
      if (typeof left !== "string" || typeof expected !== "string")
        return false;
      return (norm(left) as string).endsWith(norm(expected) as string);
    }
    default:
      return false;
  }
}

function matchDoc(doc: unknown, node: FilterNode): boolean {
  if (!isPlainObject(doc)) return false;

  switch (node.kind) {
    case "and":
      return node.nodes.every((child) => matchDoc(doc, child));
    case "or":
      return node.nodes.some((child) => matchDoc(doc, child));
    case "not":
      return !matchDoc(doc, node.node);
    case "id": {
      const id = doc["@id"];
      if (typeof id !== "string") return false;
      if (node.op === "equals") return node.iris.includes(id);
      if (node.op === "in") return node.iris.includes(id);
      return !node.iris.includes(id);
    }
    case "scalar": {
      const value = readEdge(doc, node.edge.property);
      if (node.edge.cardinality === "many") {
        return asArray(value).some((item) =>
          matchScalar(item, node.op, node.value, node.insensitive),
        );
      }
      return matchScalar(value, node.op, node.value, node.insensitive);
    }
    case "exists": {
      const value = readEdge(doc, node.edge.property);
      const present =
        value != null && !(Array.isArray(value) && value.length === 0);
      return node.negate ? !present : present;
    }
    case "relation": {
      const related = asArray(readEdge(doc, node.edge.property)).filter(
        isPlainObject,
      );
      switch (node.quantifier) {
        case "some":
          return related.some((item) => matchDoc(item, node.node));
        case "every":
          // Prisma semantics: vacuously true when there are no related entities.
          return related.every((item) => matchDoc(item, node.node));
        case "none":
          return related.every((item) => !matchDoc(item, node.node));
      }
    }
  }
}

/**
 * Evaluate a {@link FilterNode} against a JSON-LD-shaped document.
 */
export function evaluateFilter(document: unknown, filter: FilterNode): boolean {
  return matchDoc(document, filter);
}
