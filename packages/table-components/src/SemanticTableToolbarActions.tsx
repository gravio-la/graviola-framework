import {
  CloudDone,
  CloudSync,
  FileDownload,
  MoreVert,
  NoteAdd,
} from "@mui/icons-material";
import {
  Box,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Tooltip,
} from "@mui/material";
import type { MRT_Row, MRT_TableInstance } from "material-react-table";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ExportMenuButton } from "./ExportMenuButton";

const TOOLBAR_ICON_WIDTH = 40;
const TOOLBAR_GAP = 8;
const OVERFLOW_BUTTON_WIDTH = 40;

type ToolbarActionId = "create" | "export" | "sync";

export type SemanticTableToolbarActionsProps = {
  typeName: string;
  t: (key: string, options?: Record<string, unknown>) => string;
  onCreateEntry?: () => void;
  onToggleLoadAll?: () => void;
  loadAllAtOnce?: boolean;
  loadAllUpperLimit: number;
  table: MRT_TableInstance<any>;
  enableRowSelection: boolean;
  onExportAll: () => void;
  onExportRows: (rows: MRT_Row<any>[]) => void;
};

function countVisibleActions(
  actionCount: number,
  containerWidth: number,
): number {
  if (actionCount === 0 || containerWidth <= 0) {
    return actionCount;
  }
  for (let visible = actionCount; visible >= 0; visible -= 1) {
    const inlineWidth =
      visible * TOOLBAR_ICON_WIDTH + Math.max(0, visible - 1) * TOOLBAR_GAP;
    const needsOverflow = visible < actionCount;
    const total =
      inlineWidth + (needsOverflow ? TOOLBAR_GAP + OVERFLOW_BUTTON_WIDTH : 0);
    if (total <= containerWidth) {
      return visible;
    }
  }
  return 0;
}

