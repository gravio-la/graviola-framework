# @graviola/edb-virtualized-components

## 1.3.0

### Minor Changes

- 0188193: Add adaptive store-to-local full-text and quick-filter search for semantic list views:
  - `@graviola/fulltext-search-core`: add adaptive search helpers (`normalizeSearchText`, `tokenizeSearchText`, `isQueryRefinementOf`, `filterEntitiesByPrimaryFields`, `executeStoreSearchPage`, `resolveAdaptiveSearchPlan`, `createAdaptiveSearchSession`) that query the store via its advertised capability while paginated and switch to local filtering on `primaryFields` (`label` + `description`) once an exhaustive page is loaded.
  - `@graviola/sparql-schema`, `@graviola/sparql-db-impl`, `@graviola/prisma-db-impl`: align `store.list` pagination (`offset`/`skip`, `limit`/`take`) and primary-field `label` + `description` search and filtered counts across backends.
  - `@graviola/edb-state-hooks`: add `useAdaptiveListSearch` and `useAdaptiveInfiniteSearch` hooks with debounced store queries and 0 ms local refinement filtering.
  - `@graviola/edb-virtualized-components`: add `SemanticListQuickFilter`, optional quick-filter support on `SemanticResultList`/`SemanticInfiniteList`, and the top-level `SemanticList` component.

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/edb-state-hooks@1.9.0
  - @graviola/semantic-views@0.2.6

## 1.2.10

### Patch Changes

- Updated dependencies
  - @graviola/edb-detail-renderer-core@0.6.2
  - @graviola/semantic-views@0.2.5
  - @graviola/edb-state-hooks@1.8.5

## 1.2.9

### Patch Changes

- @graviola/semantic-views@0.2.4
- @graviola/edb-state-hooks@1.8.4

## 1.2.8

### Patch Changes

- Updated dependencies [6514d54]
- Updated dependencies [285bb34]
- Updated dependencies [3c213ca]
  - @graviola/semantic-views@0.2.3
  - @graviola/edb-state-hooks@1.8.3
  - @graviola/edb-detail-renderer-core@0.6.1

## 1.2.7

### Patch Changes

- @graviola/semantic-views@0.2.2
- @graviola/edb-state-hooks@1.8.2

## 1.2.6

### Patch Changes

- Updated dependencies [e46e114]
- Updated dependencies [5363fad]
- Updated dependencies [6c6d19c]
- Updated dependencies [5363fad]
  - @graviola/edb-detail-renderer-core@0.6.0
  - @graviola/edb-state-hooks@1.8.1
  - @graviola/semantic-views@0.2.1

## 1.2.5

### Patch Changes

- Updated dependencies [184c8e9]
- Updated dependencies [0c6b37a]
  - @graviola/edb-detail-renderer-core@0.5.0
  - @graviola/semantic-views@0.2.0
  - @graviola/edb-state-hooks@1.8.0

## 1.2.4

### Patch Changes

- @graviola/edb-detail-renderer-core@0.4.2
- @graviola/semantic-views@0.1.3
- @graviola/edb-state-hooks@1.7.4

## 1.2.3

### Patch Changes

- @graviola/edb-detail-renderer-core@0.4.1
- @graviola/semantic-views@0.1.2
- @graviola/edb-state-hooks@1.7.3

## 1.2.2

### Patch Changes

- Updated dependencies [3fdd17b]
  - @graviola/edb-detail-renderer-core@0.4.0
  - @graviola/edb-state-hooks@1.7.2
  - @graviola/semantic-views@0.1.1

## 1.2.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-ui-utils@0.4.1

## 1.2.0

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
  - @graviola/edb-ui-utils@0.4.0

## 1.1.5

### Patch Changes

- @graviola/edb-ui-utils@0.3.8

## 1.1.4

### Patch Changes

- fixing wrong package pinning in release pipeline
- Updated dependencies
  - @graviola/edb-ui-utils@0.3.7

## 1.1.2

### Patch Changes

- packaging fixes
- Updated dependencies
  - @graviola/edb-ui-utils@0.3.2

## 1.1.1

### Patch Changes

- fixing catalog packaging
- Updated dependencies
  - @graviola/edb-ui-utils@0.3.1

## 1.1.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

### Patch Changes

- Updated dependencies
  - @graviola/edb-ui-utils@0.3.0

## 1.0.7

### Patch Changes

- Updated dependencies
  - @graviola/edb-ui-utils@0.2.6

## 1.0.6

### Patch Changes

- @graviola/edb-ui-utils@0.2.5

## 1.0.5

### Patch Changes

- make workspace depenedncies peer depenedncies
- Updated dependencies
  - @graviola/edb-ui-utils@0.2.4

## 1.0.4

### Patch Changes

- Updated dependencies
  - @graviola/edb-ui-utils@0.2.3

## 1.0.3

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup
- Updated dependencies
  - @graviola/edb-ui-utils@0.2.2

## 1.0.2

### Patch Changes

- updated to react-query version 5 and fixes
- Updated dependencies
  - @graviola/edb-ui-utils@0.2.1

## 1.0.1

### Patch Changes

- Updated dependencies
  - @graviola/edb-ui-utils@0.2.0
