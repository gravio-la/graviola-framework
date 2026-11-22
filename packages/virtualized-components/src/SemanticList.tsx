import { useMemo } from "react";
import type { DetailViewConfig } from "@graviola/edb-detail-renderer-core";
import {
  useAdbContext,
  useAdaptiveInfiniteSearch,
  useAdaptiveListSearch,
  useDataStore,
  type FacetFilter,
  type JsonLdEntity,
  type LocalPrimaryFieldMatcher,
  type SearchDocumentsSort,
} from "@graviola/edb-state-hooks";
import { Alert, Box, CircularProgress } from "@mui/material";
import { SemanticInfiniteList } from "./SemanticInfiniteList";
import { SemanticResultList } from "./SemanticResultList";
import type { ListTypeMode } from "./listTypes";

export type SemanticListProps<T extends JsonLdEntity = JsonLdEntity> = {
  typeName: string;
  /** `"paged"` (default) renders page controls; `"infinite"` uses virtualized scrolling. */
  mode?: "paged" | "infinite";
  pageSize?: number;
  enableQuickFilter?: boolean;
  search?: string;
  defaultSearch?: string;
  onSearchChange?: (query: string) => void;
  searchPlaceholder?: string;
  debounceMs?: number;
  hydrate?: boolean;
  filters?: FacetFilter[];
  facets?: string[];
  sort?: SearchDocumentsSort[];
  caseSensitive?: boolean;
  foldDiacritics?: boolean;
  rankLocalMatches?: boolean;
  customMatcher?: LocalPrimaryFieldMatcher<T>;
  config?: Partial<DetailViewConfig>;
  onOpenDetail?: (doc: T) => void;
  height?: string | number;
  showHeader?: boolean;
  emptyMessage?: string;
};

type InnerSemanticListProps<T extends JsonLdEntity> = Omit<
  SemanticListProps<T>,
  "mode"
> & {
  typeMode: ListTypeMode;
};

function PagedSemanticList<T extends JsonLdEntity>({
  typeName,
  typeMode,
  pageSize = 25,
  enableQuickFilter = true,
  search,
  defaultSearch,
  onSearchChange,
  searchPlaceholder,
  debounceMs = 250,
  hydrate,
  filters,
  facets,
  sort,
  caseSensitive,
  foldDiacritics,
  rankLocalMatches,
  customMatcher,
  config,
  onOpenDetail,
  showHeader = true,
  emptyMessage,
}: InnerSemanticListProps<T>) {
  const { dataStore, ready } = useDataStore();
  const {
    queryBuildOptions: { primaryFields },
  } = useAdbContext();

  const controller = useAdaptiveListSearch<Record<string, unknown>, T>({
    store: dataStore,
    typeName,
    pageSize,
    search,
    defaultSearch,
    onSearchChange,
    debounceMs,
    primaryFields,
    filters,
    facets,
    sort,
    hydrate,
    caseSensitive,
    foldDiacritics,
    rankLocalMatches,
    customMatcher,
    enabled: ready && Boolean(dataStore),
  });

  if (!ready || (!controller.hasData && controller.isFetching)) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (controller.isError && controller.error) {
    return <Alert severity="error">{controller.error.message}</Alert>;
  }

  return (
    <SemanticResultList
      controller={controller}
      typeMode={typeMode}
      config={config}
      onOpenDetail={onOpenDetail}
      showHeader={showHeader}
      emptyMessage={emptyMessage}
      showQuickFilter={enableQuickFilter}
      searchPlaceholder={searchPlaceholder}
    />
  );
}

function InfiniteSemanticList<T extends JsonLdEntity>({
  typeName,
  typeMode,
  pageSize = 25,
  enableQuickFilter = true,
  search,
  defaultSearch,
  onSearchChange,
  searchPlaceholder,
  debounceMs = 250,
  hydrate,
  filters,
  facets,
  sort,
  caseSensitive,
  foldDiacritics,
  rankLocalMatches,
  customMatcher,
  config,
  onOpenDetail,
  height,
  showHeader = true,
  emptyMessage,
}: InnerSemanticListProps<T>) {
  const { dataStore, ready } = useDataStore();
  const {
    queryBuildOptions: { primaryFields },
  } = useAdbContext();

  const controller = useAdaptiveInfiniteSearch<Record<string, unknown>, T>({
    store: dataStore,
    typeName,
    pageSize,
    search,
    defaultSearch,
    onSearchChange,
    debounceMs,
    primaryFields,
    filters,
    facets,
    sort,
    hydrate,
    caseSensitive,
    foldDiacritics,
    rankLocalMatches,
    customMatcher,
    enabled: ready && Boolean(dataStore),
  });

  if (!ready || (!controller.hasData && controller.isFetching)) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (controller.isError && controller.error) {
    return <Alert severity="error">{controller.error.message}</Alert>;
  }

  return (
    <SemanticInfiniteList
      controller={controller}
      typeMode={typeMode}
      config={config}
      onOpenDetail={onOpenDetail}
      height={height}
      showHeader={showHeader}
      emptyMessage={emptyMessage}
      showQuickFilter={enableQuickFilter}
      searchPlaceholder={searchPlaceholder}
    />
  );
}

/**
 * Schema-driven semantic list view with adaptive store-to-local quick filtering.
 *
 * Counterpart to `SemanticTable`: reads the configured store from `useDataStore()`
 * and `primaryFields` / `typeNameToTypeIRI` from `useAdbContext()`.
 */
export function SemanticList<T extends JsonLdEntity = JsonLdEntity>({
  typeName,
  mode = "paged",
  ...rest
}: SemanticListProps<T>) {
  const { typeNameToTypeIRI } = useAdbContext();
  const typeIRI = useMemo(
    () => typeNameToTypeIRI(typeName),
    [typeName, typeNameToTypeIRI],
  );
  const typeMode = useMemo<ListTypeMode>(
    () => ({ kind: "known", typeName, typeIRI }),
    [typeName, typeIRI],
  );

  if (mode === "infinite") {
    return (
      <InfiniteSemanticList<T>
        typeName={typeName}
        typeMode={typeMode}
        {...rest}
      />
    );
  }

  return (
    <PagedSemanticList<T> typeName={typeName} typeMode={typeMode} {...rest} />
  );
}
