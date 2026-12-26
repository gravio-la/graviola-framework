/**
 * Relationship filtering tests for traversalSchema2construct
 *
 * Parent-entity constraints use top-level `where` with some/every/none.
 * `include.<rel>.where` filters related children inside the OPTIONAL branch only.
 */

import { buildTraversalSchema } from "@graviola/edb-graph-traversal";
import { describe, expect, test } from "bun:test";
import { JSONSchema7 } from "json-schema";

import { traversalSchema2construct } from "./traversalSchema2construct";

const personSchema: JSONSchema7 = {
  type: "object",
  properties: {
    name: { type: "string" },
    age: { type: "number" },
    knows: {
      type: "array",
      items: {
        type: "object",
        properties: {
          "@id": { type: "string" },
          name: { type: "string" },
          age: { type: "number" },
          knows: {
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
      },
    },
  },
};

function build(filterOptions: Record<string, unknown>) {
  const normalized = buildTraversalSchema(personSchema, filterOptions as any);
  return traversalSchema2construct(
    "http://example.com/person1",
    undefined,
    normalized,
    { filterOptions: filterOptions as any },
  );
}

function whereText(result: ReturnType<typeof traversalSchema2construct>) {
  return result.wherePatterns.map((p) => p.toString()).join("\n");
}

describe("traversalSchema2construct - Relationship Filtering", () => {
  test("top-level where some + @id", () => {
    const result = build({
      where: {
        knows: { some: { "@id": "http://example.com/friend1" } },
      },
      include: { knows: true },
    });
    const w = whereText(result);
    expect(w).toContain("knows");
    expect(w).toContain("friend1");
  });

  test("top-level where shorthand @id on relation", () => {
    const result = build({
      where: {
        knows: { "@id": "http://example.com/friend1" },
      },
      include: { knows: true },
    });
    const w = whereText(result);
    expect(w).toContain("knows");
    expect(w).toContain("friend1");
  });

  test("top-level where none excludes related entity", () => {
    const result = build({
      where: {
        knows: { none: { "@id": "http://example.com/blocked" } },
      },
      include: { knows: true },
    });
    const w = whereText(result);
    expect(w).toContain("NOT EXISTS");
    expect(w).toContain("blocked");
  });

  test("top-level where some with nested field filter", () => {
    const result = build({
      where: {
        knows: { some: { name: { contains: "Alice" } } },
      },
      include: { knows: true },
    });
    const w = whereText(result);
    expect(w).toContain("knows");
    expect(w).toContain("CONTAINS");
    expect(w).toContain("Alice");
  });

  test("include.where filters children without some/every/none", () => {
    const result = build({
      include: {
        knows: {
          where: { name: { contains: "Bob" } },
        },
      },
    });
    const w = whereText(result);
    expect(w).toContain("knows");
    expect(w).toContain("CONTAINS");
    expect(w).toContain("Bob");
  });

  test("combines top-level scalar where with relation some", () => {
    const result = build({
      where: {
        age: { gte: 18 },
        knows: { some: { age: { gte: 21 } } },
      },
      include: { knows: true },
    });
    const w = whereText(result);
    expect(w).toContain("age");
    expect(w).toContain("knows");
  });

  test("include with take + top-level relation where", () => {
    const result = build({
      where: {
        knows: { some: { "@id": "http://example.com/friend1" } },
      },
      include: {
        knows: { take: 5, orderBy: { name: "asc" as const } },
      },
    });
    const w = whereText(result);
    expect(w).toContain("knows");
    expect(w).toContain("friend1");
  });

  test("multiple relation filters on different properties", () => {
    const schema: JSONSchema7 = {
      type: "object",
      properties: {
        friends: {
          type: "array",
          items: {
            type: "object",
            properties: { "@id": { type: "string" }, name: { type: "string" } },
          },
        },
        colleagues: {
          type: "array",
          items: {
            type: "object",
            properties: { "@id": { type: "string" }, name: { type: "string" } },
          },
        },
      },
    };
    const filterOptions = {
      where: {
        friends: { some: { "@id": "http://example.com/f1" } },
        colleagues: { some: { name: { contains: "Dev" } } },
      },
      include: { friends: true, colleagues: true },
    };
    const normalized = buildTraversalSchema(schema, filterOptions as any);
    const result = traversalSchema2construct(
      "http://example.com/person1",
      undefined,
      normalized,
      { filterOptions: filterOptions as any },
    );
    const w = whereText(result);
    expect(w).toContain("friends");
    expect(w).toContain("colleagues");
  });
});
