export type SearchNormalizationOptions = {
  /** Keep letter casing distinct (default: false — case-insensitive). */
  caseSensitive?: boolean;
  /** Strip Unicode combining diacritical marks via NFD (default: true). */
  foldDiacritics?: boolean;
};

/**
 * Normalize a free-text search string for overlap detection and local matching:
 * trims surrounding whitespace, collapses internal whitespace runs to a single space,
 * optionally folds Unicode diacritics, and lowercases unless `caseSensitive` is set.
 */
export function normalizeSearchText(
  text: string,
  options?: SearchNormalizationOptions,
): string {
  let normalized = text.trim().replace(/\s+/g, " ");
  if (normalized.length === 0) return "";
  if (options?.foldDiacritics !== false) {
    normalized = normalized.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  }
  if (!options?.caseSensitive) {
    normalized = normalized.toLowerCase();
  }
  return normalized;
}

/**
 * Split a search string into normalized, non-empty whitespace-delimited tokens.
 */
export function tokenizeSearchText(
  text: string,
  options?: SearchNormalizationOptions,
): string[] {
  const normalized = normalizeSearchText(text, options);
  if (normalized.length === 0) return [];
  return normalized.split(" ");
}

/**
 * Determine whether `nextQuery` is strictly at least as specific as `anchorQuery`,
 * meaning any result that could match `nextQuery` is guaranteed to be a subset
 * of the exhaustive result set already loaded for `anchorQuery`.
 *
 * Rules:
 * - An empty `anchorQuery` represents the entire unfiltered collection, so every
 *   `nextQuery` (including non-overlapping changes or clearing) is a refinement.
 * - An empty `nextQuery` with a non-empty `anchorQuery` broadens the search -> `false`.
 * - Otherwise, every normalized token in `anchorQuery` must be contained as a
 *   substring of at least one normalized token in `nextQuery`.
 */
export function isQueryRefinementOf(
  nextQuery: string,
  anchorQuery: string,
  options?: SearchNormalizationOptions,
): boolean {
  const anchorTokens = tokenizeSearchText(anchorQuery, options);
  if (anchorTokens.length === 0) return true;

  const nextTokens = tokenizeSearchText(nextQuery, options);
  if (nextTokens.length === 0) return false;

  return anchorTokens.every((anchorToken) =>
    nextTokens.some((nextToken) => nextToken.includes(anchorToken)),
  );
}
