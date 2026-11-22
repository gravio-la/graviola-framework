import { describe, expect, test } from "bun:test";

import { resolveListSearchStrategy } from "./resolveListSearchStrategy";

const base = {
  search: "dix",
  loadAllAtOnce: false,
  manualPagination: true,
  rowShape: "jsonld" as const,
};

describe("resolveListSearchStrategy", () => {
  test("empty search yields client", () => {
    expect(
      resolveListSearchStrategy({
        ...base,
        search: "  ",
        dataStore: {} as never,
      }),
    ).toBe("client");
  });

  test("load-all uses client filter", () => {
    expect(
      resolveListSearchStrategy({
        ...base,
        loadAllAtOnce: true,
        dataStore: {
          capabilities: { documentSearches: true },
          searchDocuments: async () => ({ documents: [] }),
        } as never,
      }),
    ).toBe("client");
  });

  test("no manual pagination uses client filter", () => {
    expect(
      resolveListSearchStrategy({
        ...base,
        manualPagination: false,
        dataStore: {} as never,
      }),
    ).toBe("client");
  });

  test("prefers document-search when capability and method exist", () => {
    const dataStore = {
      capabilities: { documentSearches: true },
      searchDocuments: async () => ({ documents: [] }),
    };
    expect(
      resolveListSearchStrategy({ ...base, dataStore: dataStore as never }),
    ).toBe("document-search");
  });

  test("typed-list when searches and filters", () => {
    const dataStore = { capabilities: { searches: true, filters: true } };
    expect(
      resolveListSearchStrategy({ ...base, dataStore: dataStore as never }),
    ).toBe("typed-list");
  });

  test("filter-many for jsonld with filters only", () => {
    const dataStore = { capabilities: { filters: true } };
    expect(
      resolveListSearchStrategy({
        ...base,
        rowShape: "jsonld",
        dataStore: dataStore as never,
      }),
    ).toBe("filter-many");
  });
});
