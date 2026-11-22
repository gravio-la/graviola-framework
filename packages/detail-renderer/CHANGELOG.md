# @graviola/edb-detail-renderer

## 0.8.4

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/edb-state-hooks@1.9.0

## 0.8.3

### Patch Changes

- Add responsive **list** and **table** presentation to `SemanticTable` (`viewMode`, `listBreakpointPx`, toolbar list/table toggle). Introduce `SemanticTableListView` with schema-driven list rows, quick filter (client-side when the page is fully loaded, otherwise server-side via store FTS / typed search / `filterMany`), and shared table callbacks. Export `flatResultToDocument`, list-item `hideItemActions`, and `TableAppConfig` view-mode settings. Storybook stories and structural-dispatch docs.
- Updated dependencies
  - @graviola/edb-core-utils@1.7.2
  - @graviola/edb-detail-renderer-core@0.6.2
  - @graviola/semantic-jsonform-types@1.5.4
  - @graviola/edb-data-mapping@0.5.2
  - @graviola/edb-state-hooks@1.8.5
  - @graviola/edb-ui-utils@0.4.7

## 0.8.2

### Patch Changes

- Updated dependencies
  - @graviola/semantic-jsonform-types@1.5.3
  - @graviola/edb-state-hooks@1.8.4

## 0.8.1

### Patch Changes

- 6514d54: Inline array items show display names from common identity fields; default detail `maxDepth` is 6. Detail and semantic-views align on nesting depth.
- Updated dependencies [285bb34]
- Updated dependencies [3c213ca]
- Updated dependencies [c1f33f8]
- Updated dependencies [929d3f8]
- Updated dependencies [11d2f90]
  - @graviola/edb-state-hooks@1.8.3
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-ui-utils@0.4.6
  - @graviola/semantic-jsonform-types@1.5.2
  - @graviola/edb-core-utils@1.7.1
  - @graviola/edb-detail-renderer-core@0.6.1
  - @graviola/edb-data-mapping@0.5.1

## 0.8.0

### Minor Changes

- 34ce6b4: Remove the 'Move to trash' action: it never trashed anything. Soft delete will return as a store capability.

### Patch Changes

- @graviola/edb-state-hooks@1.8.2

## 0.7.0

### Minor Changes

- 5363fad: Add `DetailNestingOptions` and `NestedSection` for compact, foldable detail-view nesting. Opt in via `DetailViewConfig.nesting` or per-scope `options.nesting` in detail UI schemas.
- 5363fad: Add opt-in `relationVia` UI-schema option and `RelationViaRenderer` for projecting arrays of reification/intermediate nodes onto their target entities with grouped qualifier lines.

### Patch Changes

- e46e114: edb-core-utils: changes since 1.6.1 plus the wave-1 review cleanup.
  - New since 1.6.1: thumbnail URL helpers (`applyResolveThumbnailUrl`, `thumbnailWidthHint`, …), calc recalculation support, `resolveSparqlFeatures`.
  - `encodeIRI`/`decodeIRI` now use base64url over UTF-8: safe in URL paths and query strings, no browser crash on non-ASCII IRIs. `decodeIRI` still accepts the old standard-base64 values.
  - Removed helpers that duplicated lodash or the platform: `camelCaseToTitleCase` (use lodash `startCase`), `leftpad` (use `padStart`), `ellipsis`, `resolveObj`.
  - Removed unused exports: `hexToRGBA`, `index2letter`, `foldInner2Outer`, `replaceJSONLD`, the permission constants, `isUndefOrEmpty`. `filterJSONLD` and `getJSDate` are no longer exported. `NamedEntityData`/`NamedAndTypedEntity` now come only from `@graviola/edb-core-types`.
  - Tests run on `bun test`.

  Consumers: property labels now use lodash `startCase` (e.g. "My IRI" instead of "My I R I").

- Updated dependencies [f4f4667]
- Updated dependencies [e46e114]
- Updated dependencies [85bfb6e]
- Updated dependencies [5363fad]
- Updated dependencies [35bd287]
- Updated dependencies [6c6d19c]
- Updated dependencies [fb7f475]
- Updated dependencies [5363fad]
- Updated dependencies [7c6208f]
  - @graviola/edb-core-types@1.8.0
  - @graviola/edb-core-utils@1.7.0
  - @graviola/edb-detail-renderer-core@0.6.0
  - @graviola/edb-data-mapping@0.5.0
  - @graviola/json-schema-utils@1.8.0
  - @graviola/edb-state-hooks@1.8.1
  - @graviola/semantic-jsonform-types@1.5.1
  - @graviola/edb-ui-utils@0.4.5

