# @graviola/edb-table-renderer-sparql-select

## 0.1.14

### Patch Changes

- Republish the relation-label cell reader. 0.1.13 was packed before this package's own build finished (`release` waited only on `^build`), so the tarball still contained the previous dist. The reader itself is unchanged from 0.1.13's source: `primaryFieldValue` reads `<path>_pri` and falls back to `<path>`.

## 0.1.13

### Patch Changes

- 4a99a61: Relation columns of `SemanticTable` (rowShape `sparql-select`) show the related entity's label again. Two causes: since the April 2026 Jena fix, `jsonSchema2Select` projects a relation's primary fields as `<key>_label_pri` / `<key>_description_pri`, but the table cells still read `<key>_label` / `<key>_description` (they now read `_pri` and fall back to the old names); and stores built with a stub schema reference `<Type>Stub`, for which no primary fields were found (they now use those of `<Type>`, for single and array relations).

## 0.1.12

### Patch Changes

- Updated dependencies [0188193]
  - @graviola/edb-state-hooks@1.9.0
  - @graviola/edb-basic-components@1.6.4

## 0.1.11

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-utils@1.7.2
  - @graviola/edb-data-mapping@0.5.2
  - @graviola/edb-state-hooks@1.8.5
  - @graviola/edb-basic-components@1.6.3

## 0.1.10

### Patch Changes

- @graviola/edb-state-hooks@1.8.4
- @graviola/edb-basic-components@1.6.2

## 0.1.9

### Patch Changes

- Updated dependencies [285bb34]
- Updated dependencies [3c213ca]
- Updated dependencies [c1f33f8]
- Updated dependencies [12c1ee4]
- Updated dependencies [11d2f90]
  - @graviola/edb-state-hooks@1.8.3
  - @graviola/json-schema-utils@1.9.0
  - @graviola/edb-table-types@0.2.2
  - @graviola/edb-core-utils@1.7.1
  - @graviola/edb-basic-components@1.6.1
  - @graviola/meta-schema@0.2.1
  - @graviola/edb-table-mrt-adapter@0.1.4
  - @graviola/edb-data-mapping@0.5.1

## 0.1.8

### Patch Changes

- Updated dependencies [34ce6b4]
  - @graviola/edb-basic-components@1.6.0
  - @graviola/edb-state-hooks@1.8.2

## 0.1.7

### Patch Changes

- Updated dependencies [f4f4667]
- Updated dependencies [e46e114]
- Updated dependencies [85bfb6e]
- Updated dependencies [35bd287]
- Updated dependencies [6c6d19c]
- Updated dependencies [ed91138]
- Updated dependencies [fb7f475]
- Updated dependencies [7c6208f]
  - @graviola/edb-core-types@1.8.0
  - @graviola/edb-core-utils@1.7.0
  - @graviola/edb-data-mapping@0.5.0
  - @graviola/json-schema-utils@1.8.0
  - @graviola/edb-state-hooks@1.8.1
  - @graviola/meta-schema@0.2.0
  - @graviola/edb-basic-components@1.5.6
  - @graviola/edb-table-types@0.2.1
  - @graviola/edb-table-mrt-adapter@0.1.3

## 0.1.6

### Patch Changes

- Updated dependencies [184c8e9]
- Updated dependencies [0c6b37a]
  - @graviola/edb-core-types@1.7.0
  - @graviola/edb-state-hooks@1.8.0
  - @graviola/edb-data-mapping@0.4.3
  - @graviola/edb-core-utils@1.6.1
  - @graviola/edb-basic-components@1.5.5
  - @graviola/json-schema-utils@1.7.2

## 0.1.5

### Patch Changes

- Updated dependencies
  - @graviola/edb-core-types@1.6.0
  - @graviola/edb-core-utils@1.6.0
  - @graviola/edb-data-mapping@0.4.2
  - @graviola/edb-state-hooks@1.7.4
  - @graviola/json-schema-utils@1.7.1
  - @graviola/edb-basic-components@1.5.4

## 0.1.4

### Patch Changes

- Updated dependencies
  - @graviola/json-schema-utils@1.7.0
  - @graviola/edb-state-hooks@1.7.3
  - @graviola/edb-basic-components@1.5.3

## 0.1.3

### Patch Changes

- Updated dependencies [3fdd17b]
  - @graviola/edb-table-types@0.2.0
  - @graviola/edb-state-hooks@1.7.2
  - @graviola/edb-table-mrt-adapter@0.1.2
  - @graviola/edb-basic-components@1.5.2

## 0.1.2

### Patch Changes

- fix version pinning issues
- Updated dependencies
  - @graviola/edb-basic-components@1.5.1
  - @graviola/edb-core-types@1.5.1
  - @graviola/edb-core-utils@1.5.8
  - @graviola/edb-data-mapping@0.4.1
  - @graviola/json-schema-utils@1.6.1
  - @graviola/edb-state-hooks@1.7.1
  - @graviola/edb-table-mrt-adapter@0.1.1
  - @graviola/edb-table-types@0.1.1

## 0.1.1

### Patch Changes

- Updated dependencies
  - @graviola/edb-basic-components@1.5.0
  - @graviola/edb-core-types@1.5.0
  - @graviola/edb-data-mapping@0.4.0
  - @graviola/edb-state-hooks@1.7.0
  - @graviola/json-schema-utils@1.6.0
  - @graviola/edb-core-utils@1.5.7
