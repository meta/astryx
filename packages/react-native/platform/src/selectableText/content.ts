// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The selectable text document (wire version 1): the typed blocks the wrapper takes, the JSON the native view reads
 * (`content` of AstryxSelectableText), and the offset ↔ block mapping. Pure functions, no React
 * Native imports, so the engine's tests and the library can share them.
 *
 * The view's text is the blocks' texts joined by "\n"; a block's text is its runs' texts concatenated. Offsets are
 * UTF-16 code units of that text (JavaScript string indices; NSString and Java String indices on the platforms).
 */

/** What a block is, for accessibility (a heading is a header) and the platform's paragraph handling. */
export type SelectableTextBlockRole =
  'paragraph' | 'heading' | 'listItem' | 'quote' | 'code';

/** One styled run. Sizes in dp before font scaling; colours as React Native colour strings or processColor numbers. */
export interface SelectableTextRun {
  readonly text: string;
  readonly fontFamily?: string;
  readonly fontSize?: number;
  /** React Native's weights ('normal', 'bold', '100'…'900'). */
  readonly fontWeight?: string;
  readonly fontStyle?: 'normal' | 'italic';
  readonly color?: string | number;
  readonly backgroundColor?: string | number;
  readonly textDecorationLine?:
    'none' | 'underline' | 'line-through' | 'underline line-through';
  readonly letterSpacing?: number;
  /** A link: reported through `onLinkPress`, never opened by the platform. */
  readonly href?: string;
  /** A list marker ("•", "3."): part of the text; later lines of the block hang under the text after it. */
  readonly isMarker?: boolean;
}

export interface SelectableTextBlock {
  readonly role?: SelectableTextBlockRole;
  /** Heading level (1–6) or list depth (0…). */
  readonly level?: number;
  readonly runs: readonly SelectableTextRun[];
  /** Line height (dp before font scaling); unset: the font's own. */
  readonly lineHeight?: number;
  /** Space after the block (dp before font scaling); the last block's is ignored. */
  readonly spacingAfter?: number;
  /** Inset of every line from the leading edge (dp). */
  readonly indent?: number;
  readonly textAlign?: 'auto' | 'left' | 'center' | 'right';
  /** iOS-only: the Dynamic Type ramp the block's sizes grow with (React Native's `dynamicTypeRamp` names); default body. Android scales every block by the system font scale. @platform ios */
  readonly dynamicTypeRamp?: string;
  /** What a screen reader reads for the block; default its text. */
  readonly accessibilityLabel?: string;
}

/** The JSON shape (`content`): numbers only for colours, every optional field omitted when unset. */
export interface SelectableTextContent {
  readonly version: 1;
  readonly blocks: readonly SelectableTextBlock[];
}

/** A block's part of a selection: its index and the selected range inside the block's own text. */
export interface SelectedBlockRange {
  readonly index: number;
  readonly start: number;
  readonly end: number;
}

export interface SelectableTextSelection {
  /** Offsets into the view's text; equal when nothing is selected. */
  readonly start: number;
  readonly end: number;
  /** The blocks the selection touches, in order (empty when nothing is selected). */
  readonly blocks: readonly SelectedBlockRange[];
  /** The selected text as a copy gives it (blocks separated by "\n"). */
  readonly text: string;
}

export const BLOCK_SEPARATOR = '\n';

export function blockText(block: SelectableTextBlock): string {
  let text = '';
  for (const run of block.runs) {
    text += run.text;
  }
  return text;
}

/** The view's whole text. */
export function documentText(blocks: readonly SelectableTextBlock[]): string {
  return blocks.map(blockText).join(BLOCK_SEPARATOR);
}

/** Each block's [start, end) in the view's text (the separator belongs to no block). */
export function blockRanges(
  blocks: readonly SelectableTextBlock[],
): Array<{start: number; end: number}> {
  const ranges: Array<{start: number; end: number}> = [];
  let offset = 0;
  for (const block of blocks) {
    const length = blockText(block).length;
    ranges.push({start: offset, end: offset + length});
    offset += length + BLOCK_SEPARATOR.length;
  }
  return ranges;
}

/** The block an offset falls in (a separator counts for the block before it); -1 for an empty document. */
export function blockAt(
  blocks: readonly SelectableTextBlock[],
  offset: number,
): number {
  const ranges = blockRanges(blocks);
  for (let index = 0; index < ranges.length; index++) {
    if (offset <= (ranges[index] as {end: number}).end) {
      return index;
    }
  }
  return ranges.length - 1;
}

