import NiceModal from "@ebay/nice-modal-react";
import { GenericModal } from "@graviola/edb-basic-components";
import {
  createDeleteBulkEntry,
  createDeleteRowEntry,
  defaultEntityActionRegistry,
  defaultValueRenderers,
} from "@graviola/edb-detail-renderer";
import {
  type EntityActionContext,
  type EntityActionEntry,
  selectEntityActions,
} from "@graviola/edb-detail-renderer-core";
import {
  MODAL_ENTITY_DETAIL,
  useAdbContext,
  useDataStore,
  useDispatchIntent,
  useGraviolaModal,
  useMutation,
  useQuery,
  useQueryClient,
} from "@graviola/edb-state-hooks";
import { useHostCapabilities, useViewDensity } from "@graviola/edb-state-hooks";
import {
  composeJsonLdColumns,
  JsonLdTableProvider,
} from "@graviola/edb-table-renderer-jsonld";
import {
  type ColumnDefMatcher,
  composeSparqlSelectColumns,
  resolveSparqlSortColumnId,
} from "@graviola/edb-table-renderer-sparql-select";
import {
  buildColumnVisibilityFromTableUiSchema,
  normalizeTableUiSchemaForRowShape,
  resolveActiveMetaAnnotationScopes,
  resolveDefaultSortingFromTableUiSchema,
} from "@graviola/edb-table-types";
import { bringDefinitionToTop } from "@graviola/json-schema-utils";
import { hasCapability } from "@graviola/store-core";
import { PaginationState } from "@tanstack/table-core";
import type { JSONSchema7 } from "json-schema";
import type {
  MRT_ColumnDef,
  MRT_SortingState,
  MRT_VisibilityState,
} from "material-react-table";
import { useTranslation } from "next-i18next";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Box } from "@mui/material";

import { entityActionsToTableActions } from "./entityActionsAdapter";
import { resolveShowCreateEntry } from "./resolveShowCreateEntry";
import { resolveTableRowEntityActions } from "./resolveTableRowEntityActions";
import { resolveInitialColumnVisibility } from "./semanticTableColumnVisibility";
import { DisplayModeToggleButton } from "./DisplayModeToggleButton";
import { SemanticTableListView } from "./SemanticTableListView";
import { SemanticTableView } from "./SemanticTableView";
import { fetchListSearchPage } from "./fetchListSearchPage";
import {
  resolveListSearchStrategy,
  type ListSearchStrategy,
} from "./resolveListSearchStrategy";
import {
  resolveTableViewSettings,
  useResponsiveDisplayMode,
} from "./resolveTableViewMode";
import { useDebouncedValue } from "./useDebouncedValue";
import type {
  SemanticTableCallbacks,
  SemanticTableProps,
  TableAction,
} from "./types";

const defaultLimit = 25;
const upperLimit = 10000;

