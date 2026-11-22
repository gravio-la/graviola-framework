import ClearIcon from "@mui/icons-material/Clear";
import SearchIcon from "@mui/icons-material/Search";
import type { AdaptiveSearchMode } from "@graviola/edb-state-hooks";
import {
  CircularProgress,
  IconButton,
  InputAdornment,
  TextField,
  type SxProps,
  type Theme,
} from "@mui/material";

export type SemanticListQuickFilterProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isFetching?: boolean;
  searchMode?: AdaptiveSearchMode;
  ariaLabel?: string;
  size?: "small" | "medium";
  sx?: SxProps<Theme>;
};

export function SemanticListQuickFilter({
  value,
  onChange,
  placeholder = "Quick filter…",
  isFetching = false,
  searchMode,
  ariaLabel,
  size = "small",
  sx,
}: SemanticListQuickFilterProps) {
  const showSpinner = isFetching && searchMode !== "local";
  const showClear = value.length > 0;

  return (
    <TextField
      fullWidth
      size={size}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      inputProps={{ "aria-label": ariaLabel ?? placeholder }}
      sx={[{ mb: 1.5 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" color="action" />
            </InputAdornment>
          ),
          endAdornment:
            showSpinner || showClear ? (
              <InputAdornment position="end">
                {showSpinner ? (
                  <CircularProgress
                    size={16}
                    sx={{ mr: showClear ? 0.5 : 0 }}
                  />
                ) : null}
                {showClear ? (
                  <IconButton
                    size="small"
                    aria-label="Clear filter"
                    edge="end"
                    onClick={() => onChange("")}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                ) : null}
              </InputAdornment>
            ) : undefined,
        },
      }}
    />
  );
}
