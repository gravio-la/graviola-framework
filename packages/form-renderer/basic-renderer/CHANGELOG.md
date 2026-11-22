# @graviola/edb-basic-renderer

## 4.2.10

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/edb-state-hooks@1.9.0

## 4.2.9

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.7.2
  - @graviola/edb-state-hooks@1.8.5
  - @graviola/edb-ui-utils@0.4.7

## 4.2.8

### Patch Changes

- @graviola/edb-state-hooks@1.8.4

## 4.2.7

### Patch Changes

- Updated dependencies [285bb34]
- Updated dependencies [3c213ca]
- Updated dependencies [c1f33f8]
- Updated dependencies [11d2f90]
  - @graviola/edb-state-hooks@1.8.3
  - @graviola/edb-ui-utils@0.4.6
  - @graviola/edb-core-utils@1.7.1

## 4.2.6

### Patch Changes

- @graviola/edb-state-hooks@1.8.2

## 4.2.5

### Patch Changes

- e46e114: edb-core-utils: changes since 1.6.1 plus the wave-1 review cleanup.
  - New since 1.6.1: thumbnail URL helpers (`applyResolveThumbnailUrl`, `thumbnailWidthHint`, …), calc recalculation support, `resolveSparqlFeatures`.
  - `encodeIRI`/`decodeIRI` now use base64url over UTF-8: safe in URL paths and query strings, no browser crash on non-ASCII IRIs. `decodeIRI` still accepts the old standard-base64 values.
  - Removed helpers that duplicated lodash or the platform: `camelCaseToTitleCase` (use lodash `startCase`), `leftpad` (use `padStart`), `ellipsis`, `resolveObj`.
  - Removed unused exports: `hexToRGBA`, `index2letter`, `foldInner2Outer`, `replaceJSONLD`, the permission constants, `isUndefOrEmpty`. `filterJSONLD` and `getJSDate` are no longer exported. `NamedEntityData`/`NamedAndTypedEntity` now come only from `@graviola/edb-core-types`.
  - Tests run on `bun test`.

  Consumers: property labels now use lodash `startCase` (e.g. "My IRI" instead of "My I R I").

- Updated dependencies [e46e114]
- Updated dependencies [6c6d19c]
- Updated dependencies [7c6208f]
  - @graviola/edb-core-utils@1.7.0
  - @graviola/edb-state-hooks@1.8.1
  - @graviola/edb-ui-utils@0.4.5

## 4.2.4

### Patch Changes

- @graviola/edb-core-utils@1.6.1
- @graviola/edb-ui-utils@0.4.4

## 4.2.3

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.6.0
  - @graviola/edb-ui-utils@0.4.3

## 4.2.2

### Patch Changes

- @graviola/edb-ui-utils@0.4.2

## 4.2.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-core-utils@1.5.8
  - @graviola/edb-ui-utils@0.4.1

## 4.2.0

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
  - @graviola/edb-core-utils@1.5.7

## 4.1.8

### Patch Changes

- @graviola/edb-ui-utils@0.3.8
- @graviola/edb-core-utils@1.5.7

## 4.1.7

### Patch Changes

- fixing wrong package pinning in release pipeline
- Updated dependencies
  - @graviola/edb-core-utils@1.5.7
  - @graviola/edb-ui-utils@0.3.7

## 4.1.2

### Patch Changes

- packaging fixes
- Updated dependencies
  - @graviola/edb-core-utils@1.5.2
  - @graviola/edb-ui-utils@0.3.2

## 4.1.1

### Patch Changes

- fixing catalog packaging
- Updated dependencies
  - @graviola/edb-core-utils@1.5.1
  - @graviola/edb-ui-utils@0.3.1

## 4.1.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.5.0
  - @graviola/edb-ui-utils@0.3.0

## 4.0.0

### Patch Changes

- Updated dependencies
  - @graviola/edb-state-hooks@1.5.0
  - @graviola/edb-core-utils@1.4.0

## 3.0.0

### Patch Changes

- Updated dependencies
  - @graviola/edb-state-hooks@1.4.0

## 2.0.0

### Minor Changes

- stabelize, streamline query hooks, cleanup

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.4.0
  - @graviola/edb-state-hooks@1.3.0

## 1.1.5

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.3.0
  - @graviola/edb-state-hooks@1.2.5

## 1.1.4

### Patch Changes

- make workspace depenedncies peer depenedncies
- Updated dependencies
  - @graviola/edb-state-hooks@1.2.4
  - @graviola/edb-core-utils@1.2.3

## 1.1.3

### Patch Changes

- better linked data handling
- Updated dependencies
  - @graviola/edb-state-hooks@1.2.3

## 1.1.2

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup
- Updated dependencies
  - @graviola/edb-state-hooks@1.2.2
  - @graviola/edb-core-utils@1.2.2

## 1.1.1

### Patch Changes

- updated to react-query version 5 and fixes
- Updated dependencies
  - @graviola/edb-state-hooks@1.2.1
  - @graviola/edb-core-utils@1.2.1

## 1.1.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

### Patch Changes

- Updated dependencies
  - @graviola/edb-state-hooks@1.2.0
  - @graviola/edb-core-utils@1.2.0
