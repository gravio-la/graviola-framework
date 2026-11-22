import { describe, expect, test } from "bun:test";
import type { PrimaryFieldDeclaration } from "@graviola/edb-core-types";
import { loadSearchFacetSchema } from "@graviola/search-facet-schema";
import {
  createChangeBus,
  type BaseStore,
  type Counts,
  type Filters,
  type Lists,
  type Loads,
  type Searches,
  type StoreId,
  type StoreListQuery,
} from "@graviola/store-core";
import {
  createAdaptiveSearchSession,
  createInMemoryTextIndexAdapter,
  executeStoreSearchPage,
  filterEntitiesByPrimaryFields,
  initFulltextSearchStore,
  isQueryRefinementOf,
  normalizeSearchText,
  prepareFulltextIndexes,
  tokenizeSearchText,
  type JsonLdEntity,
} from "../src/index";

const NS = "http://example.org/vocab#";

type PlaceEntity = JsonLdEntity & {
  placeName: string;
  description?: string;
  category?: string;
};

const primaryFields: PrimaryFieldDeclaration = {
  Place: { label: "placeName", description: "description" },
  Note: { label: "title", description: "summary" },
};

function makePlace(
  id: string,
  placeName: string,
  description?: string,
  category?: string,
): PlaceEntity {
  return {
    "@id": `${NS}place/${id}`,
    "@type": `${NS}Place`,
    placeName,
    ...(description !== undefined ? { description } : {}),
    ...(category !== undefined ? { category } : {}),
  };
}

function createMockListStore(
  initialDocs: PlaceEntity[],
  options: { withCounts?: boolean } = {},
) {
  let docs = [...initialDocs];
  const bus = createChangeBus<Record<string, unknown>>();
  const listCalls: Array<{
    typeName: string;
    limit?: number;
    query?: StoreListQuery;
  }> = [];
  const countCalls: Array<{ typeName: string; search?: string }> = [];

  const filterDocs = (search?: string) => {
    const term = search?.trim().toLowerCase() ?? "";
    if (!term) return docs;
    return docs.filter((d) => {
      const text = `${d.placeName} ${d.description ?? ""}`.toLowerCase();
      return text.includes(term);
    });
  };

  const store: BaseStore<Record<string, unknown>> &
    Loads<Record<string, unknown>> &
    Lists<Record<string, unknown>> &
    Partial<Counts<Record<string, unknown>>> = {
    storeId: "mock:list-store" as StoreId,
    typeNameToTypeIRI: (t) => `${NS}${t}`,
    typeIRItoTypeName: (iri) => iri.replace(NS, ""),
    capabilities: {
      identifies: true,
      loads: true,
      lists: true,
      ...(options.withCounts !== false ? { counts: true as const } : {}),
    },
    subscribe: bus.subscribe,
    emit: bus.emit,
    async loadOne(_typeName, iri) {
      return docs.find((d) => d["@id"] === iri) ?? null;
    },
    async list(typeName, limit, query) {
      listCalls.push({ typeName, limit, query });
      const matched = filterDocs(query?.search);
      const pageSize = query?.pagination?.pageSize ?? limit ?? matched.length;
      const offset = query?.pagination
        ? query.pagination.pageIndex * query.pagination.pageSize
        : 0;
      return matched.slice(offset, offset + pageSize);
    },
    ...(options.withCounts !== false
      ? {
          async count(typeName, query) {
            countCalls.push({ typeName, search: query?.search });
            return filterDocs(query?.search).length;
          },
        }
      : {}),
  };

  return {
    store,
    listCalls,
    countCalls,
    setDocs(next: PlaceEntity[]) {
      docs = [...next];
    },
  };
}

describe("queryRefinement", () => {
  test("normalizes whitespace, case, and diacritics", () => {
    expect(normalizeSearchText("  München   Café  ")).toBe("munchen cafe");
    expect(normalizeSearchText("  München  ", { foldDiacritics: false })).toBe(
      "münchen",
    );
    expect(normalizeSearchText("Berlin", { caseSensitive: true })).toBe(
      "Berlin",
    );
    expect(tokenizeSearchText("  berlin   museum ")).toEqual([
      "berlin",
      "museum",
    ]);
  });

  test("empty anchor accepts every subsequent query as a refinement", () => {
    expect(isQueryRefinementOf("", "")).toBe(true);
    expect(isQueryRefinementOf("berlin", "")).toBe(true);
    expect(isQueryRefinementOf("paris", "   ")).toBe(true);
  });

  test("non-empty anchor requires every anchor token to overlap nextQuery tokens", () => {
    expect(isQueryRefinementOf("berlin", "ber")).toBe(true);
    expect(isQueryRefinementOf("berlin museum", "ber")).toBe(true);
    expect(isQueryRefinementOf("berlin art museum", "ber mus")).toBe(true);
    expect(isQueryRefinementOf("münchen", "munc")).toBe(true);

    // Broadening or non-overlapping must return false
    expect(isQueryRefinementOf("", "ber")).toBe(false);
    expect(isQueryRefinementOf("be", "ber")).toBe(false);
    expect(isQueryRefinementOf("bar", "ber")).toBe(false);
    expect(isQueryRefinementOf("berlin", "ber mus")).toBe(false);
  });
});

