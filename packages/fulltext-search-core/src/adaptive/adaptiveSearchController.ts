import type { PrimaryFieldDeclaration } from "@graviola/edb-core-types";
import type {
  BaseStore,
  EntityChangeEvent,
  FacetFilter,
  FacetStats,
  SchemaRegistry,
  SearchDocumentsSort,
  Unsubscribe,
} from "@graviola/store-core";
import type { JsonLdEntity } from "../hit-to-jsonld";
import {
  executeStoreSearchPage,
  type StoreSearchPageResult,
  type StoreSearchPageSource,
} from "./executeStoreSearchPage";
import {
  filterEntitiesByPrimaryFields,
  type LocalPrimaryFieldMatcher,
} from "./localPrimaryFieldFilter";
import {
  isQueryRefinementOf,
  normalizeSearchText,
  type SearchNormalizationOptions,
} from "./queryRefinement";

export type AdaptiveSearchMode = "store" | "local";

export type ExhaustiveSearchSnapshot<T extends JsonLdEntity = JsonLdEntity> = {
  /** Normalized query string that produced this exhaustive snapshot. */
  anchorQuery: string;
  /** Raw query string sent to the store when the snapshot was captured. */
  rawAnchorQuery: string;
  /** Complete matching document set returned by the store for `anchorQuery`. */
  documents: T[];
  /** Scope fingerprint (store, type, filters, sort, hydrate, fields, casing). */
  scopeKey: string;
  processingTimeMs?: number;
  facetDistribution?: Record<string, Record<string, number>>;
  facetStats?: Record<string, FacetStats>;
};

export type AdaptiveSearchPlan<T extends JsonLdEntity = JsonLdEntity> =
  | {
      mode: "local";
      snapshot: ExhaustiveSearchSnapshot<T>;
      normalizedQuery: string;
    }
  | {
      mode: "store";
      normalizedQuery: string;
      reason: "no-snapshot" | "scope-mismatch" | "not-refinement";
    };

export type AdaptiveSearchScopeInput = {
  storeId?: string;
  typeName: string;
  filters?: FacetFilter[];
  facets?: string[];
  sort?: SearchDocumentsSort[];
  hydrate?: boolean;
  fields?: string[];
  insensitive?: boolean;
};

/**
 * Deterministic scope key used to ensure an exhaustive snapshot is only reused
 * for the same store, type, filters, sort order, and hydration settings.
 */
export function buildAdaptiveSearchScopeKey(
  input: AdaptiveSearchScopeInput,
): string {
  return JSON.stringify({
    storeId: input.storeId ?? "",
    typeName: input.typeName,
    filters: input.filters ?? null,
    facets: input.facets ?? null,
    sort: input.sort ?? null,
    hydrate: Boolean(input.hydrate),
    fields: input.fields ?? null,
    insensitive: input.insensitive !== false,
  });
}

/**
 * Pure decision function: determine whether `query` can be satisfied locally
 * from an existing exhaustive snapshot or requires a fresh store request.
 */
export function resolveAdaptiveSearchPlan<
  T extends JsonLdEntity = JsonLdEntity,
>(input: {
  query: string;
  scopeKey: string;
  snapshot: ExhaustiveSearchSnapshot<T> | null;
  caseSensitive?: boolean;
  foldDiacritics?: boolean;
}): AdaptiveSearchPlan<T> {
  const normOpts: SearchNormalizationOptions = {
    caseSensitive: input.caseSensitive,
    foldDiacritics: input.foldDiacritics,
  };
  const normalizedQuery = normalizeSearchText(input.query, normOpts);

  if (!input.snapshot) {
    return {
      mode: "store",
      normalizedQuery,
      reason: "no-snapshot",
    };
  }

  if (input.snapshot.scopeKey !== input.scopeKey) {
    return {
      mode: "store",
      normalizedQuery,
      reason: "scope-mismatch",
    };
  }

  if (
    isQueryRefinementOf(input.query, input.snapshot.rawAnchorQuery, normOpts)
  ) {
    return {
      mode: "local",
      snapshot: input.snapshot,
      normalizedQuery,
    };
  }

  return {
    mode: "store",
    normalizedQuery,
    reason: "not-refinement",
  };
}

