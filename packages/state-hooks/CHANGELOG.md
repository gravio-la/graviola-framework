# @graviola/edb-state-hooks

## 1.9.0

### Minor Changes

- 0188193: Add adaptive store-to-local full-text and quick-filter search for semantic list views:
  - `@graviola/fulltext-search-core`: add adaptive search helpers (`normalizeSearchText`, `tokenizeSearchText`, `isQueryRefinementOf`, `filterEntitiesByPrimaryFields`, `executeStoreSearchPage`, `resolveAdaptiveSearchPlan`, `createAdaptiveSearchSession`) that query the store via its advertised capability while paginated and switch to local filtering on `primaryFields` (`label` + `description`) once an exhaustive page is loaded.
  - `@graviola/sparql-schema`, `@graviola/sparql-db-impl`, `@graviola/prisma-db-impl`: align `store.list` pagination (`offset`/`skip`, `limit`/`take`) and primary-field `label` + `description` search and filtered counts across backends.
  - `@graviola/edb-state-hooks`: add `useAdaptiveListSearch` and `useAdaptiveInfiniteSearch` hooks with debounced store queries and 0 ms local refinement filtering.
  - `@graviola/edb-virtualized-components`: add `SemanticListQuickFilter`, optional quick-filter support on `SemanticResultList`/`SemanticInfiniteList`, and the top-level `SemanticList` component.

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/fulltext-search-core@0.5.0

## 1.8.5

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.7.2
  - @graviola/semantic-jsonform-types@1.5.4
  - @graviola/edb-data-mapping@0.5.2
  - @graviola/jsonld-utils@1.6.8
  - @graviola/edb-ui-utils@0.4.7

## 1.8.4

### Patch Changes

- Updated dependencies
  - @graviola/semantic-jsonform-types@1.5.3

## 1.8.3

### Patch Changes

- 285bb34: **Migration:** `filterOne` / `loadDocumentAsync` no longer include named-entity relations unless you pass `include` (Prisma-like default). Apps that load and write back whole entities must pass explicit `include` for each relation, or set `defaultFilterOptions.includeRelationsByDefault: true` on the SPARQL store provider. Legacy `loadOne` still defaults to including relations.
- 3c213ca: Thread optional `sort` on `searchDocuments` through live sortable probing, Meilisearch, REST wire, and search hooks.
- Updated dependencies [3c213ca]
- Updated dependencies [c1f33f8]
- Updated dependencies [929d3f8]
- Updated dependencies [11d2f90]
  - @graviola/store-core@0.4.1
  - @graviola/fulltext-search-core@0.4.0
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-ui-utils@0.4.6
  - @graviola/semantic-jsonform-types@1.5.2
  - @graviola/edb-core-utils@1.7.1
  - @graviola/jsonld-utils@1.6.7
  - @graviola/meta-schema@0.2.1
  - @graviola/edb-data-mapping@0.5.1

## 1.8.2

### Patch Changes

- @graviola/jsonld-utils@1.6.6

## 1.8.1

### Patch Changes

- 6c6d19c: Add `useOptionalFinderSlot` for optional similarity-finder integration. Linked markdown editor gains a knowledge-base search drawer (type tabs + finder slot) and demo home page redesign with service status and live entity counts.
- Updated dependencies [c449419]
- Updated dependencies [427ce4c]
- Updated dependencies [e46e114]
- Updated dependencies [85bfb6e]
- Updated dependencies [35bd287]
- Updated dependencies [fb7f475]
- Updated dependencies [7c6208f]
- Updated dependencies [629d3f5]
- Updated dependencies [cd5f266]
  - @graviola/store-core@0.4.0
  - @graviola/fulltext-search-core@0.3.0
  - @graviola/edb-core-utils@1.7.0
  - @graviola/edb-data-mapping@0.5.0
  - @graviola/json-schema-utils@1.8.0
  - @graviola/jsonld-utils@1.6.5
  - @graviola/semantic-jsonform-types@1.5.1
  - @graviola/edb-ui-utils@0.4.5

