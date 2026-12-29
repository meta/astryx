// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file gridCellRing.stylex.ts
 * @input The focused grid row marker and the column position
 * @output The inset focus ring on a row and its cells
 * @position Shared by the grid and the spanning cell of a failed row
 */
import * as stylex from '@stylexjs/stylex';
import {focusVars} from '../../../theme/tokens.stylex';
import {gridRowMarker} from './gridRow.markers.stylex';

const RING_WIDTH = focusVars['--focus-outline-width'];
const RING_COLOR = focusVars['--focus-outline-color'];
// The inline-start edge's inset offset: positive draws on the left.
const RING_START = '--_table-grid-ring-start';
const RING_BLOCK = `inset 0 ${RING_WIDTH} 0 0 ${RING_COLOR}, inset 0 calc(-1 * ${RING_WIDTH}) 0 0 ${RING_COLOR}`;
const RING_START_EDGE = `inset var(${RING_START}) 0 0 0 ${RING_COLOR}`;
const RING_END_EDGE = `inset calc(-1 * var(${RING_START})) 0 0 0 ${RING_COLOR}`;

// The row's cells draw its focus ring, inset. A pinned cell, the next row and
// the Scroll region's edge cannot cover it. Forced colors drop box shadows, so
// there the row draws an outline.
const gridRingStyles = stylex.create({
  row: {
    outlineStyle: {
      default: null,
      ':focus-visible': 'none',
      '@media (forced-colors: active)': {
        default: null,
        ':focus-visible': focusVars['--focus-outline-style'],
      },
    },
    outlineWidth: {
      default: null,
      '@media (forced-colors: active)': {
        default: null,
        ':focus-visible': RING_WIDTH,
      },
    },
    outlineOffset: {
      default: null,
      ':focus-visible': `calc(-1 * ${RING_WIDTH})`,
    },
    [RING_START]: {
      default: RING_WIDTH,
      ':is([dir="rtl"] *)': `calc(-1 * ${RING_WIDTH})`,
    },
  },
  cell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]: RING_BLOCK,
    },
  },
  firstCell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]:
        `${RING_BLOCK}, ${RING_START_EDGE}`,
    },
  },
  lastCell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]:
        `${RING_BLOCK}, ${RING_END_EDGE}`,
    },
  },
  onlyCell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]:
        `${RING_BLOCK}, ${RING_START_EDGE}, ${RING_END_EDGE}`,
    },
  },
});

export function cellRingStyle(columnIndex: number, columnCount: number) {
  const isFirst = columnIndex === 0;
  const isLast = columnIndex === columnCount - 1;
  if (isFirst && isLast) {
    return gridRingStyles.onlyCell;
  }
  return isFirst
    ? gridRingStyles.firstCell
    : isLast
      ? gridRingStyles.lastCell
      : gridRingStyles.cell;
}

export const gridRowRing = gridRingStyles.row;
