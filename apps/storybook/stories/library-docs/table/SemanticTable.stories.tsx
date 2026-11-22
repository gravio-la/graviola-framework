import type { Meta, StoryObj } from "@storybook/react";
import { Box } from "@mui/material";
import { useMemo, useState } from "react";
import { withGraviolaProvider } from "../../../.storybook/decorators";
import {
  DisplayModeToggleButton,
  SemanticTableListView,
  SemanticTableView,
  adaptColumnFragmentToMrt,
  type SemanticTableDisplayMode,
} from "@graviola/edb-table-components";

const staticColumns = [
  adaptColumnFragmentToMrt({
    id: "name",
    header: "Name",
    accessorFn: (row: any) => row.name,
  }),
  adaptColumnFragmentToMrt({
    id: "kind",
    header: "Kind",
    accessorFn: (row: any) => row.kind,
  }),
];

const staticData = [
  { "@id": "urn:item:1", name: "Otto Dix", kind: "Person" },
  { "@id": "urn:item:2", name: "Historical Works", kind: "Tag" },
  { "@id": "urn:item:3", name: "Archive Shelf 2A", kind: "Location" },
  { "@id": "urn:item:4", name: "Käthe Kollwitz", kind: "Person" },
  { "@id": "urn:item:5", name: "Expressionism", kind: "Tag" },
  { "@id": "urn:item:6", name: "Reading Room B", kind: "Location" },
];

const actionCallbacks = {
  onCreateEntry: () => {},
  onShowEntry: () => {},
  onEditEntry: () => {},
  onRemoveEntry: () => {},
  onRemoveSelected: () => {},
  onToggleLoadAll: () => {},
};

const staticTableProps = {
  typeName: "Item",
  rowCount: staticData.length,
  pagination: { pageIndex: 0, pageSize: 25 },
  onPaginationChange: () => {},
  manualPagination: false as const,
  callbacks: actionCallbacks,
};

/**
 * Mirrors {@link SemanticTable} list ↔ table switching for headless story previews
 * (real `SemanticTable` owns the toggle via `useResponsiveDisplayMode`).
 */
function StaticTableDisplayModeDemo({
  initialMode = "list",
  narrow = false,
}: {
  initialMode?: SemanticTableDisplayMode;
  narrow?: boolean;
}) {
  const [mode, setMode] = useState<SemanticTableDisplayMode>(initialMode);
  const toggle = () =>
    setMode((current) => (current === "list" ? "table" : "list"));
  const viewSwitchAction = (
    <DisplayModeToggleButton mode={mode} onToggle={toggle} />
  );

  return (
    <Box
      sx={{
        height: 500,
        width: narrow ? 360 : "100%",
        display: "flex",
        maxWidth: "100%",
      }}
    >
      {mode === "list" ? (
        <SemanticTableListView
          {...staticTableProps}
          data={staticData}
          rowShape="jsonld"
          viewSwitchAction={viewSwitchAction}
        />
      ) : (
        <SemanticTableView
          {...staticTableProps}
          columns={staticColumns as any}
          data={staticData}
          columnOrder={["mrt-row-select", "name", "kind"]}
          sorting={[]}
          onSortingChange={() => {}}
          viewSwitchAction={viewSwitchAction}
        />
      )}
    </Box>
  );
}

function ListViewClientQuickFilterDemo() {
  return (
    <Box sx={{ height: 500, width: 360, display: "flex", maxWidth: "100%" }}>
      <SemanticTableListView
        typeName="Item"
        data={staticData}
        rowShape="jsonld"
        rowCount={staticData.length}
        pagination={{ pageIndex: 0, pageSize: 25 }}
        onPaginationChange={() => {}}
        manualPagination={false}
        callbacks={actionCallbacks}
        listSearchMode="client"
      />
    </Box>
  );
}

function ListViewServerQuickFilterDemo() {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staticData;
    return staticData.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.kind.toLowerCase().includes(q) ||
        row["@id"].toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <Box sx={{ height: 500, width: 360, display: "flex", maxWidth: "100%" }}>
      <SemanticTableListView
        typeName="Item"
        data={filtered}
        rowShape="jsonld"
        rowCount={filtered.length}
        pagination={{ pageIndex: 0, pageSize: 25 }}
        onPaginationChange={() => {}}
        manualPagination={true}
        callbacks={actionCallbacks}
        listSearch={search}
        onListSearchChange={setSearch}
        listSearchMode="server"
      />
    </Box>
  );
}

