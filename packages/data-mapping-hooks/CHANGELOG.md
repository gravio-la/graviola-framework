# @graviola/data-mapping-hooks

## 1.3.11

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/edb-state-hooks@1.9.0

## 1.3.10

### Patch Changes

- @graviola/edb-data-mapping@0.5.2
- @graviola/edb-state-hooks@1.8.5

## 1.3.9

### Patch Changes

- @graviola/edb-state-hooks@1.8.4

## 1.3.8

### Patch Changes

- Updated dependencies [285bb34]
- Updated dependencies [3c213ca]
  - @graviola/edb-state-hooks@1.8.3
  - @graviola/edb-data-mapping@0.5.1

## 1.3.7

### Patch Changes

- @graviola/edb-state-hooks@1.8.2

## 1.3.6

### Patch Changes

- fb7f475: Move makeDefaultMappingStrategyContext from data-mapping-hooks (Layer 3) to edb-data-mapping (Layer 2) for Layer 1/2 compatibility. Re-export from data-mapping-hooks for backward compatibility (deprecated). Introduces MappingStoreProbe interface for minimal store requirements.
- 28b6cad: Fix build: use the shared mapping strategy context, declare the meta-schema dependency, and fix the markdown editor props.
- Updated dependencies [85bfb6e]
- Updated dependencies [6c6d19c]
- Updated dependencies [fb7f475]
  - @graviola/edb-data-mapping@0.5.0
  - @graviola/edb-state-hooks@1.8.1

## 1.3.5

### Patch Changes

- Updated dependencies [0c6b37a]
  - @graviola/edb-state-hooks@1.8.0
  - @graviola/edb-data-mapping@0.4.3

## 1.3.4

### Patch Changes

- @graviola/edb-data-mapping@0.4.2
- @graviola/edb-state-hooks@1.7.4

## 1.3.3

### Patch Changes

- @graviola/edb-state-hooks@1.7.3

## 1.3.2

### Patch Changes

- @graviola/edb-state-hooks@1.7.2

## 1.3.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-data-mapping@0.4.1
  - @graviola/edb-state-hooks@1.7.1

## 1.3.0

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
  - @graviola/edb-data-mapping@0.4.0
  - @graviola/edb-state-hooks@1.7.0

## 1.2.9

### Patch Changes

- @graviola/edb-state-hooks@1.6.9
- @graviola/edb-data-mapping@0.3.8

## 1.2.8

### Patch Changes

- fixing wrong package pinning in release pipeline
- Updated dependencies
  - @graviola/edb-data-mapping@0.3.7
  - @graviola/edb-state-hooks@1.6.8

## 1.2.7

### Patch Changes

- @graviola/edb-state-hooks@1.6.7

## 1.2.2

### Patch Changes

- packaging fixes
- Updated dependencies
  - @graviola/edb-data-mapping@0.3.2
  - @graviola/edb-state-hooks@1.6.2

## 1.2.1

### Patch Changes

- fixing catalog packaging
- Updated dependencies
  - @graviola/edb-data-mapping@0.3.1
  - @graviola/edb-state-hooks@1.6.1

## 1.2.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

### Patch Changes

- Updated dependencies
  - @graviola/edb-data-mapping@0.3.0
  - @graviola/edb-state-hooks@1.6.0

## 1.1.8

### Patch Changes

- Updated dependencies
  - @graviola/edb-state-hooks@1.5.0
  - @graviola/edb-data-mapping@0.2.7

## 1.1.7

### Patch Changes

- Updated dependencies
  - @graviola/edb-state-hooks@1.4.0

## 1.1.6

### Patch Changes

- Updated dependencies
  - @graviola/edb-state-hooks@1.3.0
  - @graviola/edb-data-mapping@0.2.6

## 1.1.5

### Patch Changes

- @graviola/edb-data-mapping@0.2.5
- @graviola/edb-state-hooks@1.2.5

## 1.1.4

### Patch Changes

- make workspace depenedncies peer depenedncies
- Updated dependencies
  - @graviola/edb-data-mapping@0.2.4
  - @graviola/edb-state-hooks@1.2.4

## 1.1.3

### Patch Changes

- better linked data handling
- Updated dependencies
  - @graviola/edb-data-mapping@0.2.3
  - @graviola/edb-state-hooks@1.2.3

## 1.1.2

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup
- Updated dependencies
  - @graviola/edb-data-mapping@0.2.2
  - @graviola/edb-state-hooks@1.2.2

## 1.1.1

### Patch Changes

- updated to react-query version 5 and fixes
- Updated dependencies
  - @graviola/edb-data-mapping@0.2.1
  - @graviola/edb-state-hooks@1.2.1
  - @graviola/edb-ui-utils@0.2.1

## 1.1.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

### Patch Changes

- Updated dependencies
  - @graviola/edb-data-mapping@0.2.0
  - @graviola/edb-state-hooks@1.2.0
  - @graviola/edb-ui-utils@0.2.0
