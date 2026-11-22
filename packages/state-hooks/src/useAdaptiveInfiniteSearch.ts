import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import type { PrimaryFieldDeclaration } from "@graviola/edb-core-types";
import {
  buildAdaptiveSearchScopeKey,
  executeStoreSearchPage,
  filterEntitiesByPrimaryFields,
  promoteExhaustiveSnapshot,
  resolveAdaptiveSearchPlan,
  type ExhaustiveSearchSnapshot,
  type JsonLdEntity,
  type LocalPrimaryFieldMatcher,
  type StoreSearchPageResult,
} from "@graviola/fulltext-search-core";
import type {
  BaseStore,
  EntityChangeEvent,
  FacetFilter,
  SchemaRegistry,
  SearchDocumentsSort,
} from "@graviola/store-core";
import type { AdaptiveInfiniteSearchController } from "./resultListController";

export type UseAdaptiveInfiniteSearchParams<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
> = {
  store: BaseStore<R> | null | undefined;
  typeName: keyof R & string;
  /** Page size per fetch. Default: `25`. */
  pageSize?: number;
  /** Controlled search string. Omit for internal state. */
  search?: string;
  /** Initial search string when uncontrolled. Default: `""`. */
  defaultSearch?: string;
  /** Called whenever the search string changes. */
  onSearchChange?: (query: string) => void;
  /** Debounce delay (ms) applied only when issuing store queries. Default: `250`. */
  debounceMs?: number;
  primaryFields?: PrimaryFieldDeclaration;
  filters?: FacetFilter[];
  facets?: string[];
  sort?: SearchDocumentsSort[];
  hydrate?: boolean;
  fields?: string[];
  caseSensitive?: boolean;
  foldDiacritics?: boolean;
  rankLocalMatches?: boolean;
  includeCount?: boolean;
  customMatcher?: LocalPrimaryFieldMatcher<T>;
  enabled?: boolean;
  queryKeyPrefix?: string;
};

/**
 * Adaptive infinite-scroll search hook.
 *
 * Streams pages from the store while results exceed `pageSize`, and switches to
 * 0ms local primary-field filtering as soon as either page 0 fits within
 * `pageSize` or the user scrolls through all available pages (`!hasMore`).
 */
