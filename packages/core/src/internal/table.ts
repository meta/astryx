// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file table.ts
 * @input Table's fixed-height column admission and committed row identity
 * @output `@astryxdesign/core/internal/table`: fixed-height column admission
 *   and canonical row keys for Lab plugins
 * @position An internal entry for Core and Lab, outside the public API,
 *   versioned in lockstep with Core. Core's own plugins import the admission
 *   module by relative path.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */

import {registerFixedHeightColumn as admitColumn} from '../Table/tableColumnAdmission';
import type {TableColumn} from '../Table/types';

export {getTableRowKey} from '../Table/tableIdentity';

/**
 * Registers the column object that reaches Table. Its cells must fit on one
 * line. With all cells recognized, Table keeps default truncation and can
 * window columns.
 */
export function registerFixedHeightColumn<T extends Record<string, unknown>>(
  column: TableColumn<T>,
): void {
  admitColumn(column);
}
