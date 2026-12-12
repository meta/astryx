// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableModes.ts
 * @input The headers and rows of a doc table, as authored.
 * @output The table's light and dark value columns, found from its swatch
 *   tags, or null.
 * @position TableBlock.tsx sizes the columns it finds (tableModePlugin.tsx).
 *   Free of React and StyleX, so the docsite suite tests it in plain node.
 */

import {tokenizeInline} from './inlineTokens';

export interface TableModes {
  /** The index of the column of light values. */
  light: number;
  /** The index of the column of dark values. */
  dark: number;
}

/**
 * A column is a mode column when it holds a swatch tag and every tag in it
 * names one mode. A table has mode columns when exactly one column holds
 * light tags only and exactly one holds dark tags only. A cell with no tag,
 * such as `Matches series` or `—`, does not stop its column.
 */
export function findTableModes(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): TableModes | null {
  const cellTokens = rows.map(row =>
    headers.map((_, column) => tokenizeInline(row[column] ?? '')),
  );
  const columnMode = headers.map((_, column) => {
    const modes = new Set<string>();
    for (const row of cellTokens) {
      for (const token of row[column]) {
        if (token.type === 'swatch') {
          modes.add(token.mode);
        }
      }
    }
    return modes.size === 1 ? [...modes][0] : null;
  });
  const light = columnMode.flatMap((mode, i) => (mode === 'light' ? [i] : []));
  const dark = columnMode.flatMap((mode, i) => (mode === 'dark' ? [i] : []));
  if (light.length !== 1 || dark.length !== 1) {
    return null;
  }
  return {light: light[0], dark: dark[0]};
}
