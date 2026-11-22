# @slub/prisma-db-impl

## 1.8.0

### Minor Changes

- 0188193: Add adaptive store-to-local full-text and quick-filter search for semantic list views:
  - `@graviola/fulltext-search-core`: add adaptive search helpers (`normalizeSearchText`, `tokenizeSearchText`, `isQueryRefinementOf`, `filterEntitiesByPrimaryFields`, `executeStoreSearchPage`, `resolveAdaptiveSearchPlan`, `createAdaptiveSearchSession`) that query the store via its advertised capability while paginated and switch to local filtering on `primaryFields` (`label` + `description`) once an exhaustive page is loaded.
  - `@graviola/sparql-schema`, `@graviola/sparql-db-impl`, `@graviola/prisma-db-impl`: align `store.list` pagination (`offset`/`skip`, `limit`/`take`) and primary-field `label` + `description` search and filtered counts across backends.
  - `@graviola/edb-state-hooks`: add `useAdaptiveListSearch` and `useAdaptiveInfiniteSearch` hooks with debounced store queries and 0 ms local refinement filtering.
  - `@graviola/edb-virtualized-components`: add `SemanticListQuickFilter`, optional quick-filter support on `SemanticResultList`/`SemanticInfiniteList`, and the top-level `SemanticList` component.

## 1.7.8

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.7.2
  - @graviola/json-schema-prisma-utils@1.4.7
  - @graviola/jsonld-utils@1.6.8

## 1.7.7

### Patch Changes

- Updated dependencies [3c213ca]
- Updated dependencies [c1f33f8]
- Updated dependencies [11d2f90]
  - @graviola/store-core@0.4.1
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-core-utils@1.7.1
  - @graviola/jsonld-utils@1.6.7
  - @graviola/json-schema-prisma-utils@1.4.6
  - @graviola/meta-schema@0.2.1
  - @graviola/statement-meta@0.2.1

## 1.7.6

### Patch Changes

- @graviola/jsonld-utils@1.6.6

## 1.7.5

### Patch Changes

- edf5859: Deprecated `AbstractDatastore` and its factories in favour of the capability-composed `Store` from `@graviola/store-core`. No behaviour change.
- Updated dependencies [c449419]
- Updated dependencies [e46e114]
- Updated dependencies [35bd287]
- Updated dependencies [ed91138]
- Updated dependencies [7c6208f]
- Updated dependencies [629d3f5]
- Updated dependencies [92d079e]
- Updated dependencies [cd5f266]
- Updated dependencies [ae0c83e]
  - @graviola/store-core@0.4.0
  - @graviola/edb-core-utils@1.7.0
  - @graviola/json-schema-utils@1.8.0
  - @graviola/meta-schema@0.2.0
  - @graviola/statement-meta@0.2.0
  - @graviola/provenance-types@0.2.0
  - @graviola/typed-query-types@0.4.0
  - @graviola/json-schema-prisma-utils@1.4.5
  - @graviola/jsonld-utils@1.6.5

## 1.7.4

### Patch Changes

- 0c6b37a: Port experiments import infrastructure: StagedChangeSet, REST store server, SPARQL dump/load tools, context registry, query-cache scoping, import review components, edb-api reference app, and Tier A bug fixes.
  - @graviola/edb-core-utils@1.6.1
  - @graviola/json-schema-prisma-utils@1.4.4
  - @graviola/jsonld-utils@1.6.4
  - @graviola/store-core@0.3.3
  - @graviola/json-schema-utils@1.7.2

## 1.7.3

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.6.0
  - @graviola/json-schema-prisma-utils@1.4.3
  - @graviola/jsonld-utils@1.6.3
  - @graviola/store-core@0.3.2
  - @graviola/json-schema-utils@1.7.1

## 1.7.2

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.7.0
  - @graviola/json-schema-prisma-utils@1.4.2
  - @graviola/jsonld-utils@1.6.2

## 1.7.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-core-utils@1.5.8
  - @graviola/json-schema-prisma-utils@1.4.1
  - @graviola/json-schema-utils@1.6.1
  - @graviola/jsonld-utils@1.6.1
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
  - @graviola/json-schema-prisma-utils@1.4.0
  - @graviola/jsonld-utils@1.6.0
  - @graviola/store-core@0.3.0
  - @graviola/edb-core-utils@1.5.7

