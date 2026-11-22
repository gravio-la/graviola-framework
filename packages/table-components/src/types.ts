import type {
  SemanticTableDisplayMode,
  SemanticTableViewMode,
} from "@graviola/semantic-jsonform-types";
import type { ValueRendererEntry } from "@graviola/edb-detail-renderer-core";
import type { JsonLdChipComponentProps } from "@graviola/edb-table-renderer-jsonld";
import type { ColumnDefMatcher } from "@graviola/edb-table-renderer-sparql-select";
import type {
  TableColumnRegistry,
  TableUiSchema,
} from "@graviola/edb-table-types";
import type { PaginationState, VisibilityState } from "@tanstack/table-core";
import type { ConfigOptions } from "export-to-csv";
import type {
  MRT_ColumnDef,
  MRT_SortingState,
  MRT_VisibilityState,
} from "material-react-table";
import type { ReactNode } from "react";
import type { ComponentType } from "react";

export type ListConfigType = {
  columnVisibility: VisibilityState;
  matcher: ColumnDefMatcher;
};

/**
 * Optional UI config for `SemanticTable`.
 * Omit the whole registry for schema-driven columns and default (all visible) visibility.
 * `default` applies to any `typeName` not listed explicitly.
 */
export type TableConfigRegistry = {
  default?: Partial<ListConfigType>;
  [typeName: string]: Partial<ListConfigType> | undefined;
};

/**
 * All row/bulk/toolbar actions. Every field is optional — omitting one hides the corresponding UI element.
 */
export type SemanticTableCallbacks = {
  /** Row context menu */
  onShowEntry?: (id: string, typeIRI: string) => void;
  onEditEntry?: (id: string, typeIRI: string) => void;
  onRemoveEntry?: (id: string) => Promise<void> | void;

  /** Top toolbar */
  onCreateEntry?: () => void;

  /** Bulk selection toolbar */
  onRemoveSelected?: (ids: string[]) => Promise<void> | void;

  /** Load-all toggle */
  onToggleLoadAll?: () => void;
};

export type TableAction = {
  id: string;
  label: string;
  icon?: ReactNode;
  destructive?: boolean;
  run: (
    entities: { entityIRI: string; typeIRI?: string; data?: unknown }[],
  ) => Promise<void> | void;
};

export type TableActionContext = {
  typeName: string;
  rootSchema: any;
  rowCount: number;
  store: unknown;
  t?: (key: string, options?: any) => string;
};

export type TableActionTester = (
  schema: any,
  context: TableActionContext,
) => number;

export type TableActionRegistryEntry = {
  surface: "row" | "bulk";
  name?: string;
  tester: TableActionTester;
  build: (ctx: TableActionContext) => TableAction;
};

export type TableActionRegistry = TableActionRegistryEntry[];

export type SemanticTableViewProps = {
  typeName: string;
  layout?: SemanticTableLayout;
  /** Used in row callbacks; defaults to empty string if omitted (callers should pass when using callbacks). */
  typeIRI?: string;
  columns: MRT_ColumnDef<any>[];
  data: any[];
  /** Total row count for server-side pagination */
  rowCount: number;
  columnOrder: string[];
  isLoading?: boolean;
  isActionPending?: boolean;
  loadAllAtOnce?: boolean;
  /** Max entries for load-all tooltip (default 10000) */
  loadAllUpperLimit?: number;

  pagination: PaginationState;
  onPaginationChange: (p: PaginationState) => void;
  sorting: MRT_SortingState;
  onSortingChange: (s: MRT_SortingState) => void;
  manualPagination: boolean;
  /** Server-side sort (SPARQL SELECT). JSON-LD sorts client-side on loaded documents. */
  manualSorting?: boolean;

  csvOptions?: ConfigOptions;
  tableConfigRegistry?: TableConfigRegistry;
  callbacks?: SemanticTableCallbacks;
  /** i18n locale for MRT strings */
  locale?: string;
  /**
   * When this value changes, the table internal state is reset (e.g. pass `typeName`).
   */
  resetKey?: string;
  rowActions?: TableAction[];
  /** When set, row menu actions are resolved per row (show/edit need a concrete entity IRI). */
  resolveRowActions?: (row: { id: string; original: unknown }) => TableAction[];
  bulkActions?: TableAction[];
  /** Optional visibility map from TableUiSchema (hiddenByDefault columns). */
  tableColumnVisibility?: MRT_VisibilityState;
  /** Controlled column visibility (lifted from SemanticTable for query refetch). */
  columnVisibility?: MRT_VisibilityState;
  onColumnVisibilityChange?: (
    updater:
      | MRT_VisibilityState
      | ((old: MRT_VisibilityState) => MRT_VisibilityState),
  ) => void;
  /** Top/bottom toolbar visibility. Default `static`. */
  toolbarDisplay?: SemanticTableToolbarDisplay;
  /** Row-selection checkbox column + bulk-action toolbar. Default true. */
  enableRowSelection?: boolean;
  /** Initial MRT row density. Default `comfortable`. */
  density?: SemanticTableDensity;
  /** Horizontal sizing. Default `full-width`. */
  width?: SemanticTableWidth;
  /** Optional row click handler; receives the row original (document) data. */
  onRowClick?: (row: any) => void;
  /** Injected next to MRT toolbar internal actions (view mode toggle). */
  viewSwitchAction?: ReactNode;
};