const meta: Meta<typeof SemanticTableView> = {
  title: "Library Docs/Table/SemanticTable",
  component: SemanticTableView,
  tags: ["package-story"],
};

export default meta;

export const SemanticTableViewStatic: StoryObj<typeof SemanticTableView> = {
  render: () => (
    <Box sx={{ height: 500, display: "flex" }}>
      <SemanticTableView
        typeName="Item"
        columns={staticColumns as any}
        data={staticData}
        rowCount={staticData.length}
        columnOrder={["mrt-row-select", "name", "kind"]}
        pagination={{ pageIndex: 0, pageSize: 25 }}
        onPaginationChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        manualPagination={false}
      />
    </Box>
  ),
};

export const SemanticTableViewCompact: StoryObj<typeof SemanticTableView> = {
  render: () => (
    <Box sx={{ height: 500, display: "flex" }}>
      <SemanticTableView
        typeName="Item"
        columns={staticColumns as any}
        data={staticData.slice(0, 2)}
        rowCount={2}
        columnOrder={["mrt-row-select", "name", "kind"]}
        pagination={{ pageIndex: 0, pageSize: 10 }}
        onPaginationChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        manualPagination={false}
      />
    </Box>
  ),
};

export const SemanticTableViewWithActions: StoryObj<typeof SemanticTableView> =
  {
    render: () => (
      <Box sx={{ height: 500, display: "flex", width: "100%" }}>
        <SemanticTableView
          typeName="Item"
          columns={staticColumns as any}
          data={staticData}
          rowCount={staticData.length}
          columnOrder={["mrt-row-select", "name", "kind"]}
          pagination={{ pageIndex: 0, pageSize: 25 }}
          onPaginationChange={() => {}}
          sorting={[]}
          onSortingChange={() => {}}
          manualPagination={false}
          callbacks={actionCallbacks}
        />
      </Box>
    ),
  };

/** Narrow container — create, export, and sync overflow into the more menu. */
export const SemanticTableToolbarNarrow: StoryObj<typeof SemanticTableView> = {
  render: () => (
    <Box sx={{ height: 500, width: 240, display: "flex", maxWidth: "100%" }}>
      <SemanticTableView
        typeName="Item"
        columns={staticColumns as any}
        data={staticData}
        rowCount={staticData.length}
        columnOrder={["mrt-row-select", "name", "kind"]}
        pagination={{ pageIndex: 0, pageSize: 25 }}
        onPaginationChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        manualPagination={false}
        callbacks={actionCallbacks}
      />
    </Box>
  ),
};

const listViewDecorators = [withGraviolaProvider];

export const SemanticTableListViewNarrow: StoryObj<
  typeof SemanticTableListView
> = {
  decorators: listViewDecorators,
  render: () => <StaticTableDisplayModeDemo initialMode="list" narrow />,
};

/** Client quick filter when the full page is already in memory (`manualPagination: false`). */
export const SemanticTableListViewClientQuickFilter: StoryObj<
  typeof SemanticTableListView
> = {
  decorators: listViewDecorators,
  render: () => <ListViewClientQuickFilterDemo />,
};

/**
 * Server quick filter: parent refetches (here mocked) while the list shows only store rows.
 * Real `SemanticTable` uses FTS / typed search / `filterMany` via store capabilities.
 */
export const SemanticTableListViewServerQuickFilter: StoryObj<
  typeof SemanticTableListView
> = {
  decorators: listViewDecorators,
  render: () => <ListViewServerQuickFilterDemo />,
};

export const SemanticTableViewWithViewToggle: StoryObj<
  typeof SemanticTableView
> = {
  decorators: listViewDecorators,
  render: () => <StaticTableDisplayModeDemo initialMode="table" />,
};

export const SemanticTableToolbarNoCreate: StoryObj<typeof SemanticTableView> =
  {
    render: () => (
      <Box sx={{ height: 500, display: "flex", width: "100%" }}>
        <SemanticTableView
          typeName="Item"
          columns={staticColumns as any}
          data={staticData}
          rowCount={staticData.length}
          columnOrder={["mrt-row-select", "name", "kind"]}
          pagination={{ pageIndex: 0, pageSize: 25 }}
          onPaginationChange={() => {}}
          sorting={[]}
          onSortingChange={() => {}}
          manualPagination={false}
          callbacks={{
            ...actionCallbacks,
            onCreateEntry: undefined,
          }}
        />
      </Box>
    ),
  };
