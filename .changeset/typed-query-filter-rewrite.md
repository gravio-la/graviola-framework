---
"@graviola/typed-query-types": minor
"@graviola/edb-graph-traversal": minor
"@graviola/sparql-schema": minor
"@graviola/sparql-db-impl": minor
"@graviola/prisma-db-impl": minor
"@graviola/store-core": minor
"@graviola/edb-core-types": patch
"@graviola/jsonld-utils": patch
"@graviola/edb-import-staging": patch
"@graviola/edb-maintenance-utils": patch
"@graviola/indexeddb-store-provider": patch
"@graviola/rest-store-server": minor
"@graviola/edb-state-hooks": patch
"@graviola/calc-engine": patch
---

Rewrite the typed where/filter path around a schema-driven `FilterNode` IR (`parseWhere` / `evaluateFilter` / `filterNodeToSparql` / `filterToPrisma`), consolidate reads onto `extractFromGraph`, and drop the legacy propertyWalker, filterValidator, and `buildClassesQuery` paths.

Breaking: unknown where keys throw `QueryParseError`; `include.where` no longer drops parents; relations inside embedded objects follow the root include default; per-call `filterValidationMode` / flavour-typed where options are removed.

Semantics: `every` is vacuously true for entities without related items; `NOT: [...]` excludes every listed branch; `null` filters test for an absent property; `whereToPrisma` is removed in favour of `filterToPrisma`.