/**
 * Pure snapshot transition after a store page completes.
 * Captures a new exhaustive snapshot when page 0 returned the complete result set;
 * drops the snapshot when a non-exhaustive store page was fetched on page 0.
 */
export function updateExhaustiveSnapshot<T extends JsonLdEntity = JsonLdEntity>(
  current: ExhaustiveSearchSnapshot<T> | null,
  input: {
    query: string;
    page: number;
    scopeKey: string;
    result: StoreSearchPageResult<T>;
    caseSensitive?: boolean;
    foldDiacritics?: boolean;
  },
): ExhaustiveSearchSnapshot<T> | null {
  if (input.page !== 0) {
    return current;
  }

  if (input.result.isExhaustive) {
    return {
      anchorQuery: normalizeSearchText(input.query, {
        caseSensitive: input.caseSensitive,
        foldDiacritics: input.foldDiacritics,
      }),
      rawAnchorQuery: input.query,
      documents: input.result.documents,
      scopeKey: input.scopeKey,
      processingTimeMs: input.result.processingTimeMs,
      facetDistribution: input.result.facetDistribution,
      facetStats: input.result.facetStats,
    };
  }

  return null;
}

/**
 * Promote an already-complete collection of loaded documents (e.g. after
 * infinite-scrolling to the final page) into an exhaustive snapshot.
 */
export function promoteExhaustiveSnapshot<
  T extends JsonLdEntity = JsonLdEntity,
>(input: {
  query: string;
  scopeKey: string;
  documents: T[];
  processingTimeMs?: number;
  facetDistribution?: Record<string, Record<string, number>>;
  facetStats?: Record<string, FacetStats>;
  caseSensitive?: boolean;
  foldDiacritics?: boolean;
}): ExhaustiveSearchSnapshot<T> {
  return {
    anchorQuery: normalizeSearchText(input.query, {
      caseSensitive: input.caseSensitive,
      foldDiacritics: input.foldDiacritics,
    }),
    rawAnchorQuery: input.query,
    documents: [...input.documents],
    scopeKey: input.scopeKey,
    processingTimeMs: input.processingTimeMs,
    facetDistribution: input.facetDistribution,
    facetStats: input.facetStats,
  };
}

export type AdaptiveSearchSessionOptions<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
> = {
  store: BaseStore<R>;
  typeName: keyof R & string;
  pageSize?: number;
  primaryFields?: PrimaryFieldDeclaration;
  caseSensitive?: boolean;
  foldDiacritics?: boolean;
  rankLocalMatches?: boolean;
  includeCount?: boolean;
  customMatcher?: LocalPrimaryFieldMatcher<T>;
};

export type AdaptiveSearchSessionQuery = {
  query: string;
  page?: number;
  pageSize?: number;
  filters?: FacetFilter[];
  facets?: string[];
  sort?: SearchDocumentsSort[];
  hydrate?: boolean;
  fields?: string[];
  insensitive?: boolean;
};

export type AdaptiveSearchSessionResult<T extends JsonLdEntity = JsonLdEntity> =
  {
    documents: T[];
    totalHits: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
    mode: AdaptiveSearchMode;
    isExhaustive: boolean;
    anchorQuery: string | null;
    query: string;
    source: StoreSearchPageSource | "local";
    processingTimeMs?: number;
    facetDistribution?: Record<string, Record<string, number>>;
    facetStats?: Record<string, FacetStats>;
  };

export type AdaptiveSearchSession<T extends JsonLdEntity = JsonLdEntity> = {
  search: (
    params: AdaptiveSearchSessionQuery,
  ) => Promise<AdaptiveSearchSessionResult<T>>;
  getSnapshot: () => ExhaustiveSearchSnapshot<T> | null;
  promoteSnapshot: (
    params: Omit<AdaptiveSearchSessionQuery, "page" | "pageSize"> & {
      documents: T[];
    },
  ) => ExhaustiveSearchSnapshot<T>;
  invalidate: () => void;
  dispose: () => void;
};

/**
 * Framework-agnostic stateful adaptive search controller.
 * Uses the store while paginated, switches to local filtering on `primaryFields`
 * (`label` + `description`) once an exhaustive page is obtained, falls back to
 * the store when the query changes to a broader or non-overlapping string, and
 * automatically invalidates its snapshot on `store.subscribe` mutations.
 */
