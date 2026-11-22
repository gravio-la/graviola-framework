# @graviola/rest-store-client

## 0.4.2

### Patch Changes

- @graviola/edb-data-mapping@0.5.2

## 0.4.1

### Patch Changes

- 3c213ca: Thread optional `sort` on `searchDocuments` through live sortable probing, Meilisearch, REST wire, and search hooks.
- Updated dependencies [3c213ca]
  - @graviola/store-core@0.4.1
  - @graviola/edb-data-mapping@0.5.1

## 0.4.0

### Minor Changes

- a6df8f7: Implements the type-scoped `Calc` facet (`calcWarm(typeName, …)`, `readCalcValues(typeName, entityIRIs)`) and reads `calc.rootTypes` from the handshake.

### Patch Changes

- edf5859: Deprecated `AbstractDatastore` and its factories in favour of the capability-composed `Store` from `@graviola/store-core`. No behaviour change.
- Updated dependencies [c449419]
- Updated dependencies [f4f4667]
- Updated dependencies [85bfb6e]
- Updated dependencies [edf5859]
- Updated dependencies [fb7f475]
- Updated dependencies [629d3f5]
- Updated dependencies [cd5f266]
- Updated dependencies [ae0c83e]
  - @graviola/store-core@0.4.0
  - @graviola/edb-core-types@1.8.0
  - @graviola/edb-data-mapping@0.5.0
  - @graviola/edb-global-types@1.3.9
  - @graviola/provenance-types@0.2.0
  - @graviola/typed-query-types@0.4.0

## 0.3.2

### Patch Changes

- 6d44d8d: Legacy REST client store accepts `primaryFields` / `primaryFieldExtracts` for search result label extraction via `edb-data-mapping`.
- Updated dependencies [184c8e9]
- Updated dependencies [0c6b37a]
  - @graviola/edb-core-types@1.7.0
  - @graviola/edb-data-mapping@0.4.3
  - @graviola/edb-global-types@1.3.8
  - @graviola/store-core@0.3.3

## 0.3.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-core-types@1.5.1
  - @graviola/edb-global-types@1.3.8
  - @graviola/store-core@0.3.1
  - @graviola/typed-query-types@0.3.1

## 0.3.0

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
  - @graviola/edb-core-types@1.5.0
  - @graviola/store-core@0.3.0
  - @graviola/typed-query-types@0.3.0
  - @graviola/edb-global-types@1.3.7

## 0.2.0

### Minor Changes

- Add `@graviola/rest-store-client`: HTTP `RESTClientStore` (v1 wire), `LegacyRESTClientStore` (v0 URLs), discovery handshake helpers, shared transport utilities, optional AbstractDatastore shim, specs under `spec/`, and generated OpenAPI 3.1. Delegate `@graviola/restfull-fetch-db-impl` through the new client package and wire `@graviola/rest-store-provider` to use `LegacyRESTClientStore` + shim directly.

### Patch Changes

- Implement `RestTransport` with **ky**: HTTP-status retries (replacing the previous `fetch`-only retry helper), optional `retry` options (`RetryOptions` from ky / `defaultRestTransportRetry`), stable `Idempotency-Key` across ky retries for `mutatingJson`. Remove exports `withRetry`, `defaultRetryPolicy`, and `RetryPolicy`; add `defaultRestTransportRetry` and `RestTransportRetryOptions`.
- Updated dependencies
  - @graviola/store-core@0.2.0
  - @graviola/typed-query-types@0.2.0
  - @graviola/edb-core-types@1.4.8
  - @graviola/edb-global-types@1.3.7
