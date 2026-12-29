// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TablePlaceholderLine.tsx
 * @input A placeholder cell's column, row and alignment
 * @output The shared placeholder line of placeholder rows and pending cells
 * @position Loaded with the loading-state and cell-placeholder plugins, not
 *   with Table
 */

import * as stylex from '@stylexjs/stylex';
import type {ReactElement} from 'react';
import {Skeleton} from '../../../Skeleton/Skeleton';
import type {TableColumnAlign} from '../../types';

// A Skeleton is a block, so the column's text alignment does not move it.
const alignStyles = stylex.create({
  start: {},
  center: {marginInline: 'auto'},
  end: {marginInlineStart: 'auto'},
});

// Varied widths read as text; the pattern follows the column.
const PLACEHOLDER_WIDTHS = ['80%', '60%', '70%', '50%'] as const;

/**
 * One Skeleton text line, one body text line tall, so a placeholder keeps the
 * row's height. It is hidden from assistive technology; the owner of the
 * placeholder says what loads.
 */
export function TablePlaceholderLine({
  columnIndex,
  rowIndex,
  align = 'start',
}: {
  columnIndex: number;
  rowIndex: number;
  align?: TableColumnAlign;
}): ReactElement {
  return (
    <Skeleton
      width={PLACEHOLDER_WIDTHS[columnIndex % PLACEHOLDER_WIDTHS.length]}
      height="1lh"
      radius={1}
      index={rowIndex}
      xstyle={alignStyles[align]}
    />
  );
}
