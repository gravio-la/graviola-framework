import {
  Edit,
  MoreVert,
  NoteAdd,
  OpenInNew,
  Search,
} from "@mui/icons-material";
import {
  Backdrop,
  Box,
  CircularProgress,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Skeleton,
  TablePagination,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  extractPrimaryFieldsFromFlatResult,
  flatResultToDocument,
  type FlatResult,
} from "@graviola/edb-core-utils";
import { SemanticListItemNoOps } from "@graviola/semantic-views";
import { useAdbContext } from "@graviola/edb-state-hooks";
import { useTranslation } from "next-i18next";
import {
  useCallback,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { v4 as uuidv4 } from "uuid";

import type { SemanticTableListViewProps, TableAction } from "./types";

function extractEntityId(rowOriginal: unknown): string | undefined {
  const row = rowOriginal as Record<string, unknown>;
  return (
    (row?.entity as { value?: string } | undefined)?.value ??
    (row["@id"] as string | undefined)
  );
}

function rowToDocument(
  original: unknown,
  rowShape: "sparql-select" | "jsonld",
  typeIRI: string,
): Record<string, unknown> {
  if (rowShape === "jsonld") {
    return (original as Record<string, unknown>) ?? {};
  }
  return flatResultToDocument(original as FlatResult, typeIRI);
}

export function SemanticTableListView({
  typeName,
  layout = "fill",
  typeIRI = "",
  data,
  rowShape = "sparql-select",
  rowCount,
  isLoading = false,
  isActionPending = false,
  pagination,
  onPaginationChange,
  manualPagination,
  callbacks = {},
  rowActions = [],
  resolveRowActions,
  locale = "en",
  toolbarDisplay = "static",
  density = "comfortable",
  width = "full-width",
  onRowClick,
  viewSwitchAction,
  primaryColumnId,
  listSearch: listSearchProp,
  onListSearchChange,
  listSearchMode = "client",
}: SemanticTableListViewProps) {
  const { onShowEntry, onEditEntry, onRemoveEntry, onCreateEntry } = callbacks;
  const adb = useAdbContext() as {
    queryBuildOptions?: { primaryFields?: Record<string, unknown> };
    schema?: unknown;
  } | null;
  const { t } = useTranslation();
  const { t: tTable } = useTranslation("table");

  const [localSearch, setLocalSearch] = useState("");
  const searchControlled =
    listSearchProp !== undefined && onListSearchChange !== undefined;
  const searchValue = searchControlled ? listSearchProp : localSearch;
  const setSearchValue = searchControlled
    ? onListSearchChange!
    : setLocalSearch;

  const [menuAnchor, setMenuAnchor] = useState<{
    el: HTMLElement;
    row: { id: string; original: unknown };
  } | null>(null);

  const embedded = layout === "embedded";
  const showToolbars = toolbarDisplay !== "never";
  const listDense = density === "compact";

  const primaryFields = adb?.queryBuildOptions?.primaryFields?.[typeName] as
    | { label?: string; description?: string; image?: string }
    | undefined;

  const rows = useMemo(() => {
    return data.map((original) => {
      const id = extractEntityId(original) ?? `urn:${uuidv4()}`;
      return { id, original };
    });
  }, [data]);

  const filteredRows = useMemo(() => {
    if (listSearchMode === "server") {
      return rows;
    }
    const q = searchValue.trim().toLowerCase();
    if (!q) {
      return rows;
    }
    return rows.filter(({ original, id }) => {
      const doc = rowToDocument(original, rowShape, typeIRI);
      let label = id;
      if (rowShape === "sparql-select" && primaryFields) {
        const pf = extractPrimaryFieldsFromFlatResult(
          original as FlatResult,
          primaryFields,
        );
        label = pf.label || id;
      } else if (
        primaryFields?.label &&
        typeof doc[primaryFields.label] === "string"
      ) {
        label = doc[primaryFields.label] as string;
      } else if (typeof doc.name === "string") {
        label = doc.name;
      }
      return label.toLowerCase().includes(q) || id.toLowerCase().includes(q);
    });
  }, [rows, searchValue, rowShape, typeIRI, primaryFields, listSearchMode]);

  const rangeStart =
    rowCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const rangeEnd = manualPagination
    ? Math.min((pagination.pageIndex + 1) * pagination.pageSize, rowCount)
    : rangeStart + Math.max(filteredRows.length - 1, 0);

  const hasSchema = Boolean(adb?.schema);

  const handleRowOpen = useCallback(
    (id: string, original: unknown) => {
      if (onRowClick) {
        onRowClick(original);
        return;
      }
      onShowEntry?.(id, typeIRI);
    },
    [onRowClick, onShowEntry, typeIRI],
  );

  const openRowMenu = useCallback(
    (
      event: MouseEvent<HTMLElement>,
      row: { id: string; original: unknown },
    ) => {
      event.stopPropagation();
      setMenuAnchor({ el: event.currentTarget, row });
    },
    [],
  );

  const closeRowMenu = useCallback(() => setMenuAnchor(null), []);

  const menuActions = useMemo((): TableAction[] => {
    if (!menuAnchor) {
      return [];
    }
    const { row } = menuAnchor;
    if (resolveRowActions) {
      return resolveRowActions(row);
    }
    if (rowActions.length > 0) {
      return rowActions;
    }
    const built: TableAction[] = [];
    if (onShowEntry) {
      built.push({
        id: "show",
        label: t("show"),
        icon: <OpenInNew fontSize="small" />,
        run: () => void onShowEntry(row.id, typeIRI),
      });
    }
    if (onEditEntry) {
      built.push({
        id: "edit",
        label: t("edit"),
        icon: <Edit fontSize="small" />,
        run: () => void onEditEntry(row.id, typeIRI),
      });
    }
    return built;
  }, [
    menuAnchor,
    resolveRowActions,
    rowActions,
    onShowEntry,
    onEditEntry,
    t,
    typeIRI,
  ]);

  const renderFallbackRow = (id: string, original: unknown): ReactNode => {
    const pf = primaryFields
      ? extractPrimaryFieldsFromFlatResult(
          original as FlatResult,
          primaryFields,
        )
      : null;
    let primary = pf?.label || id;
    let secondary = pf?.description;
    if (primaryColumnId && (original as FlatResult)[`${primaryColumnId}`]) {
      const cell = (original as FlatResult)[primaryColumnId];
      if (cell?.value) {
        primary = cell.value;
      }
    }
    return (
      <ListItemButton
        onClick={() => handleRowOpen(id, original)}
        dense={listDense}
      >
        <ListItemText primary={primary} secondary={secondary} />
      </ListItemButton>
    );
  };

  return (
    <Box
      sx={{
        ...(width === "auto"
          ? { width: "fit-content", maxWidth: "100%" }
          : { width: "100%" }),
        ...(embedded
          ? { position: "relative" }
          : {
              flex: 1,
              height: "100%",
              minHeight: 0,
              overflow: "hidden",
              position: "relative",
              display: "flex",
              flexDirection: "column",
            }),
      }}
    >
      <Backdrop
        sx={{
          color: "#fff",
          zIndex: (theme) => theme.zIndex.drawer + 1,
          position: "absolute",
        }}
        open={isLoading || isActionPending}
      >
        <CircularProgress color="inherit" />
      </Backdrop>

      {showToolbars ? (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 1,
            py: 0.5,
            flexShrink: 0,
            minHeight: 40,
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          {onCreateEntry ? (
            <Tooltip title={tTable("create new", { item: t(typeName) })}>
              <IconButton
                size="small"
                color="primary"
                onClick={onCreateEntry}
                aria-label={tTable("create new", { item: t(typeName) })}
              >
                <NoteAdd fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}
          <TextField
            size="small"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={t("filter", { defaultValue: "Filter…" })}
            sx={{ flex: 1, minWidth: 0, maxWidth: 360 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ flexShrink: 0, display: { xs: "none", sm: "block" } }}
          >
            {rowCount > 0
              ? `${rangeStart.toLocaleString(locale)}–${rangeEnd.toLocaleString(locale)} · ${rowCount.toLocaleString(locale)}`
              : t("no entries", { defaultValue: "No entries" })}
          </Typography>
          {viewSwitchAction}
        </Box>
      ) : null}

      {isLoading && filteredRows.length === 0 ? (
        <Skeleton variant="rectangular" sx={{ flex: 1, m: 1 }} />
      ) : (
        <List
          component="ul"
          dense={listDense}
          sx={{
            flex: embedded ? undefined : 1,
            overflow: "auto",
            minHeight: 0,
            py: 0,
          }}
        >
          {filteredRows.map(({ id, original }) => {
            const doc = rowToDocument(original, rowShape, typeIRI);
            return (
              <Box
                key={id}
                component="li"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  borderBottom: 1,
                  borderColor: "divider",
                }}
              >
                {hasSchema ? (
                  <Box
                    sx={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                    onClick={() => handleRowOpen(id, original)}
                  >
                    <SemanticListItemNoOps
                      data={doc}
                      entityIRI={id}
                      typeName={typeName}
                      typeIRI={typeIRI}
                      motionId={id}
                      config={{
                        hideItemActions: true,
                        density: listDense ? "condensed" : "extended",
                      }}
                    />
                  </Box>
                ) : (
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {renderFallbackRow(id, original)}
                  </Box>
                )}
                <IconButton
                  size="small"
                  aria-label="Row actions"
                  onClick={(e) => openRowMenu(e, { id, original })}
                  sx={{ mr: 0.5 }}
                >
                  <MoreVert fontSize="small" />
                </IconButton>
              </Box>
            );
          })}
        </List>
      )}

      {showToolbars &&
      (rowCount > pagination.pageSize || pagination.pageIndex > 0) ? (
        <TablePagination
          component="div"
          count={rowCount}
          page={pagination.pageIndex}
          onPageChange={(_, page) =>
            onPaginationChange({ ...pagination, pageIndex: page })
          }
          rowsPerPage={pagination.pageSize}
          onRowsPerPageChange={(e) =>
            onPaginationChange({
              ...pagination,
              pageSize: Number(e.target.value),
              pageIndex: 0,
            })
          }
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelRowsPerPage={t("rows per page", { defaultValue: "Rows" })}
          sx={{ flexShrink: 0, borderTop: 1, borderColor: "divider" }}
        />
      ) : null}

      <Menu
        anchorEl={menuAnchor?.el}
        open={Boolean(menuAnchor)}
        onClose={closeRowMenu}
      >
        {menuActions.map((action) => (
          <MenuItem
            key={action.id}
            onClick={() => {
              closeRowMenu();
              const target = {
                entityIRI: menuAnchor!.row.id,
                typeIRI,
                data: menuAnchor!.row.original,
              };
              void action.run([target]);
            }}
            sx={action.destructive ? { color: "error.main" } : undefined}
          >
            {action.icon ? (
              <Box component="span" sx={{ mr: 1, display: "inline-flex" }}>
                {action.icon}
              </Box>
            ) : null}
            {action.label}
          </MenuItem>
        ))}
        {menuAnchor && onRemoveEntry && menuActions.length === 0 ? (
          <MenuItem
            onClick={() => {
              closeRowMenu();
              void onRemoveEntry(menuAnchor.row.id);
            }}
            sx={{ color: "error.main" }}
          >
            {t("delete permanently")}
          </MenuItem>
        ) : null}
      </Menu>
    </Box>
  );
}
