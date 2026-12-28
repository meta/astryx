// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableStickyCapability.ts
 * @input The shared-realm key helper
 * @output TableStickyCapability, its private key, and getTableStickyParts
 * @position The only sticky module Table loads without `sticky`: it reads
 *   the internal parts from a capability that useTableSticky makes
 */

import {sharedKey} from '../utils/sharedRealm';
import type {TableStickySections} from './TableStickySectionsContext';
import type {TablePlugin} from './types';

export const STICKY_CAPABILITY = sharedKey('table/sticky-capability', 1);

/**
 * The value `useTableSticky` returns, for `Table.sticky`. It is opaque: only
 * the hook makes one.
 */
export interface TableStickyCapability {
  /**
   * A brand that is never present at runtime. It is required, so only the
   * hook makes a capability, and its name is the same in a swizzled copy.
   */
  readonly '@astryxdesign/core/table-sticky/v1': never;
}

/** What a sticky capability carries for Table. */
export interface TableStickyParts {
  /** What Table provides to its scroll region, sections and rows. */
  readonly sections: TableStickySections;
  /** Wraps the scroll region. It adds no element, so rows stay mounted. */
  readonly plugin: Pick<TablePlugin<never>, 'transformScrollWrapper'>;
}

/** The internal parts a sticky capability carries, or null. */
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
