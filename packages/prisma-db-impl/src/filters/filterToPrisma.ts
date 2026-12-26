/**
 * Emit a Prisma `where` clause from a {@link FilterNode}.
 *
 * Schema has already been consulted by {@link parseWhere}; this emitter only
 * reads {@link EdgeRef} metadata (and optional persistence-manifest hints for
 * multi-value scalar representations).
 */

import type { IRIToStringFn } from "@graviola/edb-core-types";
import type {
  PersistenceManifest,
  PersistencePropertyDescriptor,
} from "@graviola/json-schema-prisma-utils";
import type { FilterNode, Scalar, ScalarOp } from "@graviola/typed-query-types";

export type FilterToPrismaOptions = {
  IRItoId?: IRIToStringFn;
  typeIRItoTypeName?: IRIToStringFn;
  supportsStringMode?: boolean;
  persistenceManifest?: PersistenceManifest;
  typeName?: string;
};

const mapId = (iri: string, options: FilterToPrismaOptions): string =>
  options.IRItoId ? options.IRItoId(iri) : iri;

function scalarClause(
  op: ScalarOp,
  value: Scalar | Scalar[],
  insensitive: boolean | undefined,
  options: FilterToPrismaOptions,
): Record<string, unknown> {
  const clause: Record<string, unknown> = { [op]: value };
  if (
    insensitive &&
    options.supportsStringMode !== false &&
    (op === "contains" ||
      op === "startsWith" ||
      op === "endsWith" ||
      op === "equals" ||
      op === "not" ||
      op === "in" ||
      op === "notIn")
  ) {
    clause.mode = "insensitive";
  }
  return clause;
}

function expandPrimitiveList(
  prop: string,
  clause: Record<string, unknown>,
  desc: PersistencePropertyDescriptor | undefined,
): Record<string, unknown> {
  if (!desc) return { [prop]: clause };

  if (desc.representation === "childTable" && desc.valueType) {
    return { [prop]: { some: { value: clause } } };
  }

  if (desc.representation === "scalarList") {
    if ("equals" in clause) return { [prop]: { has: clause.equals } };
    if ("in" in clause && Array.isArray(clause.in)) {
      return { [prop]: { hasSome: clause.in } };
    }
    if (
      "contains" in clause ||
      "startsWith" in clause ||
      "endsWith" in clause
    ) {
      throw new Error(
        `Substring filters are not supported on scalarList property "${prop}"`,
      );
    }
    return { [prop]: clause };
  }

  return { [prop]: clause };
}

/**
 * Convert a {@link FilterNode} into a Prisma-compatible where object.
 */
export function filterToPrisma(
  node: FilterNode,
  options: FilterToPrismaOptions = {},
): unknown {
  const typeManifest = options.typeName
    ? options.persistenceManifest?.types?.[options.typeName]
    : undefined;

  switch (node.kind) {
    case "and":
      return { AND: node.nodes.map((n) => filterToPrisma(n, options)) };
    case "or":
      return { OR: node.nodes.map((n) => filterToPrisma(n, options)) };
    case "not":
      return { NOT: filterToPrisma(node.node, options) };

    case "id": {
      const ids = node.iris.map((iri) => mapId(iri, options));
      if (node.op === "equals") return { id: ids[0] };
      if (node.op === "in") return { id: { in: ids } };
      return { id: { notIn: ids } };
    }

    case "scalar": {
      const clause = scalarClause(
        node.op,
        node.value,
        node.insensitive,
        options,
      );
      const desc = typeManifest?.[node.edge.property];
      return expandPrimitiveList(node.edge.property, clause, desc);
    }

    case "exists": {
      const prop = node.edge.property;
      if (node.edge.cardinality === "many") {
        return { [prop]: node.negate ? { none: {} } : { some: {} } };
      }
      // Scalar absence uses equals/not null; relation absence uses bare null
      // (Prisma rejects `{ relation: { equals: null } }`).
      const isRelation = !node.edge.datatype;
      if (isRelation) {
        return node.negate ? { [prop]: null } : { NOT: { [prop]: null } };
      }
      return node.negate
        ? { [prop]: { equals: null } }
        : { [prop]: { not: null } };
    }

    case "relation": {
      const prop = node.edge.property;
      const nested = filterToPrisma(node.node, options);
      if (node.edge.cardinality === "one") {
        // To-one: never emit `some`/`every`/`none` — Prisma rejects them.
        if (node.quantifier === "none") {
          return {
            OR: [{ [prop]: null }, { NOT: { [prop]: nested } }],
          };
        }
        if (node.quantifier === "every") {
          // every on to-one ≡ the related row matches (or is absent — Prisma
          // every on optional to-one is uncommon; treat as match).
          return { [prop]: nested };
        }
        return { [prop]: nested };
      }
      return { [prop]: { [node.quantifier]: nested } };
    }

    default: {
      const _exhaustive: never = node;
      return _exhaustive;
    }
  }
}
