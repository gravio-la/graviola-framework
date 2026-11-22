import { useCallback } from "react";
import type { DetailViewConfig } from "@graviola/edb-detail-renderer-core";
import type {
  AdaptiveSearchControllerFields,
  InfiniteResultListController,
  JsonLdEntity,
} from "@graviola/edb-state-hooks";
import { Alert, Box, CircularProgress } from "@mui/material";
import { Virtuoso } from "react-virtuoso";
import { InfiniteResultListHeader } from "./InfiniteResultListHeader";
import { SemanticListQuickFilter } from "./SemanticListQuickFilter";
import { SemanticListRow } from "./SemanticListRow";
import type { ListTypeMode } from "./listTypes";
import { useDefaultOpenDetail } from "./useDefaultOpenDetail";

function isAdaptiveInfiniteController<T extends JsonLdEntity>(
  controller: InfiniteResultListController<T>,
): controller is InfiniteResultListController<T> &
  AdaptiveSearchControllerFields {
  return (
    "search" in controller &&
    typeof (controller as Partial<AdaptiveSearchControllerFields>).search ===
      "string" &&
    "setSearch" in controller &&
    typeof (controller as Partial<AdaptiveSearchControllerFields>).setSearch ===
      "function"
  );
}

export type SemanticInfiniteListProps<T extends JsonLdEntity = JsonLdEntity> = {
  controller: InfiniteResultListController<T>;
  typeMode: ListTypeMode;
  config?: Partial<DetailViewConfig>;
  onOpenDetail?: (doc: T) => void;
  height?: string | number;
  showHeader?: boolean;
  emptyMessage?: string;
  /** Controlled quick-filter value (defaults to `controller.search` when adaptive). */
  search?: string;
  /** Quick-filter change callback (defaults to `controller.setSearch` when adaptive). */
  onSearchChange?: (query: string) => void;
  /**
   * Show the quick-filter input above the list. Defaults to `true` when either
   * `search` + `onSearchChange` are supplied or `controller` is an adaptive controller.
   */
  showQuickFilter?: boolean;
  searchPlaceholder?: string;
};

export function SemanticInfiniteList<T extends JsonLdEntity = JsonLdEntity>({
  controller,
  typeMode,
  config,
  onOpenDetail: onOpenDetailProp,
  height = "70vh",
  showHeader = true,
  emptyMessage = "No results. Try another query or filter.",
  search: searchProp,
  onSearchChange: onSearchChangeProp,
  showQuickFilter,
  searchPlaceholder,
}: SemanticInfiniteListProps<T>) {
  const defaultOpenDetail = useDefaultOpenDetail(
    "edb-virtualized-components:SemanticInfiniteList",
    typeMode,
  );
  const handleOpenDetail = useCallback(
    (doc: T) => {
      if (onOpenDetailProp) {
        onOpenDetailProp(doc);
      } else {
        defaultOpenDetail(doc);
      }
    },
    [onOpenDetailProp, defaultOpenDetail],
  );

  const adaptive = isAdaptiveInfiniteController(controller) ? controller : null;
  const resolvedSearch = searchProp ?? adaptive?.search;
  const resolvedOnSearchChange = onSearchChangeProp ?? adaptive?.setSearch;
  const canRenderQuickFilter =
    resolvedSearch !== undefined && resolvedOnSearchChange !== undefined;
  const shouldShowQuickFilter =
    showQuickFilter !== undefined ? showQuickFilter : canRenderQuickFilter;

  const { documents, hasNextPage, isFetching, fetchNextPage } = controller;

  const rowProps = {
    typeMode,
    config,
    onOpenDetail: handleOpenDetail,
  } as const;

  return (
    <Box>
      {shouldShowQuickFilter && canRenderQuickFilter ? (
        <SemanticListQuickFilter
          value={resolvedSearch}
          onChange={resolvedOnSearchChange}
          placeholder={searchPlaceholder}
          isFetching={controller.isFetching}
          searchMode={adaptive?.searchMode}
        />
      ) : null}
      {showHeader ? <InfiniteResultListHeader controller={controller} /> : null}
      {documents.length === 0 ? (
        <Alert severity="info">{emptyMessage}</Alert>
      ) : (
        <Virtuoso
          style={{ height }}
          data={documents}
          endReached={() => {
            if (hasNextPage && !isFetching) {
              fetchNextPage();
            }
          }}
          itemContent={(_index, doc) => (
            <SemanticListRow doc={doc} {...rowProps} />
          )}
          components={{
            Footer: () =>
              controller.isFetchingNextPage ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
                  <CircularProgress size={24} />
                </Box>
              ) : null,
          }}
        />
      )}
    </Box>
  );
}