describe("filterEntitiesByPrimaryFields", () => {
  const docs: PlaceEntity[] = [
    makePlace("1", "Pergamon Museum", "Ancient art in Berlin"),
    makePlace("2", "Berlin Central Station", "Main rail hub"),
    makePlace("3", "Old Berlin Gallery", "Historic paintings"),
    makePlace("4", "Café München", "Bavarian coffee house"),
  ];

  test("matches on label and description with diacritic folding and multi-token AND", () => {
    const berlinMatches = filterEntitiesByPrimaryFields(docs, "berlin", {
      typeName: "Place",
      primaryFields,
    });
    // Ranking: label prefix ("Berlin Central Station") > label substring ("Old Berlin Gallery") > description ("Pergamon Museum")
    expect(berlinMatches.map((d) => d["@id"])).toEqual([
      `${NS}place/2`,
      `${NS}place/3`,
      `${NS}place/1`,
    ]);

    const multiToken = filterEntitiesByPrimaryFields(docs, "berlin art", {
      typeName: "Place",
      primaryFields,
    });
    expect(multiToken.map((d) => d["@id"])).toEqual([`${NS}place/1`]);

    const diacritic = filterEntitiesByPrimaryFields(docs, "cafe munchen", {
      typeName: "Place",
      primaryFields,
    });
    expect(diacritic.map((d) => d["@id"])).toEqual([`${NS}place/4`]);
  });

  test("preserves original order untouched when query equals anchorQuery", () => {
    const sameAsAnchor = filterEntitiesByPrimaryFields(docs, "  BERLIN ", {
      typeName: "Place",
      primaryFields,
      anchorQuery: "berlin",
    });
    expect(sameAsAnchor.map((d) => d["@id"])).toEqual(
      docs.map((d) => d["@id"]),
    );
  });

  test("supports heterogeneous lists via typeIRItoTypeName and customMatcher", () => {
    const mixed: JsonLdEntity[] = [
      makePlace("1", "Harbor", "Waterfront"),
      {
        "@id": `${NS}note/1`,
        "@type": `${NS}Note`,
        title: "Harbor log",
        summary: "Daily arrival records",
      },
    ];

    const matched = filterEntitiesByPrimaryFields(mixed, "arrival", {
      primaryFields,
      typeIRItoTypeName: (iri) => iri.replace(NS, ""),
    });
    expect(matched.map((d) => d["@id"])).toEqual([`${NS}note/1`]);

    const custom = filterEntitiesByPrimaryFields(docs, "hub", {
      typeName: "Place",
      primaryFields,
      customMatcher: (_doc, q, fields) =>
        Boolean(fields.description?.toLowerCase().includes(q.toLowerCase())),
    });
    expect(custom.map((d) => d["@id"])).toEqual([`${NS}place/2`]);
  });
});

describe("createAdaptiveSearchSession — small collection (< pageSize)", () => {
  test("fetches once from store, then answers all subsequent queries locally (0 store calls)", async () => {
    const { store, listCalls, countCalls } = createMockListStore([
      makePlace("1", "Berlin Zoo", "Zoological garden"),
      makePlace("2", "Paris Louvre", "Art museum in France"),
      makePlace("3", "Dresden Zwinger", "Baroque palace"),
    ]);

    const session = createAdaptiveSearchSession<
      Record<string, unknown>,
      PlaceEntity
    >({
      store,
      typeName: "Place",
      pageSize: 10,
      primaryFields,
    });

    const initial = await session.search({ query: "" });
    expect(initial.mode).toBe("store");
    expect(initial.isExhaustive).toBe(true);
    expect(initial.documents).toHaveLength(3);
    expect(listCalls).toHaveLength(1);
    expect(countCalls).toHaveLength(0);

    // Arbitrary queries, non-overlapping changes, backspaces, and clearing all stay local
    const q1 = await session.search({ query: "berlin" });
    expect(q1.mode).toBe("local");
    expect(q1.documents.map((d) => d.placeName)).toEqual(["Berlin Zoo"]);

    const q2 = await session.search({ query: "france" });
    expect(q2.mode).toBe("local");
    expect(q2.documents.map((d) => d.placeName)).toEqual(["Paris Louvre"]);

    const q3 = await session.search({ query: "" });
    expect(q3.mode).toBe("local");
    expect(q3.documents).toHaveLength(3);

    expect(listCalls).toHaveLength(1);
    session.dispose();
  });
});

