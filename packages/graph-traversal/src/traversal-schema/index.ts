import type { GraphTraversalFilterOptions } from "@graviola/edb-core-types";
import { isJSONSchema, resolveSchema } from "@graviola/json-schema-utils";
import {
  type IncludeTree,
  resolveEffectiveMaxRecursion,
} from "@graviola/typed-query-types";
import type { JSONSchema7 } from "json-schema";

import { dereferenceSchema } from "./dereferenceSchema";
import {
  orderByPropertyKeys,
  projectSchema,
  shouldIncludeProperty,
} from "./projectSchema";
import type { DereferenceContext, TraversalSchema } from "./types";

/**
 * Prepare a JSON Schema for graph traversal / SPARQL CONSTRUCT generation.
 *
 * Single pass: only `$ref`-resolve properties that survive the selection set
 * (`select` / `include` / `omit`). A full dereference-then-project path is
 * still available via {@link dereferenceSchema} + {@link projectSchema} for
 * callers that need the phases separately.
 *
 * @template T - Type to derive filter patterns from
 */
export function buildTraversalSchema<T = any>(
  schema: JSONSchema7,
  filterOptions: GraphTraversalFilterOptions<T> = {} as GraphTraversalFilterOptions<T>,
): TraversalSchema {
  // Fast path: project-aware walk that only expands selected properties.
  // Falls back to the historical two-phase path when no selection signal is
  // present and includeRelationsByDefault is true (loadOne default), because
  // that case still needs full expansion of the CBD.
  const hasSelection =
    filterOptions.select != null ||
    filterOptions.include != null ||
    filterOptions.omit != null ||
    filterOptions.includeRelationsByDefault === false;

  if (hasSelection) {
    const projected = projectAwareDereference(schema, filterOptions, schema, 0);
    return {
      ...projected,
      _traversalSchema: true,
    } as TraversalSchema;
  }

  // Full CBD expansion (loadOne without an explicit selection).
  const context: DereferenceContext = {
    rootSchema: schema,
    filterOptions,
    visitedRefs: new Set(),
    includeCursor: filterOptions.include as
      | Record<string, IncludeTree>
      | undefined,
    depth: 0,
  };
  const dereferenced = dereferenceSchema(schema, context);
  const projected = projectSchema(dereferenced, filterOptions, schema, 0);
  return {
    ...projected,
    _traversalSchema: true,
  } as TraversalSchema;
}

/**
 * Resolve `$ref`s only for properties that {@link shouldIncludeProperty} keeps,
 * and project nested schemas in the same walk. Memoized by
 * `(refPath, includeKey, depth)` so cross-linked dense schemas stay cheap.
 */
