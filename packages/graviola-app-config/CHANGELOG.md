# @graviola/graviola-app-config

## 0.2.4

### Patch Changes

- @graviola/edb-advanced-components@1.7.12
- @graviola/linked-markdown-renderer@0.2.6
- @graviola/semantic-json-form@1.6.12

## 0.2.3

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/edb-state-hooks@1.9.0
  - @graviola/edb-advanced-components@1.7.11
  - @graviola/edb-debug-utils@1.4.11
  - @graviola/edb-detail-renderer@0.8.4
  - @graviola/entity-finder@1.5.11
  - @graviola/edb-basic-renderer@4.2.10
  - @graviola/semantic-json-form@1.6.11
  - @graviola/linked-markdown-renderer@0.2.5

## 0.2.2

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.7.2
  - @graviola/edb-detail-renderer-core@0.6.2
  - @graviola/edb-detail-renderer@0.8.3
  - @graviola/semantic-jsonform-types@1.5.4
  - @graviola/edb-advanced-components@1.7.10
  - @graviola/edb-basic-renderer@4.2.9
  - @graviola/linked-markdown-renderer@0.2.4
  - @graviola/semantic-json-form@1.6.10
  - @graviola/edb-state-hooks@1.8.5
  - @graviola/edb-ui-utils@0.4.7
  - @graviola/entity-finder@1.5.10
  - @graviola/edb-debug-utils@1.4.10

## 0.2.1

### Patch Changes

- Semantic table toolbar: optional create action via `SemanticTable.showCreateEntry` or `GraviolaAppProvider` / `AdbProvider.table` (`showCreate`, `showCreateByType`). Create is an icon button like export and sync. Create, export, and sync overflow into a vertical more menu on narrow widths.
- Updated dependencies
  - @graviola/semantic-jsonform-types@1.5.3
  - @graviola/edb-advanced-components@1.7.9
  - @graviola/edb-detail-renderer@0.8.2
  - @graviola/entity-finder@1.5.9
  - @graviola/semantic-json-form@1.6.9
  - @graviola/edb-state-hooks@1.8.4
  - @graviola/linked-markdown-renderer@0.2.3
  - @graviola/edb-debug-utils@1.4.9
  - @graviola/edb-basic-renderer@4.2.8

## 0.2.0

### Minor Changes

- c1f33f8: Relation pickers can restrict candidate entities via `linkFilters` on the Graviola side-schema (or per-control `options.linkFilter`). Filters use Prisma-style `where` clauses with `{ "$data": "binding.path" }` resolved from the root form at runtime.

### Patch Changes

- Updated dependencies [6514d54]
- Updated dependencies [285bb34]
- Updated dependencies [3c213ca]
- Updated dependencies [c1f33f8]
- Updated dependencies [929d3f8]
- Updated dependencies [12c1ee4]
- Updated dependencies [11d2f90]
  - @graviola/edb-detail-renderer@0.8.1
  - @graviola/edb-state-hooks@1.8.3
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-ui-utils@0.4.6
  - @graviola/edb-advanced-components@1.7.8
  - @graviola/semantic-json-form@1.6.8
  - @graviola/semantic-jsonform-types@1.5.2
  - @graviola/edb-table-types@0.2.2
  - @graviola/edb-core-utils@1.7.1
  - @graviola/edb-debug-utils@1.4.8
  - @graviola/entity-finder@1.5.8
  - @graviola/edb-basic-renderer@4.2.7
  - @graviola/edb-detail-renderer-core@0.6.1
  - @graviola/asset-renderer@0.1.1
  - @graviola/linked-markdown-renderer@0.2.2
  - @graviola/formula-dependency@0.1.2
  - @graviola/search-facet-schema@0.1.4
  - @graviola/sidecar-core@0.1.2

## 0.1.8

### Patch Changes

- Updated dependencies [34ce6b4]
  - @graviola/edb-detail-renderer@0.8.0
  - @graviola/edb-advanced-components@1.7.7
  - @graviola/entity-finder@1.5.7
  - @graviola/semantic-json-form@1.6.7
  - @graviola/edb-state-hooks@1.8.2
  - @graviola/edb-debug-utils@1.4.7

## 0.1.7

### Patch Changes