## 1.6.9

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @graviola/json-schema-utils@1.5.8
  - @graviola/store-core@0.2.0
  - @graviola/json-schema-prisma-utils@1.3.8
  - @graviola/edb-core-utils@1.5.7
  - @graviola/jsonld-utils@1.5.9

## 1.6.8

### Patch Changes

- fixing wrong package pinning in release pipeline
- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.3.7
  - @graviola/json-schema-utils@1.5.7
  - @graviola/jsonld-utils@1.5.8
  - @graviola/edb-core-utils@1.5.7

## 1.6.7

### Patch Changes

- fix possible nested ddocument override in upsert
- Updated dependencies
  - @graviola/jsonld-utils@1.5.7

## 1.6.2

### Patch Changes

- packaging fixes
- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.3.2
  - @graviola/json-schema-utils@1.5.2
  - @graviola/jsonld-utils@1.5.2
  - @graviola/edb-core-utils@1.5.2

## 1.6.1

### Patch Changes

- fixing catalog packaging
- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.3.1
  - @graviola/json-schema-utils@1.5.1
  - @graviola/jsonld-utils@1.5.1
  - @graviola/edb-core-utils@1.5.1

## 1.6.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.3.0
  - @graviola/json-schema-utils@1.5.0
  - @graviola/jsonld-utils@1.5.0
  - @graviola/edb-core-utils@1.5.0

## 1.5.4

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.4.0
  - @graviola/jsonld-utils@1.3.0
  - @graviola/json-schema-prisma-utils@1.2.8
  - @graviola/edb-core-utils@1.4.0

## 1.5.3

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.3.1
  - @graviola/json-schema-prisma-utils@1.2.7
  - @graviola/jsonld-utils@1.2.1

## 1.5.2

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.4.0
  - @graviola/json-schema-utils@1.3.0
  - @graviola/jsonld-utils@1.2.0
  - @graviola/json-schema-prisma-utils@1.2.6

## 1.5.0

### Minor Changes

- adding nested element creation and fixing issues

## 1.4.3

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.3.0
  - @graviola/json-schema-prisma-utils@1.2.5
  - @graviola/jsonld-utils@1.1.5

## 1.4.0

### Minor Changes

- adding count functionality

## 1.3.6

### Patch Changes

- make workspace depenedncies peer depenedncies
- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.2.4
  - @graviola/json-schema-utils@1.2.4
  - @graviola/jsonld-utils@1.1.4
  - @graviola/edb-core-utils@1.2.3

## 1.3.5

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.2.3
  - @graviola/jsonld-utils@1.1.3
  - @graviola/json-schema-prisma-utils@1.2.3

## 1.3.4

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup
- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.2.2
  - @graviola/json-schema-utils@1.2.2
  - @graviola/jsonld-utils@1.1.2
  - @graviola/edb-core-utils@1.2.2

## 1.3.3

### Patch Changes

- updated to react-query version 5 and fixes
- Updated dependencies
  - @graviola/json-schema-prisma-utils@1.2.1
  - @graviola/json-schema-utils@1.2.1
  - @graviola/jsonld-utils@1.1.1
  - @graviola/edb-core-utils@1.2.1

## 1.2.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

### Patch Changes

- Updated dependencies
  - @slub/exhibition-sparql-config@1.2.0
  - @graviola/json-schema-prisma-utils@1.2.0
  - @graviola/json-schema-utils@1.2.0
  - @graviola/edb-graph-traversal@1.2.0
  - @graviola/sparql-schema@1.2.0
  - @graviola/jsonld-utils@1.1.0
  - @graviola/remote-query-implementations@1.2.0
  - @slub/exhibition-schema@1.3.0

## 1.1.0

### Minor Changes

- stabilizing interfaces and make UX and Design improvements in all areas, translation and behavioral adaptation

### Patch Changes

- Updated dependencies
  - @slub/exhibition-schema@1.3.0
  - @slub/exhibition-sparql-config@1.1.0
  - @slub/edb-core-types@1.1.0
  - @slub/edb-global-types@1.1.0
  - @slub/edb-graph-traversal@1.1.0
  - @slub/json-schema-utils@1.1.0
  - @slub/remote-query-implementations@1.1.0
  - @slub/sparql-schema@1.1.0