export function SemanticTableToolbarActions({
  typeName,
  t,
  onCreateEntry,
  onToggleLoadAll,
  loadAllAtOnce = false,
  loadAllUpperLimit,
  table,
  enableRowSelection,
  onExportAll,
  onExportRows,
}: SemanticTableToolbarActionsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(3);
  const [overflowAnchor, setOverflowAnchor] = useState<null | HTMLElement>(
    null,
  );
  const overflowOpen = Boolean(overflowAnchor);

  const actionIds = useMemo(() => {
    const ids: ToolbarActionId[] = [];
    if (onCreateEntry) {
      ids.push("create");
    }
    ids.push("export");
    if (onToggleLoadAll) {
      ids.push("sync");
    }
    return ids;
  }, [onCreateEntry, onToggleLoadAll]);

  const remeasure = useCallback(() => {
    const width = containerRef.current?.clientWidth ?? 0;
    setVisibleCount(countVisibleActions(actionIds.length, width));
  }, [actionIds.length]);

  useLayoutEffect(() => {
    remeasure();
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const ro = new ResizeObserver(() => remeasure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [remeasure]);

  const selectedRows = table.getSelectedRowModel().rows;
  const hasSelection = selectedRows.length > 0;
  const createLabel = t("create new", { item: t(typeName) });
  const loadAllLabel =
    t("load all data into client") + ` (max ${loadAllUpperLimit} entries)`;

  const inlineIds = actionIds.slice(0, visibleCount);
  const overflowIds = actionIds.slice(visibleCount);

  const closeOverflow = () => setOverflowAnchor(null);

  const renderCreateIcon = () => (
    <Tooltip title={createLabel}>
      <IconButton
        onClick={() => onCreateEntry?.()}
        color="primary"
        size="small"
        aria-label={createLabel}
      >
        <NoteAdd />
      </IconButton>
    </Tooltip>
  );

  const renderSyncIcon = () => (
    <Tooltip title={loadAllLabel}>
      <IconButton
        onClick={() => onToggleLoadAll?.()}
        color={loadAllAtOnce ? "success" : "default"}
        size="small"
        aria-label={loadAllLabel}
      >
        {loadAllAtOnce ? <CloudDone /> : <CloudSync />}
      </IconButton>
    </Tooltip>
  );

  const exportMenuItems = (
    <>
      <MenuItem
        onClick={() => {
          onExportAll();
          closeOverflow();
        }}
      >
        <ListItemIcon>
          <FileDownload fontSize="small" />
        </ListItemIcon>
        {t("export all data")}
      </MenuItem>
      <MenuItem
        disabled={table.getRowModel().rows.length === 0}
        onClick={() => {
          onExportRows(table.getRowModel().rows);
          closeOverflow();
        }}
      >
        <ListItemIcon>
          <FileDownload fontSize="small" />
        </ListItemIcon>
        {t("export page only")}
      </MenuItem>
      <MenuItem
        disabled={!enableRowSelection || !hasSelection}
        onClick={() => {
          onExportRows(selectedRows);
          closeOverflow();
        }}
      >
        <ListItemIcon>
          <FileDownload fontSize="small" />
        </ListItemIcon>
        {t("export selected rows only")}
      </MenuItem>
    </>
  );

  const overflowMenuItems: ReactNode[] = [];
  for (const id of overflowIds) {
    if (id === "create") {
      overflowMenuItems.push(
        <MenuItem
          key="create"
          onClick={() => {
            onCreateEntry?.();
            closeOverflow();
          }}
        >
          <ListItemIcon>
            <NoteAdd fontSize="small" />
          </ListItemIcon>
          {createLabel}
        </MenuItem>,
      );
    } else if (id === "sync") {
      overflowMenuItems.push(
        <MenuItem
          key="sync"
          onClick={() => {
            onToggleLoadAll?.();
            closeOverflow();
          }}
        >
          <ListItemIcon>
            {loadAllAtOnce ? (
              <CloudDone fontSize="small" />
            ) : (
              <CloudSync fontSize="small" />
            )}
          </ListItemIcon>
          {loadAllLabel}
        </MenuItem>,
      );
    } else if (id === "export") {
      overflowMenuItems.push(
        <MenuItem
          key="export-all"
          onClick={() => {
            onExportAll();
            closeOverflow();
          }}
        >
          <ListItemIcon>
            <FileDownload fontSize="small" />
          </ListItemIcon>
          {t("export all data")}
        </MenuItem>,
        <MenuItem
          key="export-page"
          disabled={table.getRowModel().rows.length === 0}
          onClick={() => {
            onExportRows(table.getRowModel().rows);
            closeOverflow();
          }}
        >
          <ListItemIcon>
            <FileDownload fontSize="small" />
          </ListItemIcon>
          {t("export page only")}
        </MenuItem>,
        <MenuItem
          key="export-selected"
          disabled={!enableRowSelection || !hasSelection}
          onClick={() => {
            onExportRows(selectedRows);
            closeOverflow();
          }}
        >
          <ListItemIcon>
            <FileDownload fontSize="small" />
          </ListItemIcon>
          {t("export selected rows only")}
        </MenuItem>,
      );
    }
  }

  return (
    <Box
      ref={containerRef}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: `${TOOLBAR_GAP}px`,
        flex: 1,
        minWidth: 0,
        flexWrap: "nowrap",
      }}
    >
      {inlineIds.includes("create") ? renderCreateIcon() : null}
      {inlineIds.includes("export") ? (
        <ExportMenuButton>{exportMenuItems}</ExportMenuButton>
      ) : null}
      {inlineIds.includes("sync") ? renderSyncIcon() : null}

      {overflowIds.length > 0 ? (
        <>
          <IconButton
            size="small"
            aria-label="More actions"
            onClick={(e) => setOverflowAnchor(e.currentTarget)}
          >
            <MoreVert />
          </IconButton>
          <Menu
            anchorEl={overflowAnchor}
            open={overflowOpen}
            onClose={closeOverflow}
          >
            {overflowMenuItems}
          </Menu>
        </>
      ) : null}
    </Box>
  );
}