export const SemanticTable = ({
  typeName,
  csvOptions,
  tableConfigRegistry: tableConfig,
  callbacks: callbacksProp,
  onShowEntry: onShowEntryProp,
  onEditEntry: onEditEntryProp,
  rowShape = "sparql-select",
  layout = "fill",
  toolbarDisplay = "static",
  enableRowSelection = true,
  density = "comfortable",
  width = "full-width",
  filterManyOptions,
  actionRegistry,
  tableUiSchema,
  columnRegistry,
  jsonLdCell,
  showCreateEntry,
  viewMode: viewModeProp,
  enableViewSwitch: enableViewSwitchProp,
  listBreakpointPx: listBreakpointPxProp,
  onDisplayModeChange,
}: SemanticTableProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const effectiveTableUiSchema = useMemo(
    () => normalizeTableUiSchemaForRowShape(tableUiSchema, rowShape),
    [tableUiSchema, rowShape],
  );

  const {
    queryBuildOptions,
    typeNameToTypeIRI,
    typeIRIToTypeName,
    createEntityIRI,
    schema,
    tableActionRegistry,
    entityActionRegistry,
    table: tableAppConfig,
  } = useAdbContext() as any;

  const callbackCreateOverridden =
    callbacksProp !== undefined &&
    Object.prototype.hasOwnProperty.call(callbacksProp, "onCreateEntry");

  const showCreate = useMemo(
    () =>
      resolveShowCreateEntry({
        typeName,
        showCreateEntry,
        tableConfig: tableAppConfig,
        callbackCreateOverridden,
        callbackCreateValue: callbacksProp?.onCreateEntry,
      }),
    [
      typeName,
      showCreateEntry,
      tableAppConfig,
      callbackCreateOverridden,
      callbacksProp?.onCreateEntry,
    ],
  );

  const dispatchIntent = useDispatchIntent();
  const detailModal = useGraviolaModal(MODAL_ENTITY_DETAIL);
  const capabilities = useHostCapabilities();
  const { density: viewDensity } = useViewDensity();

  const { t } = useTranslation();
  const { t: t2 } = useTranslation("table");

  const [loadAllAtOnce, setLoadAllAtOnce] = useState(false);

  const handleToggleLoadAll = useCallback(() => {
    setLoadAllAtOnce((v) => !v);
  }, []);

  const typeIRI = useMemo(() => {
    return typeNameToTypeIRI(typeName);
  }, [typeName, typeNameToTypeIRI]);

  const loadedSchema = useMemo(
    () => bringDefinitionToTop(schema as JSONSchema7, typeName),
    [typeName, schema],
  );

  const [sorting, setSorting] = useState<MRT_SortingState>(() =>
    resolveDefaultSortingFromTableUiSchema(effectiveTableUiSchema, rowShape),
  );

  const handleSortingChange = useCallback((s: MRT_SortingState) => {
    setSorting(s);
  }, []);

  const { dataStore, ready } = useDataStore();

  const { data: countData, isLoading: countLoading } = useQuery({
    queryKey: ["type", typeIRI, "count"],
    queryFn: async () => {
      const tn = typeIRIToTypeName(typeIRI);
      if (dataStore && hasCapability(dataStore, "counts")) {
        try {
          const amount = await dataStore.count(tn);
          return amount;
        } catch (e) {
          console.error(e);
          return null;
        }
      }
      return null;
    },
  });

  const manualPagination = useMemo(() => {
    return Boolean(countData && countData > defaultLimit && !loadAllAtOnce);
  }, [countData, loadAllAtOnce]);

  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: defaultLimit,
  });

  const [listSearch, setListSearch] = useState("");
  const debouncedListSearch = useDebouncedValue(listSearch, 300);

  const listSearchStrategy = useMemo((): ListSearchStrategy => {
    return resolveListSearchStrategy({
      dataStore,
      search: debouncedListSearch,
      loadAllAtOnce,
      manualPagination,
      rowShape,
    });
  }, [
    dataStore,
    debouncedListSearch,
    loadAllAtOnce,
    manualPagination,
    rowShape,
  ]);

  const handlePaginationChange = useCallback((p: PaginationState) => {
    setPagination(p);
  }, []);

  const handleListSearchChange = useCallback((value: string) => {
    setListSearch(value);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, []);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [debouncedListSearch]);

  const conf = useMemo(
    () => tableConfig?.[typeName] || tableConfig?.default,
    [tableConfig, typeName],
  );

  const displayColumns = useMemo<MRT_ColumnDef<any>[]>(() => {
    if (rowShape === "jsonld") {
      return composeJsonLdColumns(loadedSchema, {
        typeName,
        tableUiSchema: effectiveTableUiSchema,
        t: t2,
        columnRegistry,
        primaryField: queryBuildOptions.primaryFields?.[typeName],
      });
    }
    return composeSparqlSelectColumns(loadedSchema, {
      typeName,
      tableUiSchema: effectiveTableUiSchema,
      t: t2,
      matcher: conf?.matcher as ColumnDefMatcher | undefined,
      primaryFields: queryBuildOptions.primaryFields,
    });
  }, [
    loadedSchema,
    typeName,
    t2,
    conf?.matcher,
    queryBuildOptions.primaryFields,
    rowShape,
    effectiveTableUiSchema,
    columnRegistry,
  ]);

  const tableColumnVisibility = useMemo(
    () =>
      buildColumnVisibilityFromTableUiSchema(
        effectiveTableUiSchema,
        displayColumns,
        rowShape,
      ),
    [effectiveTableUiSchema, displayColumns, rowShape],
  );

  const initialColumnVisibility = useMemo(
    () =>
      resolveInitialColumnVisibility(conf, tableConfig, tableColumnVisibility),
    [conf, tableConfig, tableColumnVisibility],
  );

  const [columnVisibility, setColumnVisibility] = useState<MRT_VisibilityState>(
    initialColumnVisibility,
  );

  const prevTypeNameRef = useRef(typeName);
  useEffect(() => {
    if (prevTypeNameRef.current === typeName) return;
    prevTypeNameRef.current = typeName;
    setColumnVisibility(initialColumnVisibility);
  }, [typeName, initialColumnVisibility]);

  const visibleColumnIds = useMemo(() => {
    const ids = new Set<string>();
    for (const column of displayColumns) {
      if (!column.id) continue;
      if (columnVisibility[column.id] !== false) {
        ids.add(column.id);
      }
    }
    return ids;
  }, [displayColumns, columnVisibility]);

  const annotationScopes = useMemo(() => {
    if (rowShape !== "sparql-select") return undefined;
    const scopes = resolveActiveMetaAnnotationScopes(
      effectiveTableUiSchema,
      visibleColumnIds,
      sorting.map((entry) => entry.id),
      rowShape,
    );
    return scopes.length > 0 ? scopes : undefined;
  }, [rowShape, effectiveTableUiSchema, visibleColumnIds, sorting]);

  const handleColumnVisibilityChange = useCallback(
    (
      updater:
        | MRT_VisibilityState
        | ((old: MRT_VisibilityState) => MRT_VisibilityState),
    ) => {
      setColumnVisibility((old) => {
        const next = typeof updater === "function" ? updater(old) : updater;
        const keys = new Set([...Object.keys(old), ...Object.keys(next)]);
        for (const key of keys) {
          if (old[key] !== next[key]) return next;
        }
        return old;
      });
    },
    [],
  );

  const { data: resultListData, isLoading } = useQuery({
    queryKey: [
      "type",
      typeIRI,
      "list",
      rowShape,
      filterManyOptions,
      sorting,
      annotationScopes,
      loadAllAtOnce ? undefined : pagination,
      debouncedListSearch,
      listSearchStrategy,
    ],
    queryFn: async () => {
      const tn = typeIRIToTypeName(typeIRI);

      if (dataStore && debouncedListSearch.trim()) {
        const searchPage = await fetchListSearchPage(
          dataStore,
          typeName,
          debouncedListSearch,
          listSearchStrategy,
          pagination,
          loadAllAtOnce,
          filterManyOptions,
          upperLimit,
        );
        if (searchPage) {
          return searchPage;
        }
      }

      if (rowShape === "jsonld" && dataStore.filterMany) {
        const documents = await dataStore.filterMany(tn, {
          ...filterManyOptions,
          pagination: loadAllAtOnce ? undefined : pagination,
        } as any);
        return {
          mode: "jsonld",
          documents: documents || [],
        };
      }
      return dataStore.findDocumentsAsFlatResultSet?.(
        tn,
        {
          sorting:
            rowShape === "sparql-select"
              ? sorting.map((entry) => ({
                  id: resolveSparqlSortColumnId(
                    entry.id,
                    effectiveTableUiSchema,
                  ),
                  desc: entry.desc,
                }))
              : sorting,
          pagination: loadAllAtOnce ? undefined : pagination,
          annotationScopes,
        },
        loadAllAtOnce ? upperLimit : defaultLimit,
      );
    },
    enabled: ready && !countLoading,
    placeholderData: (previousData) => previousData,
  });

  const resultList = useMemo(() => {
    if ((resultListData as any)?.mode === "jsonld") {
      return (resultListData as any).documents || [];
    }
    return (resultListData as any)?.results?.bindings ?? [];
  }, [resultListData]);

  const effectiveListRowShape = useMemo((): "sparql-select" | "jsonld" => {
    if ((resultListData as any)?.mode === "jsonld") {
      return "jsonld";
    }
    return rowShape;
  }, [resultListData, rowShape]);

  const listSearchMode =
    listSearchStrategy === "client" ? ("client" as const) : ("server" as const);

  const columnOrder = useMemo(() => {
    const ids = displayColumns.map((col) => col.id);
    const labelField = queryBuildOptions.primaryFields?.[typeName]?.label as
      | string
      | undefined;
    const primaryColId = labelField
      ? rowShape === "jsonld"
        ? `#/properties/${labelField}`
        : `${labelField}_single`
      : undefined;
    const ordered =
      primaryColId && ids.includes(primaryColId)
        ? [primaryColId, ...ids.filter((id) => id !== primaryColId)]
        : ids;
    return enableRowSelection ? ["mrt-row-select", ...ordered] : ordered;
  }, [
    displayColumns,
    queryBuildOptions.primaryFields,
    typeName,
    rowShape,
    enableRowSelection,
  ]);

  const locale = useSyncExternalStore(
    (cb) => {
      window.addEventListener("popstate", cb);
      return () => window.removeEventListener("popstate", cb);
    },
    () => new URLSearchParams(window.location.search).get("locale") || "en",
    () => "en",
  );

  const editEntry = useCallback(
    (id: string) => {
      if (onEditEntryProp) {
        onEditEntryProp(id, typeIRI);
      } else {
        dispatchIntent({
          kind: "edit-entity",
          typeName,
          entityIRI: id,
          origin: { source: `semantic-table:${typeName}` },
        });
      }
    },
    [dispatchIntent, typeName, typeIRI, onEditEntryProp],
  );

  const showEntry = useCallback(
    (id: string) => {
      if (onShowEntryProp) {
        onShowEntryProp(id, typeIRI);
      } else {
        detailModal.show(
          {
            typeIRI: typeIRI,
            entityIRI: id,
            disableInlineEditing: true,
          },
          {
            origin: { source: `semantic-table:${typeName}` },
          },
        );
      }
    },
    [typeIRI, detailModal, onShowEntryProp, typeName],
  );

  const queryClient = useQueryClient();
  const { mutateAsync: removeEntity, isPending: aboutToRemove } = useMutation({
    mutationKey: ["remove", (id: string) => id],
    mutationFn: async (id: string) => {
      if (!id || !dataStore.remove)
        throw new Error("entityIRI or remove is not defined");
      return dataStore.remove(typeName, id);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["type", typeIRI] });
    },
  });

  const handleRemove = useCallback(
    async (id: string) => {
      NiceModal.show(GenericModal, {
        type: "delete",
      }).then(async () => {
        await removeEntity(id);
      });
    },
    [removeEntity],
  );

  const handleRemoveSelected = useCallback(
    async (ids: string[]) => {
      const c = ids.length;
      NiceModal.show(GenericModal, {
        type: "delete",
        extraMessage: t("delete selected entries", { count: c }),
      }).then(() => {
        return Promise.all(ids.map((id) => removeEntity(id)));
      });
    },
    [removeEntity, t],
  );

  const storeCallbacks = useMemo<SemanticTableCallbacks>(
    () => ({
      ...(showCreate
        ? { onCreateEntry: () => editEntry(createEntityIRI(typeName)) }
        : {}),
      onShowEntry: (id, _iri) => showEntry(id),
      onEditEntry: (id, _iri) => editEntry(id),
      onRemoveEntry: (id) => void handleRemove(id),
      onRemoveSelected: (ids) => void handleRemoveSelected(ids),
      onToggleLoadAll: handleToggleLoadAll,
    }),
    [
      showCreate,
      editEntry,
      showEntry,
      createEntityIRI,
      typeName,
      handleRemove,
      handleRemoveSelected,
      handleToggleLoadAll,
    ],
  );

  const mergedCallbacks = useMemo(
    () => ({
      ...storeCallbacks,
      ...callbacksProp,
    }),
    [storeCallbacks, callbacksProp],
  );

  const rowCount = useMemo(() => {
    if (debouncedListSearch.trim()) {
      const searchTotal = (
        resultListData as { searchTotal?: number } | undefined
      )?.searchTotal;
      if (searchTotal != null) {
        return searchTotal;
      }
    }
    return !loadAllAtOnce && countData != null ? countData : resultList.length;
  }, [
    debouncedListSearch,
    resultListData,
    loadAllAtOnce,
    countData,
    resultList.length,
  ]);

  const runtimeRegistry = useMemo<EntityActionEntry[]>(() => {
    const entries: EntityActionEntry[] = [
      ...defaultEntityActionRegistry,
      ...((entityActionRegistry as EntityActionEntry[] | undefined) ?? []),
      ...((actionRegistry as unknown as EntityActionEntry[] | undefined) ?? []),
      ...((tableActionRegistry as unknown as EntityActionEntry[] | undefined) ??
        []),
    ];
    if (mergedCallbacks.onRemoveEntry) {
      entries.push(createDeleteRowEntry(mergedCallbacks.onRemoveEntry));
    }
    if (mergedCallbacks.onRemoveSelected) {
      entries.push(createDeleteBulkEntry(mergedCallbacks.onRemoveSelected));
    }
    return entries;
  }, [
    entityActionRegistry,
    actionRegistry,
    tableActionRegistry,
    mergedCallbacks.onRemoveEntry,
    mergedCallbacks.onRemoveSelected,
  ]);

  const buildEntityActionContext = useCallback(
    (
      surface: EntityActionContext["surface"],
      targets: EntityActionContext["targets"],
    ): EntityActionContext => ({
      surface,
      density: viewDensity,
      rootSchema: loadedSchema as JSONSchema7,
      typeName,
      typeIRI,
      targets,
      capabilities,
      dispatchIntent: (intent) =>
        Promise.resolve(
          dispatchIntent(intent as Parameters<typeof dispatchIntent>[0]),
        ),
      t: (key: string, opts?: unknown) => String(t(key, opts as never)),
    }),
    [
      viewDensity,
      loadedSchema,
      typeName,
      typeIRI,
      capabilities,
      dispatchIntent,
      t,
    ],
  );

  const rowActionHandlers = useMemo(
    () => ({
      dispatchIntent,
      showEntry: mergedCallbacks.onShowEntry
        ? (id: string, iri?: string) =>
            mergedCallbacks.onShowEntry?.(id, iri ?? typeIRI)
        : undefined,
      editEntry: mergedCallbacks.onEditEntry
        ? (id: string, iri?: string) =>
            mergedCallbacks.onEditEntry?.(id, iri ?? typeIRI)
        : undefined,
    }),
    [
      dispatchIntent,
      mergedCallbacks.onShowEntry,
      mergedCallbacks.onEditEntry,
      typeIRI,
    ],
  );

  const resolveRowActions = useCallback(
    (row: { id: string; original: unknown }) =>
      resolveTableRowEntityActions({
        registry: runtimeRegistry,
        schema: loadedSchema as JSONSchema7,
        buildContext: (targets) =>
          buildEntityActionContext("tableRow", targets),
        row: {
          entityIRI: row.id,
          typeName,
          typeIRI,
          data: row.original,
        },
        handlers: rowActionHandlers,
      }),
    [
      runtimeRegistry,
      loadedSchema,
      buildEntityActionContext,
      typeName,
      typeIRI,
      rowActionHandlers,
    ],
  );

  const bulkActions = useMemo<TableAction[]>(() => {
    const resolved = selectEntityActions(
      runtimeRegistry,
      loadedSchema as JSONSchema7,
      buildEntityActionContext("tableBulk", []),
    );
    return entityActionsToTableActions(resolved, { dispatchIntent });
  }, [runtimeRegistry, loadedSchema, buildEntityActionContext, dispatchIntent]);

  const viewSettings = useMemo(
    () =>
      resolveTableViewSettings({
        typeName,
        viewMode: viewModeProp,
        enableViewSwitch: enableViewSwitchProp,
        listBreakpointPx: listBreakpointPxProp,
        tableConfig: tableAppConfig,
      }),
    [
      typeName,
      viewModeProp,
      enableViewSwitchProp,
      listBreakpointPxProp,
      tableAppConfig,
    ],
  );

  const { effectiveMode, toggleDisplayMode } = useResponsiveDisplayMode({
    containerRef,
    listBreakpointPx: viewSettings.listBreakpointPx,
    configuredMode: viewSettings.configuredMode,
    onDisplayModeChange,
  });

  const viewSwitchAction = useMemo(() => {
    if (!viewSettings.enableViewSwitch) {
      return undefined;
    }
    if (viewSettings.configuredMode !== "auto") {
      return undefined;
    }
    return (
      <DisplayModeToggleButton
        mode={effectiveMode}
        onToggle={toggleDisplayMode}
      />
    );
  }, [
    viewSettings.enableViewSwitch,
    viewSettings.configuredMode,
    effectiveMode,
    toggleDisplayMode,
  ]);

  const jsonLdProviderValue = useMemo(
    () => ({
      ChipComponent: jsonLdCell?.ChipComponent,
      valueRenderers: [
        ...(jsonLdCell?.extraValueRenderers ?? []),
        ...defaultValueRenderers,
      ],
      onShowEntry: (entityIRI: string) => showEntry(entityIRI),
      typeIRIToTypeName,
      locale,
    }),
    [
      jsonLdCell?.ChipComponent,
      jsonLdCell?.extraValueRenderers,
      showEntry,
      typeIRIToTypeName,
      locale,
    ],
  );

  const listView = (
    <SemanticTableListView
      typeName={typeName}
      typeIRI={typeIRI}
      layout={layout}
      data={resultList}
      rowShape={effectiveListRowShape}
      rowCount={rowCount}
      isLoading={isLoading}
      isActionPending={aboutToRemove}
      pagination={pagination}
      onPaginationChange={handlePaginationChange}
      manualPagination={manualPagination}
      callbacks={mergedCallbacks}
      resolveRowActions={resolveRowActions}
      locale={locale}
      toolbarDisplay={toolbarDisplay}
      density={density}
      width={width}
      viewSwitchAction={viewSwitchAction}
      listSearch={listSearch}
      onListSearchChange={handleListSearchChange}
      listSearchMode={listSearchMode}
    />
  );

  const tableView = (
    <SemanticTableView
      typeName={typeName}
      typeIRI={typeIRI}
      layout={layout}
      columns={displayColumns}
      data={resultList}
      rowCount={rowCount}
      columnOrder={columnOrder}
      isLoading={isLoading}
      isActionPending={aboutToRemove}
      loadAllAtOnce={loadAllAtOnce}
      loadAllUpperLimit={upperLimit}
      pagination={pagination}
      onPaginationChange={handlePaginationChange}
      sorting={sorting}
      onSortingChange={handleSortingChange}
      manualPagination={manualPagination}
      manualSorting={rowShape === "sparql-select"}
      csvOptions={csvOptions}
      tableConfigRegistry={tableConfig}
      callbacks={mergedCallbacks}
      resolveRowActions={resolveRowActions}
      bulkActions={bulkActions}
      locale={locale}
      resetKey={typeName}
      columnVisibility={columnVisibility}
      onColumnVisibilityChange={handleColumnVisibilityChange}
      toolbarDisplay={toolbarDisplay}
      enableRowSelection={enableRowSelection}
      density={density}
      width={width}
      viewSwitchAction={viewSwitchAction}
    />
  );

  const body = effectiveMode === "list" ? listView : tableView;

  const shell = (
    <Box
      ref={containerRef}
      sx={{
        ...(layout === "embedded"
          ? { position: "relative", width: "100%" }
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
      {body}
    </Box>
  );

  if (rowShape === "jsonld") {
    return (
      <JsonLdTableProvider value={jsonLdProviderValue}>
        {shell}
      </JsonLdTableProvider>
    );
  }

  return shell;
};
