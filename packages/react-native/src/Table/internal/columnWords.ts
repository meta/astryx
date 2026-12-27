// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/columnWords.ts
 * @input A column name (or none) and a cell's words
 * @output The cell's words as read in a row: "Role: Engineer" (strings catalog template), or the words alone without a
 *   column name, or nothing for an empty cell
 * @position Private to the Table group: TableRow (a grouped row) and CellFrame (a cell in a row that is not grouped).
 */
import {formatMessage, type Strings} from '../../i18n/strings';

export function columnWords(
  strings: Strings,
  column: string | undefined,
  words: string,
): string | undefined {
  const value = words.trim();
  if (value === '') {
    return undefined;
  }
  return column !== undefined && column !== ''
    ? formatMessage(strings.cellWithColumn, {column, value})
    : value;
}
