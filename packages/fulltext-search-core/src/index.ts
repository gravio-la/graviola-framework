export type {
  IndexSettings,
  IndexStats,
  IndexDocument,
  FacetFilter,
  FacetFilterEquality,
  FacetFilterRange,
  TextIndexQuery,
  TextIndexHit,
  TextIndexResult,
  FullTextSearchAdapter,
} from "./engine";

export {
  isFacetFilterRange,
  isFacetFilterIn,
  FullTextEngineError,
  IndexSchemaMismatchError,
  FULLTEXT_SCHEMA_MISMATCH_CODES,
} from "./engine";
export type {
  FacetFilterIn,
  FacetStats,
  FacetSearchValuesQuery,
} from "./engine";

export {
  facetDistributionToResult,
  facetResultFromSearch,
  remapFacetDistribution,
  remapFacetStats,
  resolveFacetIndexFields,
  rewriteFiltersForIndex,
} from "./facet-helpers";

export { INDEX_DOC_IRI, INDEX_DOC_TYPE } from "./constants";

export {
  encodeIriToDocId,
  decodeDocIdToIri,
  defaultIndexUid,
  defaultIndexIdCodec,
  createPathSuffixIdCodec,
  pathSuffixFromIri,
  type IndexIdCodec,
} from "./id-mapping";

export {
  buildRoutingPolicy,
  getTypeRouting,
  isFulltextType,
  isFulltextProperty,
  isFacetProperty,
  resolveIndexField,
  propertyNameFromScope,
  typeFromScope,
  type RoutingPolicy,
  type TypeRouting,
  type FacetFieldSpec,
  type BuildRoutingPolicyOptions,
} from "./routing/build-routing-policy";

export {
  hitToJsonLd,
  mergeHydratedStub,
  type JsonLdEntity,
} from "./hit-to-jsonld";

export {
  projectEntityToIndexDoc,
  indexedPropertyNames,
} from "./project-entity";

export {
  prepareFulltextIndexes,
  settingsForType,
  type PrepareFulltextIndexesOptions,
  type PrepareFulltextIndexesResult,
  type TypeIndexSummary,
} from "./prepare/prepareFulltextIndexes";

export {
  diffIndexSettings,
  hasAnyDrift,
  type IndexSettingsDrift,
} from "./lifecycle/indexSettingsDiff";

export {
  diffFulltextIndexes,
  describeFulltextIndexes,
  pushFulltextIndexes,
  clearFulltextIndexes,
  resetFulltextIndexes,
  populateFromStore,
  reindexFromStore,
  type LifecycleBaseOptions,
  type TypeIndexDiff,
  type DiffFulltextIndexesResult,
  type DescribeFulltextIndexesResult,
  type PopulateFromStoreOptions,
  type PopulateFromStoreResult,
  type ReindexFromStoreOptions,
  type ReindexFromStoreResult,
} from "./lifecycle/lifecycle";

export {
  createCalcEnrichEntityForIndex,
  createCalcEnrichEntitiesForIndex,
  type CalcEnrichStore,
} from "./enrich/createCalcEnrichEntityForIndex";

export {
  subscribeFulltextIndexSync,
  type FulltextIndexSyncHandle,
  type FulltextIndexSyncSource,
  type SubscribeFulltextIndexSyncOptions,
} from "./sync/subscribeFulltextIndexSync";

export {
  initFulltextSearchStore,
  isFulltextSearchStore,
  type FulltextSearchStore,
  type FulltextSearchStoreConfig,
  type PrimaryStore,
  type SearchDocumentsOptions,
  type SearchDocumentsResult,
} from "./initFulltextSearchStore";

export { createInMemoryTextIndexAdapter } from "./testing/in-memory-adapter";
export type { InMemoryTextIndexAdapterOptions } from "./testing/in-memory-adapter";
export {
  createLiveSettingsCache,
  liveSettingsFromIndexSettings,
  type LiveSettings,
  type LiveSettingsCache,
  type AttributeSet,
} from "./live-settings";

export {
  normalizeSearchText,
  tokenizeSearchText,
  isQueryRefinementOf,
  extractPrimarySearchFields,
  filterEntitiesByPrimaryFields,
  executeStoreSearchPage,
  buildAdaptiveSearchScopeKey,
  resolveAdaptiveSearchPlan,
  updateExhaustiveSnapshot,
  promoteExhaustiveSnapshot,
  createAdaptiveSearchSession,
  type SearchNormalizationOptions,
  type PrimaryFieldTextValues,
  type LocalPrimaryFieldMatcher,
  type LocalPrimaryFieldFilterOptions,
  type AdaptiveStoreSearchParams,
  type StoreSearchPageSource,
  type StoreSearchPageResult,
  type AdaptiveSearchMode,
  type ExhaustiveSearchSnapshot,
  type AdaptiveSearchPlan,
  type AdaptiveSearchScopeInput,
  type AdaptiveSearchSessionOptions,
  type AdaptiveSearchSessionQuery,
  type AdaptiveSearchSessionResult,
  type AdaptiveSearchSession,
} from "./adaptive";
