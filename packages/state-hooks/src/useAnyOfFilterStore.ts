/**
 * Type-safe filtering hook for querying multiple entity types with shared filters
 *
 * Queries each candidate type with the same typed `where` via `filterMany`
 * (no cross-type `getEntitiesWithClassesByFilter` / `buildClassesQuery`).
 *
 * @example
 * ```typescript
 * const {
 *   workshops,
 *   sheds,
 *   patches,
 *   beeStands
 * } = useAnyOfFilterStore<{
 *   workshops: Workshop[],
 *   sheds: Shed[],
 *   patches: Patch[],
 *   beeStands: BeeStand[]
 * }>({
 *   workshops: "Workshop",
 *   sheds: "Shed",
 *   patches: "Patch",
 *   beeStands: "BeeStand"
 * }, {
 *   where: {
 *     geoFeature: {
 *       '@id': feature['@id']
 *     }
 *   }
 * });
 * ```
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import type { StoreDocumentsSearchOptions } from "@graviola/store-core";
import { useDataStore } from "./useDataStore";

/**
 * Type mapping from result keys to their type names
 * Example: { workshops: "Workshop", sheds: "Shed" }
 */
export type TypeMapping = Record<string, string>;

/**
 * Map type mapping to result structure
 * Each key contains an array of the corresponding type
 */
export type AnyOfFilterStoreResult<TResultMap extends Record<string, any[]>> = {
  [K in keyof TResultMap]: TResultMap[K];
};

/**
 * Hook for querying multiple entity types with shared relationship filters.
 *
 * For each mapped type, runs `filterMany(typeName, options)` in parallel and
 * returns the settled map. Types whose schema rejects the shared `where`
 * (unknown property) are returned as empty arrays when the store throws; callers
 * that need hard failures should filter a single type via `useTypedFilterStore`.
 */
export function useAnyOfFilterStore<
  TResultMap extends Record<string, any[]> = Record<string, any[]>,
>(
  typeMapping: TypeMapping,
  options: StoreDocumentsSearchOptions<any> = {},
): UseQueryResult<AnyOfFilterStoreResult<TResultMap>, Error> {
  const { dataStore, ready } = useDataStore();
  const queryClient = useQueryClient();

  return useQuery<AnyOfFilterStoreResult<TResultMap>, Error>({
    queryKey: ["anyOfFilterStore", typeMapping, options],
    queryFn: async () => {
      if (!ready || !dataStore.filterMany) {
        throw new Error("datastore must be ready and support filterMany");
      }

      const typeQueries = Object.entries(typeMapping).map(
        async ([resultKey, typeName]) => {
          const documents = await queryClient.fetchQuery({
            queryKey: [
              "typedDocuments",
              dataStore.typeNameToTypeIRI(typeName),
              options,
            ],
            queryFn: async () => {
              return await dataStore.filterMany!(typeName, options as never);
            },
            staleTime: 0,
          });
          return [resultKey, documents] as const;
        },
      );

      const results = await Promise.all(typeQueries);

      const result = {} as AnyOfFilterStoreResult<TResultMap>;
      for (const [key, documents] of results) {
        result[key as keyof TResultMap] = documents as any;
      }

      return result;
    },
    enabled: Boolean(ready),
    refetchOnWindowFocus: false,
  });
}
