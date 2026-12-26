import type { NamedEntityData, WalkerOptions } from "@graviola/edb-core-types";
import { filterUndefOrNull } from "@graviola/edb-core-utils";
import { extractFromGraph } from "@graviola/edb-graph-traversal";
import {
  definitionNameFromRef,
  effectiveInverseMap,
  type InverseMap,
} from "@graviola/json-schema-utils";
import datasetFactory from "@rdfjs/dataset";
import type { Dataset } from "@rdfjs/types";
import type { JSONSchema7 } from "json-schema";

import { jsonld2DataSet } from "./jsonld2DataSet";

type Uri = string;
type Language = string;
interface IJsonLdContext {
  "@base"?: Uri | null;
  "@vocab"?: Uri | null;
  "@language"?: Language;
  [id: string]: any;
  "@version"?: number;
}
type JsonLdContext = IJsonLdContext | string | (IJsonLdContext | string)[];

type CleanJSONLDOptions = {
  walkerOptions?: Partial<WalkerOptions>;
  jsonldContext?: JsonLdContext;
  defaultPrefix: string;
  keepContext?: boolean;
  removeInverseProperties?: boolean;
  /**
   * When true, every nested JSON-LD node object with an `@id` string different from the
   * root entity IRI is reduced to `{ "@id": "..." }` before cleaning. Prevents accidental
   * writes of partial linked-document payloads. Nested objects without `@id` (blank nodes)
   * are left intact. IRIs are compared by strict string equality.
   */
  pruneLinkedDocuments?: boolean;
  /** Definition name for inverse-map property stripping. */
  typeName?: string;
  /** Side-schema inverses merged with legacy `x-inverseOf` on the schema. */
  inverseMap?: InverseMap;
};

export const defaultWalkerOptions: Partial<WalkerOptions> = {
  omitEmptyArrays: true,
  omitEmptyObjects: true,
  maxRecursionEachRef: 2,
  maxRecursion: 3,
  skipAtLevel: 3,
  doNotRecurseNamedNodes: true,
};

/**
 * cleans a JSONLD property by removing empty objects and arrays and all reoccuring inner objects that have the same @id
 * @param data - the data to clean
 * @returns
 */
export const cleanProperty = (data: any) => {
  return Array.isArray(data)
    ? filterUndefOrNull(data).map(cleanProperty)
    : typeof data === "object" && data !== null
      ? Object.keys(data).reduce((acc, key) => {
          const prop = data[key];
          if (typeof prop === "object") {
            const cleanedProp = cleanProperty(prop);
            if (Array.isArray(cleanedProp) && prop.length === 0) return acc;
            if (
              !Array.isArray(cleanedProp) &&
              cleanedProp !== null &&
              (Object.keys(cleanedProp).length === 0 ||
                (Object.keys(cleanedProp).length === 1 && cleanedProp["@type"]))
            ) {
              return acc;
            }
            return {
              ...acc,
              [key]: cleanedProp,
            };
          }
          return {
            ...acc,
            [key]: prop,
          };
        }, {})
      : data;
};

/**
 * recurses through a json object/array and removes objects that match the tester function
 *
 * @param data
 * @param tester
 * @returns
 */

export const recursiveFilter = (
  data: any,
  tester: (data: any, level: number) => boolean,
  level: number = 0,
): any => {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data
      .filter((item) => !tester(item, level))
      .map((item) => recursiveFilter(item, tester, level + 1));
  }

  if (typeof data === "object") {
    if (tester(data, level)) {
      return undefined;
    }

    const result: any = {};
    for (const [key, value] of Object.entries(data)) {
      const cleanedValue = recursiveFilter(value, tester, level + 1);
      if (cleanedValue !== undefined) {
        result[key] = cleanedValue;
      }
    }
    return result;
  }

  return data;
};

export type RemoveInversePropertiesOptions = {
  typeName?: string;
  inverseMap?: InverseMap;
};

type RemoveInversePropertiesInternalOptions = RemoveInversePropertiesOptions & {
  mergedInverseMap?: InverseMap;
};

function nestedRemoveInverseOptions(
  propertySchema: JSONSchema7,
  options: RemoveInversePropertiesInternalOptions,
): RemoveInversePropertiesInternalOptions {
  let nestedTypeName = options.typeName;
  if (
    propertySchema.type === "array" &&
    typeof propertySchema.items === "object"
  ) {
    nestedTypeName =
      definitionNameFromRef((propertySchema.items as JSONSchema7).$ref) ??
      nestedTypeName;
  } else if (propertySchema.$ref) {
    nestedTypeName =
      definitionNameFromRef(propertySchema.$ref) ?? nestedTypeName;
  }
  return { ...options, typeName: nestedTypeName };
}

function isInversePropertySchema(
  propertyName: string,
  propertySchema: JSONSchema7,
  typeName: string | undefined,
  mergedInverseMap: InverseMap,
): boolean {
  if (
    propertySchema != null &&
    typeof propertySchema === "object" &&
    propertySchema["x-inverseOf"]
  ) {
    return true;
  }
  return Boolean(typeName && mergedInverseMap[typeName]?.[propertyName]);
}

/**
 * Removes inverse-side properties (legacy `x-inverseOf` or side-schema map).
 */
