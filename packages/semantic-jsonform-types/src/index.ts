import type { JsonLdContext } from "jsonld-context-parser";
import type { JSONSchema7 } from "json-schema";
import type { ErrorObject } from "ajv";
import type { JsonFormsInitStateProps } from "@jsonforms/react";
import type { ReactNode } from "react";
import type {
  IRIToStringFn,
  NormDataMapping,
  DerivedDefaultsConfig,
  OrderByConfig,
  ResolveThumbnailUrl,
  AssetService,
  SparqlBuildOptions,
  StringToIRIFn,
  CardPresentationRegistry,
  TypePresentationRegistry,
} from "@graviola/edb-core-types";
import type { JSONLDConfig } from "@graviola/edb-global-types";
import type {
  JsonFormsCellRendererRegistryEntry,
  JsonFormsRendererRegistryEntry,
  JsonFormsUISchemaRegistryEntry,
} from "@jsonforms/core";
import type { TableColumnRegistry } from "@graviola/edb-table-types";
import type { InverseMap } from "@graviola/json-schema-utils";
import type { CompiledProfile } from "@graviola/formula-dependency";

export type ChangeCause = "user" | "mapping" | "reload";
export type AuthorityConfiguration = {
  authorityIRI: string;
  getEntityByIRI: (iri: string) => Promise<any>;
};

export type SemanticJsonFormProps = {
  entityIRI?: string | undefined;
  data: any;
  onChange: (data: any) => void;
  shouldLoadInitially?: boolean;
  typeIRI: string;
  schema: JSONSchema7;
  jsonldContext: JsonLdContext;
  debugEnabled?: boolean;
  jsonFormsProps?: Partial<JsonFormsInitStateProps>;
  onEntityChange?: (entityIRI: string | undefined) => void;
  onEntityDataChange?: (entityData: any) => void;
  defaultPrefix: string;
  hideToolbar?: boolean;
  forceEditMode?: boolean;
  defaultEditMode?: boolean;
  searchText?: string;
  toolbarChildren?: ReactNode;
  disableSimilarityFinder?: boolean;
  enableSidebar?: boolean;
  wrapWithinCard?: boolean;
  /** When set, invoked instead of emitting `entity-saved` on the intent bus. */
  onSaveSuccess?: (payload: { entityIRI?: string; created: boolean }) => void;
  /** When set, invoked instead of emitting `entity-save-failed` on the intent bus. */
  onSaveError?: (error: Error) => void;
  /** Passed through to the similarity finder modal; when false, hides result-row detail Popper. */
  enableResultDetailPopper?: boolean;
};

export type LoadResult = {
  document: any;
};

export type SemanticJsonFormNoOpsProps = {
  typeIRI: string;
  data: any;
  onChange?: (data: any, reason: ChangeCause) => void;
  onError?: (errors: ErrorObject[]) => void;
  schema: JSONSchema7;
  jsonFormsProps?: Partial<JsonFormsInitStateProps>;
  onEntityChange?: (entityIRI: string | undefined) => void;
  onEntityDataChange?: (entityData: any) => void;
  toolbar?: ReactNode;
  forceEditMode?: boolean;
  defaultEditMode?: boolean;
  searchText?: string;
  /** Disables the inline side-by-side similarity finder panel (not the drawer toggle, see `formsPath`). */
  disableSimilarityFinder?: boolean;
  enableSidebar?: boolean;
  wrapWithinCard?: boolean;
  /**
   * Identifies this form for the global search. The floating similarity-finder
   * toggle is shown while this form owns the global search path; forms without
   * a `formsPath` never show it.
   */
  formsPath?: string;
  disabled?: boolean;
  /** Passed through to the similarity finder modal; when false, hides result-row detail Popper. */
  enableResultDetailPopper?: boolean;
};
export type SemanticJsonFormShellProps = SemanticJsonFormNoOpsProps;

export type KnowledgeSources = "kb" | "gnd" | "wikidata" | "k10plus" | "ai";

