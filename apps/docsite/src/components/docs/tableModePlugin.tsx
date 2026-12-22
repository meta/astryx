// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableModePlugin.tsx
 * @input A doc table's headers and the mode columns tableModes.ts found.
 * @output A Table plugin: each mode column takes half the room the other
 *   columns' floors leave in the table's frame, from 110px to 144px, and the
 *   other columns share the rest, none below its floor; a fixed-width column
 *   among them, such as Name, grows from its width. A frame too narrow for
 *   the floors scrolls sideways. On a phone each mode column has a short
 *   header, while assistive technology still reads the full one.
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
 * A swatch is 28px and a value is at most nine characters (`#RRGGBBAA`). A
 * WIDE_MODE_COLUMN column holds both on one line. A NARROW_MODE_COLUMN column
 * puts the value under its swatch, and holds a whole value and a whole word
 * such as "container".
 */
const WIDE_MODE_COLUMN = 144;
const NARROW_MODE_COLUMN = 110;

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
  // The table's frame is the container the mode column width reads.
  frame: {
    containerType: 'inline-size',
  },
  // Each mode column takes half the room the other columns' floors leave in
  // the frame, between the narrow and the wide width.
  modeColumns: (otherFloors: string) => ({
    '--docs-color-mode-column': `clamp(${NARROW_MODE_COLUMN}px, (100cqi - ${otherFloors}) / 2, ${WIDE_MODE_COLUMN}px)`,
  }),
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
  const widths = modeColumnWidths<Row>(
    key => modeOf(key) != null,
    styles.modeColumns(`${otherFloors}px`),
  );
  return {
    ...widths,
    // The table is never narrower than the other columns' floors beside the
    // mode columns at the width they draw, so no column goes below its floor;
    // a frame too narrow for that scrolls sideways.
    transformTable: props => {
      const next = widths.transformTable?.(props) ?? props;
      return {
        ...next,
        htmlProps: {
          ...next.htmlProps,
          style: {
            ...next.htmlProps.style,
            minWidth: `calc(${otherFloors}px + 2 * var(--docs-color-mode-column))`,
          },
        },
      };
    },
    transformScrollWrapper: props => ({
      ...props,
      xstyle: [...props.xstyle, styles.frame],
    }),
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
