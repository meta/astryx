// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableOwnContext.ts
 * @input Shared context
 * @output TableOwnContext: the Table's own name, for the scroll region that
 *   names itself after it, and whether it keeps that region (`isScrollable`)
 * @position Internal to Table; the package does not export it, so it adds
 *   nothing to the public table types
 */

import {createSharedContext} from '../utils/sharedContext';

export const TableOwnContext = createSharedContext<{
  label?: string;
  labelledBy?: string;
  isScrollable?: boolean;
} | null>('TableNameContext', 1, null);
TableOwnContext.displayName = 'TableOwnContext';
