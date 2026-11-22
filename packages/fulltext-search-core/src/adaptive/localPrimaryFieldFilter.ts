import type { PrimaryFieldDeclaration } from "@graviola/edb-core-types";
import {
  extractEntityPreview,
  resolveLinkedReferenceLabel,
} from "@graviola/edb-core-utils";
import type { JsonLdEntity } from "../hit-to-jsonld";
import {
  normalizeSearchText,
  tokenizeSearchText,
  type SearchNormalizationOptions,
} from "./queryRefinement";

export type PrimaryFieldTextValues = {
  label?: string;
  description?: string;
};

export type LocalPrimaryFieldMatcher<T extends JsonLdEntity = JsonLdEntity> = (
  doc: T,
  query: string,
  fields: PrimaryFieldTextValues,
) => boolean;

export type LocalPrimaryFieldFilterOptions<
  T extends JsonLdEntity = JsonLdEntity,
> = SearchNormalizationOptions & {
  /** Known entity type name for looking up `primaryFields[typeName]`. */
  typeName?: string;
  /** Primary-field declarations mapping type names to `{ label, description, image }`. */
  primaryFields?: PrimaryFieldDeclaration;
  /** Fallback resolver for heterogeneous lists when `typeName` is omitted. */
  typeIRItoTypeName?: (typeIRI: string) => string;
  /**
   * When provided and `normalizeSearchText(query) === normalizeSearchText(anchorQuery)`,
   * returns the snapshot documents untouched to preserve exact store ordering and recall.
   */
  anchorQuery?: string;
  /**
   * Rank local matches by specificity (label prefix > label substring > description match),
   * preserving original relative order on ties. Default: `true`.
   */
  rank?: boolean;
  /** Optional custom predicate replacing the default token matcher. */
  customMatcher?: LocalPrimaryFieldMatcher<T>;
};

/**
 * Extract the searchable `label` and `description` strings for an entity using
 * Layer 1 `extractEntityPreview` / `resolveLinkedReferenceLabel`.
 */
export function extractPrimarySearchFields<
  T extends JsonLdEntity = JsonLdEntity,
>(
  doc: T,
  options?: Pick<
    LocalPrimaryFieldFilterOptions<T>,
    "typeName" | "primaryFields" | "typeIRItoTypeName"
  >,
): PrimaryFieldTextValues {
  const rawTypeIri =
    typeof doc["@type"] === "string" ? doc["@type"] : undefined;
  const resolvedTypeName =
    options?.typeName ??
    (rawTypeIri && options?.typeIRItoTypeName
      ? options.typeIRItoTypeName(rawTypeIri)
      : undefined);

  if (resolvedTypeName) {
    const preview = extractEntityPreview({
      data: doc,
      typeName: resolvedTypeName,
      typeIRI: rawTypeIri,
      primaryFields: options?.primaryFields,
    });
    return {
      label: preview.label,
      description: preview.description,
    };
  }

  const label = resolveLinkedReferenceLabel({
    data: doc,
    primaryFields: options?.primaryFields,
    includeLegacyLabelFields: true,
  });
  const record = doc as Record<string, unknown>;
  const description =
    typeof record.description === "string" ? record.description : undefined;

  return { label, description };
}

/**
 * Filter a list of already-loaded entities locally against their primary
 * `label` and `description` fields.
 */
export function filterEntitiesByPrimaryFields<
  T extends JsonLdEntity = JsonLdEntity,
>(
  documents: readonly T[],
  query: string,
  options?: LocalPrimaryFieldFilterOptions<T>,
): T[] {
  const normOpts: SearchNormalizationOptions = {
    caseSensitive: options?.caseSensitive,
    foldDiacritics: options?.foldDiacritics,
  };

  const normalizedQuery = normalizeSearchText(query, normOpts);

  if (
    options?.anchorQuery !== undefined &&
    normalizedQuery === normalizeSearchText(options.anchorQuery, normOpts)
  ) {
    return [...documents];
  }

  if (normalizedQuery.length === 0) {
    return [...documents];
  }

  if (options?.customMatcher) {
    const matcher = options.customMatcher;
    return documents.filter((doc) =>
      matcher(doc, query, extractPrimarySearchFields(doc, options)),
    );
  }

  const tokens = tokenizeSearchText(query, normOpts);
  if (tokens.length === 0) {
    return [...documents];
  }

  const shouldRank = options?.rank !== false;
  const scored: Array<{ doc: T; score: number; index: number }> = [];

  for (let index = 0; index < documents.length; index++) {
    const doc = documents[index]!;
    const fields = extractPrimarySearchFields(doc, options);
    const normLabel = fields.label
      ? normalizeSearchText(fields.label, normOpts)
      : "";
    const normDesc = fields.description
      ? normalizeSearchText(fields.description, normOpts)
      : "";

    let allMatched = true;
    let allInLabel = normLabel.length > 0;

    for (const token of tokens) {
      const inLabel = normLabel.includes(token);
      const inDesc = normDesc.includes(token);
      if (!inLabel && !inDesc) {
        allMatched = false;
        break;
      }
      if (!inLabel) {
        allInLabel = false;
      }
    }

    if (!allMatched) continue;

    let score = 1;
    if (shouldRank && allInLabel) {
      if (
        normLabel.startsWith(normalizedQuery) ||
        normLabel.startsWith(tokens[0]!)
      ) {
        score = 3;
      } else {
        score = 2;
      }
    }

    scored.push({ doc, score, index });
  }

  if (shouldRank) {
    scored.sort((a, b) => b.score - a.score || a.index - b.index);
  }

  return scored.map((entry) => entry.doc);
}
