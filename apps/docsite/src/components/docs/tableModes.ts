// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableModes.ts
 * @input The headers and rows of a doc table, as authored.
 * @output The table's light and dark value columns, found from its swatch
 *   tags, or null.
 * @position TableBlock.tsx sizes the columns it finds (tableModePlugin.tsx).
 *   Free of React and StyleX, so the docsite suite tests it in plain node.
 */

import {tokenizeInline, tokenizeLinkLabel} from './inlineTokens';

export interface TableModes {
  /** The index of the column of light values. */
  light: number;
  /** The index of the column of dark values. */
  dark: number;
}

/**
 * The mode of each swatch tag the page draws in `text`, a tag in a link
 * label included. A tag in a code span, or in a link label that is one code
 * span, shows as written and has no mode.
 */
function drawnModes(text: string): string[] {
  return tokenizeInline(text).flatMap(token => {
    if (token.type === 'swatch') {
      return [token.mode];
    }
    if (token.type === 'link' && !token.isCodeLabel) {
      return tokenizeLinkLabel(token.label).flatMap(inner =>
        inner.type === 'swatch' ? [inner.mode] : [],
      );
    }
    return [];
  });
}

/**
 * A column is a mode column when it holds a swatch tag and every tag in it
 * names one mode. A table has mode columns when exactly one column holds
 * light tags only and exactly one holds dark tags only. A cell with no tag,
 * such as `Matches series` or `—`, does not stop its column. A mode column
 * whose header draws a swatch tag stops the pair: a phone hides the full
 * header, and the tag's value with it. A table of only the two mode columns
 * has no other column to take the room, so it keeps its columns.
 */
export function findTableModes(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): TableModes | null {
  const columnMode = headers.map((_, column) => {
    const modes = new Set(rows.flatMap(row => drawnModes(row[column] ?? '')));
    return modes.size === 1 ? [...modes][0] : null;
  });
  const light = columnMode.flatMap((mode, i) => (mode === 'light' ? [i] : []));
  const dark = columnMode.flatMap((mode, i) => (mode === 'dark' ? [i] : []));
  if (light.length !== 1 || dark.length !== 1 || headers.length < 3) {
    return null;
  }
  if (
    drawnModes(headers[light[0]]).length > 0 ||
    drawnModes(headers[dark[0]]).length > 0
  ) {
    return null;
  }
  return {light: light[0], dark: dark[0]};
}
