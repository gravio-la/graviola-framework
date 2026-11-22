# @graviola/semantic-jsonform-types

## 1.5.4

### Patch Changes

- Add responsive **list** and **table** presentation to `SemanticTable` (`viewMode`, `listBreakpointPx`, toolbar list/table toggle). Introduce `SemanticTableListView` with schema-driven list rows, quick filter (client-side when the page is fully loaded, otherwise server-side via store FTS / typed search / `filterMany`), and shared table callbacks. Export `flatResultToDocument`, list-item `hideItemActions`, and `TableAppConfig` view-mode settings. Storybook stories and structural-dispatch docs.
- Updated dependencies
  - @graviola/edb-detail-renderer-core@0.6.2

## 1.5.3

### Patch Changes

- Semantic table toolbar: optional create action via `SemanticTable.showCreateEntry` or `GraviolaAppProvider` / `AdbProvider.table` (`showCreate`, `showCreateByType`). Create is an icon button like export and sync. Create, export, and sync overflow into a vertical more menu on narrow widths.

## 1.5.2

### Patch Changes

- 929d3f8: `SemanticJsonFormNoOps` no longer shows the floating similarity-finder toggle on forms without a `formsPath`. The global search path starts out `undefined`, so `formsPath === globalPath` matched every such form and the toggle appeared permanently. Forms that own the search path (`EditEntityModal`, nested linked-entity forms) behave as before. The `formsPath` and `disableSimilarityFinder` props are now documented.
- Updated dependencies [c1f33f8]
- Updated dependencies [12c1ee4]
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-table-types@0.2.2
  - @graviola/edb-detail-renderer-core@0.6.1
  - @graviola/formula-dependency@0.1.2

## 1.5.1

### Patch Changes

- Updated dependencies [f4f4667]
- Updated dependencies [e46e114]
- Updated dependencies [edf5859]
- Updated dependencies [5363fad]
- Updated dependencies [5363fad]
  - @graviola/edb-core-types@1.8.0
  - @graviola/edb-detail-renderer-core@0.6.0
  - @graviola/edb-global-types@1.3.9
  - @graviola/formula-dependency@0.1.1
  - @graviola/edb-table-types@0.2.1

## 1.5.0

### Minor Changes

- 184c8e9: Card presentation system: `CardPresentation` registry, secondary field inference, card actions, M3 card layout variants (orientation, size, expandable, media overlay), and `SemanticViewCore` card wiring.

### Patch Changes

- Updated dependencies [184c8e9]
  - @graviola/edb-core-types@1.7.0
  - @graviola/edb-detail-renderer-core@0.5.0
  - @graviola/edb-global-types@1.3.8

## 1.4.12

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-types@1.6.0
  - @graviola/edb-detail-renderer-core@0.4.2
  - @graviola/edb-global-types@1.3.8

## 1.4.11

### Patch Changes

- @graviola/edb-detail-renderer-core@0.4.1

## 1.4.10

### Patch Changes

- Updated dependencies [3fdd17b]
  - @graviola/edb-detail-renderer-core@0.4.0
  - @graviola/edb-table-types@0.2.0

## 1.4.9

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-core-types@1.5.1
  - @graviola/edb-global-types@1.3.8
  - @graviola/edb-table-types@0.1.1

## 1.4.8

### Patch Changes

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

- Updated dependencies
  - @graviola/edb-core-types@1.5.0
  - @graviola/edb-global-types@1.3.7

## 1.4.7

### Patch Changes

- fixing wrong package pinning in release pipeline

## 1.4.2

### Patch Changes

- packaging fixes

## 1.4.1

### Patch Changes

- fixing catalog packaging

## 1.4.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

## 1.3.0

### Minor Changes

- cleanup , stability, virtuoso support, auth support, inverse queries

## 1.2.1

### Patch Changes

- fix a lot of issues concerning linked data renderer (arrays and objects)

## 1.2.0

### Minor Changes

- stabelize, streamline query hooks, cleanup

## 1.1.4

### Patch Changes

- make workspace depenedncies peer depenedncies

## 1.1.3

### Patch Changes

- better linked data handling

## 1.1.2

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup

## 1.1.1

### Patch Changes

- updated to react-query version 5 and fixes

## 1.1.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

## 1.0.0

- Initial release (separate from global-types)
