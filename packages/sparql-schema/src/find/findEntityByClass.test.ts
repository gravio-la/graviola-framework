import { describe, expect, test } from "bun:test";
import { countEntityByClass, findEntityByClass } from "./findEntityByClass";

const BASE = "http://example.org/vocab#";

const options = {
  defaultPrefix: BASE,
  queryBuildOptions: {
    prefixes: { "": BASE },
    primaryFields: {
      Place: { label: "name", description: "description" },
    },
    typeIRItoTypeName: (iri: string) => iri.replace(BASE, ""),
  },
};

describe("findEntityByClass pagination offset", () => {
  test("omits OFFSET when offset is omitted or 0", async () => {
    let captured = "";
    await findEntityByClass(
      "berlin",
      `${BASE}Place`,
      async (q) => {
        captured = q;
        return [];
      },
      options,
      25,
    );
    expect(captured).toContain("LIMIT 25");
    expect(captured).not.toContain("OFFSET");

    captured = "";
    await findEntityByClass(
      null,
      `${BASE}Place`,
      async (q) => {
        captured = q;
        return [];
      },
      { ...options, offset: 0 },
      25,
    );
    expect(captured).toContain("LIMIT 25");
    expect(captured).not.toContain("OFFSET");
  });

  test("emits OFFSET when offset > 0 and rejects negative offsets", async () => {
    let captured = "";
    await findEntityByClass(
      "berlin",
      `${BASE}Place`,
      async (q) => {
        captured = q;
        return [];
      },
      { ...options, offset: 50 },
      25,
    );
    expect(captured).toContain("LIMIT 25");
    expect(captured).toContain("OFFSET 50");

    expect(
      findEntityByClass(
        "berlin",
        `${BASE}Place`,
        async () => [],
        { ...options, offset: -5 },
        25,
      ),
    ).rejects.toThrow(RangeError);
  });
});

describe("countEntityByClass", () => {
  test("builds COUNT(DISTINCT ?subject) with primary field filter and parses integer result", async () => {
    let captured = "";
    const count = await countEntityByClass(
      "museum",
      `${BASE}Place`,
      async (q) => {
        captured = q;
        return [{ entity_count: { value: "42" } }];
      },
      options,
    );

    expect(count).toBe(42);
    expect(captured).toContain("COUNT(DISTINCT");
    expect(captured).toContain("?entity_count");
    expect(captured).toContain(":name");
    expect(captured).toContain(":description");
    expect(captured).toContain("museum");
  });
});
