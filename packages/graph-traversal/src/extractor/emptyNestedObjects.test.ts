/**
 * extractors must not invent empty nested object shells for missing
 * relations / self-refs that are absent from the RDF graph.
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
        dims: {
          type: "object",
          properties: {
            value: { type: "number" },
            unit: { $ref: "#/definitions/Category" },
          },
        },
      },
    },
    Category: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
        parentCategory: { $ref: "#/definitions/Category" },
      },
    },
  },
};

function hasEmptyShell(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasEmptyShell);
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).filter((k) => k !== "@id" && k !== "@type");
  if (keys.length === 0 && !("@id" in record)) return true;
  return keys.some((k) => hasEmptyShell(record[k]));
}

describe("empty nested objects", () => {
  const schema = bringDefinitionToTop(root, "Item") as JSONSchema7;
  const ds = datasetFactory.dataset([
    df.quad(
      df.namedNode("http://ex/1"),
      df.namedNode("http://ex/name"),
      df.literal("Laptop"),
    ),
  ]);

  test("extractFromGraph does not invent empty category / dims shells", () => {
    const result = extractFromGraph(
      "http://ex/1",
      ds,
      schema,
      { includeRelationsByDefault: true, maxRecursion: 4 },
      "http://ex/",
    );
    expect(result).toEqual({ "@id": "http://ex/1", name: "Laptop" });
    expect(hasEmptyShell(result)).toBe(false);
  });

  test("legacy adapter matches extractFromGraph (propertyWalker deleted)", () => {
    const viaAdapter = traverseGraphExtractBySchema(
      "http://ex/",
      "http://ex/1",
      ds,
      schema,
      { maxRecursion: 4 },
    );
    const viaExtract = extractFromGraph(
      "http://ex/1",
      ds,
      schema,
      { includeRelationsByDefault: true, maxRecursion: 4 },
      "http://ex/",
    );
    expect(viaAdapter).toEqual(viaExtract);
    expect(hasEmptyShell(viaAdapter)).toBe(false);
  });
});