## 1.8.0

### Minor Changes

- 0c6b37a: Port experiments import infrastructure: StagedChangeSet, REST store server, SPARQL dump/load tools, context registry, query-cache scoping, import review components, edb-api reference app, and Tier A bug fixes.

### Patch Changes

- Updated dependencies [184c8e9]
- Updated dependencies [0c6b37a]
  - @graviola/semantic-jsonform-types@1.5.0
  - @graviola/edb-data-mapping@0.4.3
  - @graviola/edb-core-utils@1.6.1
  - @graviola/fulltext-search-core@0.2.2
  - @graviola/jsonld-utils@1.6.4
  - @graviola/store-core@0.3.3
  - @graviola/json-schema-utils@1.7.2
  - @graviola/edb-ui-utils@0.4.4

## 1.7.4

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.6.0
  - @graviola/edb-data-mapping@0.4.2
  - @graviola/fulltext-search-core@0.2.1
  - @graviola/jsonld-utils@1.6.3
  - @graviola/semantic-jsonform-types@1.4.12
  - @graviola/store-core@0.3.2
  - @graviola/json-schema-utils@1.7.1
  - @graviola/edb-ui-utils@0.4.3

## 1.7.3

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.7.0
  - @graviola/edb-ui-utils@0.4.2
  - @graviola/semantic-jsonform-types@1.4.11
  - @graviola/jsonld-utils@1.6.2

## 1.7.2

### Patch Changes

- Updated dependencies [d148ed6]
  - @graviola/fulltext-search-core@0.2.0
  - @graviola/semantic-jsonform-types@1.4.10

## 1.7.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-core-utils@1.5.8
  - @graviola/json-schema-utils@1.6.1
  - @graviola/jsonld-utils@1.6.1
  - @graviola/semantic-jsonform-types@1.4.9
  - @graviola/store-core@0.3.1

## 1.7.0

### Minor Changes

- ### Store (`@graviola/store-core`) and provider wiring
  - **`Store<R>`** is the primary runtime seam: capability guards, descriptor tweaks, and datastore contract tests now assert against `Store` instead of legacy-only `AbstractDatastore` checks.
  - **`@graviola/edb-state-hooks`**: `useDataStore`, typed/anyOf filter stores, and CRUD hooks read/write through the store layer; `crudDatastoreStore` bridges provider context.
  - **Providers** (`local-oxigraph`, `sparql`, `rest`) and **UI consumers** (`advanced-components`, `table-components`, `data-mapping-hooks`) updated to the new types; `sparql-db-impl` exports `SPARQLDataStoreConfig` as a **type-only** export.

  ### REST storage split
  - New **`@graviola/rest-store-client`**: HTTP `Store` implementations (v0 shim + v1 wire).
  - **`@graviola/restfull-fetch-db-impl`** now depends on `rest-store-client` instead of inlining fetch logic; **`@graviola/rest-store-provider`** follows the same client.

  ### IndexedDB local RDF (new packages)
  - **`@graviola/indexeddb-dataset`**: persistent RDF dataset on IndexedDB (term dictionary, write buffer, async `match()`, debug logging).
  - **`@graviola/indexeddb-store-provider`**: React provider + Comunica SPARQL adapter over the dataset; adds **in-memory** and **traverse-wrapped in-memory** providers for tests and dev workflows.
  - **testapp** `GraviolaProvider` reorganized; IndexedDB was wired then **removed from testapp deps** — storage is selected via **`endpoint`** prop again (IndexedDB remains available as a library provider).

  ### Detail views
  - **`@graviola/edb-detail-renderer-core`**: structural testers and UISchema generation updates; `EntityRefRenderer` → **`NamedEntityRenderer`**.
  - **`@graviola/edb-detail-renderer`**: `DetailEntityModal`, inline sub-dispatch, `ArrayInlineObjectRenderer`, chip/layout improvements.
  - **`@graviola/edb-advanced-components`**: `EntityDetailModal` enhancements; **`hidePaginationWhenSinglePage`** on paginated lists.
  - **`semantic-jsonform-types`**: `EntityDetailModalProps.onClose`, `ReactNode` typing cleanup (transitive bump via dependents).

  ### SPARQL, filters, schema utilities
  - **`@graviola/sparql-schema`**: top-level **relationship filter operators** with nested filtering; Zod dropped from package surface / examples trimmed.
  - **`@graviola/edb-graph-traversal`**: root-level **`where`** property `$ref` resolution in schema normalization.
  - **`@graviola/json-schema-utils`**: stub/schema reference renames; testapp item schema uses **`makeSchemaConfig`**.

  ### Tooling and docs (non-package)
  - Monorepo **Bun 1.3.14** via `bun-binary-package.nix` / `flake.nix`.

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.6.0
  - @graviola/jsonld-utils@1.6.0
  - @graviola/semantic-jsonform-types@1.4.8
  - @graviola/store-core@0.3.0
  - @graviola/edb-core-utils@1.5.7

