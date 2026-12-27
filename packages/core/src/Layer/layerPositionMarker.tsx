// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file layerPositionMarker.tsx
 * @input A ref for the marker element
 * @output LayerPositionMarker, the hidden element a layer renders after its
 *   trigger
 * @position Base code in the Layer folder. useLayer renders the marker, and a
 *   tooltip's trigger part renders it until the layer loads, so the trigger's
 *   siblings stay the same when the layer loads
 */

import * as stylex from '@stylexjs/stylex';
import type {ReactNode, Ref} from 'react';

const styles = stylex.create({
  // Keep the position marker out of its row. An app rule can style every
  // child of the row, such as `.row > * { display: inline-flex }`. The app
  // then wins `display`. The marker stays fixed at its containing block's
  // start, hidden and transparent to presses. So it takes no space, paints
  // nothing and adds no overflow. A rule that also sets `position`, an inset,
  // `visibility` or `pointer-events` wins that property.
  marker: {
    display: 'none',
    position: 'fixed',
    insetInlineStart: 0,
    insetBlockStart: 0,
    width: 0,
    height: 0,
    overflow: 'hidden',
    visibility: 'hidden',
    pointerEvents: 'none',
  },
});

/**
 * The hidden marker a layer renders after its trigger. A tooltip's trigger
 * part renders it until the layer does.
 */
export function LayerPositionMarker({
  ref,
}: {
  ref?: Ref<HTMLTemplateElement>;
}): ReactNode {
  return <template ref={ref} {...stylex.props(styles.marker)} />;
}
