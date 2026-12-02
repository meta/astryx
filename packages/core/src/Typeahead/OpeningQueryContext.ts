// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file OpeningQueryContext.ts
 * @input Uses createSharedContext
 * @output Exports OpeningQueryContext (internal; not re-exported)
 * @position Internal to Core: provided by a Core owner that opens a value
 *   editor on text (PowerSearch), read once at mount by BaseTypeahead,
 *   Typeahead, and Tokenizer
 *
 * The opening query: the text a field's input holds when it mounts, searched
 * at the first open. No caller prop or handle method reaches it. Tokenizer
 * also starts its sheet's first open with it.
 */

import {createSharedContext} from '../utils/sharedContext';

export const OpeningQueryContext = createSharedContext<string | null>(
  'OpeningQueryContext',
  1,
  null,
);
OpeningQueryContext.displayName = 'OpeningQueryContext';