export const removeInversePropertiesFromSchema = (
  schema: JSONSchema7,
  options?: RemoveInversePropertiesInternalOptions,
) => {
  const internal: RemoveInversePropertiesInternalOptions = {
    ...options,
    mergedInverseMap:
      options?.mergedInverseMap ??
      effectiveInverseMap(schema, options?.inverseMap),
  };
  const { mergedInverseMap, typeName } = internal;

  if (schema.type === "object" && schema.properties) {
    return {
      ...schema,
      properties: Object.fromEntries(
        Object.entries(schema.properties)
          .filter(
            ([key, value]) =>
              !isInversePropertySchema(
                key,
                value as JSONSchema7,
                typeName,
                mergedInverseMap!,
              ),
          )
          .map(([key, value]) => [
            key,
            removeInversePropertiesFromSchema(
              value as JSONSchema7,
              nestedRemoveInverseOptions(value as JSONSchema7, internal),
            ),
          ]),
      ),
    };
  }
  if (schema.type === "array" && typeof schema.items === "object") {
    return {
      ...schema,
      items: removeInversePropertiesFromSchema(
        schema.items as JSONSchema7,
        nestedRemoveInverseOptions(schema.items as JSONSchema7, internal),
      ),
    };
  }
  return schema;
};

const prepareSchema = (
  schema: JSONSchema7,
  removeInverseProperties?: boolean,
  inverseOptions?: RemoveInversePropertiesOptions,
) => {
  if (removeInverseProperties) {
    return removeInversePropertiesFromSchema(schema, inverseOptions);
  }
  return schema;
};

/**
 * Recursively reduces nested named nodes (objects with `@id` ≠ `rootEntityIRI`) to
 * reference objects `{ "@id": "..." }` so linked documents are not carried as expanded graphs.
 */
export const pruneLinkedDocumentsToReferences = (
  data: any,
  rootEntityIRI: string,
): any => {
  if (data === null || data === undefined) {
    return data;
  }
  if (Array.isArray(data)) {
    return data.map((item) =>
      pruneLinkedDocumentsToReferences(item, rootEntityIRI),
    );
  }
  if (typeof data === "object") {
    if (typeof data["@id"] === "string" && data["@id"] !== rootEntityIRI) {
      return { "@id": data["@id"] };
    }
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (key === "@context") {
        result[key] = value;
        continue;
      }
      result[key] = pruneLinkedDocumentsToReferences(value, rootEntityIRI);
    }
    return result;
  }
  return data;
};

/**
 *
 * cleans a JSONLD document by removing empty objects and arrays and all reoccuring inner objects that have the same @id
 * @param data - the data to clean
 * @param schema
 * @param options
 *  - jsonldContext - the jsonld context to use
 *  - defaultPrefix - the default prefix to use
 *  - walkerOptions - the walker options to use
 *  - keepContext - whether to keep the JSONLD context
 *  - removeInverseProperties - whether to remove inverse properties
 *  - pruneLinkedDocuments - whether to strip nested linked nodes to `@id` references only
 * @returns
 */
export const cleanJSONLD = async (
  data: NamedEntityData,
  schema: JSONSchema7,
  {
    jsonldContext,
    defaultPrefix,
    walkerOptions: walkerOptionsPassed = {},
    keepContext,
    removeInverseProperties,
    pruneLinkedDocuments,
    typeName,
    inverseMap,
  }: CleanJSONLDOptions,
) => {
  const entityIRI = data["@id"];
  const dataForCleaning = pruneLinkedDocuments
    ? (pruneLinkedDocumentsToReferences(data, entityIRI) as NamedEntityData)
    : data;
  const walkerOptions = {
    ...defaultWalkerOptions,
    ...walkerOptionsPassed,
  };

  const finalJsonldContext =
    typeof jsonldContext === "object"
      ? {
          ...jsonldContext,
        }
      : {};

  // here we remove all empty objects and arrays and all reoccuring inner objects that have the same @id, otherwise we would save the same object multiple times and might end up getting the old version of the object
  const jsonldDoc = {
    ...recursiveFilter(
      cleanProperty(dataForCleaning),
      (data, level) => level > 0 && data["@id"] === entityIRI,
    ),
    ...(finalJsonldContext ? { "@context": finalJsonldContext } : {}),
  };

  let ds = datasetFactory.dataset();
  try {
    ds = await jsonld2DataSet(jsonldDoc);
  } catch (e) {
    throw new Error("Cannot convert JSONLD to dataset", { cause: e });
  }
  try {
    const res = extractFromGraph(
      entityIRI,
      ds as Dataset,
      prepareSchema(schema, removeInverseProperties, {
        typeName,
        inverseMap,
      }),
      {
        ...walkerOptions,
        includeRelationsByDefault:
          (walkerOptions as { includeRelationsByDefault?: boolean })
            .includeRelationsByDefault ?? true,
        omitEmptyObjects: walkerOptions.omitEmptyObjects ?? true,
        omitEmptyArrays: walkerOptions.omitEmptyArrays ?? true,
      },
      defaultPrefix,
    );
    return keepContext && finalJsonldContext
      ? { ...res, "@context": finalJsonldContext }
      : res;
  } catch (e) {
    throw new Error("Cannot convert JSONLD to document", { cause: e });
  }
};
