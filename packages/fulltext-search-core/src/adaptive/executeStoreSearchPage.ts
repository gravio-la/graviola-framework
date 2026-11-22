import {
  hasCapability,
  type BaseStore,
  type FacetFilter,
  type FacetStats,
  type SchemaRegistry,
  type SearchDocumentsSort,
  type StoreListQuery,
} from "@graviola/store-core";
import type { JsonLdEntity } from "../hit-to-jsonld";
import { isFulltextSearchStore } from "../initFulltextSearchStore";
import { isFulltextType } from "../routing/build-routing-policy";

export type AdaptiveStoreSearchParams<
  R extends SchemaRegistry = SchemaRegistry,
> = {
  typeName: keyof R & string;
  query: string;
  page: number;
  pageSize: number;
  filters?: FacetFilter[];
  facets?: string[];
  sort?: SearchDocumentsSort[];
  hydrate?: boolean;
  fields?: string[];
  /** Case-insensitive search on stores that honor `insensitive` (default: true). */
  insensitive?: boolean;
  /**
   * When true (default), invoke `store.count` on non-FTS stores when a page is
   * not exhaustive so paged headers can display accurate total hits.
   */
  includeCount?: boolean;
};

export type StoreSearchPageSource =
  | "documentSearches"
  | "lists"
  | "searches"
  | "filters";

export type StoreSearchPageResult<T extends JsonLdEntity = JsonLdEntity> = {
  documents: T[];
  estimatedTotalHits?: number;
  /** True when page 0 contains every matching document (item count <= pageSize). */
  isExhaustive: boolean;
  /** True when more pages exist beyond the current page. */
  hasMore: boolean;
  processingTimeMs?: number;
  query: string;
  source: StoreSearchPageSource;
  facetDistribution?: Record<string, Record<string, number>>;
  facetStats?: Record<string, FacetStats>;
};

