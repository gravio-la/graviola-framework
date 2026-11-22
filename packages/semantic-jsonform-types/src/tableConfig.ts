/** Effective table vs list presentation for entity collections. */
export type SemanticTableDisplayMode = "table" | "list";

/** How {@link SemanticTable} picks between table and list layouts. */
export type SemanticTableViewMode = "auto" | SemanticTableDisplayMode;

/** App-wide defaults for {@link SemanticTable} chrome (wired via `AdbProvider.table`). */
export type TableAppConfig = {
  /** When false, hides the create action unless overridden per type or on the table. Default true. */
  showCreate?: boolean;
  /** Per-type-name override for the create toolbar action. */
  showCreateByType?: Record<string, boolean>;
  /** Default view selection. Default `"auto"` (list below {@link listBreakpointPx}). */
  viewMode?: SemanticTableViewMode;
  /** Per-type view mode override. */
  viewModeByType?: Record<string, SemanticTableViewMode>;
  /** Show table/list toggle in the toolbar. Default true. */
  enableViewSwitch?: boolean;
  /** Container width below which auto mode prefers list. Default 640. */
  listBreakpointPx?: number;
};
