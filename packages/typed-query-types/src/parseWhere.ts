/**
 * Schema-driven parser: Prisma-style `where` object → {@link FilterNode}.
 *
 * The schema kind at each position (scalar / object / object-list) decides how
 * a value is interpreted. Unknown properties and invalid operators always throw
 * {@link QueryParseError}.
 */

import {
  definitionNameFromRef,
  effectiveInverseMap,
  type InverseMap,
  isJSONSchema,
  resolveInverseForProperty,
  resolveSchema,
  schemaHasEntityIdentity,
} from "@graviola/json-schema-utils";
import type { JSONSchema7 } from "json-schema";

import {
  ALL_SCALAR_OPS,
  type EdgeRef,
  FILTER_SYNTAX_KEYS,
  type FilterNode,
  isNodeReference,
  isPlainObject,
  LOGICAL_KEYS,
  NUMERIC_OPS,
  QueryParseError,
  RELATION_QUANTIFIERS,
  type Scalar,
  type ScalarOp,
  STRING_OPS,
} from "./filter-ir";

export type ParseWhereOptions = {
  /** Definition name of the root entity (for inverse-map lookups). */
  typeName?: string;
  /** Side-schema / legacy inverse map. */
  inverseMap?: InverseMap;
  /** Full schema document when `schema` is a per-type slice. Defaults to `schema`. */
  rootSchema?: JSONSchema7;
};

type SchemaCursor = {
  schema: JSONSchema7;
  rootSchema: JSONSchema7;
  typeName?: string;
  inverseMap: InverseMap;
  path: string[];
};

function resolveRef(schema: JSONSchema7, root: JSONSchema7): JSONSchema7 {
  if (!schema.$ref) return schema;
  const resolved = resolveSchema(root, schema.$ref, root) as
    | JSONSchema7
    | undefined;
  return resolved && isJSONSchema(resolved) ? resolved : schema;
}

function unwrapItems(schema: JSONSchema7, root: JSONSchema7): JSONSchema7 {
  if (schema.type !== "array" || !schema.items) return schema;
  const items = Array.isArray(schema.items) ? schema.items[0] : schema.items;
  if (!items || typeof items === "boolean") return schema;
  return resolveRef(items as JSONSchema7, root);
}

function primitiveType(schema: JSONSchema7): string | undefined {
  if (schema.format === "date") return "date";
  if (schema.format === "date-time" || schema.format === "dateTime") {
    return "datetime";
  }
  const t = schema.type;
  if (typeof t === "string") return t;
  if (Array.isArray(t)) {
    return (t as string[]).find((x) => x !== "null");
  }
  return undefined;
}

function isRelationship(schema: JSONSchema7): boolean {
  return schemaHasEntityIdentity(schema.properties);
}

function propertySchema(
  cursor: SchemaCursor,
  property: string,
): JSONSchema7 | undefined {
  const props = cursor.schema.properties;
  if (!props || !(property in props)) return undefined;
  const raw = props[property];
  if (typeof raw === "boolean" || !raw) return undefined;
  return resolveRef(raw as JSONSchema7, cursor.rootSchema);
}

function makeEdge(
  cursor: SchemaCursor,
  property: string,
  propSchema: JSONSchema7,
): EdgeRef {
  const isArray = propSchema.type === "array";
  const targetSchema = isArray
    ? unwrapItems(propSchema, cursor.rootSchema)
    : propSchema;
  const inverse = resolveInverseForProperty(
    cursor.typeName,
    property,
    propSchema,
    cursor.rootSchema,
    cursor.inverseMap,
  );
  const inversePath = inverse?.[0]?.path;
  const datatype = primitiveType(
    isArray ? unwrapItems(propSchema, cursor.rootSchema) : propSchema,
  );

  return {
    property,
    predicate: property,
    inverse: Boolean(inversePath && inversePath.length > 0),
    inversePredicate: inversePath?.[0],
    cardinality: isArray ? "many" : "one",
    schemaType: isArray ? "array" : primitiveType(propSchema),
    datatype:
      datatype ??
      (isRelationship(targetSchema) ? undefined : primitiveType(targetSchema)),
  };
}

function asScalar(value: unknown, path: string[]): Scalar {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value instanceof Date
  ) {
    return value;
  }
  throw new QueryParseError({
    code: "invalid_value",
    path,
    message: `Expected a scalar value, got ${typeof value}`,
  });
}

