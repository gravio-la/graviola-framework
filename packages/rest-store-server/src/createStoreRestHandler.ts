import {
  hasCapability,
  hasCapabilityInDescriptor,
  type BaseStore,
  type CapabilityName,
  type SchemaRegistry,
} from "@graviola/store-core";
import { parseWhere, QueryParseError } from "@graviola/typed-query-types";
import { bringDefinitionToTop } from "@graviola/json-schema-utils";
import type { JSONSchema7 } from "json-schema";

import {
  commandCapability,
  decodeStorePath,
  enrichCommandFromBody,
  encodeCommandResult,
  problemResponse,
  jsonResponse,
  type CommandContext,
  type CommandInterceptor,
  type ExtensionRoute,
  type HttpMiddleware,
  type StoreCommand,
} from "./commands.js";
import {
  computeHandshake,
  DEFAULT_HANDSHAKE_PATH,
  matchExtensionRoute,
  normalizeBasePath,
  stripBasePath,
  type FacetableFieldWire,
  type GraviolaAuthMode,
  type GraviolaIriHandlingMode,
  type GraviolaStoreHandshakeResponse,
} from "./handshake.js";
import { InvalidIriError, validateCommandIris } from "./validateIris.js";

const extractFacetFieldsByType = (
  store: unknown,
): Record<string, FacetableFieldWire[]> => {
  const routing = (
    store as {
      routing?: {
        types: Map<
          string,
          { facetFields?: Array<{ field: string; mode: "filter" | "range" }> }
        >;
      };
    }
  ).routing;
  if (!routing?.types) return {};
  const out: Record<string, FacetableFieldWire[]> = {};
  for (const [typeName, tr] of routing.types.entries()) {
    const fields = tr.facetFields?.map((f) => ({
      field: f.field,
      mode: f.mode,
    }));
    if (fields?.length) out[typeName] = fields;
  }
  return out;
};

export type StoreRestHandler = (req: Request) => Promise<Response | null>;

export type AuthConfig = {
  modes: GraviolaAuthMode[];
  apiKeyHeader?: string;
  verify?: (
    req: Request,
  ) => Promise<{ ok: true; principal?: unknown } | { ok: false }>;
};

export type CreateStoreRestHandlerOptions<R extends SchemaRegistry> = {
  store: BaseStore<R> & Record<string, unknown>;
  /** Logical type names exposed on the wire (see Identifies.typeNameToTypeIRI). */
  typeNames: string[];
  basePath?: string;
  handshakePath?: string;
  iriHandling?: GraviolaIriHandlingMode[];
  localIdToIri?: (typeName: string, localId: string) => string;
  auth?: AuthConfig;
  pagination?: { maxLimit?: number };
  middleware?: HttpMiddleware[];
  interceptors?: CommandInterceptor<R>[];
  routes?: ExtensionRoute[];
  /**
   * When provided, `filterMany` / `filterOne` `where` clauses are parsed at
   * the boundary. Invalid filters answer 400 with QueryParseError diagnostics.
   */
  getTypeSchema?: (typeName: string) => JSONSchema7 | undefined;
  /** Full schema document used as `rootSchema` for `$ref` resolution. */
  rootSchema?: JSONSchema7;
};

const composeMiddleware = (
  middlewares: HttpMiddleware[],
  terminal: (req: Request, ctx: CommandContext) => Promise<Response>,
): ((req: Request, ctx: CommandContext) => Promise<Response>) => {
  return async (req: Request, ctx: CommandContext): Promise<Response> => {
    let index = 0;
    const dispatch = async (): Promise<Response> => {
      if (index >= middlewares.length) return terminal(req, ctx);
      const mw = middlewares[index++];
      return mw(req, ctx, dispatch);
    };
    return dispatch();
  };
};

const composeInterceptors = <R extends SchemaRegistry>(
  interceptors: CommandInterceptor<R>[],
  terminal: (cmd: StoreCommand<R>) => Promise<unknown>,
): ((cmd: StoreCommand<R>, ctx: CommandContext) => Promise<unknown>) => {
  return async (
    cmd: StoreCommand<R>,
    ctx: CommandContext,
  ): Promise<unknown> => {
    let index = 0;
    const dispatch = async (c: StoreCommand<R>): Promise<unknown> => {
      if (index >= interceptors.length) return terminal(c);
      const interceptor = interceptors[index++];
      return interceptor(c, ctx, dispatch);
    };
    return dispatch(cmd);
  };
};