export type EntityFinderProps<
  FindResultType = any,
  FullEntityType = any,
  SourceType extends string = string,
> = {
  finderId: string;
  classIRI: string;
  jsonSchema: JSONSchema7;
  onEntityIRIChange?: (entityIRI: string | undefined) => void;
  onMappedDataAccepted?: (data: any) => void;
  onExistingEntityAccepted?: (entityIRI: string, data: any) => void;
  onSelectedEntityChange?: (id: string, authorityIRI: string) => void;
  search?: string;
  data?: any;
  prepareNewEntityData?: (data: any) => Promise<any>;
  onSearchChange?: (search: string) => void;
  hideFooter?: boolean;
  knowledgeSources?: SourceType[];
  additionalKnowledgeSources?: SourceType[];
  allKnowledgeBases?: FinderKnowledgeBaseDescription<
    FindResultType,
    FullEntityType,
    SourceType
  >[];
  /** When false, selected search results do not open the side detail Popper. Default true. */
  enableResultDetailPopper?: boolean;
};

export type GlobalSemanticConfig = {
  typeNameToTypeIRI: StringToIRIFn;
  typeIRIToTypeName: IRIToStringFn;
  createEntityIRI: (typeName: string, id?: string) => string;
  propertyNameToIRI: StringToIRIFn;
  propertyIRIToPropertyName: IRIToStringFn;
  jsonLDConfig: JSONLDConfig;
  queryBuildOptions: SparqlBuildOptions;
};

export type {
  DetailViewConfigOptions,
  CardViewConfigOptions,
  GenerateDefaultViewUISchemaOptions,
  ViewConfig,
  ViewConfigSet,
  ViewRendererRegistryEntry,
  ViewSize,
} from "./viewConfig";

/** @deprecated Use `viewConfig.detail.options` via {@link resolveViewConfig}. */
export type { DetailViewConfigOptions as LegacyDetailViewConfigOptions } from "./viewConfig";

/** How relational (linked entity) fields offer search: dropdown autocomplete or the Entity Finder. */
export type RelationalInputMode = "dropdown" | "finder";

export type GlobalAppConfig<DeclarativeMappingType> = GlobalSemanticConfig & {
  normDataMapping?: Record<string, NormDataMapping<DeclarativeMappingType>>;
  authorityAccess?: Record<string, AuthorityConfiguration>;
  schema: JSONSchema7;
  /**
   * Compiled calc profile for this schema set. When present, computed fields
   * are annotated (`x-calc`) in the provided `schema` and hooks/forms may
   * evaluate live slots. Apps without calculated fields omit it.
   */
  calcProfile?: CompiledProfile;
  makeStubSchema?: (schema: JSONSchema7) => JSONSchema7;
  uiSchemaDefaultRegistry?: JsonFormsUISchemaRegistryEntry[];
  rendererRegistry?: JsonFormsRendererRegistryEntry[];
  cellRendererRegistry?: JsonFormsCellRendererRegistryEntry[];
  uischemata?: Record<string, any>;
  /** Side-schema form UI scope overrides (resolved apps also keep this for inline rows). */
  uischemaScopeOverrides?: Record<
    string,
    {
      mode?: "override" | "exclusive";
      scopeOverride?: Record<string, unknown>;
    }
  >;
  /** Side-schema `orderBy`: type name → slot → `{ field, direction }`. */
  orderBy?: OrderByConfig;
  /** Side-schema `defaults`: type name → target slot → `{ path }`. */
  derivedDefaults?: DerivedDefaultsConfig;
  /** Side-schema asset class kinds (`image` | `file`) by definition name. */
  assetClasses?: Record<string, "image" | "file">;
  /** Side-schema inverse slot map by definition name. */
  inverses?: InverseMap;
  viewConfig?: import("./viewConfig").ViewConfigSet;
  typePresentation?: TypePresentationRegistry;
  /**
   * Optional display-time image URL rewrite (CDN / Commons / proxy).
   * Called at render sites with a size category or pixel dimension; return
   * `undefined` to keep the original URL. Distinct from {@link TypePresentation.image}.
   */
  resolveThumbnailUrl?: ResolveThumbnailUrl;
  /** Optional project asset uploads / thumb URLs (see `@graviola/asset-client`). */
  assetService?: AssetService;
  /** Per-type-name card layout defaults (hero is still {@link PrimaryField}). */
  cardPresentation?: CardPresentationRegistry;
  /** @deprecated Use `viewConfig.detail.options` */
  detailViewConfig?: import("./viewConfig").DetailViewConfigOptions;
  tableColumnRegistry?: TableColumnRegistry;
  /** @deprecated Use {@link entityActionRegistry}. */
  tableActionRegistry?: any[];
  entityActionRegistry?: import("@graviola/edb-detail-renderer-core").EntityActionEntry[];
  defaultViewDensity?: import("@graviola/edb-core-types").ViewDensity;
  /**
   * App default for relational inputs when the user has no stored preference
   * and the model does not set `dropdown` explicitly. Falls back to "dropdown".
   */
  relationalInputDefault?: RelationalInputMode;
  /** Semantic table toolbar defaults (create visibility, per-type overrides). */
  table?: import("./tableConfig").TableAppConfig;
};

