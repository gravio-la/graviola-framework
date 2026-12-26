/**
 * Parity: extractFromGraph and the legacy-order adapter agree on a filled graph
 * (no missing nested objects), which is the precondition for deleting propertyWalker.
 */
import { bringDefinitionToTop } from "@graviola/json-schema-utils";
import df from "@rdfjs/data-model";
import datasetFactory from "@rdfjs/dataset";
import { describe, expect, test } from "bun:test";
import type { JSONSchema7 } from "json-schema";

import { traverseGraphExtractBySchema } from "../traverseGraphExtractBySchema";
import { extractFromGraph } from "./extract";

const root: JSONSchema7 = {
  type: "object",
  definitions: {
    Item: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
        category: { $ref: "#/definitions/Category" },
        tags: {
          type: "array",
          items: { $ref: "#/definitions/Tag" },
        },
      },
    },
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
  },
};

describe("extract parity", () => {
  const schema = bringDefinitionToTop(root, "Item") as JSONSchema7;
  const item = df.namedNode("http://ex/item/1");
  const cat = df.namedNode("http://ex/cat/1");
  const tag = df.namedNode("http://ex/tag/1");
  const ds = datasetFactory.dataset([
    df.quad(item, df.namedNode("http://ex/name"), df.literal("Laptop")),
    df.quad(item, df.namedNode("http://ex/category"), cat),
    df.quad(cat, df.namedNode("http://ex/name"), df.literal("Electronics")),
    df.quad(item, df.namedNode("http://ex/tags"), tag),
    df.quad(tag, df.namedNode("http://ex/name"), df.literal("sale")),
  ]);

  test("adapter and extractFromGraph agree on a filled document", () => {
    const a = extractFromGraph(
      "http://ex/item/1",
      ds,
      schema,
      { includeRelationsByDefault: true, maxRecursion: 2 },
      "http://ex/",
    );
    const b = traverseGraphExtractBySchema(
      "http://ex/",
      "http://ex/item/1",
      ds,
      schema,
      { maxRecursion: 2 },
    );
    expect(a).toEqual(b);
    expect(a.name).toBe("Laptop");
    expect(a.category?.name).toBe("Electronics");
    expect(a.tags?.[0]?.name).toBe("sale");
  });
});
