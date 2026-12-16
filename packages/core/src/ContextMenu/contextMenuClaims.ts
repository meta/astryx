// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file contextMenuClaims.ts
 * @input Menu events and touches that a context menu answers
 * @output contextMenuClaims: the record of the requests a menu answered
 * @position Internal to ContextMenu. Each trigger reads and writes it, so
 *   nested menus answer a request once, at the innermost.
 */

import {sharedWeakSet} from '../utils/sharedRealm';

/**
 * The menu events and touches a context menu already answered. The innermost
 * trigger hears a request first, as it bubbles. Every copy of Core shares the
 * set, so nested menus from two copies still answer once.
 */
export const contextMenuClaims = sharedWeakSet<object>(
  'context-menu/claims',
  1,
);
