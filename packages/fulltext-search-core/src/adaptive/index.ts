export {
  normalizeSearchText,
  tokenizeSearchText,
  isQueryRefinementOf,
  type SearchNormalizationOptions,
} from "./queryRefinement";

export {
  extractPrimarySearchFields,
  filterEntitiesByPrimaryFields,
  type PrimaryFieldTextValues,
  type LocalPrimaryFieldMatcher,
  type LocalPrimaryFieldFilterOptions,
} from "./localPrimaryFieldFilter";

export {
  executeStoreSearchPage,
  type AdaptiveStoreSearchParams,
  type StoreSearchPageSource,
  type StoreSearchPageResult,
} from "./executeStoreSearchPage";

export {
  buildAdaptiveSearchScopeKey,
  resolveAdaptiveSearchPlan,
  updateExhaustiveSnapshot,
  promoteExhaustiveSnapshot,
  createAdaptiveSearchSession,
  type AdaptiveSearchMode,
  type ExhaustiveSearchSnapshot,
  type AdaptiveSearchPlan,
  type AdaptiveSearchScopeInput,
  type AdaptiveSearchSessionOptions,
  type AdaptiveSearchSessionQuery,
  type AdaptiveSearchSessionResult,
  type AdaptiveSearchSession,
} from "./adaptiveSearchController";
