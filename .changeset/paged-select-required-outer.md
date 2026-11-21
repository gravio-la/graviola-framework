---
"@graviola/sparql-schema": patch
---

Paged list queries (`jsonSchema2Select` with `limit`/`offset`) bind required properties in the outer query again. The type-first subquery projects `?entity` only, so required columns such as a type's `name` came back empty (`SAMPLE(?name) AS ?name_single` unbound) and could not be sorted — e.g. the name column of `SemanticTable` stayed blank for every type whose label field is required.
