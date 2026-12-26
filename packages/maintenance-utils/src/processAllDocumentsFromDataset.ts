import type { Dataset, DatasetCore } from "@rdfjs/types";
import type { JSONSchema7 } from "json-schema";
import { bringDefinitionToTop, defs } from "@graviola/json-schema-utils";
import { rdf } from "@tpluscode/rdf-ns-builders";
import df from "@rdfjs/data-model";
import { extractFromGraph } from "@graviola/edb-graph-traversal";
import {
  IRIToStringFn,
  SPARQLCRUDOptions,
  WalkerOptions,
} from "@graviola/edb-core-types";
import type { JsonLdContext } from "jsonld-context-parser";

export type DSProcessingOptions = SPARQLCRUDOptions & {
  walkerOptions?: Partial<WalkerOptions>;
  jsonldContext?: JsonLdContext;
  typeNameToTypeIRI: IRIToStringFn;
};
export const processAllDocumentsFromDataset = async (
  ds: DatasetCore,
  rootSchema: JSONSchema7,
  onDocument: (
    entityIRI: string,
    typeIRI: string,
    document: any,
  ) => Promise<void>,
  options: DSProcessingOptions,
) => {
  const { walkerOptions, typeNameToTypeIRI } = options;
  const typeNames = Object.keys(defs(rootSchema));
  const subjects: Set<string> = new Set();
  for (const typeName of typeNames) {
    const typeIRI = typeNameToTypeIRI(typeName);
    const quads = ds.match(null, rdf.type, df.namedNode(typeIRI));
    for (const q of quads) {
      const entityIRI = q.subject.value;
      if (subjects.has(entityIRI)) continue; // skip
      subjects.add(q.subject.value);
      const schema = bringDefinitionToTop(rootSchema, typeName);
      const document = extractFromGraph(
        entityIRI,
        ds as Dataset,
        schema,
        {
          ...walkerOptions,
          includeRelationsByDefault:
            (walkerOptions as { includeRelationsByDefault?: boolean })
              .includeRelationsByDefault ?? true,
          omitEmptyObjects: walkerOptions?.omitEmptyObjects ?? true,
          omitEmptyArrays: walkerOptions?.omitEmptyArrays ?? true,
        },
        options.defaultPrefix,
      );
      await onDocument(entityIRI, typeIRI, document);
    }
  }
};
