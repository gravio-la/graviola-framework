import { describe, expect, test } from "bun:test";

import { primaryFieldValue } from "./tableRegistryHelper";

describe("primaryFieldValue", () => {
  test("reads the _pri alias sparql-schema projects for related entities", () => {
    const row = { species_label_pri: { value: "Kartoffeln" } };
    expect(primaryFieldValue(row, "species_label")).toBe("Kartoffeln");
  });

  test("falls back to the plain variable of older queries", () => {
    const row = { species_label: { value: "Kürbis" } };
    expect(primaryFieldValue(row, "species_label")).toBe("Kürbis");
  });

  test("is undefined when the row has neither", () => {
    expect(primaryFieldValue({}, "species_label")).toBeUndefined();
    expect(primaryFieldValue(undefined, "species_label")).toBeUndefined();
  });
});
