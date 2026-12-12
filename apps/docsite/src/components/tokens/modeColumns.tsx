// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file modeColumns.tsx
 * @input A table with a column of light values and a column of dark values.
 * @output The mode column header: the full header, and on a phone a short
 *   one while the full one stays for assistive technology. A Table plugin
 *   that sizes the mode columns from a custom property that a media-query
 *   style sets on the table.
 * @position Shared by the color token tables (ColorTokenTable.tsx) and the
 *   doc tables with swatch tags (TableBlock.tsx).
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import type {TablePlugin} from '@astryxdesign/core/Table';

export type Mode = 'light' | 'dark';

/** The mode column headers a phone shows. */
export const PHONE_HEADERS = {light: 'Light', dark: 'Dark'} as const;

/** The narrowest mode column, a phone's, which sets the table's minimum width. */
export const PHONE_MODE_COLUMN = 68;

/**
 * The mode column width. Each table sets `--docs-color-mode-column` with a
 * media-query style, so CSS picks the width and the server render already
 * fits the reader's screen.
 */
const MODE_COLUMN_WIDTH = 'var(--docs-color-mode-column)';

/** A compiled style that sets the mode column width custom property. */
export type ModeColumnWidths = StyleXStyles<{
  [property: `--${string}`]: string;
}>;

const styles = stylex.create({
  // Hidden on a phone as VisuallyHidden hides: assistive technology still
  // reads it.
  phoneHidden: {
    position: {default: null, '@media (max-width: 768px)': 'absolute'},
    width: {default: null, '@media (max-width: 768px)': 1},
    height: {default: null, '@media (max-width: 768px)': 1},
    margin: {default: null, '@media (max-width: 768px)': -1},
    padding: {default: null, '@media (max-width: 768px)': 0},
    overflow: {default: null, '@media (max-width: 768px)': 'hidden'},
    clip: {default: null, '@media (max-width: 768px)': 'rect(0, 0, 0, 0)'},
    whiteSpace: {default: null, '@media (max-width: 768px)': 'nowrap'},
    borderStyle: {default: null, '@media (max-width: 768px)': 'none'},
    insetBlockStart: {default: null, '@media (max-width: 768px)': 0},
    insetInlineStart: {default: null, '@media (max-width: 768px)': 0},
  },
  phoneHeader: {
    display: {default: 'none', '@media (max-width: 768px)': 'inline'},
  },
});

/**
 * A mode column's header: the full header, and on a phone a short one that
 * fits the narrow column. Assistive technology reads the full header.
 */
export function ModeHeader({full, short}: {full: ReactNode; short: string}) {
  return (
    <>
      <span {...stylex.props(styles.phoneHidden)}>{full}</span>
      <span aria-hidden="true" {...stylex.props(styles.phoneHeader)}>
        {short}
      </span>
    </>
  );
}

/**
 * Sizes the columns whose key `isModeColumn` accepts from
 * `--docs-color-mode-column`, which `widths` sets on the table.
 */
export function modeColumnWidths<T extends Record<string, unknown>>(
  isModeColumn: (key: string) => boolean,
  widths: ModeColumnWidths,
): TablePlugin<T> {
  return {
    transformTable: props => ({
      ...props,
      xstyle: [...props.xstyle, widths],
    }),
    transformHeaderCell: (props, column) =>
      isModeColumn(column.key)
        ? {
            ...props,
            htmlProps: {
              ...props.htmlProps,
              style: {
                ...props.htmlProps.style,
                width: MODE_COLUMN_WIDTH,
                minWidth: MODE_COLUMN_WIDTH,
              },
            },
          }
        : props,
  };
}
