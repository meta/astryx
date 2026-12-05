// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file Private grid plugin admission.
 * @input The grid plugin and the parent's mode, row model, row identity,
 *   windowing and role.
 * @output Whether Table keeps the grid plugin, and the reason when it does not.
 * @position Shared Table protocol; BaseTable reads it, the grid plugin registers.
 */
import type {TablePlugin, TableRenderContext} from './types';
import {sharedWeakMap} from '../utils/sharedRealm';

const gridPlugins = sharedWeakMap<object, true>(
  'table/table-grid-admission/grid-plugins',
  1,
);

/** Marks a plugin as the grid plugin, which Table admits only on flat data. */
export function registerTableGridPlugin<T extends Record<string, unknown>>(
  plugin: TablePlugin<T>,
): TablePlugin<T> {
  gridPlugins.set(plugin, true);
  return plugin;
}

function isTableGridPlugin(plugin: object): boolean {
  return gridPlugins.has(plugin);
}

export function hasTableGridPlugin<T extends Record<string, unknown>>(
  plugins: ReadonlyArray<TablePlugin<T>>,
): boolean {
  return plugins.some(isTableGridPlugin);
}

export interface TableGridAdmissionInput {
  mode: TableRenderContext['mode'];
  rowModel: TableRenderContext['rowModel'];
  hasIdKey: boolean;
  hasValidIdentity: boolean;
  isRowWindowed: boolean;
  hasCallerRole: boolean;
}

/** Whether Table keeps the grid plugin. */
export function isTableGridAdmitted({
  mode,
  rowModel,
  hasIdKey,
  hasValidIdentity,
  isRowWindowed,
  hasCallerRole,
}: TableGridAdmissionInput): boolean {
  return (
    mode === 'data' &&
    rowModel === 'flat' &&
    hasIdKey &&
    hasValidIdentity &&
    !isRowWindowed &&
    !hasCallerRole
  );
}

/** Why Table leaves the grid plugin out, for the development diagnostic. */
export function describeTableGridInertness({
  mode,
  rowModel,
  hasIdKey,
  hasValidIdentity,
  isRowWindowed,
}: TableGridAdmissionInput): string {
  if (mode !== 'data') {
    return 'children mode';
  }
  if (rowModel !== 'flat') {
    return `the "${rowModel}" row model is not flat`;
  }
  if (!hasIdKey) {
    return 'the Table has no explicit idKey';
  }
  if (!hasValidIdentity) {
    return 'a row has no unique valid key';
  }
  if (isRowWindowed) {
    return 'row windowing is on';
  }
  return 'the Table has a caller role';
}

/** The plugins without the grid plugin; the same array when none is left out. */
export function withoutTableGridPlugins<T extends Record<string, unknown>>(
  plugins: TablePlugin<T>[],
): TablePlugin<T>[] {
  return hasTableGridPlugin(plugins)
    ? plugins.filter(plugin => !isTableGridPlugin(plugin))
    : plugins;
}
