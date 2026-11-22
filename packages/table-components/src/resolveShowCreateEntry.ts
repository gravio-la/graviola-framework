import type { TableAppConfig } from "@graviola/semantic-jsonform-types";

export type ResolveShowCreateEntryInput = {
  typeName: string;
  showCreateEntry?: boolean;
  tableConfig?: TableAppConfig;
  /** When true, `callbacks.onCreateEntry` (including explicit `undefined`) wins. */
  callbackCreateOverridden: boolean;
  callbackCreateValue: (() => void) | undefined;
};

/** Whether the create toolbar action should be wired for this table instance. */
export function resolveShowCreateEntry(
  input: ResolveShowCreateEntryInput,
): boolean {
  if (input.callbackCreateOverridden) {
    return input.callbackCreateValue != null;
  }
  if (input.showCreateEntry !== undefined) {
    return input.showCreateEntry;
  }
  const byType = input.tableConfig?.showCreateByType?.[input.typeName];
  if (byType !== undefined) {
    return byType;
  }
  if (input.tableConfig?.showCreate !== undefined) {
    return input.tableConfig.showCreate;
  }
  return true;
}
