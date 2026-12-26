/**
 * Test for the specific user case: filtering Patches by geoFeature
 */

import { buildTraversalSchema } from "@graviola/edb-graph-traversal";
import { describe, expect, test } from "bun:test";
import { JSONSchema7 } from "json-schema";

import { buildSPARQLConstructQuery } from "./buildSPARQLConstructQuery";
import { traversalSchema2construct } from "./traversalSchema2construct";

describe("User Case: Filter Patch by geoFeature", () => {
  test("filters Patch entities by specific geoFeature @id", () => {
    // Simplified Patch schema
    const schema: JSONSchema7 = {
      type: "object",
      properties: {
        name: { type: "string" },
        geoFeature: {
          type: "object",
          properties: {
            "@id": { type: "string" },
            name: { type: "string" },
          },
        },
        description: { type: "string" },
        patchType: { type: "string" },
      },
      required: ["name"],
    };

    const filterOptions = {
      where: {
        geoFeature: {
          "@id":
            "https://ontology.semantic-desk.top/garden#GeoFeature/25jy3nxgouo",
        },
      },
    };

    const normalized = buildTraversalSchema(schema, filterOptions);
    const result = traversalSchema2construct(
      undefined, // Query all Patches
      "https://ontology.semantic-desk.top/garden#Patch", // Only Patch type
      normalized,
      {
        filterOptions,
        rootSchema: schema,
        prefixMap: {
          "": "https://ontology.semantic-desk.top/garden#",
        },
      },
    );

    // Build complete query
    const query = buildSPARQLConstructQuery(result, {
      "": "https://ontology.semantic-desk.top/garden#",
    });

    // Verify the query contains the filter (in the subject subselect / WHERE)
    expect(query).toContain("geoFeature");
    expect(query).toContain("25jy3nxgouo");

    const whereIndex = query.indexOf("WHERE");
    const filterPart = query.substring(whereIndex);
    expect(filterPart).toContain("geoFeature");
    expect(filterPart).toContain("25jy3nxgouo");
  });

  test("generated query should filter results correctly", () => {
    const schema: JSONSchema7 = {
      type: "object",
      properties: {
        name: { type: "string" },
        geoFeature: {
          type: "object",
          properties: {
            "@id": { type: "string" },
          },
        },
      },
      required: ["name"],
    };

    const filterOptions = {
      where: {
        geoFeature: {
          "@id":
            "https://ontology.semantic-desk.top/garden#GeoFeature/25jy3nxgouo",
        },
      },
    };

    const normalized = buildTraversalSchema(schema, filterOptions);
    const result = traversalSchema2construct(
      undefined,
      "https://ontology.semantic-desk.top/garden#Patch",
      normalized,
      {
        filterOptions,
        rootSchema: schema,
        prefixMap: {
          "": "https://ontology.semantic-desk.top/garden#",
        },
      },
    );

    const query = buildSPARQLConstructQuery(result, {
      "": "https://ontology.semantic-desk.top/garden#",
    });

    // Filter lives in WHERE (subject subselect); shape need not project geoFeature.
    expect(query).toContain("CONSTRUCT");
    const wherePart = query.substring(query.indexOf("WHERE"));
    expect(wherePart).toContain("geoFeature");
    expect(wherePart).toContain("25jy3nxgouo");

    const constructPart = query.substring(
      query.indexOf("CONSTRUCT"),
      query.indexOf("WHERE"),
    );

    // Check that geoFeature variable is used consistently
    const geoFeatureVarMatch = constructPart.match(/\?geoFeature_\d+/);
    if (geoFeatureVarMatch) {
      const geoFeatureVar = geoFeatureVarMatch[0];
      expect(wherePart).toContain(geoFeatureVar);
    }
  });
});
