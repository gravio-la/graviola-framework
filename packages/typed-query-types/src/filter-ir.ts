/**
 * Backend-agnostic filter intermediate representation.
 *
 * Produced by {@link parseWhere} from a Prisma-style `where` object + JSON Schema.
 * SPARQL / Prisma / in-memory emitters consume this tree without re-reading the schema.
 */

/** Scalar comparison / string operators shared across backends. */
export type ScalarOp =
  | "equals"
  | "not"
  | "in"
  | "notIn"
  | "lt"
  | "lte"
  | "gt"
  | "gte"
  | "contains"
  | "startsWith"
  | "endsWith";

export type Scalar = string | number | boolean | Date | null;

/**
 * Resolved edge metadata — emitters use this instead of looking up the schema again.
 */
export type EdgeRef = {
  /** Schema property name (JSON key). */
  property: string;
  /** Predicate local name / IRI fragment used by SPARQL (usually === property). */
  predicate: string;
  /** When true, triples are stored as `(related, predicate, subject)`. */
  inverse: boolean;
  /** Inverse predicate local name when `inverse` is true. */
  inversePredicate?: string;
  cardinality: "one" | "many";
  /** JSON Schema type of the property (or array items for relations). */
  schemaType?: string;
  /** XSD-ish datatype hint for literals (`string` | `number` | `integer` | `boolean` | `date` | `datetime`). */
  datatype?: string;
};

export type FilterNode =
  | { kind: "and" | "or"; nodes: FilterNode[] }
  | { kind: "not"; node: FilterNode }
  | { kind: "id"; op: "equals" | "in" | "notIn"; iris: string[] }
  | {
      kind: "scalar";
      edge: EdgeRef;
      op: ScalarOp;
      value: Scalar | Scalar[];
      insensitive?: boolean;
    }
  | { kind: "exists"; edge: EdgeRef; negate: boolean }
  | {
      kind: "relation";
      edge: EdgeRef;
      quantifier: "some" | "every" | "none";
      node: FilterNode;
    };

export type QueryParseErrorCode =
  | "unknown_property"
  | "unknown_operator"
  | "invalid_operator_for_type"
  | "invalid_value"
  | "invalid_shape";

export class QueryParseError extends Error {
  readonly code: QueryParseErrorCode;
  readonly path: string[];

  constructor(args: {
    code: QueryParseErrorCode;
    path: string[];
    message: string;
  }) {
    const prefix = args.path.length > 0 ? `${args.path.join(".")}: ` : "";
    super(`${prefix}${args.message}`);
    this.name = "QueryParseError";
    this.code = args.code;
    this.path = args.path;
  }
}

/** Operator key sets — single source of truth (no more 7× copies). */
export const COMPARISON_OPS = new Set<ScalarOp>([
  "equals",
  "not",
  "in",
  "notIn",
]);

export const NUMERIC_OPS = new Set<ScalarOp>(["lt", "lte", "gt", "gte"]);

export const STRING_OPS = new Set<ScalarOp>([
  "contains",
  "startsWith",
  "endsWith",
]);

export const ALL_SCALAR_OPS = new Set<ScalarOp>([
  ...COMPARISON_OPS,
  ...NUMERIC_OPS,
  ...STRING_OPS,
]);

export const LOGICAL_KEYS = new Set(["AND", "OR", "NOT"]);

export const RELATION_QUANTIFIERS = new Set(["some", "every", "none"]);

/** Keys that are filter syntax, never schema property names. */
export const FILTER_SYNTAX_KEYS = new Set([
  ...ALL_SCALAR_OPS,
  ...LOGICAL_KEYS,
  ...RELATION_QUANTIFIERS,
  "mode",
]);

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

export function isNodeReference(value: unknown): value is { "@id": string } {
  return (
    isPlainObject(value) &&
    typeof value["@id"] === "string" &&
    Object.keys(value).every((k) => k === "@id" || k === "@type")
  );
}
