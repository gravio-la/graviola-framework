import { useCallback } from "react";
import type { DetailViewConfig } from "@graviola/edb-detail-renderer-core";
import type {
  AdaptiveSearchControllerFields,
  JsonLdEntity,
  ResultListController,
} from "@graviola/edb-state-hooks";
import { Alert, Box, Stack } from "@mui/material";
import { ResultListHeader } from "./ResultListHeader";
import { SemanticListQuickFilter } from "./SemanticListQuickFilter";
import { SemanticListRow } from "./SemanticListRow";
import type { ListTypeMode } from "./listTypes";
import { entityIri, useDefaultOpenDetail } from "./useDefaultOpenDetail";

function isAdaptiveController<T extends JsonLdEntity>(
  controller: ResultListController<T>,
): controller is ResultListController<T> & AdaptiveSearchControllerFields {
  return (
    "search" in controller &&
    typeof (controller as Partial<AdaptiveSearchControllerFields>).search ===
      "string" &&
    "setSearch" in controller &&
    typeof (controller as Partial<AdaptiveSearchControllerFields>).setSearch ===
      "function"
  );
}

export type SemanticResultListProps<T extends JsonLdEntity = JsonLdEntity> = {
  controller: ResultListController<T>;
  typeMode: ListTypeMode;
  config?: Partial<DetailViewConfig>;
  onOpenDetail?: (doc: T) => void;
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

export function SemanticResultList<T extends JsonLdEntity = JsonLdEntity>({
  controller,
  typeMode,
  config,
  onOpenDetail: onOpenDetailProp,
  showHeader = true,
  emptyMessage = "No results. Try another query or filter.",
  search: searchProp,
  onSearchChange: onSearchChangeProp,
  showQuickFilter,
  searchPlaceholder,
}: SemanticResultListProps<T>) {
  const defaultOpenDetail = useDefaultOpenDetail(
    "edb-virtualized-components:SemanticResultList",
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

  const adaptive = isAdaptiveController(controller) ? controller : null;
  const resolvedSearch = searchProp ?? adaptive?.search;
  const resolvedOnSearchChange = onSearchChangeProp ?? adaptive?.setSearch;
  const canRenderQuickFilter =
    resolvedSearch !== undefined && resolvedOnSearchChange !== undefined;
  const shouldShowQuickFilter =
    showQuickFilter !== undefined ? showQuickFilter : canRenderQuickFilter;

  const { documents } = controller;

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
      {showHeader ? <ResultListHeader controller={controller} /> : null}
      {documents.length === 0 ? (
        <Alert severity="info">{emptyMessage}</Alert>
      ) : (
        <Stack component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
          {documents.map((doc) => (
            <Box key={entityIri(doc)} component="li">
              <SemanticListRow
                doc={doc}
                typeMode={typeMode}
                config={config}
                onOpenDetail={handleOpenDetail}
              />
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}
