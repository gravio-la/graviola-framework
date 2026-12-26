import type { WalkerOptions } from "@graviola/edb-core-types";
import type { Dataset, DatasetCore } from "@rdfjs/types";
import type { JSONSchema7 } from "json-schema";

import { extractFromGraph } from "./extractor/extract";

/**
 * @deprecated Use {@link extractFromGraph} directly. Kept as a thin adapter so
 * call sites that still use the legacy argument order keep working after the
 * propertyWalker deletion.
 *
 * Argument order differs from {@link extractFromGraph}:
 * `(baseIRI, iri, dataset, schema, options)` vs
 * `(iri, dataset, schema, options, baseIRI)`.
 */
export const traverseGraphExtractBySchema = (
  baseIRI: string,
  iri: string,
  dataset: Dataset | DatasetCore,
  rootSchema: JSONSchema7,
  options: Partial<WalkerOptions> = {},
  context?: Record<string, string>,
) => {
  return extractFromGraph(
    iri,
    dataset,
    rootSchema,
    {
      ...options,
      // Legacy walker always walked every schema property; preserve that default.
      includeRelationsByDefault:
        (options as { includeRelationsByDefault?: boolean })
          .includeRelationsByDefault ?? true,
      omitEmptyObjects: options.omitEmptyObjects ?? true,
      omitEmptyArrays: options.omitEmptyArrays ?? true,
    },
    baseIRI,
    context,
  );
};
