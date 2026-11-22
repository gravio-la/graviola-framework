---
"@graviola/fulltext-search-core": minor
"@graviola/sparql-schema": minor
"@graviola/sparql-db-impl": minor
"@graviola/prisma-db-impl": minor
"@graviola/edb-state-hooks": minor
"@graviola/edb-virtualized-components": minor
---

Add adaptive store-to-local full-text and quick-filter search for semantic list views:

- `@graviola/fulltext-search-core`: add adaptive search helpers (`normalizeSearchText`, `tokenizeSearchText`, `isQueryRefinementOf`, `filterEntitiesByPrimaryFields`, `executeStoreSearchPage`, `resolveAdaptiveSearchPlan`, `createAdaptiveSearchSession`) that query the store via its advertised capability while paginated and switch to local filtering on `primaryFields` (`label` + `description`) once an exhaustive page is loaded.
- `@graviola/sparql-schema`, `@graviola/sparql-db-impl`, `@graviola/prisma-db-impl`: align `store.list` pagination (`offset`/`skip`, `limit`/`take`) and primary-field `label` + `description` search and filtered counts across backends.
- `@graviola/edb-state-hooks`: add `useAdaptiveListSearch` and `useAdaptiveInfiniteSearch` hooks with debounced store queries and 0 ms local refinement filtering.
- `@graviola/edb-virtualized-components`: add `SemanticListQuickFilter`, optional quick-filter support on `SemanticResultList`/`SemanticInfiniteList`, and the top-level `SemanticList` component.
