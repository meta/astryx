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

import type {RefObject} from 'react';
import {createSharedContext} from '../utils/sharedContext';

export const TableOwnContext = createSharedContext<{
  label?: string;
  labelledBy?: string;
  // Inside the Scroll region, a ref is resolved: `'page'` for an element that
  // scrolls the rows only, `'ref'` for one that scrolls the columns too, or
  // none while it holds no element that contains the Table.
  scrollContainer?: 'table' | 'page' | 'ref' | RefObject<HTMLElement | null>;
} | null>('TableNameContext', 1, null);
TableOwnContext.displayName = 'TableOwnContext';