## 0.6.0

### Minor Changes

- 184c8e9: Card presentation system: `CardPresentation` registry, secondary field inference, card actions, M3 card layout variants (orientation, size, expandable, media overlay), and `SemanticViewCore` card wiring.

### Patch Changes

- Updated dependencies [184c8e9]
- Updated dependencies [0c6b37a]
  - @graviola/edb-core-types@1.7.0
  - @graviola/semantic-jsonform-types@1.5.0
  - @graviola/edb-detail-renderer-core@0.5.0
  - @graviola/edb-state-hooks@1.8.0
  - @graviola/edb-data-mapping@0.4.3
  - @graviola/edb-core-utils@1.6.1
  - @graviola/json-schema-utils@1.7.2
  - @graviola/edb-ui-utils@0.4.4

## 0.5.2

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-types@1.6.0
  - @graviola/edb-core-utils@1.6.0
  - @graviola/edb-data-mapping@0.4.2
  - @graviola/edb-detail-renderer-core@0.4.2
  - @graviola/semantic-jsonform-types@1.4.12
  - @graviola/edb-state-hooks@1.7.4
  - @graviola/json-schema-utils@1.7.1
  - @graviola/edb-ui-utils@0.4.3

## 0.5.1

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.7.0
  - @graviola/edb-detail-renderer-core@0.4.1
  - @graviola/edb-state-hooks@1.7.3
  - @graviola/edb-ui-utils@0.4.2
  - @graviola/semantic-jsonform-types@1.4.11

## 0.5.0

### Minor Changes

- 3fdd17b: Image parity for the JSON-LD table row shape. New `ImageValueRenderer` (selected structurally via `format: "uri"` + `contentMediaType: "image/*"`, or explicitly via `valueRenderer: "image"`) with `imageUriTester` in detail-renderer-core. The jsonld column registry gains a primary-column entry (`jsonld:primary`): the property declared as `primaryFields[typeName].label` now renders avatar + clickable label (opens the detail view), mirroring the sparql-select row shape. `TableTesterContext` carries an optional `primaryField` declaration and `SemanticTable` forwards it; jsonld primary column ordering fixed.

### Patch Changes

- Updated dependencies [3fdd17b]
  - @graviola/edb-detail-renderer-core@0.4.0
  - @graviola/edb-state-hooks@1.7.2
  - @graviola/semantic-jsonform-types@1.4.10

## 0.4.1

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-advanced-components@1.7.1
  - @graviola/edb-data-mapping@0.4.1
  - @graviola/edb-detail-renderer-core@0.3.1
  - @graviola/json-schema-utils@1.6.1
  - @graviola/semantic-jsonform-types@1.4.9
  - @graviola/edb-state-hooks@1.7.1
  - @graviola/edb-ui-utils@0.4.1

## 0.4.0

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
  - @graviola/edb-advanced-components@1.7.0
  - @graviola/edb-data-mapping@0.4.0
  - @graviola/edb-detail-renderer-core@0.3.0
  - @graviola/edb-state-hooks@1.7.0
  - @graviola/edb-ui-utils@0.4.0
  - @graviola/json-schema-utils@1.6.0
  - @graviola/semantic-jsonform-types@1.4.8

## 0.3.0

### Minor Changes

- Extract headless detail-view logic into `@graviola/edb-detail-renderer-core` (JSON Forms UISchema tree dispatch, testers, chips resolution). The MUI package now wraps core with layout/control renderers including `TopLevelLayout` for header + body.

  **BREAKING**: `DetailUISchema` flat dot-path maps are replaced by JSON Forms `UISchemaElement` trees; use `generateDefaultDetailUISchema` with `skipScope` / `scopeOverride`.

  Export `extractTypeIRI` from `@graviola/json-schema-utils`.

### Patch Changes

- Updated dependencies
  - @graviola/edb-detail-renderer-core@0.2.0
  - @graviola/json-schema-utils@1.5.8
  - @graviola/edb-state-hooks@1.6.9
  - @graviola/edb-advanced-components@1.6.10
  - @graviola/edb-data-mapping@0.3.8
