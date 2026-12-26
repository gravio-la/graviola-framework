/**
 * Pin: buildTraversalSchema must not explode when many classes cross-link.
 * The old two-phase path (full dereference, then project) expanded every
 * `$ref` before pruning — 9 mutually linked classes → ~15M schema nodes.
 */
import { bringDefinitionToTop } from "@graviola/json-schema-utils";
import { describe, expect, test } from "bun:test";
import type { JSONSchema7 } from "json-schema";

import { buildTraversalSchema } from "./index";

function countSchemaNodes(schema: JSONSchema7 | undefined): number {
  if (!schema || typeof schema !== "object") return 0;
  let n = 1;
  for (const value of Object.values(schema.properties ?? {})) {
    if (value && typeof value === "object") {
      n += countSchemaNodes(value as JSONSchema7);
    }
  }
  if (schema.items && typeof schema.items === "object") {
    n += countSchemaNodes(
      Array.isArray(schema.items)
        ? (schema.items[0] as JSONSchema7)
        : (schema.items as JSONSchema7),
    );
  }
  return n;
}

function denselyLinkedSchema(classCount: number): JSONSchema7 {
  const names = Array.from({ length: classCount }, (_, i) => `C${i}`);
  const definitions: Record<string, JSONSchema7> = {};
  for (const name of names) {
    definitions[name] = {
      type: "object",
      properties: {
        "@id": { type: "string" },
        label: { type: "string" },
        ...Object.fromEntries(
          names
            .filter((other) => other !== name)
            .map((other) => [`to${other}`, { $ref: `#/definitions/${other}` }]),
        ),
      },
    };
  }
  return bringDefinitionToTop(
    { type: "object", definitions },
    "C0",
  ) as JSONSchema7;
}

describe("buildTraversalSchema — dense cross-links", () => {
  test("9 mutually linked classes + select { label } finishes quickly and stays small", () => {
    const schema = denselyLinkedSchema(9);
    const start = performance.now();
    const projected = buildTraversalSchema(schema, {
      select: { label: true },
    });
    const ms = performance.now() - start;
    const nodes = countSchemaNodes(projected);
    expect(nodes).toBeLessThan(20);
    // Pre-rewrite: ~2.5s / 14.9M nodes. Budget leaves room for CI noise.
    expect(ms, `buildTraversalSchema took ${ms.toFixed(0)}ms`).toBeLessThan(
      200,
    );
  });
});
