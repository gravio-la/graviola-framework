# @slub/edb-graph-traversal

## 1.8.2

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.7.2

## 1.8.1

### Patch Changes

- 285bb34: **Migration:** `filterOne` / `loadDocumentAsync` no longer include named-entity relations unless you pass `include` (Prisma-like default). Apps that load and write back whole entities must pass explicit `include` for each relation, or set `defaultFilterOptions.includeRelationsByDefault: true` on the SPARQL store provider. Legacy `loadOne` still defaults to including relations.
- Updated dependencies [c1f33f8]
- Updated dependencies [11d2f90]
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-core-utils@1.7.1

## 1.8.0

### Minor Changes

- 34ce6b4: Remove unused exports and the alias `extractCBDShouldHalt`; internal helpers are no longer exported; selection-depth helpers are imported from `@graviola/typed-query-types` directly; tests run on bun; `edb-core-types`/`edb-global-types` are regular dependencies.
- 34ce6b4: Remove unused exports (cast helpers, variable helpers, trash queries, field-mapping select, loadEntityBasics); internal query builders and filter operators are no longer exported. Filters use CONTAINS/STRSTARTS instead of REGEX, and LIMIT/OFFSET must be non-negative integers. graph-traversal exports `isNestedFilterOptions` and `extractNestedFilterOptions`.

### Patch Changes

- 34ce6b4: README rewrite.

## 1.7.0

### Minor Changes

- 8c5c380: Rename schema-prep APIs away from the "normalize" misnomer: dereference + project → traversal schema.
  - `@graviola/edb-graph-traversal`: `normalizeSchema` → `buildTraversalSchema`, `NormalizedSchema` → `TraversalSchema` (`_traversalSchema`), `resolveAllRefs` → `dereferenceSchema`, `applyFilters` → `projectSchema`; module path `normalizer/` → `traversal-schema/`. Reserve "normalize"/"canonicalize" for true normal-form transforms (e.g. `canonicalizeSchemaForFingerprint`).
  - `@graviola/sparql-schema`: `normalizedSchema2construct` → `traversalSchema2construct`.
  - `@graviola/edb-import-staging`: `normalizeStagedDocument` → `prepareStagedDocument`.

  **Breaking:** no legacy aliases — update imports and call sites to the new names.

### Patch Changes

- Updated dependencies [e46e114]
- Updated dependencies [35bd287]
- Updated dependencies [7c6208f]
- Updated dependencies [ae0c83e]
  - @graviola/edb-core-utils@1.7.0
  - @graviola/json-schema-utils@1.8.0
  - @graviola/typed-query-types@0.4.0

## 1.6.4

### Patch Changes

- @graviola/edb-core-utils@1.6.1
- @graviola/json-schema-utils@1.7.2

## 1.6.3

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.6.0
  - @graviola/json-schema-utils@1.7.1

## 1.6.2

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.7.0

## 1.6.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-core-utils@1.5.8
  - @graviola/json-schema-utils@1.6.1

## 1.6.0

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
  - @graviola/edb-core-utils@1.5.7

## 1.5.8

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.5.8
  - @graviola/edb-core-utils@1.5.7

## 1.5.7

### Patch Changes

- fixing wrong package pinning in release pipeline
- Updated dependencies
  - @graviola/json-schema-utils@1.5.7
  - @graviola/edb-core-utils@1.5.7

## 1.5.2

### Patch Changes

- packaging fixes
- Updated dependencies
  - @graviola/json-schema-utils@1.5.2
  - @graviola/edb-core-utils@1.5.2

## 1.5.1

### Patch Changes

- fixing catalog packaging
- Updated dependencies
  - @graviola/json-schema-utils@1.5.1
  - @graviola/edb-core-utils@1.5.1

## 1.5.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.5.0
  - @graviola/edb-core-utils@1.5.0

## 1.3.2

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.4.0
  - @graviola/edb-core-utils@1.4.0

## 1.3.1

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.3.1

## 1.3.0

### Minor Changes

- stabelize, streamline query hooks, cleanup

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.4.0
  - @graviola/json-schema-utils@1.3.0

## 1.2.5

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.3.0

## 1.2.4

### Patch Changes

- make workspace depenedncies peer depenedncies
- Updated dependencies
  - @graviola/json-schema-utils@1.2.4
  - @graviola/edb-core-utils@1.2.3

## 1.2.3

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.2.3

## 1.2.2

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup
- Updated dependencies
  - @graviola/json-schema-utils@1.2.2
  - @graviola/edb-core-utils@1.2.2

## 1.2.1

### Patch Changes

- updated to react-query version 5 and fixes
- Updated dependencies
  - @graviola/json-schema-utils@1.2.1
  - @graviola/edb-core-utils@1.2.1

## 1.2.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.2.0
  - @graviola/edb-core-utils@1.2.0

## 1.1.0

### Minor Changes

- stabilizing interfaces and make UX and Design improvements in all areas, translation and behavioral adaptation

### Patch Changes

- Updated dependencies
  - @slub/edb-core-utils@1.1.0
  - @slub/json-schema-utils@1.1.0
