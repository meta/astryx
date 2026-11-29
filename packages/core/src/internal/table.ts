// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file table.ts
 * @input Table's fixed-height column admission (Table/tableColumnAdmission.ts)
 * @output `@astryxdesign/core/internal/table`: `registerFixedHeightColumn`,
 *   which admits a column that a Lab Table plugin adds to row windowing
 * @position An internal entry for Core and Lab, outside the public API,
 *   versioned in lockstep with Core. Core's own plugins import the admission
 *   module by relative path.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */

import {registerFixedHeightColumn as admitColumn} from '../Table/tableColumnAdmission';
import type {TableColumn} from '../Table/types';

/**
 * Admits `column` to row windowing: its cells keep the fixed row height, so
 * Table keeps its rows windowed with the column in place. Register the
 * column object that reaches Table.
 */
export function registerFixedHeightColumn<T extends Record<string, unknown>>(
  column: TableColumn<T>,
): void {
  admitColumn(column);
}