function opsAllowedForType(datatype: string | undefined): Set<ScalarOp> {
  if (!datatype) return ALL_SCALAR_OPS;
  if (datatype === "string") {
    return new Set([...COMPARISON_FROM_STRING, ...STRING_OPS]);
  }
  if (
    datatype === "number" ||
    datatype === "integer" ||
    datatype === "date" ||
    datatype === "datetime"
  ) {
    return new Set([...COMPARISON_FROM_STRING, ...NUMERIC_OPS]);
  }
  if (datatype === "boolean") {
    return new Set(["equals", "not"]);
  }
  return ALL_SCALAR_OPS;
}

const COMPARISON_FROM_STRING: ScalarOp[] = ["equals", "not", "in", "notIn"];

function parseScalarOps(
  edge: EdgeRef,
  value: Record<string, unknown>,
  path: string[],
): FilterNode {
  const allowed = opsAllowedForType(edge.datatype);
  const nodes: FilterNode[] = [];
  let insensitive = false;

  for (const [op, raw] of Object.entries(value)) {
    if (op === "mode") {
      if (raw === "insensitive") insensitive = true;
      else if (raw !== "default") {
        throw new QueryParseError({
          code: "invalid_value",
          path: [...path, op],
          message: `mode must be "default" or "insensitive", got ${String(raw)}`,
        });
      }
      continue;
    }
    if (!ALL_SCALAR_OPS.has(op as ScalarOp)) {
      throw new QueryParseError({
        code: "unknown_operator",
        path: [...path, op],
        message: `Unknown filter operator "${op}"`,
      });
    }
    if (!allowed.has(op as ScalarOp)) {
      throw new QueryParseError({
        code: "invalid_operator_for_type",
        path: [...path, op],
        message: `Operator "${op}" is not valid for type ${edge.datatype ?? "unknown"}`,
      });
    }
    const scalarOp = op as ScalarOp;

    // null means "property is absent" / "property is present"
    if (raw === null && (scalarOp === "equals" || scalarOp === "not")) {
      nodes.push({
        kind: "exists",
        edge,
        negate: scalarOp === "equals",
      });
      continue;
    }

    if (scalarOp === "in" || scalarOp === "notIn") {
      if (!Array.isArray(raw)) {
        throw new QueryParseError({
          code: "invalid_value",
          path: [...path, op],
          message: `"${op}" requires an array`,
        });
      }
      nodes.push({
        kind: "scalar",
        edge,
        op: scalarOp,
        value: raw.map((item, i) => asScalar(item, [...path, op, String(i)])),
      });
    } else {
      nodes.push({
        kind: "scalar",
        edge,
        op: scalarOp,
        value: asScalar(raw, [...path, op]),
      });
    }
  }

  if (nodes.length === 0) {
    throw new QueryParseError({
      code: "invalid_shape",
      path,
      message: "Empty scalar filter object",
    });
  }

  if (insensitive) {
    if (edge.datatype !== "string") {
      throw new QueryParseError({
        code: "invalid_operator_for_type",
        path: [...path, "mode"],
        message: `mode "insensitive" is only valid for string properties`,
      });
    }
    for (const node of nodes) {
      if (node.kind === "scalar" && edge.datatype === "string") {
        node.insensitive = true;
      }
    }
  }

  return nodes.length === 1 ? nodes[0]! : { kind: "and", nodes };
}

function parseIdFilter(value: unknown, path: string[]): FilterNode {
  if (typeof value === "string") {
    return { kind: "id", op: "equals", iris: [value] };
  }
  if (isNodeReference(value)) {
    return { kind: "id", op: "equals", iris: [value["@id"]] };
  }
  if (!isPlainObject(value)) {
    throw new QueryParseError({
      code: "invalid_value",
      path,
      message: `@id filter must be a string, NodeReference, or operator object`,
    });
  }
  if ("equals" in value) {
    const v = value.equals;
    if (typeof v === "string") return { kind: "id", op: "equals", iris: [v] };
    if (isNodeReference(v))
      return { kind: "id", op: "equals", iris: [v["@id"]] };
  }
  if ("in" in value && Array.isArray(value.in)) {
    return {
      kind: "id",
      op: "in",
      iris: value.in.map((item, i) => {
        if (typeof item === "string") return item;
        if (isNodeReference(item)) return item["@id"];
        throw new QueryParseError({
          code: "invalid_value",
          path: [...path, "in", String(i)],
          message: `@id in[] entries must be IRIs`,
        });
      }),
    };
  }
  if ("notIn" in value && Array.isArray(value.notIn)) {
    return {
      kind: "id",
      op: "notIn",
      iris: value.notIn.map((item, i) => {
        if (typeof item === "string") return item;
        if (isNodeReference(item)) return item["@id"];
        throw new QueryParseError({
          code: "invalid_value",
          path: [...path, "notIn", String(i)],
          message: `@id notIn[] entries must be IRIs`,
        });
      }),
    };
  }
  throw new QueryParseError({
    code: "invalid_shape",
    path,
    message: `Unsupported @id filter shape`,
  });
}

