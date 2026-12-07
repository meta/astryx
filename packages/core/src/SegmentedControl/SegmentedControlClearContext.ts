// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SegmentedControlClearContext.ts
 * @input Uses createLayerScopedContext
 * @output Exports SegmentedControlClearContext (internal; not re-exported)
 * @position Internal to SegmentedControl; read by SegmentedControlItem
 *
 * A clearable SegmentedControl's clear, called with the selected segment: its
 * surface fades out and `onChange` receives `null`. Without `isClearable` the
 * value is `null`, and the selected segment does not clear.
 */

import {createLayerScopedContext} from '../Layer/layerScopedContext';

// Layer-scoped like SegmentedControlContext: content in a layer opened from
// inside the control is not a segment of it.
export const SegmentedControlClearContext = createLayerScopedContext<
  ((segment: HTMLElement) => void) | null
>('SegmentedControlClearContext', 1, null);
SegmentedControlClearContext.displayName = 'SegmentedControlClearContext';
