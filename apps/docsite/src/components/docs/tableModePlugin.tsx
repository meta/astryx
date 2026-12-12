// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableModePlugin.tsx
 * @input A doc table's headers and the mode columns tableModes.ts found.
 * @output A Table plugin: the mode columns get a fixed width and the other
 *   columns share the rest; a fixed-width column among them, such as Name,
 *   grows from its width. On a phone each mode column has a short header,
 *   while assistive technology still reads the full one.
 * @position TableBlock.tsx adds it to a table that has mode columns.
 */

import * as stylex from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';
import {pixel, proportional, type TablePlugin} from '@astryxdesign/core/Table';
import {
  ModeHeader,
  PHONE_HEADERS,
  modeColumnWidths,
} from '../tokens/modeColumns';
import {renderInlineMarkdown} from './inlineMarkdown';
import type {TableModes} from './tableModes';

type Row = Record<string, unknown>;

/**
 * The mode column width at each screen width. A swatch is 28px and a value
 * is at most nine characters (`#RRGGBBAA`). A 144px column holds both on one
 * line. A 110px column puts the value under its swatch, and holds a whole
 * value and a whole word such as "container". A table of six or more columns
 * takes the narrow column at every width, so the other columns keep their
 * room; every table takes it on a phone.
 */
const widths = stylex.create({
  wide: {
    '--docs-color-mode-column': {
      default: '144px',
      '@media (max-width: 768px)': '110px',
    },
  },
  narrow: {
    '--docs-color-mode-column': '110px',
  },
});

/** The narrowest mode column, which sets the table's minimum width. */
const NARROW_MODE_COLUMN = 110;

/** The column count from which a table takes the narrow mode columns. */
const NARROW_FROM_COLUMNS = 6;

const styles = stylex.create({
  // The value goes under its swatch when the column is too narrow for both.
  wrappingTag: {
    flexWrap: 'wrap',
    rowGap: 4,
  },
});

export function tableModePlugin(
  headers: readonly string[],
  modes: TableModes,
): TablePlugin<Row> {
  const modeOf = (key: string) =>
    key === headers[modes.light]
      ? 'light'
      : key === headers[modes.dark]
        ? 'dark'
        : null;
  return {
    ...modeColumnWidths<Row>(
      key => modeOf(key) != null,
      headers.length >= NARROW_FROM_COLUMNS ? widths.narrow : widths.wide,
    ),
    transformColumns: columns =>
      columns.map(column => {
        const mode = modeOf(column.key);
        if (mode == null) {
          return column.width?.type === 'pixel'
            ? {
                ...column,
                width: proportional(1, {minWidth: column.width.value}),
              }
            : column;
        }
        return {
          ...column,
          header: (
            <ModeHeader full={column.header} short={PHONE_HEADERS[mode]} />
          ),
          width: pixel(NARROW_MODE_COLUMN),
          renderCell: (item: Row) => (
            <Text>
              {renderInlineMarkdown(
                (item[column.key] as string) ?? '',
                styles.wrappingTag,
              )}
            </Text>
          ),
        };
      }),
  };
}
