/**
 * Type-safe document filtering and loading with Prisma-style API
 *
 * This module provides high-level functions that combine:
 * - buildFilterableSPARQLQuery for filterable CONSTRUCT query generation
 * - SPARQL execution via constructFetch
 * - Data extraction via extractFromGraph
 * - Post-extraction orderBy / take / skip via applyIncludeOrderByAndSlice
 *
 * Features:
 * - Single and batch entity loading by IRI
 * - Finding entities by type with filters
 * - Full TypeScript type safety
 * - Prisma-style where/include/select API
 */

import type {
  ResolvedSparqlFeatureFlags,
  SparqlBuildOptions,
  WalkerOptions,
} from "@graviola/edb-core-types";
import { resolveSparqlFeatures } from "@graviola/edb-core-utils";
import {
  applyIncludeOrderByAndSlice,
  compareByOrderBy,
  extractFromGraph,
} from "@graviola/edb-graph-traversal";
import {
  type IncludeTree,
  resolveEffectiveMaxRecursion,
} from "@graviola/typed-query-types";
import type { DatasetCore } from "@rdfjs/types";
import type { Dataset } from "@rdfjs/types";
import { rdf } from "@tpluscode/rdf-ns-builders";
import type { JSONSchema7 } from "json-schema";
import omit from "lodash-es/omit";

import {
  OptionalStringOrStringArray,
  QUERY_RESULT_SUBJECT_IRI_NODE,
} from "@/base";

import type { BuildFilterableSPARQLQueryOptions } from "../schema2sparql/buildTypedSPARQLQuery";
import { buildFilterableSPARQLQuery } from "../schema2sparql/buildTypedSPARQLQuery";

function orderByPropertyNames(orderBy: unknown): string[] {
  if (!orderBy) return [];
  const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
  const names: string[] = [];
  for (const clause of clauses) {
    if (!clause || typeof clause !== "object") continue;
    for (const key of Object.keys(clause as Record<string, unknown>)) {
      names.push(key);
    }
  }
  return names;
}

/**
 * Options for filterTypedDocument
 * Extends BuildFilterableSPARQLQueryOptions with CRUD-specific options
 */
export interface TypedFilterOptions<
  T = any,
> extends BuildFilterableSPARQLQueryOptions<T> {
  /** Walker options for graph traversal */
  walkerOptions?: Partial<WalkerOptions>;
  /** Default prefix for IRI resolution */
  defaultPrefix?: string;
  /** Query build options for SPARQL generation */
  queryBuildOptions?: SparqlBuildOptions;
  /** Root entity definition name (inverse-map lookups). */
  typeName?: string;
  /** Full schema document when `schema` is a per-type slice. */
  rootSchema?: JSONSchema7;
}

function postProcessDocument<T>(
  document: T,
  include: BuildFilterableSPARQLQueryOptions<T>["include"],
  features: ResolvedSparqlFeatureFlags,
): T {
  if (!include) return document;
  // LATERAL already sliced at query stage — only restore array order.
  // Otherwise sort + slice in the app layer.
  const slice = !features.lateralNestedPagination;
  return applyIncludeOrderByAndSlice(
    document,
    include as Record<string, unknown>,
    {
      slice,
    },
  );
}

/**
 * Load a single entity or batch of entities by IRI with type-safe filters
 *
 * This function combines:
 * 1. buildFilterableSPARQLQuery - generates filterable SPARQL CONSTRUCT query
 * 2. constructFetch - executes the query
 * 3. extractFromGraph - extracts structured data from RDF graph
 * 4. applyIncludeOrderByAndSlice - restores orderBy and applies take/skip when needed
 */