- Updated dependencies [f4f4667]
- Updated dependencies [e46e114]
- Updated dependencies [5363fad]
- Updated dependencies [35bd287]
- Updated dependencies [6c6d19c]
- Updated dependencies [5363fad]
- Updated dependencies [7c6208f]
  - @graviola/edb-core-types@1.8.0
  - @graviola/edb-core-utils@1.7.0
  - @graviola/edb-advanced-components@1.7.6
  - @graviola/edb-detail-renderer-core@0.6.0
  - @graviola/edb-detail-renderer@0.7.0
  - @graviola/json-schema-utils@1.8.0
  - @graviola/semantic-json-form@1.6.6
  - @graviola/edb-state-hooks@1.8.1
  - @graviola/edb-debug-utils@1.4.6
  - @graviola/entity-finder@1.5.6
  - @graviola/semantic-jsonform-types@1.5.1
  - @graviola/edb-ui-utils@0.4.5
  - @graviola/formula-dependency@0.1.1
  - @graviola/search-facet-schema@0.1.3
  - @graviola/sidecar-core@0.1.1
  - @graviola/edb-table-types@0.2.1

## 0.1.6

### Patch Changes

- Updated dependencies [184c8e9]
- Updated dependencies [0c6b37a]
  - @graviola/edb-core-types@1.7.0
  - @graviola/semantic-jsonform-types@1.5.0
  - @graviola/edb-detail-renderer@0.6.0
  - @graviola/edb-state-hooks@1.8.0
  - @graviola/edb-advanced-components@1.7.5
  - @graviola/edb-core-utils@1.6.1
  - @graviola/edb-debug-utils@1.4.5
  - @graviola/entity-finder@1.5.5
  - @graviola/semantic-json-form@1.6.5
  - @graviola/json-schema-utils@1.7.2
  - @graviola/edb-ui-utils@0.4.4

## 0.1.5

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-types@1.6.0
  - @graviola/edb-core-utils@1.6.0
  - @graviola/edb-advanced-components@1.7.4
  - @graviola/edb-debug-utils@1.4.4
  - @graviola/edb-detail-renderer@0.5.2
  - @graviola/entity-finder@1.5.4
  - @graviola/semantic-json-form@1.6.4
  - @graviola/semantic-jsonform-types@1.4.12
  - @graviola/edb-state-hooks@1.7.4
  - @graviola/json-schema-utils@1.7.1
  - @graviola/edb-ui-utils@0.4.3

## 0.1.4

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.7.0
  - @graviola/edb-detail-renderer@0.5.1
  - @graviola/semantic-json-form@1.6.3
  - @graviola/edb-state-hooks@1.7.3
  - @graviola/edb-ui-utils@0.4.2
  - @graviola/edb-advanced-components@1.7.3
  - @graviola/semantic-jsonform-types@1.4.11
  - @graviola/edb-debug-utils@1.4.3
  - @graviola/entity-finder@1.5.3

## 0.1.3

### Patch Changes

- Updated dependencies [3fdd17b]
  - @graviola/edb-detail-renderer@0.5.0
  - @graviola/edb-state-hooks@1.7.2
  - @graviola/edb-advanced-components@1.7.2
  - @graviola/semantic-jsonform-types@1.4.10
  - @graviola/edb-debug-utils@1.4.2
  - @graviola/entity-finder@1.5.2
  - @graviola/semantic-json-form@1.6.2

## 0.1.2

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-advanced-components@1.7.1
  - @graviola/edb-core-types@1.5.1
  - @graviola/edb-core-utils@1.5.8
  - @graviola/edb-debug-utils@1.4.1
  - @graviola/edb-detail-renderer@0.4.1
  - @graviola/entity-finder@1.5.1
  - @graviola/json-schema-utils@1.6.1
  - @graviola/semantic-json-form@1.6.1
  - @graviola/semantic-jsonform-types@1.4.9
  - @graviola/edb-state-hooks@1.7.1
  - @graviola/edb-ui-utils@0.4.1

## 0.1.1

### Patch Changes

- Updated dependencies
  - @graviola/edb-advanced-components@1.7.0
  - @graviola/edb-core-types@1.5.0
  - @graviola/edb-debug-utils@1.4.0
  - @graviola/edb-detail-renderer@0.4.0
  - @graviola/edb-state-hooks@1.7.0
  - @graviola/edb-ui-utils@0.4.0
  - @graviola/entity-finder@1.5.0
  - @graviola/json-schema-utils@1.6.0
  - @graviola/semantic-json-form@1.6.0
  - @graviola/semantic-jsonform-types@1.4.8
  - @graviola/edb-core-utils@1.5.7
