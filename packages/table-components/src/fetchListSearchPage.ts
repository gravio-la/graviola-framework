import type { CrudDatastoreStore } from "@graviola/edb-state-hooks";
import type { PaginationState } from "@tanstack/table-core";
import { hasCapability } from "@graviola/store-core";

import type { ListSearchStrategy } from "./resolveListSearchStrategy";

export type ListSearchFetchResult = {
  mode: "jsonld";
  documents: unknown[];
  /** When known, total hits for pagination (server strategies). */
  searchTotal?: number;
};

export async function fetchListSearchPage(
  dataStore: CrudDatastoreStore,
  typeName: string,
  search: string,
  strategy: ListSearchStrategy,
  pagination: PaginationState,
  loadAllAtOnce: boolean,
  filterManyOptions: Record<string, unknown> | undefined,
  upperLimit: number,
): Promise<ListSearchFetchResult | null> {
  const q = search.trim();
  if (!q || strategy === "client") {
    return null;
  }

  const limit = loadAllAtOnce ? upperLimit : pagination.pageSize;
  const offset = loadAllAtOnce ? 0 : pagination.pageIndex * pagination.pageSize;

  const storeAny = dataStore as CrudDatastoreStore & {
    searchDocuments?: (
      typeName: string,
      text: string,
      options?: { limit?: number; offset?: number },
    ) => Promise<{ documents?: unknown[]; estimatedTotalHits?: number }>;
  };

  if (strategy === "document-search" && storeAny.searchDocuments) {
    const res = await storeAny.searchDocuments(typeName, q, { limit, offset });
    return {
      mode: "jsonld",
      documents: res.documents ?? [],
      searchTotal: res.estimatedTotalHits ?? res.documents?.length,
    };
  }

  if (strategy === "filter-many" && hasCapability(dataStore, "filters")) {
    const documents = await dataStore.filterMany(typeName, {
      ...filterManyOptions,
      searchString: q,
      pagination: loadAllAtOnce ? undefined : pagination,
      limit,
    } as never);
    return {
      mode: "jsonld",
      documents: documents ?? [],
      searchTotal: documents?.length,
    };
  }

  if (strategy === "typed-list" && hasCapability(dataStore, "searches")) {
    const fetchLimit = offset + limit + 1;
    const entities = await dataStore.findEntityByTypeName(
      typeName,
      q,
      fetchLimit,
    );
    const pageEntities = entities.slice(offset, offset + limit);
    const entityIRIs = pageEntities
      .map((e) => e.entityIRI)
      .filter((iri): iri is string => Boolean(iri));

    let documents: unknown[] = [];
    if (
      entityIRIs.length > 0 &&
      hasCapability(dataStore, "filters") &&
      dataStore.filterMany
    ) {
      documents = await dataStore.filterMany(typeName, {
        entityIRIs,
        limit: entityIRIs.length,
      } as never);
    } else {
      documents = pageEntities.map((e) => ({
        "@id": e.entityIRI,
        "@type": e.typeIRI,
        name: e.label ?? e.name,
        description: e.description,
        image: e.image,
      }));
    }

    const hasMore = entities.length > offset + limit;
    const searchTotal = hasMore
      ? offset + limit + 1
      : offset + pageEntities.length;

    return {
      mode: "jsonld",
      documents,
      searchTotal,
    };
  }

  if (hasCapability(dataStore, "lists") && dataStore.list) {
    const documents = await dataStore.list(typeName, limit, {
      search: q,
      pagination: loadAllAtOnce ? undefined : pagination,
    });
    return {
      mode: "jsonld",
      documents: documents ?? [],
    };
  }

  return null;
}
