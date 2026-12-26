import { bringDefinitionToTop } from "@graviola/json-schema-utils";
import { parseWhere } from "@graviola/typed-query-types";
import df from "@rdfjs/data-model";
import { describe, expect, test } from "bun:test";
import type { JSONSchema7 } from "json-schema";

import { buildSubjectFilterSubselect } from "./filterNodeToSparql";

const EX = "http://example.org/";

const root: JSONSchema7 = {
  type: "object",
  definitions: {
    Category: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
      },
    },
    Tag: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
      },
    },
    Item: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
        price: { type: "number" },
        tags: {
          type: "array",
          items: { $ref: "#/definitions/Tag" },
        },
        category: { $ref: "#/definitions/Category" },
      },
    },
  },
};

const schema = bringDefinitionToTop(root, "Item") as JSONSchema7;
const prefixMap = { "": EX };

function emitWhere(where: unknown): string {
  const filter = parseWhere(where, schema, {
    typeName: "Item",
    rootSchema: root,
  });
  return buildSubjectFilterSubselect({
    subject: df.variable("subject"),
    typeIRIs: `${EX}Item`,
    filter,
    prefixMap,
  }).toString();
}

describe("filterNodeToSparql", () => {
  test("notIn emits comma-separated terms", () => {
    const q = emitWhere({ name: { notIn: ["Laptop", "Football"] } });
    expect(q).toMatch(/NOT IN\s*\(/i);
    // Two string literals separated by a comma
    expect(q).toMatch(/NOT IN\s*\([^)]*,[^)]*\)/i);
  });

  test("price equals 29.99 uses value FILTER, not integer term match", () => {
    const q = emitWhere({ price: { equals: 29.99 } });
    // Must compare by FILTER (xsd:decimal / bare decimal), never bind
    // `"29.99"^^xsd:integer` as a term in the triple.
    expect(q).toMatch(/FILTER\s*\(/i);
    expect(q).toMatch(/29\.99/);
    expect(q).not.toMatch(/"29\.99"\^\^/);
    expect(q).not.toMatch(/integer/i);
  });

  test("every emits the relation predicate exactly once", () => {
    const q = emitWhere({ tags: { every: { name: { equals: "New" } } } });
    const matches = q.match(new RegExp(`${EX}tags`, "g")) ?? [];
    // Predicate appears once in the FILTER NOT EXISTS link (not also outside)
    expect(matches.length).toBe(1);
    expect(q).toMatch(/FILTER NOT EXISTS/i);
  });

  test("OR with @id branch uses EXISTS, not UNION", () => {
    const q = emitWhere({
      OR: [{ "@id": `${EX}Item/laptop` }, { name: { equals: "Football" } }],
    });
    const existsCount = (q.match(/EXISTS\s*\{/gi) ?? []).length;
    expect(existsCount).toBeGreaterThanOrEqual(2);
    // Shape UNION is unrelated; filter OR must not use UNION
    // Strip any SELECT ... UNION noise — assert the FILTER clause
    expect(q).toMatch(/FILTER\s*\(\s*EXISTS/i);
    expect(q).not.toMatch(/\}\s*UNION\s*\{/i);
  });

  test("insensitive equals uses LCASE(STR(", () => {
    const q = emitWhere({
      name: { equals: "laptop", mode: "insensitive" },
    });
    expect(q).toMatch(/LCASE\s*\(\s*STR\s*\(/i);
  });
});