function childCursor(
  cursor: SchemaCursor,
  property: string,
  propSchema: JSONSchema7,
): SchemaCursor {
  const target = unwrapItems(propSchema, cursor.rootSchema);
  const ref =
    propSchema.$ref ??
    (Array.isArray(propSchema.items)
      ? undefined
      : (propSchema.items as JSONSchema7 | undefined)?.$ref);
  const childTypeName = definitionNameFromRef(ref) ?? cursor.typeName;
  return {
    schema: target,
    rootSchema: cursor.rootSchema,
    typeName: childTypeName,
    inverseMap: cursor.inverseMap,
    path: [...cursor.path, property],
  };
}

function parseRelationValue(
  edge: EdgeRef,
  value: unknown,
  cursor: SchemaCursor,
  propSchema: JSONSchema7,
  path: string[],
): FilterNode {
  // Shorthand: NodeReference → some/equals id
  if (isNodeReference(value)) {
    const idNode: FilterNode = {
      kind: "id",
      op: "equals",
      iris: [value["@id"]],
    };
    return {
      kind: "relation",
      edge,
      quantifier: "some",
      node: idNode,
    };
  }

  if (!isPlainObject(value)) {
    throw new QueryParseError({
      code: "invalid_value",
      path,
      message: `Relation filter must be an object`,
    });
  }

  const keys = Object.keys(value);
  const hasQuantifier = keys.some((k) => RELATION_QUANTIFIERS.has(k));

  if (hasQuantifier) {
    const nodes: FilterNode[] = [];
    for (const [key, raw] of Object.entries(value)) {
      if (!RELATION_QUANTIFIERS.has(key)) {
        throw new QueryParseError({
          code: "invalid_shape",
          path: [...path, key],
          message: `Cannot mix quantifier "${Object.keys(value).find((k) => RELATION_QUANTIFIERS.has(k))}" with field "${key}"`,
        });
      }
      const quantifier = key as "some" | "every" | "none";
      const child = childCursor(cursor, edge.property, propSchema);
      const nested = parseWhereAt(raw, child);
      nodes.push({ kind: "relation", edge, quantifier, node: nested });
    }
    return nodes.length === 1 ? nodes[0]! : { kind: "and", nodes };
  }

  // Field-keyed nested where → implicit `some`
  const child = childCursor(cursor, edge.property, propSchema);
  const nested = parseWhereAt(value, child);
  return { kind: "relation", edge, quantifier: "some", node: nested };
}