export async function filterTypedDocuments<T = any>(
  entityIRIs: OptionalStringOrStringArray,
  typeIRIs: OptionalStringOrStringArray,
  schema: JSONSchema7,
  constructFetch: (query: string) => Promise<DatasetCore>,
  options: TypedFilterOptions<T> = {},
): Promise<T[]> {
  const {
    walkerOptions,
    defaultPrefix = "",
    prefixMap = {},
    flavour,
    sparqlFeatures,
    include,
    maxRecursion: explicitMaxRecursion,
    queryBuildOptions,
    typeName,
    rootSchema,
    ...buildOptions
  } = options;

  // Build prefix map from defaultPrefix if not provided
  const finalPrefixMap =
    Object.keys(prefixMap).length > 0
      ? prefixMap
      : defaultPrefix
        ? { "": defaultPrefix }
        : {};

  const features = resolveSparqlFeatures(flavour, sparqlFeatures);

  const maxRecursion = resolveEffectiveMaxRecursion({
    include: include as Record<string, IncludeTree> | undefined,
    maxRecursion: explicitMaxRecursion,
  });

  // CONSTRUCT results are unordered graphs — sort after extraction when
  // orderBy is set. Temporarily include orderBy keys in select so the
  // comparator has values, then strip keys the caller did not ask for.
  const orderBy = (buildOptions as { orderBy?: unknown }).orderBy;
  const select = (buildOptions as { select?: Record<string, boolean> }).select;
  const orderKeys = orderByPropertyNames(orderBy);
  const addedKeys =
    select && orderKeys.length > 0
      ? orderKeys.filter((name) => select[name] !== true)
      : [];
  const effectiveSelect =
    select && addedKeys.length > 0
      ? {
          ...select,
          ...Object.fromEntries(addedKeys.map((k) => [k, true])),
        }
      : select;

  const { query, traversalSchema } = buildFilterableSPARQLQuery<T>(
    entityIRIs,
    typeIRIs,
    schema,
    {
      ...buildOptions,
      ...(effectiveSelect ? { select: effectiveSelect as never } : {}),
      include,
      maxRecursion,
      flavour,
      sparqlFeatures,
      prefixMap: finalPrefixMap,
      typeName,
      inverseMap: queryBuildOptions?.inverses,
      rootSchema: rootSchema ?? schema,
      typeIRItoTypeName: queryBuildOptions?.typeIRItoTypeName,
    },
  );

  const dataset = await constructFetch(query);

  // The QueryResultSubject marker is query-layer bookkeeping. Capture the
  // stamped subjects, then strip the marker quads so extraction sees a
  // single-valued rdf:type (clownface `.value` is undefined on multi-types,
  // which would drop `@type` from every root entity).
  const stampedSubjects = new Set(
    [...dataset.match(null, rdf.type, QUERY_RESULT_SUBJECT_IRI_NODE)].map(
      (quad) => quad.subject.value,
    ),
  );
  for (const quad of [
    ...dataset.match(null, rdf.type, QUERY_RESULT_SUBJECT_IRI_NODE),
  ]) {
    (dataset as Dataset).delete(quad);
  }

  const extractSchema = (traversalSchema as JSONSchema7) || schema;

  const extractOne = (iri: string): T => {
    const raw = extractFromGraph(
      iri,
      dataset as Dataset,
      extractSchema,
      {
        ...walkerOptions,
        maxRecursion: walkerOptions?.maxRecursion ?? maxRecursion,
        omitEmptyObjects: walkerOptions?.omitEmptyObjects ?? true,
        omitEmptyArrays: walkerOptions?.omitEmptyArrays ?? true,
      },
      defaultPrefix,
      finalPrefixMap as Record<string, string>,
    ) as T;
    return postProcessDocument(raw, include, features);
  };

  if (Array.isArray(entityIRIs) && entityIRIs.length > 0) {
    // Only return subjects that actually appear in the CONSTRUCT result —
    // VALUES binds the candidate set; WHERE may exclude some of them.
    const stamped = stampedSubjects;
    const subjectsWithTriples = new Set<string>();
    for (const quad of dataset) {
      if (quad.subject.termType === "NamedNode") {
        subjectsWithTriples.add(quad.subject.value);
      }
    }
    const present = stamped.size > 0 ? stamped : subjectsWithTriples;
    return entityIRIs
      .filter((iri) => present.has(iri))
      .map((iri) => extractOne(iri));
  } else if (typeof entityIRIs === "string") {
    return [extractOne(entityIRIs)];
  }

  const results: T[] = [];
  for (const subjectIRI of stampedSubjects) {
    results.push(extractOne(subjectIRI));
  }

  // Sort filterMany results to honour root orderBy (CONSTRUCT is unordered).
  if (orderBy && results.length > 1) {
    results.sort((a, b) =>
      compareByOrderBy(
        a as Record<string, unknown>,
        b as Record<string, unknown>,
        orderBy as never,
      ),
    );
  }
  if (addedKeys.length > 0) {
    return results.map(
      (doc) => omit(doc as Record<string, unknown>, addedKeys) as T,
    );
  }
  return results;
}
