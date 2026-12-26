/**
 * Schema helpers used by traversal (type inference for properties).
 * Runtime where validation is {@link parseWhere} in `@graviola/typed-query-types`.
 */

export {
  getSchemaTypeForProperty,
  type PropertyTypeInfo,
} from "./schemaToAjvType";
