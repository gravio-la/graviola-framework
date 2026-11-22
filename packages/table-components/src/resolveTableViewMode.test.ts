import { describe, expect, test } from "bun:test";

import {
  DEFAULT_LIST_BREAKPOINT_PX,
  resolveEffectiveDisplayMode,
  resolveTableViewSettings,
} from "./resolveTableViewMode";

describe("resolveTableViewSettings", () => {
  test("defaults to auto with switch enabled", () => {
    expect(resolveTableViewSettings({ typeName: "Item" })).toEqual({
      configuredMode: "auto",
      enableViewSwitch: true,
      listBreakpointPx: DEFAULT_LIST_BREAKPOINT_PX,
    });
  });

  test("prop overrides app config", () => {
    expect(
      resolveTableViewSettings({
        typeName: "Item",
        viewMode: "list",
        tableConfig: { viewMode: "table" },
      }).configuredMode,
    ).toBe("list");
  });

  test("per-type override in table config", () => {
    expect(
      resolveTableViewSettings({
        typeName: "Person",
        tableConfig: {
          viewMode: "table",
          viewModeByType: { Person: "list" },
        },
      }).configuredMode,
    ).toBe("list");
  });
});

describe("resolveEffectiveDisplayMode", () => {
  test("forced table", () => {
    expect(resolveEffectiveDisplayMode("table", true, "list")).toBe("table");
  });

  test("auto uses narrow container", () => {
    expect(resolveEffectiveDisplayMode("auto", true, null)).toBe("list");
    expect(resolveEffectiveDisplayMode("auto", false, null)).toBe("table");
  });

  test("manual override wins in auto", () => {
    expect(resolveEffectiveDisplayMode("auto", true, "table")).toBe("table");
  });
});