export type {
  TableAppConfig,
  SemanticTableDisplayMode,
  SemanticTableViewMode,
} from "./tableConfig";

export type EditEntityModalProps = {
  typeIRI: string | undefined;
  entityIRI: string;
  data: any;
  disableLoad?: boolean;
  /** Controlled errors: when provided with onErrorsChange, caller handles validation errors. */
  errors?: ErrorObject[];
  onErrorsChange?: (errors: ErrorObject[]) => void;
  /** When true, save/accept is disabled while there are validation errors. Default false. */
  preventSaveOnError?: boolean;
  /** When true, hide the tooltip and error badge on the accept button. Default false. */
  disableErrorBadge?: boolean;
  /** When set, invoked instead of emitting `entity-saved` on the intent bus after save. */
  onSaveSuccess?: () => void;
  /** When set, invoked instead of emitting `entity-save-failed` on the intent bus. */
  onSaveError?: (error: Error) => void;
};

export type EntityDetailModalProps = EditEntityModalProps & {
  readonly?: boolean;
  disableInlineEditing?: boolean;
  /** When set, invoked instead of `modal.remove()` (e.g. browser history `navigate(-1)`). */
  onClose?: () => void;
};

export type SelectedEntity<SourceType extends string = string> = {
  id: string;
  source: SourceType;
};
export type FindOptions = {
  limit?: number;
  page?: number;
  offset?: number;
  pageSize?: number;
};

export type ListItemRendererProps<
  FindResultType = any,
  FullEntityType = any,
> = {
  data: FullEntityType;
  idx: number;
  typeIRI: string;
  selected: boolean;
  onSelect?: (id: string, index: number) => void;
  onAccept?: (id: string, data: FullEntityType) => void;
};

export type FinderKnowledgeBaseDescription<
  FindResultType = any,
  FullEntityType = any,
  SourceType extends string = string,
> = {
  id: SourceType;
  authorityIRI?: string;
  label: string;
  description: string;
  icon: string | ReactNode;
  find: (
    searchString: string,
    typeIRI: string,
    typeName: string,
    findOptions?: FindOptions,
  ) => Promise<FindResultType[]>;
  getEntity?: (id: string, typeIRI?: string) => Promise<FullEntityType>;
  detailRenderer?: (id: string) => ReactNode;
  listItemRenderer?: (
    entry: FindResultType,
    idx: number,
    typeIRI: string,
    selected: boolean,
    onSelect?: (id: string, index: number) => void,
    onAccept?: (id: string, entry: FindResultType) => void,
  ) => ReactNode;
};

export type MapDataFromAuthorityFn = (
  id: string | undefined,
  classIRI: string,
  entryData: any,
  authorityIRI: string,
  limit?: number,
) => Promise<any>;
