// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file Private accessibility slot resolution.
 * @input The `accessibility` prop, the plugins in order, and the Table's mode,
 *   row model, row identity, windowing and role.
 * @output The module in effect and the development
 *   diagnostics: a malformed prop, plugin defaults that disagree, and why the
 *   module stays inert.
 * @position Shared Table protocol; BaseTable reads it. Module runtimes live
 *   with their module constants.
 */
import type {TableAccessibilityModule, TablePlugin} from './types';
import {resolveTableIdentity} from './tableIdentity';
import {sharedWeakMap} from '../utils/sharedRealm';

// Only development diagnostics read the names.
const pluginNames = /* @__PURE__ */ sharedWeakMap<object, string>(
  'table/table-accessibility/plugin-names',
  1,
);

/** Records a named plugin's name for the slot's development warning. */
export function nameTablePlugin(plugin: object, name: string): void {
  pluginNames.set(plugin, name);
}

/** Whether a value has the module shape: a known mode and a runtime. */
export function isTableAccessibilityModule(
  value: unknown,
): value is TableAccessibilityModule {
  const module = value as Partial<TableAccessibilityModule> | null | undefined;
  return (
    typeof module?.plugin === 'function' &&
    (module.mode === 'grid' || module.mode === 'treeGrid')
  );
}

/**
 * The module in effect: the prop's module, then `null` as the default mode,
 * then the first plugin default in plugin order, then the default mode.
 */
export function resolveTableAccessibility<T extends Record<string, unknown>>(
  accessibility: unknown,
  plugins: ReadonlyArray<TablePlugin<T>>,
): TableAccessibilityModule | null {
  if (accessibility === null) {
    return null;
  }
  if (isTableAccessibilityModule(accessibility)) {
    return accessibility;
  }
  for (const plugin of plugins) {
    const module = plugin.accessibility?.defaultModule;
    if (isTableAccessibilityModule(module)) {
      return module;
    }
  }
  return null;
}

/**
 * The development diagnostic for a malformed prop or for plugin defaults of
 * different modes, or an empty string.
 */
export function describeTableAccessibilitySource<
  T extends Record<string, unknown>,
>(accessibility: unknown, plugins: ReadonlyArray<TablePlugin<T>>): string {
  if (accessibility === null || isTableAccessibilityModule(accessibility)) {
    return '';
  }
  if (accessibility !== undefined) {
    return 'accessibility is not a module: pass a module constant such as tableAccessibilityGrid, or null. Table uses no module from it.';
  }
  let winner: {module: TableAccessibilityModule; plugin: object} | null = null;
  for (const plugin of plugins) {
    const module = plugin.accessibility?.defaultModule;
    if (!isTableAccessibilityModule(module)) {
      continue;
    }
    if (winner == null) {
      winner = {module, plugin};
    } else if (module.mode !== winner.module.mode) {
      return `the plugins "${pluginNames.get(winner.plugin) ?? '?'}" and "${pluginNames.get(plugin) ?? '?'}" give default accessibility modules of different modes (${winner.module.mode}, ${module.mode}). Table uses the first; pass accessibility to choose.`;
    }
  }
  return '';
}

/** What Table tells a module's runtime, which decides admission. Internal. */
export interface TableAccessibilityFacts {
  /** Data mode, a flat row model, no row windowing and no caller role. */
  readonly isEligible: boolean;
  readonly data: ReadonlyArray<Record<string, unknown>> | undefined;
  readonly idKey: unknown;
  readonly plugins: ReadonlyArray<Pick<TablePlugin, 'accessibility'>>;
}

/** The Table facts the development diagnostic names. Internal. */
export interface TableAccessibilityInertnessInput {
  readonly mode: 'data' | 'children';
  readonly rowModel: string;
  readonly data: ReadonlyArray<Record<string, unknown>>;
  readonly idKey: unknown;
  readonly isRowWindowed: boolean;
  readonly hasCallerRole: boolean;
}

/** A module runtime's plugin, which Table asks whether it is active. Internal. */
export interface TableAccessibilityRuntimePlugin<
  T extends Record<string, unknown>,
> extends TablePlugin<T> {
  readonly isAdmitted?: (facts: TableAccessibilityFacts) => boolean;
}

/**
 * Whether every row has a valid key from an explicit `idKey` that no other row
 * renders. Keys count as Table renders them, so `0` and `"0"` are one key.
 * The rows keep their own keys and status.
 */
export function hasUniqueTableKeys(
  data: ReadonlyArray<Record<string, unknown>>,
  idKey: unknown,
): boolean {
  if (idKey == null) {
    return false;
  }
  const rows = resolveTableIdentity(
    data,
    idKey as Parameters<typeof resolveTableIdentity>[1],
    true,
  );
  return (
    rows.every(row => row.identityStatus === 'valid') &&
    new Set(rows.map(row => String(row.key))).size === rows.length
  );
}

/** Why the module in effect stays inert, for the development diagnostic. */
export function describeTableAccessibilityInertness(
  module: TableAccessibilityModule,
  facts: TableAccessibilityInertnessInput,
): string {
  if (facts.mode !== 'data') {
    return 'the Table renders children';
  }
  if (module.mode === 'treeGrid') {
    return 'no plugin gives the tree facts a tree grid needs';
  }
  if (facts.rowModel !== 'flat') {
    return `the "${facts.rowModel}" row model is not flat`;
  }
  if (facts.idKey == null) {
    return 'the Table has no explicit idKey';
  }
  if (!hasUniqueTableKeys(facts.data, facts.idKey)) {
    return 'a row has no unique valid key';
  }
  if (facts.isRowWindowed) {
    return 'row windowing is on';
  }
  return facts.hasCallerRole
    ? 'the Table has a caller role'
    : 'its runtime does not admit this table';
}
