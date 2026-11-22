import { describe, expect, test } from "bun:test";
import type { JSONSchema7 } from "json-schema";
import { initPrismaStore } from "./initPrismaStore";
import type { AbstractPrismaClient } from "./types";

const BASE = "http://example.org/vocab#";

const schema: JSONSchema7 = {
  type: "object",
  definitions: {
    Place: {
      type: "object",
      properties: {
        name: { type: "string" },
        description: { type: "string" },
      },
    },
  },
};

const primaryFields = {
  Place: { label: "name", description: "description" },
};

describe("initPrismaStore list pagination and primary-field description search", () => {
  test("forwards pagination skip/take and searches label OR description", async () => {
    const findManyCalls: unknown[] = [];
    const countCalls: unknown[] = [];

    const mockPrisma = {
      Place: {
        findMany: async (args: unknown) => {
          findManyCalls.push(args);
          return [
            {
              id: `${BASE}place/1`,
              type: `${BASE}Place`,
              name: "Pergamon",
              description: "Berlin art museum",
            },
          ];
        },
        count: async (args: unknown) => {
          countCalls.push(args);
          return 12;
        },
      },
    } as unknown as AbstractPrismaClient;

    const store = initPrismaStore(mockPrisma, schema, primaryFields, {
      defaultPrefix: BASE,
      jsonldContext: { "@vocab": BASE },
      typeNameToTypeIRI: (t) => `${BASE}${t}`,
      typeIRItoTypeName: (iri) => iri.replace(BASE, ""),
      datasourceProvider: "postgresql",
    });

    // Unfiltered page 2 (pageIndex 2, pageSize 10 -> skip 20, take 10)
    await store.list("Place", 10, {
      pagination: { pageIndex: 2, pageSize: 10 },
    });
    expect(findManyCalls[0]).toMatchObject({
      take: 10,
      skip: 20,
    });

    // Filtered search matches OR on label + description with skip/take
    await store.list("Place", 10, {
      search: "berlin",
      pagination: { pageIndex: 1, pageSize: 15 },
    });
    expect(findManyCalls[1]).toMatchObject({
      take: 15,
      skip: 15,
      where: {
        OR: [
          { name: { contains: "berlin", mode: "insensitive" } },
          { description: { contains: "berlin", mode: "insensitive" } },
        ],
      },
    });

    // Count with search applies the same label OR description filter
    const total = await store.count("Place", { search: "berlin" });
    expect(total).toBe(12);
    expect(countCalls[0]).toEqual({
      where: {
        OR: [
          { name: { contains: "berlin", mode: "insensitive" } },
          { description: { contains: "berlin", mode: "insensitive" } },
        ],
      },
    });
  });
});