function canUseDocumentSearches<R extends SchemaRegistry>(
  store: BaseStore<R>,
  typeName: string,
): boolean {
  if (!hasCapability(store, "documentSearches")) return false;
  if (isFulltextSearchStore(store)) {
    return isFulltextType(store.routing, typeName);
  }
  return true;
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

async function tryCount<R extends SchemaRegistry>(
  store: BaseStore<R>,
  typeName: keyof R & string,
  search: string,
  insensitive: boolean | undefined,
): Promise<number | undefined> {
  if (!hasCapability(store, "counts")) return undefined;
  try {
    return await store.count(typeName, {
      search: search.length > 0 ? search : undefined,
      insensitive,
    });
  } catch {
    return undefined;
  }
}

/**
 * Execute one page of a text search against any capability-composed `BaseStore`:
 * - Prefers `documentSearches` (full-text engine) when available for `typeName`.
 * - Falls back to `lists` (`store.list` with `search` + `pagination`), using a
 *   `pageSize + 1` lookahead sentinel on page 0 to detect exhaustiveness exactly.
 * - Falls back to `searches` (`searchByLabel`) or `filters` (`filterMany`) for
 *   minimal stores that do not implement `lists`.
 */
export async function executeStoreSearchPage<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
>(
  store: BaseStore<R>,
  params: AdaptiveStoreSearchParams<R>,
): Promise<StoreSearchPageResult<T>> {
  const {
    typeName,
    query,
    page,
    pageSize,
    filters,
    facets,
    sort,
    hydrate = false,
    fields,
    insensitive,
    includeCount = true,
  } = params;

  const trimmedQuery = query.trim();
  const safePage = Math.max(0, page);
  const safePageSize = Math.max(1, pageSize);
  const offset = safePage * safePageSize;

  // 1. Dedicated full-text DocumentSearches capability
  if (
    canUseDocumentSearches(store, typeName) &&
    hasCapability(store, "documentSearches")
  ) {
    const result = await store.searchDocuments<T>(typeName, query, {
      limit: safePageSize,
      offset,
      filters,
      facets,
      sort,
      hydrate,
      fields,
    });

    const docs = result.documents;
    const total = result.estimatedTotalHits;
    const isExhaustive =
      safePage === 0 &&
      (docs.length < safePageSize || (total != null && total <= docs.length));
    const hasMore =
      total != null
        ? offset + docs.length < total
        : docs.length >= safePageSize;

    return {
      documents: docs,
      estimatedTotalHits: isExhaustive ? docs.length : total,
      isExhaustive,
      hasMore,
      processingTimeMs: result.processingTimeMs,
      query: result.query ?? query,
      source: "documentSearches",
      facetDistribution: result.facetDistribution,
      facetStats: result.facetStats,
    };
  }

  // 2. Structured Lists capability (SparqlStore, PrismaStore, RESTClientStore, non-FTS types)
  if (hasCapability(store, "lists")) {
    const started = nowMs();
    const sorting = sort?.length
      ? sort.map((entry) => ({ id: entry.field, desc: entry.desc }))
      : undefined;

    if (safePage === 0) {
      const lookaheadLimit = safePageSize + 1;
      const listQuery: StoreListQuery = {
        pagination: { pageIndex: 0, pageSize: lookaheadLimit },
        ...(trimmedQuery.length > 0 ? { search: trimmedQuery } : {}),
        ...(insensitive !== undefined ? { insensitive } : {}),
        ...(sorting ? { sorting } : {}),
      };
      const fetched = (await store.list(
        typeName,
        lookaheadLimit,
        listQuery,
      )) as T[];
      const elapsed = Math.round(nowMs() - started);

      if (fetched.length <= safePageSize) {
        return {
          documents: fetched,
          estimatedTotalHits: fetched.length,
          isExhaustive: true,
          hasMore: false,
          processingTimeMs: elapsed,
          query,
          source: "lists",
        };
      }

      const documents = fetched.slice(0, safePageSize);
      const count = includeCount
        ? await tryCount(store, typeName, trimmedQuery, insensitive)
        : undefined;
      const estimatedTotalHits =
        count != null && count >= fetched.length ? count : fetched.length;

      return {
        documents,
        estimatedTotalHits,
        isExhaustive: false,
        hasMore: true,
        processingTimeMs: elapsed,
        query,
        source: "lists",
      };
    }

    const listQuery: StoreListQuery = {
      pagination: { pageIndex: safePage, pageSize: safePageSize },
      ...(trimmedQuery.length > 0 ? { search: trimmedQuery } : {}),
      ...(insensitive !== undefined ? { insensitive } : {}),
      ...(sorting ? { sorting } : {}),
    };
    const fetched = (await store.list(
      typeName,
      safePageSize,
      listQuery,
    )) as T[];
    const elapsed = Math.round(nowMs() - started);
    const count = includeCount
      ? await tryCount(store, typeName, trimmedQuery, insensitive)
      : undefined;
    const hasMore =
      count != null
        ? offset + fetched.length < count
        : fetched.length >= safePageSize;
    const estimatedTotalHits =
      count != null
        ? Math.max(count, offset + fetched.length)
        : hasMore
          ? offset + fetched.length + 1
          : offset + fetched.length;

    return {
      documents: fetched,
      estimatedTotalHits,
      isExhaustive: false,
      hasMore,
      processingTimeMs: elapsed,
      query,
      source: "lists",
    };
  }

  // 3. Fallback: Searches (when query is non-empty) or Filters
  const fetchLimit = offset + safePageSize + 1;
  const started = nowMs();

  if (trimmedQuery.length > 0 && hasCapability(store, "searches")) {
    const all = (await store.searchByLabel(
      typeName,
      trimmedQuery,
      fetchLimit,
    )) as T[];
    const elapsed = Math.round(nowMs() - started);
    const hasMore = all.length > offset + safePageSize;
    const documents = all.slice(offset, offset + safePageSize);
    const isExhaustive = safePage === 0 && !hasMore;

    return {
      documents,
      estimatedTotalHits: hasMore ? offset + safePageSize + 1 : all.length,
      isExhaustive,
      hasMore,
      processingTimeMs: elapsed,
      query,
      source: "searches",
    };
  }

  if (hasCapability(store, "filters")) {
    const all = (await store.filterMany(typeName, {
      searchString: trimmedQuery.length > 0 ? trimmedQuery : undefined,
      limit: fetchLimit,
    })) as T[];
    const elapsed = Math.round(nowMs() - started);
    const hasMore = all.length > offset + safePageSize;
    const documents = all.slice(offset, offset + safePageSize);
    const isExhaustive = safePage === 0 && !hasMore;

    return {
      documents,
      estimatedTotalHits: hasMore ? offset + safePageSize + 1 : all.length,
      isExhaustive,
      hasMore,
      processingTimeMs: elapsed,
      query,
      source: "filters",
    };
  }

  throw new Error(
    `Store "${String(store.storeId)}" does not advertise documentSearches, lists, searches, or filters`,
  );
}
