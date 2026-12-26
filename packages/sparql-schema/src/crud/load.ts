import {
  SPARQLCRUDOptions,
  SPARQLQueryOptions,
  WalkerOptions,
} from "@graviola/edb-core-types";
import { DatasetCore } from "@rdfjs/types";
import { JSONSchema7 } from "json-schema";
import { JsonLdContext } from "jsonld-context-parser";

import { filterTypedDocuments } from "@/integration/filterTypedDocument";

type LoadOptions = SPARQLCRUDOptions & {
  walkerOptions?: Partial<WalkerOptions>;
  jsonldContext?: JsonLdContext;
  includeRelationsByDefault?: boolean;
  maxRecursion?: number;
  typeName?: string;
  rootSchema?: JSONSchema7;
};

export type LoadResult = {
  document: any;
};

/**
 * Load a single entity by IRI.
 *
 * Delegates to {@link filterTypedDocuments} so loadOne and filterOne share the
 * same CONSTRUCT → extractFromGraph pipeline (no empty nested-object shells).
 */
export const load = async (
  entityIRI: string,
  typeIRI: string | undefined,
  schema: JSONSchema7,
  constructFetch: (
    query: string,
    options?: SPARQLQueryOptions,
  ) => Promise<DatasetCore>,
  options: LoadOptions,
): Promise<LoadResult> => {
  const {
    walkerOptions,
    jsonldContext: _jsonldContext,
    includeRelationsByDefault,
    maxRecursion,
    typeName,
    rootSchema,
    defaultPrefix,
    queryBuildOptions,
    ...rest
  } = options;

  const results = await filterTypedDocuments(
    entityIRI,
    typeIRI,
    schema,
    (query) =>
      constructFetch(query, { queryKey: "sparql-schema:loadDocument" }),
    {
      ...rest,
      defaultPrefix,
      queryBuildOptions,
      typeName,
      rootSchema: rootSchema ?? schema,
      walkerOptions,
      maxRecursion: maxRecursion ?? walkerOptions?.maxRecursion,
      includeRelationsByDefault: includeRelationsByDefault ?? true,
    },
  );

  return {
    document: results[0] ?? null,
  };
};