export function createAdaptiveSearchSession<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
>(options: AdaptiveSearchSessionOptions<R, T>): AdaptiveSearchSession<T> {
  const {
    store,
    typeName,
    pageSize: defaultPageSize = 25,
    primaryFields,
    caseSensitive,
    foldDiacritics,
    rankLocalMatches = true,
    includeCount = true,
    customMatcher,
  } = options;

  let snapshot: ExhaustiveSearchSnapshot<T> | null = null;
  const targetTypeIri = store.typeNameToTypeIRI(typeName);

  const unsubscribe: Unsubscribe | undefined = store.subscribe?.(
    (event: EntityChangeEvent<R>) => {
      if (
        event.typeName === typeName ||
        (event.typeIRI && event.typeIRI === targetTypeIri)
      ) {
        snapshot = null;
      }
    },
  );

  function scopeKeyFor(params: AdaptiveSearchSessionQuery): string {
    return buildAdaptiveSearchScopeKey({
      storeId: String(store.storeId),
      typeName,
      filters: params.filters,
      facets: params.facets,
      sort: params.sort,
      hydrate: params.hydrate,
      fields: params.fields,
      insensitive: params.insensitive ?? !caseSensitive,
    });
  }

  return {
    async search(params) {
      const safePage = Math.max(0, params.page ?? 0);
      const safePageSize = Math.max(1, params.pageSize ?? defaultPageSize);
      const scopeKey = scopeKeyFor(params);

      const plan = resolveAdaptiveSearchPlan({
        query: params.query,
        scopeKey,
        snapshot,
        caseSensitive,
        foldDiacritics,
      });

      if (plan.mode === "local") {
        const matched = filterEntitiesByPrimaryFields(
          plan.snapshot.documents,
          params.query,
          {
            typeName,
            primaryFields,
            typeIRItoTypeName: store.typeIRItoTypeName,
            anchorQuery: plan.snapshot.rawAnchorQuery,
            caseSensitive,
            foldDiacritics,
            rank: rankLocalMatches,
            customMatcher,
          },
        );
        const start = safePage * safePageSize;
        const pageDocs = matched.slice(start, start + safePageSize);
        return {
          documents: pageDocs,
          totalHits: matched.length,
          page: safePage,
          pageSize: safePageSize,
          hasMore: start + pageDocs.length < matched.length,
          mode: "local",
          isExhaustive: true,
          anchorQuery: plan.snapshot.rawAnchorQuery,
          query: params.query,
          source: "local",
          processingTimeMs: 0,
          facetDistribution: plan.snapshot.facetDistribution,
          facetStats: plan.snapshot.facetStats,
        };
      }

      const storeResult = await executeStoreSearchPage<R, T>(store, {
        typeName,
        query: params.query,
        page: safePage,
        pageSize: safePageSize,
        filters: params.filters,
        facets: params.facets,
        sort: params.sort,
        hydrate: params.hydrate,
        fields: params.fields,
        insensitive: params.insensitive ?? !caseSensitive,
        includeCount,
      });

      snapshot = updateExhaustiveSnapshot(snapshot, {
        query: params.query,
        page: safePage,
        scopeKey,
        result: storeResult,
        caseSensitive,
        foldDiacritics,
      });

      return {
        documents: storeResult.documents,
        totalHits:
          storeResult.estimatedTotalHits ?? storeResult.documents.length,
        page: safePage,
        pageSize: safePageSize,
        hasMore: storeResult.hasMore,
        mode: "store",
        isExhaustive: storeResult.isExhaustive,
        anchorQuery: snapshot ? snapshot.rawAnchorQuery : null,
        query: storeResult.query,
        source: storeResult.source,
        processingTimeMs: storeResult.processingTimeMs,
        facetDistribution: storeResult.facetDistribution,
        facetStats: storeResult.facetStats,
      };
    },

    getSnapshot() {
      return snapshot;
    },

    promoteSnapshot(params) {
      const scopeKey = scopeKeyFor(params);
      snapshot = promoteExhaustiveSnapshot({
        query: params.query,
        scopeKey,
        documents: params.documents,
        caseSensitive,
        foldDiacritics,
      });
      return snapshot;
    },

    invalidate() {
      snapshot = null;
    },

    dispose() {
      unsubscribe?.();
      snapshot = null;
    },
  };
}