function parsePropertyFilter(
  cursor: SchemaCursor,
  property: string,
  value: unknown,
): FilterNode {
  const path = [...cursor.path, property];

  if (property === "@id") {
    return parseIdFilter(value, path);
  }

  if (FILTER_SYNTAX_KEYS.has(property) && property !== "mode") {
    // Top-level operator without a property — only AND/OR/NOT are allowed there.
    throw new QueryParseError({
      code: "invalid_shape",
      path,
      message: `Filter operator "${property}" cannot appear as a property key`,
    });
  }

  const propSchema = propertySchema(cursor, property);
  if (!propSchema) {
    const available = Object.keys(cursor.schema.properties ?? {})
      .filter((k) => !k.startsWith("@") || k === "@id" || k === "@type")
      .join(", ");
    throw new QueryParseError({
      code: "unknown_property",
      path,
      message: `Property "${property}" does not exist in schema. Available: ${available}`,
    });
  }

  const edge = makeEdge(cursor, property, propSchema);
  const isArray = propSchema.type === "array";
  const target = isArray
    ? unwrapItems(propSchema, cursor.rootSchema)
    : propSchema;
  // Every object-typed property is a relation surface (including persistence
  // schemas that omit `@id`), so some/every/none work on to-one relations.
  const objectLike = (s: JSONSchema7) =>
    s.type === "object" || Boolean(s.properties);
  const relational =
    isRelationship(target) || isRelationship(propSchema) || objectLike(target);

  // Primitive shorthand: `{ age: 25 }` → equals; `{ description: null }` → absent
  if (value === null || typeof value !== "object") {
    if (relational) {
      throw new QueryParseError({
        code: "invalid_value",
        path,
        message: `Relation property "${property}" cannot be filtered with a bare scalar`,
      });
    }
    if (value === null) {
      return { kind: "exists", edge, negate: true };
    }
    return {
      kind: "scalar",
      edge,
      op: "equals",
      value: asScalar(value, path),
    };
  }

  if (relational) {
    return parseRelationValue(edge, value, cursor, propSchema, path);
  }

  if (Array.isArray(value)) {
    throw new QueryParseError({
      code: "invalid_value",
      path,
      message: `Unexpected array filter for property "${property}"`,
    });
  }

  const obj = value as Record<string, unknown>;
  if (Object.keys(obj).some((k) => RELATION_QUANTIFIERS.has(k))) {
    throw new QueryParseError({
      code: "invalid_operator_for_type",
      path,
      message: `Relation operators (some/every/none) require a relationship property`,
    });
  }
  return parseScalarOps(edge, obj, path);
}

function parseWhereAt(where: unknown, cursor: SchemaCursor): FilterNode {
  if (where == null) {
    throw new QueryParseError({
      code: "invalid_shape",
      path: cursor.path,
      message: "where must be an object",
    });
  }
  if (!isPlainObject(where)) {
    throw new QueryParseError({
      code: "invalid_shape",
      path: cursor.path,
      message: `where must be an object, got ${typeof where}`,
    });
  }

  const nodes: FilterNode[] = [];

  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;

    if (LOGICAL_KEYS.has(key)) {
      const path = [...cursor.path, key];
      if (key === "AND" || key === "OR") {
        const branches = Array.isArray(value) ? value : [value];
        if (branches.length === 0) {
          throw new QueryParseError({
            code: "invalid_shape",
            path,
            message: `${key} requires at least one branch`,
          });
        }
        nodes.push({
          kind: key === "AND" ? "and" : "or",
          nodes: branches.map((branch, i) =>
            parseWhereAt(branch, { ...cursor, path: [...path, String(i)] }),
          ),
        });
      } else {
        // NOT: array means "none of these" (AND of NOTs)
        const branches = Array.isArray(value) ? value : [value];
        if (branches.length === 0) {
          throw new QueryParseError({
            code: "invalid_shape",
            path,
            message: "NOT requires at least one branch",
          });
        }
        const nots = branches.map((branch, i) => ({
          kind: "not" as const,
          node: parseWhereAt(branch, {
            ...cursor,
            path: Array.isArray(value) ? [...path, String(i)] : path,
          }),
        }));
        nodes.push(nots.length === 1 ? nots[0]! : { kind: "and", nodes: nots });
      }
      continue;
    }

    nodes.push(parsePropertyFilter(cursor, key, value));
  }

  if (nodes.length === 0) {
    // Empty where `{}` — vacuously true. Represent as empty AND.
    return { kind: "and", nodes: [] };
  }
  return nodes.length === 1 ? nodes[0]! : { kind: "and", nodes };
}

/**
 * Parse a Prisma-style `where` object against a JSON Schema into a {@link FilterNode}.
 *
 * @throws {QueryParseError} on unknown properties, invalid operators, or bad shapes
 */
export function parseWhere(
  where: unknown,
  schema: JSONSchema7,
  options: ParseWhereOptions = {},
): FilterNode {
  const rootSchema = options.rootSchema ?? schema;
  const resolved = resolveRef(schema, rootSchema);
  const cursor: SchemaCursor = {
    schema: resolved,
    rootSchema,
    typeName: options.typeName,
    inverseMap: effectiveInverseMap(rootSchema, options.inverseMap),
    path: [],
  };
  return parseWhereAt(where, cursor);
}
