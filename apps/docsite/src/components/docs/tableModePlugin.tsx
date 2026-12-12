// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableModePlugin.tsx
 * @input A doc table's headers and the mode columns tableModes.ts found.
 * @output A Table plugin: the mode columns get a fixed width and the other
 *   columns share the rest, none below its floor; a fixed-width column among
 *   them, such as Name, grows from its width. A table whose floors need more
 *   room than the page gives scrolls sideways. On a phone each mode column
 *   has a short header, while assistive technology still reads the full one.
 * @position TableBlock.tsx adds it to a table that has mode columns.
 */

import * as stylex from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';
import {
  DEFAULT_MIN_COLUMN_WIDTH,
  pixel,
  proportional,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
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
 * value and a whole word such as "container". A table whose other columns'
 * floors need more than WIDE_ROOM takes the narrow column at every width, so
 * those columns keep their floors; every table takes it on a phone.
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

/**
 * The room two wide mode columns leave for the other columns' floors: the
 * docs column is 708px wide at 1280px, beside the page outline.
 */
const WIDE_ROOM = 708 - 2 * 144;

/** The narrowest a column may get: its fixed width, or its floor. */
function floorOf(column: TableColumn<Row>): number {
  const width = column.width;
  if (width?.type === 'pixel') {
    return width.value;
  }
  return width?.minWidth ?? DEFAULT_MIN_COLUMN_WIDTH;
}

const styles = stylex.create({
  // The value goes under its swatch when the column is too narrow for both.
  wrappingTag: {
    flexWrap: 'wrap',
    rowGap: 4,
  },
});

export function tableModePlugin(
  tableColumns: readonly TableColumn<Row>[],
  modes: TableModes,
): TablePlugin<Row> {
  const modeOf = (key: string) =>
    key === tableColumns[modes.light].key
      ? 'light'
      : key === tableColumns[modes.dark].key
        ? 'dark'
        : null;
  const otherFloors = tableColumns
    .filter(column => modeOf(column.key) == null)
    .reduce((sum, column) => sum + floorOf(column), 0);
  return {
    ...modeColumnWidths<Row>(
      key => modeOf(key) != null,
      otherFloors > WIDE_ROOM ? widths.narrow : widths.wide,
    ),
    transformColumns: columns =>
      columns.map(column => {
        const mode = modeOf(column.key);
        if (mode == null) {
          // The proportion keeps the column's floor in step with the other
          // growing columns' default floor, so theirs stays as it was.
          return column.width?.type === 'pixel'
            ? {
                ...column,
                width: proportional(
                  column.width.value / DEFAULT_MIN_COLUMN_WIDTH,
                  {minWidth: column.width.value},
                ),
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
