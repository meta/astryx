// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableColumnFloors.ts
 * @input The header and cell strings of one doc table column.
 * @output The column's width floor in px: an estimate of its widest
 *   unbreakable run, and never below Table's default floor.
 * @position TableBlock.tsx sets this floor as the column's `minWidth`.
 *
 * A doc table uses Table's fixed layout, so a column does not grow to fit
 * its content. A run that is wider than its column breaks inside a word, or
 * overflows when it is table-cell code that stays on one line.
 */

import {DEFAULT_MIN_COLUMN_WIDTH} from '@astryxdesign/core/Table';
import {breakPieces, isSpace} from './codeBreaks';
import {tokenizeInline} from './inlineTokens';

/** A 14px monospace face advances about 8.4px per character. */
const CODE_CHAR_PX = 8.5;
const CODE_CHIP_PADDING_PX = 8;
/** A swatch tag: a 28px swatch, an 8px gap, and a value of nine characters. */
const SWATCH_TAG_PX = 28 + 8 + 9 * CODE_CHAR_PX;
const CELL_PADDING_PX = 32;

/**
 * Measured 17px Figtree advances: about 8.1px for an average lowercase
 * letter, 9.7px for a digit, 11.1px for a capital, and up to 16px for "m",
 * "w", "M", and "W". Each estimate keeps a margin.
 */
function textCharPx(char: string): number {
  if (/[mwMW]/.test(char)) {
    return 16;
  }
  if (/[A-Z]/.test(char)) {
    return 12;
  }
  if (/[0-9]/.test(char)) {
    return 10;
  }
  return 9.5;
}

/**
 * The widest unbreakable run in a cell, in px. Text that touches a code
 * span with no space, such as the parentheses in "(`token`)", is part of
 * the same run.
 */
function widestRun(cell: string, isMarkup: boolean): number {
  let widest = 0;
  let run = 0;
  // Each code span with a piece in the run adds its chip padding once.
  let chips = 0;
  let chipInRun = false;
  const endRun = () => {
    widest = Math.max(widest, run + chips * CODE_CHIP_PADDING_PX);
    run = 0;
    chips = 0;
    chipInRun = false;
  };
  const add = (text: string, isCode: boolean) => {
    chipInRun = false;
    for (const piece of breakPieces(text)) {
      if (isSpace(piece)) {
        endRun();
        continue;
      }
      if (isCode && !chipInRun) {
        chips += 1;
        chipInRun = true;
      }
      for (const char of piece) {
        run += isCode ? CODE_CHAR_PX : textCharPx(char);
      }
      if (piece.endsWith('-')) {
        endRun();
      }
    }
  };
  if (!isMarkup) {
    add(cell, false);
    endRun();
    return widest;
  }
  for (const token of tokenizeInline(cell)) {
    if (token.type === 'code') {
      add(token.value, true);
    } else if (token.type === 'link') {
      add(token.label, token.isCodeLabel);
    } else if (token.type === 'text') {
      add(token.value, false);
    } else {
      endRun();
      widest = Math.max(widest, SWATCH_TAG_PX);
    }
  }
  endRun();
  return widest;
}

/**
 * `header` is plain text unless it holds a swatch tag, as TableBlock renders
 * it.
 */
export function tableColumnFloor(
  header: string,
  cells: readonly string[],
): number {
  const widest = Math.max(
    widestRun(header, header.includes('{@')),
    ...cells.map(cell => widestRun(cell, true)),
  );
  return Math.max(
    DEFAULT_MIN_COLUMN_WIDTH,
    Math.ceil(widest) + CELL_PADDING_PX,
  );
}
