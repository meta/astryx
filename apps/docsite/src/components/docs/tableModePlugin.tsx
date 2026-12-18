// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableModePlugin.tsx
 * @input A doc table's mode columns, found by tableModes.ts, and the width
 *   the other columns start from.
 * @output A Table plugin that sets each mode column's starting width: half
 *   the room the other columns leave in the table's frame, from 110px to
 *   144px. A wider cell widens its column. The styles for a mode column's
 *   header cell and its swatch tags.
 * @position TableBlock.tsx adds the plugin to a table that has mode columns
 *   and styles those columns' cells.
 */

import * as stylex from '@stylexjs/stylex';
import type {TablePlugin} from '@astryxdesign/core/Table';
import type {TableModes} from './tableModes';

type Row = Record<string, unknown>;

/**
 * A swatch is 28px and a value is at most nine characters (`#RRGGBBAA`). A
 * WIDE_MODE_COLUMN column holds both on one line. A NARROW_MODE_COLUMN column
 * puts the value under its swatch, and holds a whole value and a whole word
 * such as "container".
 */
const WIDE_MODE_COLUMN = 144;
const NARROW_MODE_COLUMN = 110;

const styles = stylex.create({
  // The table's frame is the container the mode column width reads.
  frame: {
    containerType: 'inline-size',
  },
  // Each mode column starts at half the room the other columns leave in the
  // frame, between the narrow and the wide width.
  modeColumns: (otherColumns: string) => ({
    '--docs-color-mode-column': `clamp(${NARROW_MODE_COLUMN}px, (100cqi - ${otherColumns}) / 2, ${WIDE_MODE_COLUMN}px)`,
  }),
});

export const modeColumnStyles = stylex.create({
  header: {
    width: 'var(--docs-color-mode-column)',
    minWidth: 'var(--docs-color-mode-column)',
  },
  // The value goes under its swatch when the column is too narrow for both.
  wrappingTag: {
    flexWrap: 'wrap',
    rowGap: 4,
  },
});

/** Whether column `index` holds the light or the dark values, if either. */
export function modeOf(
  modes: TableModes | null,
  index: number,
): 'light' | 'dark' | null {
  if (modes == null) {
    return null;
  }
  return index === modes.light ? 'light' : index === modes.dark ? 'dark' : null;
}

/** `otherColumns` is the px width the other columns start from. */
export function tableModePlugin(otherColumns: number): TablePlugin<Row> {
  return {
    transformTable: props => ({
      ...props,
      xstyle: [...props.xstyle, styles.modeColumns(`${otherColumns}px`)],
    }),
    transformScrollWrapper: props => ({
      ...props,
      xstyle: [...props.xstyle, styles.frame],
    }),
  };
}
