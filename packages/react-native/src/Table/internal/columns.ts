// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/columns.ts
 * @input Data-mode columns (or the first row's keys), the measured table width and the two column floors
 * @output The columns to draw and one width in dp per column
 * @position Private to Table (B14). Core's rule (Table.doc.mjs `columns`): an omitted width is an equal flexible share
 *   with a compact floor; `proportional(n, {minWidth})` weighs a share (its own floor, else the proportional default);
 *   `pixel(n)` is fixed. Shares split what the fixed columns leave; a share below its floor is held at the floor and
 *   the rest is split again. When the floors no longer fit, the total exceeds the width and the table scrolls.
 *   The floors (the defaults and a `minWidth`) grow with the text size (`floorScale`, the text-size setting): they keep
 *   words readable, and words grow (upstream-gaps G58). Pixel widths stay as given. In `wrap` mode a column is also
 *   never narrower than its longest word (`longestWordFloors`, core's CSS min-content), so text breaks between words.
 */
import type {TableColumn, TableRowData} from './types';

export interface ColumnFloors {
  readonly omitted: number;
  readonly proportional: number;
}

/** The given columns, or one per key of the first row (heading = key), as core does when `columns` is omitted. */
export function resolveColumns(
  columns: ReadonlyArray<TableColumn> | undefined,
  data: ReadonlyArray<TableRowData>,
): ReadonlyArray<TableColumn> {
  if (columns !== undefined) {
    return columns;
  }
  const first = data[0];
  return first ? Object.keys(first).map(key => ({key})) : [];
}

/** How wide a word is estimated to be, per character, as a share of the font size (React Native measures no text ahead). */
export const WORD_CHAR_EM = 0.6;

/**
 * Each column's longest word, as a width floor (its estimated width plus the cell's inline padding): core's table never
 * makes a column narrower than its longest word (CSS min-content), so words wrap between words instead of mid-word.
 * Counts the header and every default-rendered cell (renderCell content is not words the table can read); 0 when none.
 */
export function longestWordFloors(
  columns: ReadonlyArray<TableColumn>,
  data: ReadonlyArray<TableRowData>,
  charWidth: number,
  inset: number,
): number[] {
  const longest = (words: string) =>
    words.split(/\s+/).reduce((max, word) => Math.max(max, word.length), 0);
  return columns.map(column => {
    let chars = longest(column.header ?? column.key);
    if (!column.renderCell) {
      for (const row of data) {
        chars = Math.max(chars, longest(cellWords(row[column.key])));
      }
    }
    return chars === 0 ? 0 : Math.ceil(chars * charWidth + inset);
  });
}

export function columnWidths(
  columns: ReadonlyArray<TableColumn>,
  available: number,
  floors: ColumnFloors,
  floorScale: number = 1,
  wordFloors: ReadonlyArray<number> = [],
): number[] {
  const grown = (floor: number, index: number) =>
    Math.max(
      Math.round(floor * Math.max(1, floorScale)),
      wordFloors[index] ?? 0,
    );
  const widths = new Array<number>(columns.length).fill(0);
  let free = Math.max(0, available);
  const flexible: Array<{index: number; weight: number; floor: number}> = [];
  columns.forEach((column, index) => {
    const width = column.width;
    if (width?.kind === 'pixel') {
      // A fixed width stays as given, or grows with the text size up to `maxTextScale` (AstryxKit's name column).
      const grownPixel =
        width.maxTextScale !== undefined
          ? Math.round(
              width.width *
                Math.min(Math.max(1, floorScale), width.maxTextScale),
            )
          : width.width;
      widths[index] = grownPixel;
      free -= grownPixel;
    } else if (width?.kind === 'proportional') {
      flexible.push({
        index,
        weight: Math.max(0, width.weight),
        floor: grown(width.minWidth ?? floors.proportional, index),
      });
    } else {
      flexible.push({index, weight: 1, floor: grown(floors.omitted, index)});
    }
  });
  free = Math.max(0, free);
  let active = flexible;
  for (;;) {
    const weights = active.reduce((sum, column) => sum + column.weight, 0);
    const below = active.filter(
      column =>
        (weights > 0 ? (free * column.weight) / weights : 0) < column.floor,
    );
    if (below.length === 0) {
      for (const column of active) {
        widths[column.index] =
          weights > 0 ? (free * column.weight) / weights : 0;
      }
      break;
    }
    for (const column of below) {
      widths[column.index] = column.floor;
      free = Math.max(0, free - column.floor);
    }
    active = active.filter(column => !below.includes(column));
    if (active.length === 0) {
      break;
    }
  }
  return widths;
}

/** The words a default-rendered cell shows for a value. */
export function cellWords(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  return '';
}
