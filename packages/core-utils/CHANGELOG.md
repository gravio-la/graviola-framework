# @slub/edb-core-utils

## 1.7.2

### Patch Changes

- Add responsive **list** and **table** presentation to `SemanticTable` (`viewMode`, `listBreakpointPx`, toolbar list/table toggle). Introduce `SemanticTableListView` with schema-driven list rows, quick filter (client-side when the page is fully loaded, otherwise server-side via store FTS / typed search / `filterMany`), and shared table callbacks. Export `flatResultToDocument`, list-item `hideItemActions`, and `TableAppConfig` view-mode settings. Storybook stories and structural-dispatch docs.

## 1.7.1

### Patch Changes

- 11d2f90: Add `shortLabelForIri` for stable human-readable labels from IRIs (shared by entity-embed and linked-markdown-renderer).

## 1.7.0

### Minor Changes

- e46e114: edb-core-utils: changes since 1.6.1 plus the wave-1 review cleanup.
  - New since 1.6.1: thumbnail URL helpers (`applyResolveThumbnailUrl`, `thumbnailWidthHint`, …), calc recalculation support, `resolveSparqlFeatures`.
  - `encodeIRI`/`decodeIRI` now use base64url over UTF-8: safe in URL paths and query strings, no browser crash on non-ASCII IRIs. `decodeIRI` still accepts the old standard-base64 values.
  - Removed helpers that duplicated lodash or the platform: `camelCaseToTitleCase` (use lodash `startCase`), `leftpad` (use `padStart`), `ellipsis`, `resolveObj`.
  - Removed unused exports: `hexToRGBA`, `index2letter`, `foldInner2Outer`, `replaceJSONLD`, the permission constants, `isUndefOrEmpty`. `filterJSONLD` and `getJSDate` are no longer exported. `NamedEntityData`/`NamedAndTypedEntity` now come only from `@graviola/edb-core-types`.
  - Tests run on `bun test`.

  Consumers: property labels now use lodash `startCase` (e.g. "My IRI" instead of "My I R I").

- 7c6208f: Security: IRIs are validated before they are placed into SPARQL queries and updates, and the REST server rejects invalid entity IRIs with `400 invalid_entity_iri`. `@graviola/edb-core-utils` adds `isSafeIri`, `assertSafeIri` and `InvalidIriError`; `@graviola/sparql-schema` adds `iriRef`, `sparqlStringLiteral` (full escaping) and `toSparqlVariableName` (replacing three local copies).

### Patch Changes

- Updated dependencies [f4f4667]
  - @graviola/edb-core-types@1.8.0

## 1.6.1

### Patch Changes

- Updated dependencies [184c8e9]
  - @graviola/edb-core-types@1.7.0

## 1.6.0

### Minor Changes

- Publish the entity preview API added in "feat: add entity preview types and extraction utilities" (`extractEntityPreview`, `resolvePreviewDisplay` in core-utils; preview/card presentation types in core-types) — the feature landed without a changeset, so registry versions predate exports that already-published dependents (detail-renderer, state-hooks) import.

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-types@1.6.0

## 1.5.8

### Patch Changes

- fix version pinning issues

## 1.5.7

### Patch Changes

- fixing wrong package pinning in release pipeline

## 1.5.2

### Patch Changes

- packaging fixes

## 1.5.1

### Patch Changes

- fixing catalog packaging

## 1.5.0

### Minor Changes

- typesafe filters and redesigned sparql and graph extraction architecture, bug fixes, api stabilisation, features

## 1.4.0

### Minor Changes

- stabelize, streamline query hooks, cleanup

## 1.3.0

### Minor Changes

- adding paginated generic list items

## 1.2.3

### Patch Changes

- make workspace depenedncies peer depenedncies

## 1.2.2

### Patch Changes

- cleaned up interfaces and simplified initialization of provider and initial setup

## 1.2.1

### Patch Changes

- updated to react-query version 5 and fixes

## 1.2.0

### Minor Changes

- massive refactoring due to separation of dependencies in order to publish the library for universal reuse

## 1.1.0

### Minor Changes

- stabilizing interfaces and make UX and Design improvements in all areas, translation and behavioral adaptation
