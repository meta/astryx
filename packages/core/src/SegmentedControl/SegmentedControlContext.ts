// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SegmentedControlContext.ts
 * @input Layer-scoped React context, use
 * @output Exports SegmentedControlContext, useSegmentedControlContext
 * @position Context provider; consumed by SegmentedControlItem.tsx
 *
 * SYNC: When modified, update /packages/core/src/SegmentedControl/SegmentedControl.doc.mjs
 */

import {use} from 'react';
import {createLayerScopedContext} from '../Layer/layerScopedContext';

export type SegmentedControlSize = 'sm' | 'md' | 'lg';
export type SegmentedControlLayout = 'hug' | 'fill';

export interface SegmentedControlContextValue {
  value: string;
  onChange: (value: string) => void;
  size: SegmentedControlSize;
  layout: SegmentedControlLayout;
  isDisabled: boolean;
  /**
   * The id of the group's disabled-reason tooltip while the group is disabled
   * with a `disabledMessage`. It also describes each segment, so the segment that has focus is
   * described by the reason (spec:AST-085 FR5).
   */
  disabledReasonID?: string;
  /**
   * True in the touch presentation (under a finger, `useTouchPresentation`):
   * the control animates selection changes itself (the surface slides), so
   * segments drop their CSS transitions.
   */
  isTouchPresentation?: boolean;
  /**
   * A clearable control's clear, called with a click on the selected
   * segment: its surface fades out and `onChange` receives `null`, unless
   * Enter made the click. `null` without `isClearable`.
   */
  clear?: ((click: React.MouseEvent<HTMLElement>) => void) | null;
}

export const SegmentedControlContext =
  createLayerScopedContext<SegmentedControlContextValue | null>(
    'SegmentedControlContext',
    1,
    null,
  );
SegmentedControlContext.displayName = 'SegmentedControlContext';

export function useSegmentedControlContext(): SegmentedControlContextValue {
  const ctx = use(SegmentedControlContext);
  if (ctx == null) {
    throw new Error(
      'useSegmentedControlContext must be used within SegmentedControl. ' +
        'Wrap your SegmentedControlItem in <SegmentedControl>.',
    );
  }
  return ctx;
}
