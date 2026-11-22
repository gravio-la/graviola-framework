import { PrimaryField } from "@graviola/edb-core-types";

export type FlatResult = {
  [key: string]: {
    value: string;
    type: string;
    datatype?: string;
  };
};

export const extractPrimaryFieldsFromFlatResult = (
  flatResult: FlatResult,
  primaryFields: PrimaryField,
): PrimaryField & { entityIRI: string; typeIRI: string } => {
  const result: PrimaryField & { entityIRI: string; typeIRI: string } = {
    label: "",
    description: "",
    entityIRI: flatResult.entity.value,
    typeIRI: flatResult.type_single.value,
  };

  // Extract label
  if (primaryFields.label) {
    const labelKey = `${primaryFields.label}_single`;
    if (flatResult[labelKey]?.value) {
      result.label = flatResult[labelKey].value;
    }
  }

  // Extract description
  if (primaryFields.description) {
    const descriptionKey = `${primaryFields.description}_single`;
    if (flatResult[descriptionKey]?.value) {
      result.description = flatResult[descriptionKey].value;
    }
  }

  // Extract image if present in primaryFields
  if (primaryFields.image) {
    const imageKey = `${primaryFields.image}_single`;
    if (flatResult[imageKey]?.value) {
      result.image = flatResult[imageKey].value;
    }
  }

  return result;
};

function coerceFlatBindingValue(binding: FlatResult[string]): unknown {
  const { value, datatype } = binding;
  if (datatype === "http://www.w3.org/2001/XMLSchema#boolean") {
    return value === "true";
  }
  if (
    datatype === "http://www.w3.org/2001/XMLSchema#integer" ||
    datatype === "http://www.w3.org/2001/XMLSchema#decimal" ||
    datatype === "http://www.w3.org/2001/XMLSchema#double"
  ) {
    const n = Number(value);
    return Number.isNaN(n) ? value : n;
  }
  return value;
}

/**
 * Convert a SPARQL SELECT flat binding row into a JSON-LD-shaped document for
 * list previews and {@link extractEntityPreview} without an extra graph load.
 */
export const flatResultToDocument = (
  flatResult: FlatResult,
  fallbackTypeIRI?: string,
): Record<string, unknown> => {
  const doc: Record<string, unknown> = {};

  if (flatResult.entity?.value) {
    doc["@id"] = flatResult.entity.value;
  }
  if (flatResult.type_single?.value) {
    doc["@type"] = flatResult.type_single.value;
  } else if (fallbackTypeIRI) {
    doc["@type"] = fallbackTypeIRI;
  }

  const relationBases = new Set<string>();
  for (const key of Object.keys(flatResult)) {
    if (key.endsWith("_entity")) {
      relationBases.add(key.slice(0, -"_entity".length));
    }
  }

  for (const base of relationBases) {
    const iri = flatResult[`${base}_entity`]?.value;
    if (!iri) continue;
    const stub: Record<string, unknown> = { "@id": iri };
    const labelSingle = flatResult[`${base}_label_single`]?.value;
    if (labelSingle) {
      stub.label = labelSingle;
    }
    doc[base] = stub;
  }

  for (const key of Object.keys(flatResult)) {
    if (key === "entity" || key === "type_single") continue;
    if (
      key.endsWith("_entity") ||
      key.endsWith("_label_single") ||
      key.endsWith("_label_group") ||
      key.endsWith("_count")
    ) {
      continue;
    }
    if (!key.endsWith("_single")) continue;

    const prop = key.slice(0, -"_single".length);
    const binding = flatResult[key];
    if (!binding || binding.value === undefined) continue;

    if (relationBases.has(prop)) {
      const existing = doc[prop];
      if (existing && typeof existing === "object" && "@id" in existing) {
        (existing as Record<string, unknown>).label = binding.value;
      }
      continue;
    }

    doc[prop] = coerceFlatBindingValue(binding);
  }

  return doc;
};
