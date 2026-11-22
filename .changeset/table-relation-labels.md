---
"@graviola/sparql-schema": patch
"@graviola/edb-table-renderer-sparql-select": patch
"@graviola/edb-table-components": patch
---

Relation columns of `SemanticTable` (rowShape `sparql-select`) show the related entity's label again. Two causes: since the April 2026 Jena fix, `jsonSchema2Select` projects a relation's primary fields as `<key>_label_pri` / `<key>_description_pri`, but the table cells still read `<key>_label` / `<key>_description` (they now read `_pri` and fall back to the old names); and stores built with a stub schema reference `<Type>Stub`, for which no primary fields were found (they now use those of `<Type>`, for single and array relations).
