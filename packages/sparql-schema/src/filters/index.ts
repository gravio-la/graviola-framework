/**
 * SPARQL filter system — Prisma-style WHERE → FilterNode → SPARQL patterns.
 */

export type { FilterContext, FilterResult } from "./types";
export {
  filterNodeToSparql,
  buildSubjectFilterSubselect,
} from "./filterNodeToSparql";
export type {
  FilterSparqlResult,
  FilterEmitContext,
} from "./filterNodeToSparql";
