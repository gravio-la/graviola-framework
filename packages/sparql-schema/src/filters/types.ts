/**
 * Internal types for filter translation (legacy FilterContext kept for utils).
 */

import type { Prefixes, SPARQLFlavour } from "@graviola/edb-core-types";
import type { SparqlTemplateResult } from "@tpluscode/sparql-builder";
import type { JSONSchema7 } from "json-schema";

/**
 * @deprecated Prefer {@link FilterEmitContext} from filterNodeToSparql.
 */
export type FilterContext = {
  subject: any;
  property: string;
  propertyVar: any;
  predicateNode: any;
  schemaType?: string;
  prefixMap: Prefixes;
  flavour: SPARQLFlavour;
  depth: number;
  schema?: JSONSchema7;
  relationshipLink?: "forward" | "inverseStore";
};

export type FilterResult = {
  patterns: SparqlTemplateResult[];
  filters: SparqlTemplateResult[];
  optional: boolean;
};