export function useAdaptiveInfiniteSearch<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
>(
  params: UseAdaptiveInfiniteSearchParams<R, T>,
): AdaptiveInfiniteSearchController<T> {
  const {
    store,
    typeName,
    pageSize = 25,
    search: controlledSearch,
    defaultSearch = "",
    onSearchChange,
    debounceMs = 250,
    primaryFields,
    filters,
    facets,
    sort,
    hydrate = false,
    fields,
    caseSensitive = false,
    foldDiacritics = true,
    rankLocalMatches = true,
    includeCount = true,
    customMatcher,
    enabled = true,
    queryKeyPrefix = "adaptive-infinite-search",
  } = params;

  const queryClient = useQueryClient();

  const [internalSearch, setInternalSearch] = useState(defaultSearch);
  const liveSearch =
    controlledSearch !== undefined ? controlledSearch : internalSearch;

  const setSearch = useCallback(
    (nextQuery: string) => {
      if (controlledSearch === undefined) {
        setInternalSearch(nextQuery);
      }
      onSearchChange?.(nextQuery);
    },
    [controlledSearch, onSearchChange],
  );

  const scopeKey = useMemo(
    () =>
      buildAdaptiveSearchScopeKey({
        storeId: store ? String(store.storeId) : "",
        typeName,
        filters,
        facets,
        sort,
        hydrate,
        fields,
        insensitive: !caseSensitive,
      }),
    [store, typeName, filters, facets, sort, hydrate, fields, caseSensitive],
  );

  const [snapshot, setSnapshot] = useState<ExhaustiveSearchSnapshot<T> | null>(
    null,
  );

  const prevScopeRef = useRef(scopeKey);
  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      setSnapshot(null);
    }
  }, [scopeKey]);

  useEffect(() => {
    if (!store?.subscribe) return;
    const targetTypeIri = store.typeNameToTypeIRI(typeName);
    return store.subscribe((event: EntityChangeEvent<R>) => {
      if (
        event.typeName === typeName ||
        (event.typeIRI && event.typeIRI === targetTypeIri)
      ) {
        setSnapshot(null);
        void queryClient.invalidateQueries({
          queryKey: [queryKeyPrefix, scopeKey],
        });
      }
    });
  }, [store, typeName, scopeKey, queryClient, queryKeyPrefix]);

  const plan = useMemo(
    () =>
      resolveAdaptiveSearchPlan({
        query: liveSearch,
        scopeKey,
        snapshot,
        caseSensitive,
        foldDiacritics,
      }),
    [liveSearch, scopeKey, snapshot, caseSensitive, foldDiacritics],
  );

  const [debouncedQuery, setDebouncedQuery] = useState(liveSearch);

  useEffect(() => {
    if (plan.mode === "local") return;
    if (debouncedQuery === liveSearch) return;
    if (debounceMs <= 0) {
      setDebouncedQuery(liveSearch);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(liveSearch);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [liveSearch, plan.mode, debounceMs, debouncedQuery]);

  const shouldFetchStore =
    enabled &&
    Boolean(store) &&
    plan.mode === "store" &&
    debouncedQuery === liveSearch;

  const infiniteQuery = useInfiniteQuery({
    queryKey: [queryKeyPrefix, scopeKey, { query: debouncedQuery, pageSize }],
    queryFn: ({ pageParam }) =>
      executeStoreSearchPage<R, T>(store!, {
        typeName,
        query: debouncedQuery,
        page: pageParam,
        pageSize,
        filters,
        facets,
        sort,
        hydrate,
        fields,
        insensitive: !caseSensitive,
        includeCount,
      }),
    initialPageParam: 0,
    getNextPageParam: (
      lastPage: StoreSearchPageResult<T>,
      _allPages: StoreSearchPageResult<T>[],
      lastPageParam: number,
    ) => {
      if (!lastPage.hasMore) return undefined;
      return lastPageParam + 1;
    },
    enabled: shouldFetchStore,
  });

  // Promote to exhaustive snapshot when page 0 fits or all pages have loaded
  useEffect(() => {
    if (
      plan.mode !== "store" ||
      !infiniteQuery.data ||
      infiniteQuery.isFetchingNextPage ||
      debouncedQuery !== liveSearch
    ) {
      return;
    }

    const pages = infiniteQuery.data.pages;
    if (pages.length === 0) return;

    const lastPage = pages[pages.length - 1]!;
    if (lastPage.isExhaustive || !lastPage.hasMore) {
      const allDocs = pages.flatMap((p) => p.documents);
      setSnapshot(
        promoteExhaustiveSnapshot({
          query: debouncedQuery,
          scopeKey,
          documents: allDocs,
          processingTimeMs: lastPage.processingTimeMs,
          facetDistribution: pages[0]?.facetDistribution,
          facetStats: pages[0]?.facetStats,
          caseSensitive,
          foldDiacritics,
        }),
      );
    } else if (pages.length === 1) {
      setSnapshot(null);
    }
  }, [
    infiniteQuery.data,
    infiniteQuery.dataUpdatedAt,
    infiniteQuery.isFetchingNextPage,
    debouncedQuery,
    liveSearch,
    scopeKey,
    plan.mode,
    caseSensitive,
    foldDiacritics,
  ]);

  const localMatchedDocuments = useMemo(() => {
    if (plan.mode !== "local") return null;
    return filterEntitiesByPrimaryFields(plan.snapshot.documents, liveSearch, {
      typeName,
      primaryFields,
      typeIRItoTypeName: store?.typeIRItoTypeName,
      anchorQuery: plan.snapshot.rawAnchorQuery,
      caseSensitive,
      foldDiacritics,
      rank: rankLocalMatches,
      customMatcher,
    });
  }, [
    plan,
    liveSearch,
    typeName,
    primaryFields,
    store,
    caseSensitive,
    foldDiacritics,
    rankLocalMatches,
    customMatcher,
  ]);

  return useMemo((): AdaptiveInfiniteSearchController<T> => {
    if (plan.mode === "local" && localMatchedDocuments !== null) {
      return {
        documents: localMatchedDocuments,
        totalHits: localMatchedDocuments.length,
        loadedCount: localMatchedDocuments.length,
        query: liveSearch,
        processingTimeMs: 0,
        isFetching: false,
        isFetchingNextPage: false,
        hasNextPage: false,
        fetchNextPage: () => {},
        error: null,
        hasData: true,
        isError: false,
        search: liveSearch,
        setSearch,
        searchMode: "local",
        isExhaustive: true,
        anchorQuery: plan.snapshot.rawAnchorQuery,
      };
    }

    const pages = infiniteQuery.data?.pages ?? [];
    const documents = pages.flatMap((p) => p.documents);
    const loadedCount = documents.length;
    const lastPage = pages.length > 0 ? pages[pages.length - 1] : undefined;
    const totalHits = pages[0]?.estimatedTotalHits ?? loadedCount;
    const isPendingDebounce =
      enabled &&
      Boolean(store) &&
      plan.mode === "store" &&
      debouncedQuery !== liveSearch;

    return {
      documents,
      totalHits,
      loadedCount,
      query: lastPage?.query ?? liveSearch,
      processingTimeMs: lastPage?.processingTimeMs,
      isFetching: infiniteQuery.isFetching || isPendingDebounce,
      isFetchingNextPage: infiniteQuery.isFetchingNextPage,
      hasNextPage: Boolean(infiniteQuery.hasNextPage),
      fetchNextPage: () => {
        if (infiniteQuery.hasNextPage && !infiniteQuery.isFetching) {
          void infiniteQuery.fetchNextPage();
        }
      },
      error: (infiniteQuery.error as Error | null) ?? null,
      hasData: pages.length > 0,
      isError: infiniteQuery.isError,
      search: liveSearch,
      setSearch,
      searchMode: "store",
      isExhaustive: Boolean(lastPage && !lastPage.hasMore),
      anchorQuery: snapshot ? snapshot.rawAnchorQuery : null,
    };
  }, [
    plan,
    localMatchedDocuments,
    liveSearch,
    setSearch,
    infiniteQuery,
    enabled,
    store,
    debouncedQuery,
    snapshot,
  ]);
}