/** Clamps a native selection to the text and orders it. */
export function clampSelection(
  blocks: readonly SelectableTextBlock[],
  start: number,
  end: number,
): {start: number; end: number} {
  const length = documentText(blocks).length;
  const clamp = (value: number) =>
    Number.isFinite(value)
      ? Math.max(0, Math.min(length, Math.trunc(value)))
      : 0;
  const a = clamp(start);
  const b = clamp(end);
  return a <= b ? {start: a, end: b} : {start: b, end: a};
}

/** The selection a native [start, end) means: the blocks it touches and the text a copy gives. */
export function describeSelection(
  blocks: readonly SelectableTextBlock[],
  start: number,
  end: number,
): SelectableTextSelection {
  const range = clampSelection(blocks, start, end);
  if (range.start === range.end) {
    return {start: range.start, end: range.end, blocks: [], text: ''};
  }
  const touched: SelectedBlockRange[] = [];
  blockRanges(blocks).forEach((block, index) => {
    const from = Math.max(block.start, range.start);
    const to = Math.min(block.end, range.end);
    // A block is touched when the selection covers part of its text (selecting only the separator touches neither).
    if (from < to) {
      touched.push({index, start: from - block.start, end: to - block.start});
    }
  });
  return {
    start: range.start,
    end: range.end,
    blocks: touched,
    text: documentText(blocks).slice(range.start, range.end),
  };
}

/** The view offsets that select whole blocks `first`…`last` (inclusive). */
export function rangeOfBlocks(
  blocks: readonly SelectableTextBlock[],
  first: number,
  last: number = first,
): {start: number; end: number} | null {
  const ranges = blockRanges(blocks);
  const a = ranges[first];
  const b = ranges[last];
  if (a === undefined || b === undefined || first > last) {
    return null;
  }
  return {start: a.start, end: b.end};
}

type ColorInput = string | number | undefined;

/**
 * The wire JSON for `content`. `toColor` turns a React Native colour into a number (processColor on a device; the
 * engine's own parser in a simulation engine); a colour it cannot read is dropped (the platform's default applies).
 */
export function serializeContent(
  blocks: readonly SelectableTextBlock[],
  toColor: (value: string | number) => number | null,
): string {
  const color = (value: ColorInput): number | undefined => {
    if (value === undefined) {
      return undefined;
    }
    const out = toColor(value);
    return out === null || !Number.isFinite(out) ? undefined : out;
  };
  const content = {
    version: 1,
    blocks: blocks.map(block => {
      const out: Record<string, unknown> = {
        role: block.role ?? 'paragraph',
        runs: block.runs.map(run => {
          const r: Record<string, unknown> = {text: run.text};
          if (run.fontFamily !== undefined) {
            r.fontFamily = run.fontFamily;
          }
          if (run.fontSize !== undefined) {
            r.fontSize = run.fontSize;
          }
          if (run.fontWeight !== undefined) {
            r.fontWeight = String(run.fontWeight);
          }
          if (run.fontStyle !== undefined) {
            r.fontStyle = run.fontStyle;
          }
          const fg = color(run.color);
          if (fg !== undefined) {
            r.color = fg;
          }
          const bg = color(run.backgroundColor);
          if (bg !== undefined) {
            r.backgroundColor = bg;
          }
          if (
            run.textDecorationLine !== undefined &&
            run.textDecorationLine !== 'none'
          ) {
            r.textDecorationLine = run.textDecorationLine;
          }
          if (run.letterSpacing !== undefined) {
            r.letterSpacing = run.letterSpacing;
          }
          if (run.href !== undefined && run.href !== '') {
            r.href = run.href;
          }
          if (run.isMarker === true) {
            r.isMarker = true;
          }
          return r;
        }),
      };
      if (block.level !== undefined) {
        out.level = block.level;
      }
      if (block.lineHeight !== undefined) {
        out.lineHeight = block.lineHeight;
      }
      if (block.spacingAfter !== undefined) {
        out.spacingAfter = block.spacingAfter;
      }
      if (block.indent !== undefined) {
        out.indent = block.indent;
      }
      if (block.textAlign !== undefined && block.textAlign !== 'auto') {
        out.textAlign = block.textAlign;
      }
      if (block.dynamicTypeRamp !== undefined) {
        out.dynamicTypeRamp = block.dynamicTypeRamp;
      }
      if (block.accessibilityLabel !== undefined) {
        out.accessibilityLabel = block.accessibilityLabel;
      }
      return out;
    }),
  };
  return JSON.stringify(content);
}
