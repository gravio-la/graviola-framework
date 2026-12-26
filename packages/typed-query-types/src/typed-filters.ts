/**
 * Type-safe filter system for graph traversal and Store Filters capability.
 *
 * Prisma-style WHERE / include / select patterns with schema-derived operators.
 * Runtime parsing lives in {@link parseWhere}; these types are the compile-time
 * mirror of that grammar.
 */

import type { PaginationMetadata } from "./pagination";

/**
 * String-specific filter operators
 */
export type StringFilterOperators = {
  equals?: string | null;
  not?: string | null;
  in?: string[];
  notIn?: string[];
  contains?: string;
  startsWith?: string;
  endsWith?: string;
  mode?: "default" | "insensitive";
};

/**
 * Number-specific filter operators
 */
export type NumberFilterOperators = {
  equals?: number | null;
  not?: number | null;
  in?: number[];
  notIn?: number[];
  lt?: number;
  lte?: number;
  gt?: number;
  gte?: number;
};

/**
 * Boolean filter operators
 */
export type BooleanFilterOperators = {
  equals?: boolean | null;
  not?: boolean | null;
};

/**
 * DateTime filter operators (for xsd:dateTime strings)
 */
export type DateTimeFilterOperators = {
  equals?: string | Date;
  not?: string | Date;
  lt?: string | Date;
  lte?: string | Date;
  gt?: string | Date;
  gte?: string | Date;
};

/**
 * @deprecated Geo filters are not implemented. Kept as an empty stub so
 * existing re-exports from `@graviola/edb-core-types` keep compiling.
 */
export type GeoFilterOperators = {
  inCircle?: never;
  inBox?: never;
};

/**
 * Node reference — filter a relation by IRI.
 */
export type NodeReference = {
  "@id": string;
};

/**
 * Relationship filter operators (Prisma naming).
 * - some: at least one related entity matches
 * - every: all related entities match
 * - none: no related entity matches
 *
 * A bare {@link TypedWhereInput} (without some/every/none) is sugar for `some`.
 */
export type RelationshipFilterOperators<T> = {
  some?: NodeReference | TypedWhereInput<T>;
  every?: NodeReference | TypedWhereInput<T>;
  none?: NodeReference | TypedWhereInput<T>;
};

/**
 * Map TypeScript types to appropriate filter operators.
 *
 * For union types, conditional types distribute over the union.
 * `any` degrades to a permissive shape so untyped call sites still compile.
 */
export type FilterOperatorsForType<T> = 0 extends 1 & T
  ? any
  : T extends string
    ? string | StringFilterOperators
    : T extends number
      ? number | NumberFilterOperators
      : T extends boolean
        ? boolean | BooleanFilterOperators
        : T extends Date
          ? string | Date | DateTimeFilterOperators
          : T extends Array<infer U>
            ? U extends { "@id"?: string }
              ?
                  | NodeReference
                  | RelationshipFilterOperators<U>
                  | TypedWhereInput<U>
              : TypedWhereInput<U> | TypedWhereInput<U>[]
            : T extends object
              ? T extends { "@id"?: string }
                ?
                    | NodeReference
                    | TypedWhereInput<T>
                    | RelationshipFilterOperators<T>
                : TypedWhereInput<T>
              : never;

/**
 * Type-safe WHERE input derived from entity shape T.
 * `null` on an optional field means "property is absent".
 */
export type TypedWhereInput<T> = {
  [K in keyof T]?:
    | FilterOperatorsForType<NonNullable<T[K]>>
    | (undefined extends T[K] ? null : never);
} & {
  AND?: TypedWhereInput<T> | TypedWhereInput<T>[];
  OR?: TypedWhereInput<T> | TypedWhereInput<T>[];
  NOT?: TypedWhereInput<T> | TypedWhereInput<T>[];
};

/**
 * @deprecated Flavour-specific where extensions are store configuration, not
 * per-call options. Use {@link TypedWhereInput}.
 */
export type FlavourAwareWhereInput<
  T,
  _F extends "default" | "blazegraph" | "oxigraph" | "allegro" = "default",
> = TypedWhereInput<T>;

export type TypedSelectPattern<T = any> = {
  [K in keyof T]?: boolean;
};

type UnwrapArray<T> = T extends Array<infer U> ? U : T;

export type TypedOmitPattern<T = any> = Array<keyof T>;

export type TypedFilterPattern<T = any> = {
  select?: TypedSelectPattern<T>;
  include?: TypedIncludePattern<T>;
  omit?: TypedOmitPattern<T>;
  where?: TypedWhereInput<T>;
};

export type NestedFilterOptions<T> = PaginationMetadata &
  Pick<TypedFilterPattern<T>, "select" | "include" | "omit" | "where"> & {
    /**
     * Cap how deep this include branch walks (relative to the parent depth).
     * `0` = related entity as `@id` stub only.
     */
    maxRecursion?: number;
  };

export type TypedIncludePattern<T = any> = {
  [K in keyof T]?:
    | boolean
    | NestedFilterOptions<UnwrapArray<NonNullable<T[K]>>>;
};

/**
 * Type-safe graph traversal / filterMany options.
 *
 * Per-call surface only. Store configuration (`flavour`, `walkerOptions`,
 * `excludeJsonLdMetadata`, …) lives on the store / provider, not here.
 */
export type TypedGraphTraversalFilterOptions<T = any> =
  TypedFilterPattern<T> & {
    /**
     * When true, named-entity relations are walked without an explicit `include`.
     * Defaults to **false** (Prisma-like).
     */
    includeRelationsByDefault?: boolean;
    defaultPaginationLimit?: number;
    /**
     * @deprecated Store / walker configuration — prefer provider defaults.
     * Still read by {@link buildTraversalSchema} for projection.
     */
    excludeJsonLdMetadata?: boolean;
    /** Root-level take (alias of StoreDocumentsSearchOptions.limit). */
    take?: number;
    skip?: number;
    orderBy?: PaginationMetadata["orderBy"];
  };

/**
 * Canonical per-call query arguments for `filterMany` / `filterOne`.
 * Unknown where keys throw {@link QueryParseError} at parse time.
 */
export type QueryArgs<T = any> = Pick<
  TypedGraphTraversalFilterOptions<T>,
  | "where"
  | "select"
  | "include"
  | "omit"
  | "take"
  | "skip"
  | "orderBy"
  | "includeRelationsByDefault"
>;

type SelectKeys<S> =
  S extends Record<string, boolean>
    ? {
        [K in keyof S]: S[K] extends true ? K : never;
      }[keyof S]
    : never;

/**
 * Narrow an entity type by a `select` map (keys set to `true`).
 * `include` nesting is not modelled yet — included relations stay as on T.
 */
export type SelectedEntity<T, S> = [SelectKeys<S>] extends [never]
  ? T
  : Pick<T, Extract<SelectKeys<S>, keyof T>>;

/**
 * Result element type for `filterMany` / `filterOne` given query args.
 */
export type FilterResultOf<T, A extends { select?: unknown }> = SelectedEntity<
  T,
  A["select"]
>;
