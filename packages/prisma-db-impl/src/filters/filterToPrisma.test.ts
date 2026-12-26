import { describe, expect, test } from "bun:test";
import { parseWhere } from "@graviola/typed-query-types";
import type { JSONSchema7 } from "json-schema";

import { filterToPrisma } from "./filterToPrisma";

const itemSchema: JSONSchema7 = {
  type: "object",
  properties: {
    "@id": { type: "string" },
    name: { type: "string" },
    price: { type: "number" },
    category: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
      },
    },
    tags: {
      type: "array",
      items: {
        type: "object",
        properties: {
          "@id": { type: "string" },
          name: { type: "string" },
        },
      },
    },
  },
};

describe("filterToPrisma", () => {
  test("scalar + id", () => {
    const node = parseWhere(
      {
        "@id": "http://ex/Item/1",
        name: { equals: "Laptop" },
        price: { gte: 10 },
      },
      itemSchema,
    );
    expect(
      filterToPrisma(node, {
        IRItoId: (iri) => iri.replace("http://ex/Item/", ""),
      }),
    ).toEqual({
      AND: [
        { id: "1" },
        { name: { equals: "Laptop" } },
        { price: { gte: 10 } },
      ],
    });
  });

  test("to-one relation does not emit some", () => {
    const node = parseWhere(
      { category: { "@id": "http://ex/Cat/1" } },
      itemSchema,
    );
    expect(
      filterToPrisma(node, {
        IRItoId: (iri) => iri.replace("http://ex/Cat/", ""),
      }),
    ).toEqual({
      category: { id: "1" },
    });
  });

  test("to-many relation uses some", () => {
    const node = parseWhere(
      { tags: { some: { name: { equals: "sale" } } } },
      itemSchema,
    );
    expect(filterToPrisma(node)).toEqual({
      tags: { some: { name: { equals: "sale" } } },
    });
  });

  test("strips insensitive mode when unsupported", () => {
    const node = parseWhere(
      { name: { contains: "book", mode: "insensitive" } },
      itemSchema,
    );
    expect(filterToPrisma(node, { supportsStringMode: false })).toEqual({
      name: { contains: "book" },
    });
  });

  test("to-one none emits OR of null and NOT match", () => {
    const node = parseWhere(
      { category: { none: { name: { equals: "Electronics" } } } },
      itemSchema,
    );
    expect(filterToPrisma(node)).toEqual({
      OR: [
        { category: null },
        { NOT: { category: { name: { equals: "Electronics" } } } },
      ],
    });
  });

  test("description null emits exists-absent as equals null", () => {
    const schema: JSONSchema7 = {
      type: "object",
      properties: {
        "@id": { type: "string" },
        description: { type: "string" },
      },
    };
    const node = parseWhere({ description: null }, schema);
    expect(filterToPrisma(node)).toEqual({
      description: { equals: null },
    });
  });

  test("NOT array emits AND of NOTs", () => {
    const node = parseWhere(
      {
        NOT: [{ name: { equals: "Laptop" } }, { name: { equals: "Football" } }],
      },
      itemSchema,
    );
    expect(filterToPrisma(node)).toEqual({
      AND: [
        { NOT: { name: { equals: "Laptop" } } },
        { NOT: { name: { equals: "Football" } } },
      ],
    });
  });
});
