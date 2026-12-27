// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RadioListClearContext.ts
 * @input Uses createLayerScopedContext
 * @output Exports RadioListClearContext (internal; not re-exported)
 * @position Internal to RadioList; read by RadioListItem
 *
 * A clearable RadioList's clear: its `onChange` receives `null`. Without
 * `isClearable` the value is `null`, and the checked radio does not clear.
 */

import {createLayerScopedContext} from '../Layer/layerScopedContext';

// Layer-scoped like RadioListContext: content in a layer opened from inside the
// group is not a radio of it.
export const RadioListClearContext = createLayerScopedContext<
  (() => void) | null
>('RadioListClearContext', 1, null);
RadioListClearContext.displayName = 'RadioListClearContext';