function projectAwareDereference(
  schema: JSONSchema7,
  filterOptions: GraphTraversalFilterOptions,
  rootSchema: JSONSchema7,
  depth: number,
  visitedRefs: Set<string> = new Set(),
  includeCursor?: Record<string, IncludeTree>,
  memo: Map<string, JSONSchema7> = new Map(),
): JSONSchema7 {
  if (depth > 50) return schema;

  if (schema.$ref) {
    const refPath = schema.$ref;
    const includeKey = includeCursor
      ? JSON.stringify(Object.keys(includeCursor).sort())
      : "";
    const memoKey = `${refPath}|${includeKey}|${depth}`;
    const cached = memo.get(memoKey);
    if (cached) return cached;

    if (visitedRefs.has(refPath)) {
      const budget = resolveEffectiveMaxRecursion({
        include: includeCursor,
        defaultMaxRecursion: 0,
      });
      if (budget <= 0) {
        const stub: JSONSchema7 = {
          type: "object",
          properties: { "@id": { type: "string" } },
        };
        memo.set(memoKey, stub);
        return stub;
      }
    }

    const resolved = resolveSchema(rootSchema, refPath, rootSchema);
    if (!resolved || !isJSONSchema(resolved as JSONSchema7)) {
      return schema;
    }
    const nextVisited = new Set(visitedRefs);
    nextVisited.add(refPath);
    const out = projectAwareDereference(
      resolved as JSONSchema7,
      filterOptions,
      rootSchema,
      depth + 1,
      nextVisited,
      includeCursor,
      memo,
    );
    memo.set(memoKey, out);
    return out;
  }

  const excludeJsonLd = filterOptions.excludeJsonLdMetadata !== false;
  if (!schema.properties) {
    // Arrays: project items
    if (schema.type === "array" && schema.items) {
      const items = Array.isArray(schema.items)
        ? schema.items[0]
        : schema.items;
      if (items && typeof items === "object" && !Array.isArray(items)) {
        return {
          ...schema,
          items: projectAwareDereference(
            items as JSONSchema7,
            filterOptions,
            rootSchema,
            depth,
            visitedRefs,
            includeCursor,
            memo,
          ),
        };
      }
    }
    return schema;
  }

  const newProperties: Record<string, JSONSchema7> = {};
  for (const [propName, propSchema] of Object.entries(schema.properties)) {
    if (excludeJsonLd && propName.startsWith("@")) continue;
    if (typeof propSchema === "boolean") continue;

    // Resolve one hop so shouldIncludeProperty sees @id on relationships.
    let resolvedProp = propSchema as JSONSchema7;
    if (resolvedProp.$ref) {
      const r = resolveSchema(rootSchema, resolvedProp.$ref, rootSchema);
      if (r && isJSONSchema(r as JSONSchema7)) {
        resolvedProp = r as JSONSchema7;
      }
    }
    // Array items $ref
    if (
      resolvedProp.type === "array" &&
      resolvedProp.items &&
      !Array.isArray(resolvedProp.items) &&
      (resolvedProp.items as JSONSchema7).$ref
    ) {
      const itemRef = (resolvedProp.items as JSONSchema7).$ref!;
      const itemResolved = resolveSchema(rootSchema, itemRef, rootSchema);
      if (itemResolved && isJSONSchema(itemResolved as JSONSchema7)) {
        resolvedProp = {
          ...resolvedProp,
          items: itemResolved as JSONSchema7,
        };
      }
    }

    const { include } = shouldIncludeProperty(
      propName,
      resolvedProp,
      filterOptions,
    );
    if (!include) continue;

    const includeValue = filterOptions.include?.[propName];
    const nestedInclude =
      typeof includeValue === "object" && includeValue !== null
        ? (includeValue.include as Record<string, IncludeTree> | undefined)
        : undefined;
    const nestedSelect =
      typeof includeValue === "object" && includeValue !== null
        ? includeValue.select
        : undefined;
    const nestedOmit =
      typeof includeValue === "object" && includeValue !== null
        ? includeValue.omit
        : undefined;
    const nestedWhere =
      typeof includeValue === "object" && includeValue !== null
        ? includeValue.where
        : undefined;
    const nestedMaxRecursion =
      typeof includeValue === "object" &&
      includeValue !== null &&
      typeof (includeValue as { maxRecursion?: number }).maxRecursion ===
        "number"
        ? (includeValue as { maxRecursion: number }).maxRecursion
        : undefined;

    // Merge orderBy keys into nested select
    let effectiveSelect = nestedSelect as Record<string, boolean> | undefined;
    if (
      typeof includeValue === "object" &&
      includeValue !== null &&
      (includeValue as { orderBy?: unknown }).orderBy &&
      effectiveSelect
    ) {
      effectiveSelect = { ...effectiveSelect };
      for (const key of orderByPropertyKeys(
        (includeValue as { orderBy?: unknown }).orderBy as never,
      )) {
        effectiveSelect[key] = true;
      }
    }

    const nestedFilterOptions: GraphTraversalFilterOptions = {
      ...filterOptions,
      include: nestedInclude as GraphTraversalFilterOptions["include"],
      select: effectiveSelect,
      omit: nestedOmit as never,
      where: nestedWhere,
      ...(nestedMaxRecursion === 0 ? { includeRelationsByDefault: false } : {}),
    };

    // When this property has an explicit include entry, the nested cursor is
    // that entry's `.include` (possibly undefined). Do NOT fall back to the
    // parent cursor — that would keep expanding past the requested depth.
    const nextIncludeCursor: Record<string, IncludeTree> | undefined =
      includeValue && typeof includeValue === "object"
        ? ((includeValue as { include?: Record<string, IncludeTree> })
            .include ?? undefined)
        : includeCursor;

    let processed = projectAwareDereference(
      propSchema as JSONSchema7,
      nestedFilterOptions,
      rootSchema,
      depth + 1,
      visitedRefs,
      nextIncludeCursor,
      memo,
    );

    if (nestedMaxRecursion === 0) {
      const orderKeys = orderByPropertyKeys(
        typeof includeValue === "object" && includeValue !== null
          ? ((includeValue as { orderBy?: unknown }).orderBy as never)
          : undefined,
      );
      const stubEntity = (entity: JSONSchema7): JSONSchema7 => {
        if (!entity.properties) return entity;
        const stubProps: Record<string, JSONSchema7> = {};
        if (entity.properties["@id"]) {
          stubProps["@id"] = entity.properties["@id"] as JSONSchema7;
        }
        for (const key of orderKeys) {
          if (entity.properties[key]) {
            stubProps[key] = entity.properties[key] as JSONSchema7;
          }
        }
        if (Object.keys(stubProps).length === 0) return entity;
        return {
          ...entity,
          properties: stubProps,
          required: entity.required?.filter((r) => r in stubProps),
        };
      };
      if (processed.type === "array" && processed.items) {
        const items = Array.isArray(processed.items)
          ? processed.items[0]
          : processed.items;
        if (items && typeof items === "object") {
          processed = {
            ...processed,
            items: stubEntity(items as JSONSchema7),
          };
        }
      } else {
        processed = stubEntity(processed);
      }
    }

    newProperties[propName] = processed;
  }

  return {
    ...schema,
    properties: newProperties,
    required: schema.required?.filter((r) => r in newProperties),
  };
}

export type { TraversalSchema, ProjectedSchema } from "./types";
export { projectSchema } from "./projectSchema";
export { dereferenceSchema } from "./dereferenceSchema";
