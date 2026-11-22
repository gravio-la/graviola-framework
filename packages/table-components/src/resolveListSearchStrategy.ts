import type { CrudDatastoreStore } from "@graviola/edb-state-hooks";
import { hasCapability } from "@graviola/store-core";

export type ListSearchStrategy =
  | "client"
  | "document-search"
  | "typed-list"
  | "filter-many";

export type ResolveListSearchStrategyInput = {
  dataStore: CrudDatastoreStore | null | undefined;
  search: string;
  loadAllAtOnce: boolean;
  manualPagination: boolean;
  rowShape: "sparql-select" | "jsonld";
};

/**
 * When the full result set is already in memory, filter locally.
 * Otherwise route list quick-search through store capabilities (FTS → typed list → filterMany).
 */
export function resolveListSearchStrategy(
  input: ResolveListSearchStrategyInput,
): ListSearchStrategy {
  const q = input.search.trim();
  if (!q) {
    return "client";
  }
  if (input.loadAllAtOnce || !input.manualPagination) {
    return "client";
  }
  const store = input.dataStore;
  if (!store) {
    return "client";
  }
  const storeAny = store as CrudDatastoreStore & {
    searchDocuments?: (
      typeName: string,
      text: string,
      options?: { limit?: number; offset?: number },
    ) => Promise<{ documents?: unknown[]; estimatedTotalHits?: number }>;
  };
  if (
    hasCapability(store, "documentSearches") &&
    typeof storeAny.searchDocuments === "function"
  ) {
    return "document-search";
  }
  if (hasCapability(store, "searches") && hasCapability(store, "filters")) {
    return "typed-list";
  }
  if (input.rowShape === "jsonld" && hasCapability(store, "filters")) {
    return "filter-many";
  }
  if (hasCapability(store, "lists")) {
    return "typed-list";
  }
  return "client";
}
