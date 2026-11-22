import useMediaQuery from "@mui/material/useMediaQuery";
import type { TableAppConfig } from "@graviola/semantic-jsonform-types";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import type { SemanticTableDisplayMode, SemanticTableViewMode } from "./types";

export const DEFAULT_LIST_BREAKPOINT_PX = 640;

export type ResolveTableViewSettingsInput = {
  typeName: string;
  viewMode?: SemanticTableViewMode;
  enableViewSwitch?: boolean;
  listBreakpointPx?: number;
  tableConfig?: TableAppConfig;
};

export type ResolvedTableViewSettings = {
  configuredMode: SemanticTableViewMode;
  enableViewSwitch: boolean;
  listBreakpointPx: number;
};

export function resolveTableViewSettings(
  input: ResolveTableViewSettingsInput,
): ResolvedTableViewSettings {
  const configuredMode =
    input.viewMode ??
    input.tableConfig?.viewModeByType?.[input.typeName] ??
    input.tableConfig?.viewMode ??
    "auto";
  const enableViewSwitch =
    input.enableViewSwitch ?? input.tableConfig?.enableViewSwitch ?? true;
  const listBreakpointPx =
    input.listBreakpointPx ??
    input.tableConfig?.listBreakpointPx ??
    DEFAULT_LIST_BREAKPOINT_PX;
  return { configuredMode, enableViewSwitch, listBreakpointPx };
}

export function resolveEffectiveDisplayMode(
  configuredMode: SemanticTableViewMode,
  isNarrow: boolean,
  manualOverride: SemanticTableDisplayMode | null,
): SemanticTableDisplayMode {
  if (configuredMode === "table" || configuredMode === "list") {
    return configuredMode;
  }
  if (manualOverride) {
    return manualOverride;
  }
  return isNarrow ? "list" : "table";
}

export function useResponsiveDisplayMode(options: {
  containerRef: RefObject<HTMLElement | null>;
  listBreakpointPx: number;
  configuredMode: SemanticTableViewMode;
  onDisplayModeChange?: (mode: SemanticTableDisplayMode) => void;
}) {
  const {
    containerRef,
    listBreakpointPx,
    configuredMode,
    onDisplayModeChange,
  } = options;

  const viewportNarrow = useMediaQuery(
    `(max-width: ${listBreakpointPx - 0.05}px)`,
    { noSsr: true },
  );
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const [manualOverride, setManualOverride] =
    useState<SemanticTableDisplayMode | null>(null);
  const prevNarrowRef = useRef<boolean | null>(null);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setContainerWidth(w);
      }
    };
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef]);

  const isNarrow =
    containerWidth != null ? containerWidth < listBreakpointPx : viewportNarrow;

  useEffect(() => {
    if (configuredMode !== "auto") {
      return;
    }
    const wasNarrow = prevNarrowRef.current;
    prevNarrowRef.current = isNarrow;
    if (wasNarrow != null && wasNarrow !== isNarrow) {
      setManualOverride(null);
    }
  }, [isNarrow, configuredMode]);

  const effectiveMode = resolveEffectiveDisplayMode(
    configuredMode,
    isNarrow,
    manualOverride,
  );

  useEffect(() => {
    onDisplayModeChange?.(effectiveMode);
  }, [effectiveMode, onDisplayModeChange]);

  const toggleDisplayMode = useCallback(() => {
    setManualOverride((prev) => {
      const current = prev ?? effectiveMode;
      return current === "table" ? "list" : "table";
    });
  }, [effectiveMode]);

  const setDisplayMode = useCallback((mode: SemanticTableDisplayMode) => {
    setManualOverride(mode);
  }, []);

  return {
    effectiveMode,
    isNarrow,
    toggleDisplayMode,
    setDisplayMode,
    manualOverride,
  };
}
