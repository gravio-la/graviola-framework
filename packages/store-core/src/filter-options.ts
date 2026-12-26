import type {
  QueryArgs,
  TypedGraphTraversalFilterOptions,
} from "@graviola/typed-query-types";

/**
 * Traversal options for Filters capability.
 * Walker / flavour knobs are store configuration, not per-call options.
 */
export type StoreFilterTraversalOptions<T = unknown> =
  TypedGraphTraversalFilterOptions<T> & {
    maxRecursion?: number;
  };

/**
 * Options for listing / filtering many documents (includes search string + limit).
 */
export type StoreDocumentsSearchOptions<T = unknown> =
  StoreFilterTraversalOptions<T> &
    QueryArgs<T> & {
      searchString?: string | null;
      /** Alias of {@link QueryArgs.take}. */
      limit?: number;
      /**
       * Restrict results to these entity IRIs (one batched query).
       * SPARQL: VALUES binding; Prisma: `id: { in }`.
       */
      entityIRIs?: string[];
    };
