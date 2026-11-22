import { describe, expect, test } from "bun:test";

import {
  extractPrimaryFieldsFromFlatResult,
  flatResultToDocument,
  type FlatResult,
} from "./flatResultExtractor";

describe("flatResultToDocument", () => {
  test("maps entity and scalar singles", () => {
    const flat: FlatResult = {
      entity: { value: "http://ex/Item/1", type: "uri" },
      type_single: { value: "http://ex/Item", type: "uri" },
      name_single: { value: "Otto Dix", type: "literal" },
    };
    expect(flatResultToDocument(flat)).toEqual({
      "@id": "http://ex/Item/1",
      "@type": "http://ex/Item",
      name: "Otto Dix",
    });
  });

  test("uses fallback type IRI when type_single is missing", () => {
    const flat: FlatResult = {
      entity: { value: "http://ex/Item/1", type: "uri" },
      name_single: { value: "x", type: "literal" },
    };
    expect(flatResultToDocument(flat, "http://ex/Item")["@type"]).toBe(
      "http://ex/Item",
    );
  });

  test("object ref entity plus label single", () => {
    const flat: FlatResult = {
      entity: { value: "http://ex/Item/1", type: "uri" },
      type_single: { value: "http://ex/Item", type: "uri" },
      maker_entity: { value: "http://ex/Person/p1", type: "uri" },
      maker_single: { value: "Otto Dix", type: "literal" },
    };
    expect(flatResultToDocument(flat).maker).toEqual({
      "@id": "http://ex/Person/p1",
      label: "Otto Dix",
    });
  });

  test("coerces boolean and integer datatypes", () => {
    const flat: FlatResult = {
      entity: { value: "urn:x", type: "uri" },
      type_single: { value: "urn:T", type: "uri" },
      active_single: {
        value: "true",
        type: "literal",
        datatype: "http://www.w3.org/2001/XMLSchema#boolean",
      },
      count_single: {
        value: "3",
        type: "literal",
        datatype: "http://www.w3.org/2001/XMLSchema#integer",
      },
    };
    const doc = flatResultToDocument(flat);
    expect(doc.active).toBe(true);
    expect(doc.count).toBe(3);
  });
});

describe("extractPrimaryFieldsFromFlatResult", () => {
  test("extracts label from flat row", () => {
    const flat: FlatResult = {
      entity: { value: "http://ex/Item/1", type: "uri" },
      type_single: { value: "http://ex/Item", type: "uri" },
      name_single: { value: "Label", type: "literal" },
    };
    const out = extractPrimaryFieldsFromFlatResult(flat, { label: "name" });
    expect(out.label).toBe("Label");
    expect(out.entityIRI).toBe("http://ex/Item/1");
  });
});
