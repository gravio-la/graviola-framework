/**
 * Case table driving parseWhere + evaluateFilter.
 * Keep in sync with the TypeScript grammar in typed-filters.ts and the
 * contract suite in apps/datastore-tests.
 */
import { bringDefinitionToTop } from "@graviola/json-schema-utils";
import { describe, expect, test } from "bun:test";
import type { JSONSchema7 } from "json-schema";

import {
  evaluateFilter,
  type FilterNode,
  parseWhere,
  QueryParseError,
} from "../src/index";
import { buildWhereCases } from "./whereCases";

const root: JSONSchema7 = {
  type: "object",
  definitions: {
    Category: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
        description: { type: "string" },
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
        description: { type: "string" },
        price: { type: "number" },
        isAvailable: { type: "boolean" },
        category: { $ref: "#/definitions/Category" },
        tags: {
          type: "array",
          items: { $ref: "#/definitions/Tag" },
        },
      },
    },
  },
};

const schema = bringDefinitionToTop(root, "Item") as JSONSchema7;

const laptop = {
  "@id": "http://ex/Item/laptop",
  name: "Laptop",
  price: 999.99,
  isAvailable: true,
  category: { "@id": "http://ex/Category/electronics", name: "Electronics" },
  tags: [
    { "@id": "http://ex/Tag/new", name: "New" },
    { "@id": "http://ex/Tag/sale", name: "Sale" },
  ],
};

const football = {
  "@id": "http://ex/Item/football",
  name: "Football",
  price: 19.99,
  isAvailable: false,
  category: { "@id": "http://ex/Category/sports", name: "Sports" },
  tags: [{ "@id": "http://ex/Tag/sale", name: "Sale" }],
};

describe("parseWhere", () => {
  test("scalar equals shorthand", () => {
    const node = parseWhere({ name: "Laptop" }, schema, { typeName: "Item" });
    expect(node).toMatchObject({
      kind: "scalar",
      op: "equals",
      value: "Laptop",
      edge: { property: "name" },
    });
    expect(evaluateFilter(laptop, node)).toBe(true);
    expect(evaluateFilter(football, node)).toBe(false);
  });

  test("nested to-one where", () => {
    const node = parseWhere(
      { category: { name: { equals: "Electronics" } } },
      schema,
      { typeName: "Item" },
    );
    expect(node.kind).toBe("relation");
    expect(evaluateFilter(laptop, node)).toBe(true);
    expect(evaluateFilter(football, node)).toBe(false);
  });

  test("to-many shorthand implies some", () => {
    const node = parseWhere({ tags: { name: { equals: "Sale" } } }, schema, {
      typeName: "Item",
    });
    expect(node).toMatchObject({ kind: "relation", quantifier: "some" });
    expect(evaluateFilter(laptop, node)).toBe(true);
    expect(evaluateFilter(football, node)).toBe(true);
  });

  test("none with nested where", () => {
    const node = parseWhere(
      { tags: { none: { name: { equals: "New" } } } },
      schema,
      { typeName: "Item" },
    );
    expect(evaluateFilter(laptop, node)).toBe(false);
    expect(evaluateFilter(football, node)).toBe(true);
  });

  test("unknown property throws QueryParseError", () => {
    expect(() =>
      parseWhere({ notARealField: { equals: "x" } }, schema, {
        typeName: "Item",
      }),
    ).toThrow(QueryParseError);
    try {
      parseWhere({ notARealField: { equals: "x" } }, schema, {
        typeName: "Item",
      });
    } catch (e) {
      expect(e).toBeInstanceOf(QueryParseError);
      expect((e as QueryParseError).code).toBe("unknown_property");
      expect((e as QueryParseError).path).toEqual(["notARealField"]);
    }
  });

  test("dotted key throws as unknown property", () => {
    expect(() =>
      parseWhere({ "category.name": { equals: "Electronics" } }, schema, {
        typeName: "Item",
      }),
    ).toThrow(/category\.name/);
  });

  test("invalid operator for type throws", () => {
    expect(() =>
      parseWhere({ price: { contains: "x" } }, schema, { typeName: "Item" }),
    ).toThrow(QueryParseError);
  });

  test("AND combines branches", () => {
    const node = parseWhere(
      {
        AND: [
          { name: { contains: "Lap" } },
          { tags: { some: { name: { contains: "New" } } } },
        ],
      },
      schema,
      { typeName: "Item" },
    );
    expect(evaluateFilter(laptop, node)).toBe(true);
    expect(evaluateFilter(football, node)).toBe(false);
  });

  test("empty where is vacuously true", () => {
    const node = parseWhere({}, schema, { typeName: "Item" });
    expect(evaluateFilter(laptop, node)).toBe(true);
    expect(evaluateFilter(football, node)).toBe(true);
  });

  test("@id filter", () => {
    const node = parseWhere(
      { "@id": { equals: "http://ex/Item/laptop" } },
      schema,
      { typeName: "Item" },
    );
    expect(node.kind).toBe("id");
    expect(evaluateFilter(laptop, node)).toBe(true);
    expect(evaluateFilter(football, node)).toBe(false);
  });
});

describe("FilterNode shape stability", () => {
  test("nested relation carries edge metadata", () => {
    const node = parseWhere(
      { category: { name: { equals: "Electronics" } } },
      schema,
      { typeName: "Item" },
    ) as Extract<FilterNode, { kind: "relation" }>;
    expect(node.edge.property).toBe("category");
    expect(node.edge.cardinality).toBe("one");
    expect(node.node.kind).toBe("scalar");
  });
});

describe("where case table", () => {
  const { docs, valid, invalid } = buildWhereCases(
    (t, s) => `http://ex/${t}/${s}`,
  );

  for (const c of valid) {
    test(c.label, () => {
      const node = parseWhere(c.where, schema, {
        typeName: "Item",
        rootSchema: root,
      });
      const names = docs
        .filter((d) => evaluateFilter(d, node))
        .map((d) => d.name)
        .sort();
      expect(names).toEqual(c.expected);
    });
  }

  for (const c of invalid) {
    test(`invalid: ${c.label}`, () => {
      expect(() =>
        parseWhere(c.where, schema, { typeName: "Item", rootSchema: root }),
      ).toThrow(QueryParseError);
      try {
        parseWhere(c.where, schema, { typeName: "Item", rootSchema: root });
      } catch (e) {
        expect(e).toBeInstanceOf(QueryParseError);
        expect((e as QueryParseError).code).toBe(c.code);
      }
    });
  }
});
