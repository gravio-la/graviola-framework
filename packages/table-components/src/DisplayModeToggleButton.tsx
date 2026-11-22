import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import ViewListOutlinedIcon from "@mui/icons-material/ViewListOutlined";
import { IconButton, Tooltip } from "@mui/material";

import type { SemanticTableDisplayMode } from "./types";

export type DisplayModeToggleButtonProps = {
  mode: SemanticTableDisplayMode;
  onToggle: () => void;
};

export function DisplayModeToggleButton({
  mode,
  onToggle,
}: DisplayModeToggleButtonProps) {
  const isTable = mode === "table";
  const label = isTable ? "Switch to list view" : "Switch to table view";

  return (
    <Tooltip title={label}>
      <IconButton size="small" aria-label={label} onClick={onToggle}>
        {isTable ? (
          <ViewListOutlinedIcon fontSize="small" />
        ) : (
          <TableChartOutlinedIcon fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  );
}
