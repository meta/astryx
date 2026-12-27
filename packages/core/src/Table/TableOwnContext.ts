// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableOwnContext.ts
 * @input Shared context
 * @output TableOwnContext: the Table's own name, for the scroll region that
 *   names itself after it, and where its rows scroll when `scrollContainer`
 *   sets it
 * @position Internal to Table; the package does not export it, so it adds
 *   nothing to the public table types
 */

import {createSharedContext} from '../utils/sharedContext';

export const TableOwnContext = createSharedContext<{
  label?: string;
  labelledBy?: string;
  scrollContainer?: 'table' | 'page';
} | null>('TableNameContext', 1, null);
TableOwnContext.displayName = 'TableOwnContext';
