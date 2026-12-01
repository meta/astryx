// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TypeaheadOptionContext.ts
 * @input Uses createSharedContext
 * @output Exports TypeaheadOptionContext (internal; not re-exported)
 * @position Internal to Typeahead; provided by BaseTypeahead around its result
 *   options, read by TypeaheadItem
 *
 * True inside an option of a BaseTypeahead result list. That host refuses a
 * pick of an option that a disabled TypeaheadItem marks. Another host that
 * renders TypeaheadItem in its own option does not read the mark, so the item
 * marks nothing there: an option announced as disabled must not be picked.
 */

import {createSharedContext} from '../utils/sharedContext';

export const TypeaheadOptionContext = createSharedContext<boolean>(
  'TypeaheadOptionContext',
  1,
  false,
);
TypeaheadOptionContext.displayName = 'TypeaheadOptionContext';