describe("createAdaptiveSearchSession — paginated collection (>= pageSize)", () => {
  const largeDocs: PlaceEntity[] = [
    makePlace("1", "Berlin Museum Island", "Historic museums"),
    makePlace("2", "Berlin Botanical Garden", "Plants and greenhouses"),
    makePlace("3", "Berghain", "Club in Berlin"),
    makePlace("4", "Bern Old Town", "Swiss capital"),
    makePlace("5", "Barcelona Harbor", "Mediterranean port"),
    makePlace("6", "Bari Coast", "Southern Italy"),
    makePlace("7", "Paris Eiffel Tower", "Iron lattice tower"),
    makePlace("8", "Prague Castle", "Historic complex"),
    makePlace("9", "Vienna Opera", "Classical music hall"),
  ];

  test("stays in store mode while paginated, switches to local once < pageSize, and refetches on non-overlapping/broader queries", async () => {
    const { store, listCalls } = createMockListStore(largeDocs);
    const session = createAdaptiveSearchSession<
      Record<string, unknown>,
      PlaceEntity
    >({
      store,
      typeName: "Place",
      pageSize: 5,
      primaryFields,
    });

    // 1. Unfiltered has 9 items > pageSize (5) -> paginated store mode
    const p0 = await session.search({ query: "", page: 0 });
    expect(p0.mode).toBe("store");
    expect(p0.isExhaustive).toBe(false);
    expect(p0.hasMore).toBe(true);
    expect(p0.totalHits).toBe(9);
    expect(p0.documents).toHaveLength(5);
    expect(listCalls).toHaveLength(1);

    // Page 1 fetches next slice from store
    const p1 = await session.search({ query: "", page: 1 });
    expect(p1.mode).toBe("store");
    expect(p1.documents).toHaveLength(4);
    expect(p1.hasMore).toBe(false);
    expect(listCalls).toHaveLength(2);

    // 2. Narrow to "ber" -> 4 matches (< 5) -> store returns exhaustive snapshot
    const ber = await session.search({ query: "ber" });
    expect(ber.mode).toBe("store");
    expect(ber.isExhaustive).toBe(true);
    expect(ber.anchorQuery).toBe("ber");
    expect(ber.documents).toHaveLength(4);
    expect(listCalls).toHaveLength(3);

    // 3. Refine "ber" -> "berlin" -> "berlin garden" -> backspace to "berl" -> "ber": ZERO store calls
    const berlin = await session.search({ query: "berlin" });
    expect(berlin.mode).toBe("local");
    expect(berlin.documents).toHaveLength(3);
    expect(berlin.processingTimeMs).toBe(0);

    const berlinGarden = await session.search({ query: "berlin garden" });
    expect(berlinGarden.mode).toBe("local");
    expect(berlinGarden.documents.map((d) => d.placeName)).toEqual([
      "Berlin Botanical Garden",
    ]);

    const backToBerl = await session.search({ query: "berl" });
    expect(backToBerl.mode).toBe("local");
    expect(backToBerl.documents).toHaveLength(3);

    const backToBer = await session.search({ query: "ber" });
    expect(backToBer.mode).toBe("local");
    expect(backToBer.documents).toHaveLength(4);
    expect(listCalls).toHaveLength(3);

    // 4. Non-overlapping edit "ber" -> "bar" MUST query the store again
    const bar = await session.search({ query: "bar" });
    expect(bar.mode).toBe("store");
    expect(bar.isExhaustive).toBe(true);
    expect(bar.anchorQuery).toBe("bar");
    expect(bar.documents.map((d) => d.placeName)).toEqual([
      "Barcelona Harbor",
      "Bari Coast",
    ]);
    expect(listCalls).toHaveLength(4);

    // 5. Broadening "bar" -> "ba" MUST query the store again
    const ba = await session.search({ query: "ba" });
    expect(ba.mode).toBe("store");
    expect(listCalls).toHaveLength(5);

    // 6. Clearing query "" MUST query the store again and drop exhaustive snapshot (9 > 5)
    const cleared = await session.search({ query: "" });
    expect(cleared.mode).toBe("store");
    expect(cleared.isExhaustive).toBe(false);
    expect(session.getSnapshot()).toBeNull();
    expect(listCalls).toHaveLength(6);

    session.dispose();
  });

  test("distinguishes exact boundary count === pageSize vs pageSize + 1 via lookahead", async () => {
    const exactFive = createMockListStore(largeDocs.slice(0, 5));
    const exactSession = createAdaptiveSearchSession<
      Record<string, unknown>,
      PlaceEntity
    >({
      store: exactFive.store,
      typeName: "Place",
      pageSize: 5,
      primaryFields,
    });

    const exactRes = await exactSession.search({ query: "" });
    expect(exactRes.isExhaustive).toBe(true);
    expect(exactRes.hasMore).toBe(false);
    expect(exactRes.documents).toHaveLength(5);
    expect(exactFive.countCalls).toHaveLength(0);

    const localFollowUp = await exactSession.search({ query: "berlin" });
    expect(localFollowUp.mode).toBe("local");
    expect(exactFive.listCalls).toHaveLength(1);
    exactSession.dispose();

    const sixItems = createMockListStore(largeDocs.slice(0, 6));
    const pagedSession = createAdaptiveSearchSession<
      Record<string, unknown>,
      PlaceEntity
    >({
      store: sixItems.store,
      typeName: "Place",
      pageSize: 5,
      primaryFields,
    });

    const pagedRes = await pagedSession.search({ query: "" });
    expect(pagedRes.isExhaustive).toBe(false);
    expect(pagedRes.hasMore).toBe(true);
    expect(pagedRes.documents).toHaveLength(5);
    expect(pagedRes.totalHits).toBe(6);
    pagedSession.dispose();
  });

  test("invalidates snapshot on store.subscribe mutation events and scope changes", async () => {
    const mock = createMockListStore(largeDocs.slice(0, 3));
    const session = createAdaptiveSearchSession<
      Record<string, unknown>,
      PlaceEntity
    >({
      store: mock.store,
      typeName: "Place",
      pageSize: 10,
      primaryFields,
    });

    await session.search({ query: "" });
    expect(mock.listCalls).toHaveLength(1);

    // Unrelated type change does NOT invalidate
    mock.store.emit?.({
      entityIRI: `${NS}note/1`,
      typeName: "Note",
      typeIRI: `${NS}Note`,
      changeType: "upsert",
    });
    const stillLocal = await session.search({ query: "berlin" });
    expect(stillLocal.mode).toBe("local");
    expect(mock.listCalls).toHaveLength(1);

    // Matching type mutation DOES invalidate snapshot
    mock.setDocs([
      ...largeDocs.slice(0, 3),
      makePlace("10", "Berlin New Gallery", "Freshly added"),
    ]);
    mock.store.emit?.({
      entityIRI: `${NS}place/10`,
      typeName: "Place",
      typeIRI: `${NS}Place`,
      changeType: "upsert",
    });

    const afterMutation = await session.search({ query: "berlin" });
    expect(afterMutation.mode).toBe("store");
    expect(afterMutation.documents).toHaveLength(4);
    expect(mock.listCalls).toHaveLength(2);

    // Scope change (sort / filter change) bypasses snapshot
    const differentSort = await session.search({
      query: "berlin",
      sort: [{ field: "placeName", desc: true }],
    });
    expect(differentSort.mode).toBe("store");
    expect(mock.listCalls).toHaveLength(3);

    session.dispose();
  });

  test("promoteSnapshot allows infinite-scroll full loads to transition into local filtering", async () => {
    const { store, listCalls } = createMockListStore(largeDocs);
    const session = createAdaptiveSearchSession<
      Record<string, unknown>,
      PlaceEntity
    >({
      store,
      typeName: "Place",
      pageSize: 5,
      primaryFields,
    });

    const p0 = await session.search({ query: "", page: 0 });
    const p1 = await session.search({ query: "", page: 1 });
    expect(listCalls).toHaveLength(2);

    session.promoteSnapshot({
      query: "",
      documents: [...p0.documents, ...p1.documents],
    });

    const local = await session.search({ query: "vienna" });
    expect(local.mode).toBe("local");
    expect(local.documents.map((d) => d.placeName)).toEqual(["Vienna Opera"]);
    expect(listCalls).toHaveLength(2);
    session.dispose();
  });
});

