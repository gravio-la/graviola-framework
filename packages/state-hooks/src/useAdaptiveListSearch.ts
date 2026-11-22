import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PrimaryFieldDeclaration } from "@graviola/edb-core-types";
import {
  buildAdaptiveSearchScopeKey,
  executeStoreSearchPage,
  filterEntitiesByPrimaryFields,
  resolveAdaptiveSearchPlan,
  updateExhaustiveSnapshot,
  type ExhaustiveSearchSnapshot,
  type JsonLdEntity,
  type LocalPrimaryFieldMatcher,
} from "@graviola/fulltext-search-core";
import type {
  BaseStore,
  EntityChangeEvent,
  FacetFilter,
  SchemaRegistry,
  SearchDocumentsSort,
} from "@graviola/store-core";
import {
  buildResultListController,
  type AdaptivePagedSearchController,
} from "./resultListController";

export type UseAdaptiveListSearchParams<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
> = {
  store: BaseStore<R> | null | undefined;
  typeName: keyof R & string;
  /** Page size (also the threshold for switching to local mode when page 0 fits). Default: `25`. */
  pageSize?: number;
  /** Controlled search string. Omit for internal state. */
  search?: string;
  /** Initial search string when uncontrolled. Default: `""`. */
  defaultSearch?: string;
  /** Called whenever the search string changes. */
  onSearchChange?: (query: string) => void;
  /** Controlled 0-based page index. Omit for internal state. */
  page?: number;
  /** Called whenever the page index changes. */
  onPageChange?: (page: number) => void;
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
 * Adaptive paged list search hook.
 *
 * Queries the store via its advertised capability (`documentSearches`, `lists`,
 * `searches`, or `filters`) while results exceed `pageSize`. As soon as page 0
 * returns all matching entities (`<= pageSize`), caches an exhaustive snapshot
 * and filters refinements locally on `primaryFields` (`label` and `description`)
 * with 0ms latency and zero network requests. Automatically falls back to the
 * store when the search string broadens or no longer overlaps the anchor query,
 * or when a store mutation event invalidates the snapshot.
 */
export function useAdaptiveListSearch<
  R extends SchemaRegistry = SchemaRegistry,
  T extends JsonLdEntity = JsonLdEntity,
>(params: UseAdaptiveListSearchParams<R, T>): AdaptivePagedSearchController<T> {
  const {
    store,
    typeName,
    pageSize = 25,
    search: controlledSearch,
    defaultSearch = "",
    onSearchChange,
    page: controlledPage,
    onPageChange,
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
    queryKeyPrefix = "adaptive-list-search",
  } = params;

  const queryClient = useQueryClient();

  const [internalSearch, setInternalSearch] = useState(defaultSearch);
  const liveSearch =
    controlledSearch !== undefined ? controlledSearch : internalSearch;

  const [internalPage, setInternalPage] = useState(0);
  const page = controlledPage !== undefined ? controlledPage : internalPage;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      if (controlledPage === undefined) {
        setInternalPage(nextPage);
      }
      onPageChange?.(nextPage);
    },
    [controlledPage, onPageChange],
  );

  const setSearch = useCallback(
    (nextQuery: string) => {
      if (controlledSearch === undefined) {
        setInternalSearch(nextQuery);
      }
      onSearchChange?.(nextQuery);
      handlePageChange(0);
    },
    [controlledSearch, onSearchChange, handlePageChange],
  );

  // Reset page to 0 when controlled search prop changes externally
  const prevSearchRef = useRef(liveSearch);
  useEffect(() => {
    if (prevSearchRef.current !== liveSearch) {
      prevSearchRef.current = liveSearch;
      if (page !== 0) {
        handlePageChange(0);
      }
    }
  }, [liveSearch, page, handlePageChange]);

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

  // Clear snapshot when scope changes
  const prevScopeRef = useRef(scopeKey);
  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      setSnapshot(null);
    }
  }, [scopeKey]);

  // Invalidate snapshot and cached store pages on entity mutations for typeName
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

  const storeQuery = useQuery({
    queryKey: [
      queryKeyPrefix,
      scopeKey,
      { query: debouncedQuery, page, pageSize },
    ],
    queryFn: () =>
      executeStoreSearchPage<R, T>(store!, {
        typeName,
        query: debouncedQuery,
        page,
        pageSize,
        filters,
        facets,
        sort,
        hydrate,
        fields,
        insensitive: !caseSensitive,
        includeCount,
      }),
    enabled: shouldFetchStore,
    placeholderData: (prev) => prev,
  });

  // Update exhaustive snapshot when a fresh (non-placeholder) page 0 arrives
  useEffect(() => {
    if (
      plan.mode !== "store" ||
      !storeQuery.data ||
      storeQuery.isPlaceholderData ||
      debouncedQuery !== liveSearch
    ) {
      return;
    }
    if (page !== 0) return;

    const next = updateExhaustiveSnapshot(snapshot, {
      query: debouncedQuery,
      page,
      scopeKey,
      result: storeQuery.data,
      caseSensitive,
      foldDiacritics,
    });
    setSnapshot(next);
    // Intentionally omit `snapshot` from deps to avoid re-running on state update
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    storeQuery.data,
    storeQuery.dataUpdatedAt,
    storeQuery.isPlaceholderData,
    debouncedQuery,
    liveSearch,
    page,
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

  return useMemo((): AdaptivePagedSearchController<T> => {
    if (plan.mode === "local" && localMatchedDocuments !== null) {
      const start = page * pageSize;
      const pageDocs = localMatchedDocuments.slice(start, start + pageSize);
      const controller = buildResultListController({
        documents: pageDocs,
        estimatedTotalHits: localMatchedDocuments.length,
        processingTimeMs: 0,
        query: liveSearch,
        page,
        limit: pageSize,
        isFetching: false,
        onPageChange: handlePageChange,
      });

      return {
        ...controller,
        hasData: true,
        isError: false,
        error: null,
        facetDistribution: plan.snapshot.facetDistribution,
        facetStats: plan.snapshot.facetStats,
        search: liveSearch,
        setSearch,
        searchMode: "local",
        isExhaustive: true,
        anchorQuery: plan.snapshot.rawAnchorQuery,
      };
    }

    const isPendingDebounce =
      enabled &&
      Boolean(store) &&
      plan.mode === "store" &&
      debouncedQuery !== liveSearch;

    const controller = buildResultListController({
      documents: storeQuery.data?.documents ?? [],
      estimatedTotalHits: storeQuery.data?.estimatedTotalHits,
      processingTimeMs: storeQuery.data?.processingTimeMs,
      query: storeQuery.data?.query ?? liveSearch,
      page,
      limit: pageSize,
      isFetching: storeQuery.isFetching || isPendingDebounce,
      onPageChange: handlePageChange,
    });

    return {
      ...controller,
      hasData: Boolean(storeQuery.data),
      isError: storeQuery.isError,
      error: (storeQuery.error as Error | null) ?? null,
      facetDistribution: storeQuery.data?.facetDistribution,
      facetStats: storeQuery.data?.facetStats,
      search: liveSearch,
      setSearch,
      searchMode: "store",
      isExhaustive: Boolean(storeQuery.data?.isExhaustive),
      anchorQuery: snapshot ? snapshot.rawAnchorQuery : null,
    };
  }, [
    plan,
    localMatchedDocuments,
    page,
    pageSize,
    liveSearch,
    handlePageChange,
    setSearch,
    enabled,
    store,
    debouncedQuery,
    storeQuery.data,
    storeQuery.isFetching,
    storeQuery.isError,
    storeQuery.error,
    snapshot,
  ]);
}