const executeOnStore = async <R extends SchemaRegistry>(
  store: BaseStore<R> & Record<string, unknown>,
  cmd: StoreCommand<R>,
): Promise<unknown> => {
  switch (cmd.kind) {
    case "loadOne": {
      if (
        cmd.materialized &&
        cmd.withMeta &&
        hasCapability(store, "calc") &&
        store.capabilities.profiles?.calc?.rootTypes.includes(cmd.typeName)
      ) {
        const [entry] = await store.readCalcValues(cmd.typeName, [
          cmd.entityIRI,
        ]);
        if (!entry || entry.data == null) return null;
        const { entityIRI: _entityIRI, ...envelope } = entry;
        return envelope.provenance.sources.length === 0
          ? {
              ...envelope,
              provenance: {
                ...envelope.provenance,
                sources: [store.storeId],
              },
            }
          : envelope;
      }
      if (cmd.withMeta) {
        return (store.loadOne as Function)(cmd.typeName, cmd.entityIRI, {
          withMeta: true,
        });
      }
      return (store.loadOne as Function)(cmd.typeName, cmd.entityIRI);
    }
    case "exists":
      return (store.exists as Function)(cmd.typeName, cmd.entityIRI);
    case "list":
      return (store.list as Function)(cmd.typeName, cmd.limit, cmd.query);
    case "filterMany":
      return (store.filterMany as Function)(cmd.typeName, cmd.options);
    case "filterOne": {
      const filterOne = store.filterOne as Function | undefined;
      if (typeof filterOne === "function") {
        return filterOne(cmd.typeName, cmd.entityIRI, cmd.options);
      }
      // Fallback: filterMany with @id equals + limit 1
      const rows = await (store.filterMany as Function)(cmd.typeName, {
        ...cmd.options,
        where: {
          ...((cmd.options?.where as object) ?? {}),
          "@id": { equals: cmd.entityIRI },
        },
        limit: 1,
      });
      return Array.isArray(rows) ? (rows[0] ?? null) : null;
    }
    case "count":
      return (store.count as Function)(cmd.typeName, {
        search: cmd.search,
        insensitive: cmd.insensitive,
      });
    case "search":
      if (cmd.mode === "entity_rows") {
        return (store.findEntityByTypeName as Function)(
          cmd.typeName,
          cmd.text,
          cmd.limit,
        );
      }
      return (store.searchByLabel as Function)(
        cmd.typeName,
        cmd.text,
        cmd.limit,
      );
    case "searchDocuments":
      return (store.searchDocuments as Function)(cmd.typeName, cmd.text, {
        limit: cmd.limit,
        offset: cmd.offset,
        filters: cmd.filters,
        facets: cmd.facets,
        hydrate: cmd.hydrate,
        fields: cmd.fields,
        sort: cmd.sort,
      });
    case "facet":
      return (store.facet as Function)(cmd.typeName, {
        facets: cmd.facets,
        filters: cmd.filters,
        where: cmd.where,
        limit: cmd.limit,
      });
    case "findByAuthority": {
      const finder = (
        store as {
          findDocumentsByAuthorityIRI?: (
            typeName: string,
            authorityIRI: string,
            repositoryIRI?: string,
            limit?: number,
          ) => Promise<unknown[]>;
        }
      ).findDocumentsByAuthorityIRI;
      if (typeof finder !== "function") {
        throw Object.assign(
          new Error("findDocumentsByAuthorityIRI not implemented"),
          { status: 501, code: "capability_not_supported" },
        );
      }
      return finder(
        cmd.typeName,
        cmd.authorityIRI,
        cmd.repositoryIRI,
        cmd.limit,
      );
    }
    case "upsert":
      return (store.upsert as Function)(
        cmd.typeName,
        cmd.entityIRI,
        cmd.document,
      );
    case "remove":
      return (store.remove as Function)(cmd.typeName, cmd.entityIRI);
    case "resolveTypes":
      return (store.resolveTypes as Function)(cmd.entityIRI);
    case "writeStatements":
      return (store.writeStatements as Function)(
        cmd.typeName,
        cmd.entityIRI,
        cmd.writes,
      );
    case "loadStatements":
      return (store.loadStatements as Function)(
        cmd.typeName,
        cmd.entityIRI,
        cmd.paths,
      );
    case "calcWarm": {
      if (!hasCapability(store, "calc")) {
        throw Object.assign(new Error("Calc capability not supported"), {
          status: 501,
          code: "capability_not_supported",
        });
      }
      const rootTypes = store.capabilities.profiles?.calc?.rootTypes ?? [];
      const typeName = cmd.typeName ?? rootTypes[0];
      if (cmd.typeName == null && rootTypes.length !== 1) {
        throw Object.assign(
          new Error(
            "Deprecated POST /_calc/warm requires exactly one calc root type; use POST /:type/_calc/warm",
          ),
          { status: 400, code: "calc_type_required" },
        );
      }
      if (!typeName || !rootTypes.includes(typeName)) {
        throw Object.assign(
          new Error(`Calc is not configured for type ${typeName ?? "unknown"}`),
          { status: 400, code: "calc_type_not_supported" },
        );
      }
      return store.calcWarm(typeName, {
        skipFresh: cmd.skipFresh,
        rootIRIs: cmd.rootIRIs,
      });
    }
    case "readCalcValues": {
      if (!hasCapability(store, "calc")) {
        throw Object.assign(new Error("Calc capability not supported"), {
          status: 501,
          code: "capability_not_supported",
        });
      }
      const rootTypes = store.capabilities.profiles?.calc?.rootTypes ?? [];
      if (!rootTypes.includes(cmd.typeName)) {
        throw Object.assign(
          new Error(`Calc is not configured for type ${cmd.typeName}`),
          { status: 400, code: "calc_type_not_supported" },
        );
      }
      return store.readCalcValues(cmd.typeName, cmd.entityIRIs);
    }
    case "entitiesWithClasses": {
      const fn = store.getEntitiesWithClassesByFilter;
      if (typeof fn !== "function") {
        throw Object.assign(
          new Error("getEntitiesWithClassesByFilter not implemented"),
          { status: 501, code: "capability_not_supported" },
        );
      }
      return (fn as Function)(cmd.options);
    }
    default:
      throw new Error("Unhandled command");
  }
};