## 1.6.9

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.5.8
  - @graviola/edb-core-utils@1.5.7
  - @graviola/jsonld-utils@1.5.9

## 1.6.8

### Patch Changes

- fixing wrong package pinning in release pipeline
- Updated dependencies
  - @graviola/json-schema-utils@1.5.7
  - @graviola/jsonld-utils@1.5.8
  - @graviola/edb-core-utils@1.5.7

## 1.6.7

### Patch Changes

- Updated dependencies
  - @graviola/jsonld-utils@1.5.7

## 1.6.2

### Patch Changes

- packaging fixes
- Updated dependencies
  - @graviola/json-schema-utils@1.5.2
  - @graviola/jsonld-utils@1.5.2
  - @graviola/edb-core-utils@1.5.2

## 1.6.1

### Patch Changes

- fixing catalog packaging
- Updated dependencies
  - @graviola/json-schema-utils@1.5.1
  - @graviola/jsonld-utils@1.5.1
  - @graviola/edb-core-utils@1.5.1

## 1.6.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.5.0
  - @graviola/jsonld-utils@1.5.0
  - @graviola/edb-core-utils@1.5.0

## 1.5.0

### Minor Changes

- cleanup , stability, virtuoso support, auth support, inverse queries

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.4.0
  - @graviola/jsonld-utils@1.3.0
  - @graviola/edb-core-utils@1.4.0

## 1.4.0

### Minor Changes

- fix a lot of issues concerning linked data renderer (arrays and objects)

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.3.1
  - @graviola/jsonld-utils@1.2.1

## 1.3.0

### Minor Changes

- stabelize, streamline query hooks, cleanup

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.4.0
  - @graviola/json-schema-utils@1.3.0
  - @graviola/jsonld-utils@1.2.0

## 1.2.5

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.3.0
  - @graviola/jsonld-utils@1.1.5

## 1.2.4

### Patch Changes

- make workspace depenedncies peer depenedncies
- Updated dependencies
  - @graviola/json-schema-utils@1.2.4
  - @graviola/jsonld-utils@1.1.4
  - @graviola/edb-core-utils@1.2.3

## 1.2.3

### Patch Changes

- better linked data handling
- Updated dependencies
  - @graviola/json-schema-utils@1.2.3
  - @graviola/jsonld-utils@1.1.3

## 1.2.2

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup
- Updated dependencies
  - @graviola/json-schema-utils@1.2.2
  - @graviola/jsonld-utils@1.1.2
  - @graviola/edb-core-utils@1.2.2

## 1.2.1

### Patch Changes

- updated to react-query version 5 and fixes
- Updated dependencies
  - @graviola/json-schema-utils@1.2.1
  - @graviola/jsonld-utils@1.1.1
  - @graviola/edb-core-utils@1.2.1

## 1.2.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.2.0
  - @graviola/jsonld-utils@1.1.0
  - @graviola/edb-core-utils@1.2.0