export type { SemanticTableDisplayMode, SemanticTableViewMode };

export type SemanticTableListViewProps = {
  typeName: string;
  layout?: SemanticTableLayout;
  typeIRI?: string;
  data: any[];
  rowShape?: SemanticTableDataMode;
  rowCount: number;
  isLoading?: boolean;
  isActionPending?: boolean;
  pagination: PaginationState;
  onPaginationChange: (p: PaginationState) => void;
  manualPagination: boolean;
  callbacks?: SemanticTableCallbacks;
  rowActions?: TableAction[];
  resolveRowActions?: (row: { id: string; original: unknown }) => TableAction[];
  locale?: string;
  toolbarDisplay?: SemanticTableToolbarDisplay;
  density?: SemanticTableDensity;
  width?: SemanticTableWidth;
  onRowClick?: (row: any) => void;
  viewSwitchAction?: ReactNode;
  /** Primary column id/header for fallback rows when schema list items are unavailable. */
  primaryColumnId?: string;
  /** Quick-filter text (controlled from {@link SemanticTable}). */
  listSearch?: string;
  onListSearchChange?: (value: string) => void;
  /** `client` filters loaded rows; `server` relies on parent refetch. */
  listSearchMode?: "client" | "server";
};

export type SemanticTableDataMode = "sparql-select" | "jsonld";

/** `fill` = flex parent with explicit height; `embedded` = inline/markdown embeds. */
export type SemanticTableLayout = "fill" | "embedded";

/** `static` = always visible; `hover` = hidden until hover; `never` = no top/bottom toolbars. */
export type SemanticTableToolbarDisplay = "static" | "hover" | "never";

/** MRT row density. */
export type SemanticTableDensity = "comfortable" | "compact" | "spacious";

/** Horizontal sizing — `auto` fits content up to parent width. */
export type SemanticTableWidth = "full-width" | "auto";

export type SemanticTableJsonLdCellOptions = {
  ChipComponent?: ComponentType<JsonLdChipComponentProps>;
  extraValueRenderers?: ValueRendererEntry[];
};

export type SemanticTableProps = {
  typeName: string;
  csvOptions?: ConfigOptions;
  tableConfigRegistry?: TableConfigRegistry;
  callbacks?: Partial<SemanticTableCallbacks>;
  onShowEntry?: (id: string, typeIRI: string) => void;
  onEditEntry?: (id: string, typeIRI: string) => void;
  rowShape?: SemanticTableDataMode;
  layout?: SemanticTableLayout;
  /** JSON-LD mode: forwarded to `Store.filterMany` (where, limit, searchString, …). */
  filterManyOptions?: Record<string, unknown>;
  filterMode?: "client" | "server";
  tableUiSchema?: TableUiSchema;
  columnRegistry?: TableColumnRegistry;
  actionRegistry?: TableActionRegistry;
  /** Injection seam for JSON-LD row cells (chips + custom value renderers). */
  jsonLdCell?: SemanticTableJsonLdCellOptions;
  /** Top/bottom toolbar visibility. Default `static`. */
  toolbarDisplay?: SemanticTableToolbarDisplay;
  /** Row-selection checkbox column + bulk-action toolbar. Default true. */
  enableRowSelection?: boolean;
  /** Initial MRT row density. Default `comfortable`. */
  density?: SemanticTableDensity;
  /** Horizontal sizing. Default `full-width`. */
  width?: SemanticTableWidth;
  /**
   * When set, controls whether the create toolbar action is shown.
   * Overrides `AdbProvider.table` defaults; explicit `callbacks.onCreateEntry` still wins.
   */
  showCreateEntry?: boolean;
  /** When set, controls table vs list layout (overrides `AdbProvider.table`). */
  viewMode?: SemanticTableViewMode;
  /** Show table/list toggle. Default true (or app `table.enableViewSwitch`). */
  enableViewSwitch?: boolean;
  /** Container width below which `viewMode="auto"` prefers list. */
  listBreakpointPx?: number;
  onDisplayModeChange?: (mode: SemanticTableDisplayMode) => void;
};
