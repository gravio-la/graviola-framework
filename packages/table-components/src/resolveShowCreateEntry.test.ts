import { describe, expect, test } from "bun:test";

import { resolveShowCreateEntry } from "./resolveShowCreateEntry";

describe("resolveShowCreateEntry", () => {
  test("defaults to showing create", () => {
    expect(
      resolveShowCreateEntry({
        typeName: "Item",
        callbackCreateOverridden: false,
        callbackCreateValue: undefined,
      }),
    ).toBe(true);
  });

  test("explicit callback undefined hides create", () => {
    expect(
      resolveShowCreateEntry({
        typeName: "Item",
        callbackCreateOverridden: true,
        callbackCreateValue: undefined,
      }),
    ).toBe(false);
  });

  test("prop showCreateEntry overrides provider", () => {
    expect(
      resolveShowCreateEntry({
        typeName: "Item",
        showCreateEntry: false,
        tableConfig: { showCreate: true },
        callbackCreateOverridden: false,
        callbackCreateValue: undefined,
      }),
    ).toBe(false);
  });

  test("per-type override beats global showCreate", () => {
    expect(
      resolveShowCreateEntry({
        typeName: "Person",
        tableConfig: {
          showCreate: true,
          showCreateByType: { Person: false },
        },
        callbackCreateOverridden: false,
        callbackCreateValue: undefined,
      }),
    ).toBe(false);
  });
});
