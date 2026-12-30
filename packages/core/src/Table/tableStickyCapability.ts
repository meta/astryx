// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableStickyCapability.ts
 * @input The shared-realm key helper
 * @output TableStickyCapability, its private key, and getTableStickyParts
 * @position The only sticky module Table loads without `sticky`
 */

import {sharedKey} from '../utils/sharedRealm';
import type {TableStickySections} from './TableStickySectionsContext';
import type {TablePlugin} from './types';

export const STICKY_CAPABILITY = sharedKey('table/sticky-capability', 1);

/** The opaque value `useTableSticky` returns, for `Table.sticky`. */
export interface TableStickyCapability {
  /**
   * A type-only brand: required, so only the hook makes a capability, and
   * named by a string, so a swizzled copy has the same one.
   */
  readonly '@astryxdesign/core/table-sticky/v1': never;
}

export interface TableStickyParts {
  readonly sections: TableStickySections;
  /** Must add no element, or rows remount when `sticky` comes or goes. */
  readonly plugin: Pick<TablePlugin<never>, 'transformScrollWrapper'>;
}

export function getTableStickyParts(value: unknown): TableStickyParts | null {
  if (
    value == null ||
    typeof value !== 'object' ||
    !(STICKY_CAPABILITY in value)
  ) {
    return null;
  }
  return (value as Record<symbol, TableStickyParts>)[STICKY_CAPABILITY] ?? null;
}