const verifyAuth = async (
  req: Request,
  auth: AuthConfig | undefined,
  ctx: CommandContext,
): Promise<Response | null> => {
  if (!auth?.verify) return null;
  const result = await auth.verify(req);
  if (!result.ok) {
    return problemResponse(401, "auth_required", "Authentication required");
  }
  if (result.principal !== undefined) {
    ctx.locals.principal = result.principal;
  }
  return null;
};

export const createStoreRestHandler = <R extends SchemaRegistry>(
  opts: CreateStoreRestHandlerOptions<R>,
): StoreRestHandler => {
  const basePath = normalizeBasePath(opts.basePath ?? "/api/graviola");
  const handshakePath = opts.handshakePath ?? DEFAULT_HANDSHAKE_PATH;
  const iriHandling = opts.iriHandling ?? ["fullIRI"];
  const middlewares = opts.middleware ?? [];
  const interceptors = opts.interceptors ?? [];
  const extensionRoutes = opts.routes ?? [];
  const typeNames = opts.typeNames;
  const store = opts.store;

  const facetFieldsByType = extractFacetFieldsByType(store);

  const handshakeBody: GraviolaStoreHandshakeResponse = computeHandshake(
    store.capabilities,
    store,
    {
      basePath,
      typeNames,
      facetFieldsByType,
      iriHandling,
      auth: opts.auth
        ? { modes: opts.auth.modes, apiKeyHeader: opts.auth.apiKeyHeader }
        : undefined,
      pagination: opts.pagination,
      idempotency: { supported: true, windowSeconds: 86400 },
    },
  );

  const runCommand = composeInterceptors(interceptors, (cmd) =>
    executeOnStore(store, cmd),
  );

  const handleStoreRequest = async (
    req: Request,
    ctx: CommandContext,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const relative = stripBasePath(url.pathname, basePath);
    if (relative == null) {
      return problemResponse(404, "not_found", "Route not found");
    }

    const extMatch = matchExtensionRoute(req.method, relative, extensionRoutes);
    if (extMatch) {
      return extMatch.route.handler(req, extMatch.params, ctx);
    }

    let decoded: ReturnType<typeof decodeStorePath>;
    try {
      decoded = decodeStorePath(req.method, relative, req, {
        typeNames,
        iriHandling,
        localIdToIri: opts.localIdToIri,
        maxLimit: opts.pagination?.maxLimit,
      });
    } catch (err) {
      if (err instanceof InvalidIriError) {
        return problemResponse(
          400,
          "invalid_entity_iri",
          "Invalid entity IRI",
          err.message,
        );
      }
      throw err;
    }

    if (decoded === null) {
      return problemResponse(404, "not_found", "Route not found");
    }
    if (decoded === "unknown_type") {
      return problemResponse(404, "unknown_type", "Unknown type name");
    }

    let cmd = decoded;
    if (
      cmd.kind === "filterMany" ||
      cmd.kind === "filterOne" ||
      cmd.kind === "count" ||
      cmd.kind === "search" ||
      cmd.kind === "searchDocuments" ||
      cmd.kind === "facet" ||
      cmd.kind === "upsert" ||
      cmd.kind === "entitiesWithClasses" ||
      cmd.kind === "writeStatements" ||
      cmd.kind === "loadStatements" ||
      cmd.kind === "calcWarm" ||
      cmd.kind === "readCalcValues"
    ) {
      cmd = await enrichCommandFromBody(cmd, req);
    }

    if (
      opts.getTypeSchema &&
      (cmd.kind === "filterMany" || cmd.kind === "filterOne")
    ) {
      const where = (cmd.options as { where?: unknown } | undefined)?.where;
      if (where != null) {
        const typeSchema = opts.getTypeSchema(cmd.typeName);
        if (typeSchema) {
          try {
            parseWhere(where, bringDefinitionToTop(typeSchema, cmd.typeName), {
              typeName: cmd.typeName,
              rootSchema: opts.rootSchema ?? typeSchema,
            });
          } catch (err) {
            if (err instanceof QueryParseError) {
              return jsonResponse(
                {
                  type: "https://graviola.dev/errors/query_parse_error",
                  title: "Invalid filter",
                  status: 400,
                  code: err.code,
                  path: err.path,
                  detail: err.message,
                  error: "query_parse_error",
                },
                400,
              );
            }
            throw err;
          }
        }
      }
    }

    try {
      validateCommandIris(cmd);
    } catch (err) {
      if (err instanceof InvalidIriError) {
        return problemResponse(
          400,
          "invalid_entity_iri",
          "Invalid entity IRI",
          err.message,
        );
      }
      throw err;
    }

    const cap = commandCapability(cmd) as CapabilityName;
    if (!hasCapabilityInDescriptor(store.capabilities, cap)) {
      return problemResponse(
        501,
        "capability_not_supported",
        `Capability ${cap} not supported`,
      );
    }

    try {
      const result = await runCommand(cmd as StoreCommand<R>, ctx);
      return encodeCommandResult(cmd, result);
    } catch (err) {
      if (err instanceof QueryParseError) {
        return jsonResponse(
          {
            type: "https://graviola.dev/errors/query_parse_error",
            title: "Invalid filter",
            status: 400,
            code: err.code,
            path: err.path,
            detail: err.message,
            error: "query_parse_error",
          },
          400,
        );
      }
      if (err instanceof InvalidIriError) {
        return problemResponse(
          400,
          "invalid_entity_iri",
          "Invalid entity IRI",
          err.message,
        );
      }
      const e = err as { status?: number; code?: string; message?: string };
      if (e?.status === 501) {
        return problemResponse(
          501,
          e.code ?? "capability_not_supported",
          e.message ?? "Capability not supported",
        );
      }
      if (e?.status === 400) {
        return problemResponse(
          400,
          e.code ?? "invalid_request",
          e.message ?? "Invalid request",
        );
      }
      if (
        err &&
        typeof err === "object" &&
        (err as { name?: string }).name === "IndexSchemaMismatchError"
      ) {
        const mismatch = err as {
          indexUid: string;
          missingFilterable: string[];
          missingSearchable: string[];
          hint: string;
          message: string;
        };
        return jsonResponse(
          {
            type: "https://graviola.dev/errors/index_schema_mismatch",
            title: "Search index schema mismatch",
            status: 409,
            code: "index_schema_mismatch",
            error: "index_schema_mismatch",
            indexUid: mismatch.indexUid,
            missingFilterable: mismatch.missingFilterable,
            missingSearchable: mismatch.missingSearchable,
            hint: mismatch.hint,
            detail: mismatch.message,
          },
          409,
          { "Content-Type": "application/problem+json" },
        );
      }
      throw err;
    }
  };

  const pipeline = composeMiddleware(middlewares, (req, ctx) =>
    handleStoreRequest(req, ctx),
  );

  return async (req: Request): Promise<Response | null> => {
    const url = new URL(req.url);
    const normalizedHandshake = normalizeBasePath(handshakePath);

    if (
      req.method === "GET" &&
      (url.pathname === normalizedHandshake ||
        url.pathname === DEFAULT_HANDSHAKE_PATH)
    ) {
      return new Response(JSON.stringify(handshakeBody), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const relative = stripBasePath(url.pathname, basePath);
    if (relative == null && url.pathname !== normalizedHandshake) {
      return null;
    }

    const ctx: CommandContext = {
      request: req,
      store,
      basePath,
      locals: {},
    };

    const authFailure = await verifyAuth(req, opts.auth, ctx);
    if (authFailure) return authFailure;

    if (relative == null) return null;

    return pipeline(req, ctx);
  };
};