describe("executeStoreSearchPage capability dispatch", () => {
  test("uses documentSearches on FulltextSearchStore and falls back to lists for non-FTS types", async () => {
    const adapter = createInMemoryTextIndexAdapter();
    const sidecar = loadSearchFacetSchema({
      fulltextIndex: {
        scopes: {
          "#/definitions/Place/properties/placeName": {},
          "#/definitions/Place/properties/description": {},
        },
        types: {
          Place: { searchable: true },
        },
      },
    });

    const placeDocs = [
      makePlace("1", "Berlin Tower", "Alexanderplatz landmark"),
      makePlace("2", "Berlin Wall Memorial", "Bernauer Strasse"),
      makePlace("3", "Munich Marienplatz", "City square"),
    ];
    const primary = createMockListStore(placeDocs);

    const ftStore = initFulltextSearchStore({
      adapter,
      primaryStore: primary.store,
      searchFacetSchema: sidecar,
      schema: {
        definitions: {
          Place: {
            type: "object",
            properties: {
              placeName: { type: "string" },
              description: { type: "string" },
            },
          },
          Note: {
            type: "object",
            properties: { title: { type: "string" } },
          },
        },
      },
      primaryFields,
    });

    await prepareFulltextIndexes({
      adapter,
      searchFacetSchema: sidecar,
      primaryFields,
    });
    await ftStore.importMany("Place", primary.store, 100);
    primary.listCalls.length = 0;

    // Searchable type uses documentSearches
    const ftPage = await executeStoreSearchPage<
      Record<string, unknown>,
      PlaceEntity
    >(ftStore, {
      typeName: "Place",
      query: "berlin",
      page: 0,
      pageSize: 10,
    });
    expect(ftPage.source).toBe("documentSearches");
    expect(ftPage.isExhaustive).toBe(true);
    expect(ftPage.documents).toHaveLength(2);
    expect(primary.listCalls).toHaveLength(0);

    // Non-searchable type falls back to lists capability on the same store
    const nonFtPage = await executeStoreSearchPage<
      Record<string, unknown>,
      PlaceEntity
    >(ftStore, {
      typeName: "Note",
      query: "",
      page: 0,
      pageSize: 10,
    });
    expect(nonFtPage.source).toBe("lists");
    expect(primary.listCalls).toHaveLength(1);
    ftStore.unsubscribeFulltextIndexSync();
  });

  test("falls back to searches or filters when lists is not advertised", async () => {
    const docs = [
      makePlace("1", "Alpha", "First"),
      makePlace("2", "Alpine", "Second"),
    ];

    const searchOnlyStore: BaseStore<Record<string, unknown>> &
      Searches<Record<string, unknown>> = {
      storeId: "mock:searches" as StoreId,
      typeNameToTypeIRI: (t) => `${NS}${t}`,
      typeIRItoTypeName: (iri) => iri.replace(NS, ""),
      capabilities: { identifies: true, searches: true },
      async searchByLabel(_typeName, label) {
        return docs.filter((d) =>
          d.placeName.toLowerCase().includes(label.toLowerCase()),
        );
      },
      async findEntityByTypeName() {
        return [];
      },
    };

    const searchRes = await executeStoreSearchPage<
      Record<string, unknown>,
      PlaceEntity
    >(searchOnlyStore, {
      typeName: "Place",
      query: "alp",
      page: 0,
      pageSize: 5,
    });
    expect(searchRes.source).toBe("searches");
    expect(searchRes.isExhaustive).toBe(true);
    expect(searchRes.documents).toHaveLength(2);

    const filterOnlyStore: BaseStore<Record<string, unknown>> &
      Filters<Record<string, unknown>> = {
      storeId: "mock:filters" as StoreId,
      typeNameToTypeIRI: (t) => `${NS}${t}`,
      typeIRItoTypeName: (iri) => iri.replace(NS, ""),
      capabilities: { identifies: true, filters: true },
      async filterOne() {
        return null;
      },
      async filterMany(_typeName, opts) {
        const term = opts?.searchString?.toLowerCase() ?? "";
        return docs.filter((d) => d.placeName.toLowerCase().includes(term));
      },
    };

    const filterRes = await executeStoreSearchPage<
      Record<string, unknown>,
      PlaceEntity
    >(filterOnlyStore, {
      typeName: "Place",
      query: "",
      page: 0,
      pageSize: 5,
    });
    expect(filterRes.source).toBe("filters");
    expect(filterRes.isExhaustive).toBe(true);
    expect(filterRes.documents).toHaveLength(2);
  });
});
