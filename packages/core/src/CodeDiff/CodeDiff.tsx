// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CodeDiff.tsx
 * @input React, StyleX, theme tokens, CodeBlock's tokenizer, languages and
 *   syntax-theme slots, useScrollableArea, useCollapsible, and Core parts
 * @output Exports CodeDiff, CodeDiffProps, CodeDiffSource, CodeDiffLineRef,
 *   CodeDiffViewMode, CodeDiffChangeIndicator, CodeDiffInlineHighlight
 * @position Core component; read-only file diff for code review surfaces.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/CodeDiff/CodeDiff.doc.mjs
 * - /packages/core/src/CodeDiff/CodeDiff.test.tsx
 * - /apps/storybook/stories/CodeDiff.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/CodeDiff/
 */

'use client';

import {
  Fragment,
  useId,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type UIEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import type {BaseProps} from '../BaseProps';
import {Button} from '../Button/Button';
import {
  builtInLanguageForExtension,
  listedLanguageForFile,
  type CodeLanguage,
} from '../CodeBlock/grammar';
import {ensureHighlightStyles} from '../CodeBlock/highlightStyles';
import {
  tokenizeRows,
  type SyntaxToken,
  type TokenLine,
} from '../CodeBlock/tokenizer';
import {
  useCollapsible,
  type CollapsibleConfig,
} from '../Collapsible/useCollapsible';
import {useScrollableArea} from '../hooks/useScrollableArea';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/CodeDiff/CodeDiff.generated';
import {Icon} from '../Icon/Icon';
import {SyntaxTheme} from '../theme/syntax/SyntaxTheme';
import type {SyntaxThemeDefinition} from '../theme/syntax/defineSyntaxTheme';
import {
  borderVars,
  colorVars,
  durationVars,
  easeVars,
  fontWeightVars,
  radiusVars,
  spacingVars,
  typeScaleVars,
  typographyVars,
} from '../theme/tokens.stylex';
import {Token, type TokenColor} from '../Token/Token';
import {focusOutlineProps} from '../utils/focusOutline.stylex';
import {isRenderable} from '../utils/isRenderable';
import {mergeProps} from '../utils/mergeProps';
import {rtlStyles} from '../utils/rtlStyles';
import {themeProps} from '../utils/themeProps';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';

import {warnOnce} from '../utils/devWarning';

import {diffTexts} from './diffTexts';
import type {DiffFile, DiffFileStatus, DiffLine} from './diffTypes';
import {diffInlineRanges, type InlineRange} from './inlineDiff';
import {readUnifiedDiff} from './readUnifiedDiff';

registerEnglishFallback(english);

/** How hunks are laid out: one column, or old and new side by side. */
export type CodeDiffViewMode = 'unified' | 'split';

/**
 * How a changed line is marked beside its code. `classic` shows `+`/`-`
 * glyphs, `bars` shows a solid bar for added lines and a dashed one for
 * removed lines, and `none` shows neither. Screen readers hear
 * "Added"/"Removed" in every mode.
 */
export type CodeDiffChangeIndicator = 'classic' | 'bars' | 'none';

/**
 * How finely to highlight what changed inside a removed line and the added
 * line that replaced it: by `word`, by `char`acter, or `none`.
 */
export type CodeDiffInlineHighlight = 'word' | 'char' | 'none';

/** Which version of the file a line number belongs to. */
type CodeDiffSide = 'old' | 'new';

/**
 * Identifies one line of a rendered diff for annotations and line-number
 * clicks. Every line has exactly one ref, the same in unified and split view.
 * So `side` + `lineNumber` is a stable anchor, for example for a review
 * comment. An added line is `new`, a removed line is `old`, and a context
 * line is `new`.
 */
export interface CodeDiffLineRef {
  /** `old` is the original file (left in split view), `new` the changed one. */
  side: CodeDiffSide;
  /** 1-based line number on `side`. */
  lineNumber: number;
  /** Whether the line was added, removed, or kept unchanged. */
  kind: 'added' | 'removed' | 'context';
  /** The line's text without its diff glyph. */
  text: string;
}

/**
 * What CodeDiff shows: two versions of one file, which it diffs, or one
 * file's unified diff, which it reads as written. An entry that
 * `splitUnifiedDiff` returns is a patch source as it stands.
 */
export type CodeDiffSource =
  | {
      /** The original text; `null` when the file was added. */
      before: string | null;
      /** The changed text; `null` when the file was deleted. */
      after: string | null;
      /** Path of the file, shown in the header and used to infer the language. */
      path?: string;
      /** Path before the change. One that differs from `path` marks the file renamed. */
      oldPath?: string;
      /**
       * Unchanged lines kept around each change. Changes at most twice
       * this far apart share one hunk.
       * @default 3
       */
      contextLines?: number;
      patch?: never;
    }
  | {
      /**
       * One file's unified diff, with or without its file header: the text
       * `git diff` prints for one file, or a code-review service's patch.
       * For a whole `git diff`, split it with `splitUnifiedDiff` and render
       * one CodeDiff per file.
       */
      patch: string;
      /** Path of the file; wins over the path in the patch header. */
      path?: string;
      /**
       * Path before the change; wins over the patch header. One that
       * differs from `path` marks the file renamed.
       */
      oldPath?: string;
      before?: never;
      after?: never;
      contextLines?: never;
    };

/** Props of CodeDiff: one `source` and the display options. */
export interface CodeDiffProps extends BaseProps<HTMLDivElement> {
  /** Ref forwarded to the root element. */
  ref?: Ref<HTMLDivElement>;
  /**
   * The file to show: `{before, after}` (two versions, diffed) or
   * `{patch}` (one file's unified diff, read as written), each with an
   * optional `path` and `oldPath`. CodeDiff diffs again only when a field's
   * value changes, so a new object with the same values costs nothing.
   */
  source: CodeDiffSource;
  /**
   * `unified` shows one column with removed lines above their replacements.
   * `split` shows the old file on the left and the new file on the right. It
   * pairs each removed line with the added line that replaced it. The hunk
   * area reads left-to-right in every page direction, like a code editor.
   * The file header and annotation content follow the page, and annotation
   * rows scroll with the code.
   * @default 'unified'
   */
  viewMode?: CodeDiffViewMode;
  /**
   * Syntax-highlighting language: a built-in identifier such as `'rust'`, or
   * a language value. A language value is a module imported on its own, such
   * as `graphql` from `@astryxdesign/core/CodeBlock/languages/graphql`, or one
   * made with `createCodeLanguage`. Defaults to one inferred from the file's
   * name or
   * extension among the built-ins and `codeLanguages`; an unmatched file
   * renders as plain text.
   */
  language?: string | CodeLanguage;
  /**
   * Language values the file's name or extension may infer, such as
   * `[graphql, dockerfile]`; a later entry wins. Pass the same list to every
   * CodeDiff on a review page.
   */
  codeLanguages?: ReadonlyArray<CodeLanguage>;
  /**
   * Show the old and new line-number gutters.
   * @default true
   */
  hasLineNumbers?: boolean;
  /**
   * Wrap long lines instead of scrolling them horizontally. Unwrapped, line
   * numbers and change indicators stay pinned while the code scrolls. In
   * split view each side is its own scroller, the split stays fixed at half
   * and half, and the two sides scroll sideways in lockstep. While a split
   * pane's code overflows sideways, its sideways overscroll is contained: no
   * back/forward swipe and no scroll chaining.
   * @default false
   */
  isWrapped?: boolean;
  /**
   * How changed lines are marked beside their code.
   * @default 'classic'
   */
  changeIndicator?: CodeDiffChangeIndicator;
  /**
   * Highlight the changed words (or characters) inside each removed line and
   * the added line that replaced it. A changed run made only of whitespace
   * gets no inline mark. Lines that share nothing but whitespace or less than
   * half of the shorter line (whitespace aside) get no inline highlight.
   * Neither does a pair too long to compare (more than 250,000 token pairs or
   * 10,000 token edits). The row still reads as changed.
   * @default 'word'
   */
  inlineHighlight?: CodeDiffInlineHighlight;
  /**
   * Tint the rows of added and removed lines. Without it only the change
   * indicator, the line numbers, and the inline highlight mark a change.
   * @default true
   */
  hasChangeBackground?: boolean;
  /**
   * Whether the file header is a disclosure that hides and shows the hunks.
   * Needs a file path to name the control.
   *
   * - omitted / `true` — collapsible, starts open
   * - `{defaultIsOpen: false}` — collapsible, starts collapsed
   * - `{isOpen, onOpenChange}` — controlled by the caller
   * - `false` — not collapsible: the hunks always show, and the path is
   *   plain text
   *
   * Takes the shared `CollapsibleConfig`, so the disclosure is configured
   * exactly like `Collapsible`'s and Banner's.
   *
   * @default true
   */
  collapsible?: boolean | CollapsibleConfig;
  /**
   * Content at the end of the file header, e.g. a "Viewed" checkbox or a menu
   * of file actions.
   */
  endContent?: ReactNode;
  /**
   * Render content in a full-width row under a line, e.g. review comments.
   * Return `null` (or `false`) for lines with nothing to show. Called once per line with
   * its {@link CodeDiffLineRef}; in split view the row sits under the
   * line's own side.
   */
  renderLineAnnotation?: (ref: CodeDiffLineRef) => ReactNode;
  /**
   * Makes each line's number a button (e.g. to start a comment on that line).
   * Receives the line's {@link CodeDiffLineRef}. Only the number on the
   * line's anchor side is a button, so an unchanged line's original number
   * stays plain text. Each button is its own Tab stop, like any other set of
   * independent buttons.
   */
  onLineNumberClick?: (
    ref: CodeDiffLineRef,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
  /** Maximum height of the hunk area before it scrolls. */
  maxHeight?: number | string;
  /**
   * Per-instance syntax theme, as on CodeBlock. Without it the nearest
   * `SyntaxTheme` or the theme's syntax colors apply.
   */
  syntaxTheme?: SyntaxThemeDefinition;
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

interface InputOptions {
  before: string | null | undefined;
  after: string | null | undefined;
  patch: string | undefined;
  path: string | undefined;
  oldPath: string | undefined;
  contextLines: number | undefined;
}

/**
 * The internal file model for CodeDiff's input. A patch is read as written,
 * with `path` and `oldPath` over its header; two texts are diffed.
 */
function readInput({
  before,
  after,
  patch,
  path,
  oldPath,
  contextLines,
}: InputOptions): DiffFile {
  if (patch == null) {
    return diffTexts({
      before: before ?? null,
      after: after ?? null,
      path,
      oldPath,
      contextLines,
    });
  }
  const entries = readUnifiedDiff(patch);
  if (entries.length > 1) {
    warnOnce(
      'code-diff:multi-file-patch',
      'CodeDiff',
      '`patch` holds more than one file, so only the first is shown. Split the text with `splitUnifiedDiff` and render one CodeDiff per file.',
    );
  }
  const read = entries[0]?.file ?? {
    oldPath: null,
    newPath: null,
    status: 'modified',
    isBinary: false,
    hunks: [],
  };
  // Paths that only repeat the header, as on a `splitUnifiedDiff` entry,
  // change nothing.
  if (
    (path == null || path === read.newPath) &&
    (oldPath == null || oldPath === read.oldPath)
  ) {
    return read;
  }
  const newPath = read.status === 'deleted' ? null : (path ?? read.newPath);
  // A header rename keeps its old path unless `oldPath` replaces it; any
  // other file's old path follows `path`.
  const headerOldPath =
    read.status === 'renamed' ? read.oldPath : (path ?? read.oldPath);
  const previousPath =
    read.status === 'added' ? null : (oldPath ?? headerOldPath);
  let status: DiffFileStatus = read.status;
  if (status === 'modified' || status === 'renamed') {
    status =
      previousPath != null && newPath != null && previousPath !== newPath
        ? 'renamed'
        : 'modified';
  }
  return {...read, oldPath: previousPath, newPath, status};
}

// ---------------------------------------------------------------------------
// Language inference
// ---------------------------------------------------------------------------

/**
 * The language a file's name or extension infers: a listed value first (a
 * later entry wins), then a built-in, else plain text.
 */
function inferLanguage(
  path: string | null,
  codeLanguages: ReadonlyArray<CodeLanguage> | undefined,
): string | CodeLanguage {
  if (path == null) {
    return 'plaintext';
  }
  const fileName = path.slice(path.lastIndexOf('/') + 1);
  const dot = fileName.lastIndexOf('.');
  const extension = dot > 0 ? fileName.slice(dot + 1).toLowerCase() : null;
  return (
    listedLanguageForFile(codeLanguages, fileName, extension) ??
    (extension == null ? undefined : builtInLanguageForExtension(extension)) ??
    'plaintext'
  );
}

// ---------------------------------------------------------------------------
// Row model
// ---------------------------------------------------------------------------

interface LineCell {
  line: DiffLine;
  ref: CodeDiffLineRef;
  tokens: TokenLine;
  /** Changed character ranges to highlight inside the line. */
  emphasis: ReadonlyArray<InlineRange>;
}

/** The control that folds a replaced block's changed lines. */
interface ReplacedBlockFold {
  hunkIndex: number;
  /** Index of the hunk cell the fold row goes before. */
  at: number;
  /** Removed plus added lines in the block. */
  changedLines: number;
  isExpanded: boolean;
}

interface HunkCells {
  cells: LineCell[];
  fold: ReplacedBlockFold | null;
}

type FoldRow = {type: 'fold'; key: string; fold: ReplacedBlockFold};

type UnifiedRow =
  | {type: 'hunk'; key: string; header: string}
  | {type: 'line'; key: string; cell: LineCell}
  | FoldRow;

type SplitRow =
  | {type: 'hunk'; key: string; header: string}
  | {type: 'pair'; key: string; old: LineCell | null; new: LineCell | null}
  | FoldRow;

function lineRef(line: DiffLine): CodeDiffLineRef | null {
  const isRemoved = line.kind === 'removed';
  const lineNumber = isRemoved ? line.oldLineNumber : line.newLineNumber;
  return lineNumber == null
    ? null
    : {
        side: isRemoved ? 'old' : 'new',
        lineNumber,
        kind: line.kind,
        text: line.content,
      };
}

function refKey(ref: CodeDiffLineRef): string {
  return `${ref.side}:${ref.lineNumber}`;
}

/**
 * The caller's annotation for every line, keyed by its anchor: one
 * `renderLineAnnotation` call per line and render. Only a note that renders
 * is kept, so `hasThread && <Thread />` adds no empty row.
 */
function collectAnnotations(
  file: DiffFile,
  renderLineAnnotation: ((ref: CodeDiffLineRef) => ReactNode) | undefined,
): ReadonlyMap<string, ReactNode> {
  const notes = new Map<string, ReactNode>();
  if (renderLineAnnotation == null) {
    return notes;
  }
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      const ref = lineRef(line);
      if (ref != null) {
        const note = renderLineAnnotation(ref);
        if (isRenderable(note)) {
          notes.set(refKey(ref), note);
        }
      }
    }
  }
  return notes;
}

/**
 * Pair each run of removed lines with the run of added lines after it, line
 * by line, as split view pairs them. Then mark what changed inside each pair.
 */
function addInlineEmphasis(
  cells: LineCell[],
  granularity: 'word' | 'char',
): void {
  let i = 0;
  while (i < cells.length) {
    if (cells[i].line.kind !== 'removed') {
      i++;
      continue;
    }
    const removed: LineCell[] = [];
    const added: LineCell[] = [];
    while (i < cells.length && cells[i].line.kind === 'removed') {
      removed.push(cells[i++]);
    }
    while (i < cells.length && cells[i].line.kind === 'added') {
      added.push(cells[i++]);
    }
    const pairs = Math.min(removed.length, added.length);
    for (let r = 0; r < pairs; r++) {
      const ranges = diffInlineRanges(
        removed[r].line.content,
        added[r].line.content,
        granularity,
      );
      removed[r].emphasis = ranges.old;
      added[r].emphasis = ranges.new;
    }
  }
}

/**
 * Most changed lines a file shows before the reader asks for them. Rows are
 * not virtualized, and each row costs render time. A file with more changed
 * lines starts folded. Lines in replaced blocks do not count, because those
 * blocks fold on their own.
 */
const MAX_UNFOLDED_CHANGED_LINES = 2000;

/**
 * Hunks with an annotation on one of their lines. A fold that would hide such
 * a line starts open, so a review comment is never hidden.
 */
function findAnnotatedHunks(
  file: DiffFile,
  notes: ReadonlyMap<string, ReactNode>,
): Set<number> {
  const hunks = new Set<number>();
  if (notes.size === 0) {
    return hunks;
  }
  file.hunks.forEach((hunk, hunkIndex) => {
    const isAnnotated = hunk.lines.some(line => {
      // A replaced block's fold keeps its context lines in view.
      if (hunk.isReplacedBlock === true && line.kind === 'context') {
        return false;
      }
      const ref = lineRef(line);
      return ref != null && notes.has(refKey(ref));
    });
    if (isAnnotated) {
      hunks.add(hunkIndex);
    }
  });
  return hunks;
}

/**
 * Tokenize a run of hunk lines with its old and new side each as continuous
 * text. Constructs that span lines (block comments, template strings) then
 * keep their paint within the run. Each line gets the tokens of the side it
 * renders from.
 */
function tokenizeRun(
  lines: ReadonlyArray<DiffLine>,
  language: string | CodeLanguage,
): TokenLine[] {
  if (language === 'plaintext') {
    return lines.map(() => []);
  }
  const sideText = (kind: 'added' | 'removed') =>
    lines
      .filter(line => line.kind !== kind)
      .map(line => line.content)
      .join('\n');
  // A hunk can start inside a docstring or template literal, so nothing is
  // carried from row to row: each row paints on its own, as CodeBlock's diff
  // layer does.
  const oldTokens = tokenizeRows(sideText('added'), language);
  const newTokens = tokenizeRows(sideText('removed'), language);
  let oldIndex = 0;
  let newIndex = 0;
  return lines.map(line => {
    if (line.kind === 'removed') {
      return oldTokens[oldIndex++] ?? [];
    }
    if (line.kind === 'added') {
      return newTokens[newIndex++] ?? [];
    }
    oldIndex++;
    return newTokens[newIndex++] ?? [];
  });
}

/**
 * Build each hunk's line cells. A folded replaced block keeps only the
 * context around it, and its changed lines are not tokenized.
 */
function buildCells(
  file: DiffFile,
  language: string | CodeLanguage,
  inlineHighlight: CodeDiffInlineHighlight,
  expandedBlocks: ReadonlySet<number>,
): HunkCells[] {
  return file.hunks.map((hunk, hunkIndex) => {
    const cells: LineCell[] = [];
    const addRun = (lines: ReadonlyArray<DiffLine>) => {
      const tokens = tokenizeRun(lines, language);
      lines.forEach((line, i) => {
        const ref = lineRef(line);
        if (ref != null) {
          cells.push({line, ref, tokens: tokens[i], emphasis: []});
        }
      });
    };

    const changeStart =
      hunk.isReplacedBlock === true
        ? hunk.lines.findIndex(line => line.kind !== 'context')
        : -1;
    if (changeStart === -1) {
      addRun(hunk.lines);
      if (inlineHighlight !== 'none') {
        addInlineEmphasis(cells, inlineHighlight);
      }
      return {cells, fold: null};
    }

    // A replaced block's removed and added lines are not edits of each
    // other, so they get no inline highlight.
    const isExpanded = expandedBlocks.has(hunkIndex);
    const changedLines = hunk.lines.filter(
      line => line.kind !== 'context',
    ).length;
    if (isExpanded) {
      addRun(hunk.lines);
      const at = cells.findIndex(cell => cell.line.kind !== 'context');
      return {
        cells,
        fold: {hunkIndex, at, changedLines, isExpanded},
      };
    }
    // Leading and trailing context are tokenized apart: the hidden lines
    // between them can open or close a comment or a string.
    addRun(hunk.lines.slice(0, changeStart));
    const at = cells.length;
    addRun(hunk.lines.slice(changeStart + changedLines));
    return {cells, fold: {hunkIndex, at, changedLines, isExpanded}};
  });
}

function buildUnifiedRows(file: DiffFile, cells: HunkCells[]): UnifiedRow[] {
  const rows: UnifiedRow[] = [];
  file.hunks.forEach((hunk, h) => {
    rows.push({type: 'hunk', key: `h${h}`, header: hunk.header});
    const {cells: hunkCells, fold} = cells[h];
    hunkCells.forEach((cell, i) => {
      if (fold != null && fold.at === i) {
        rows.push({type: 'fold', key: `h${h}f`, fold});
      }
      rows.push({type: 'line', key: `h${h}l${i}`, cell});
    });
    if (fold != null && fold.at === hunkCells.length) {
      rows.push({type: 'fold', key: `h${h}f`, fold});
    }
  });
  return rows;
}

/**
 * Pair each run of removed lines with the run of added lines that follows it,
 * row by row. Context lines appear on both sides of one row.
 */
function buildSplitRows(file: DiffFile, cells: HunkCells[]): SplitRow[] {
  const rows: SplitRow[] = [];
  file.hunks.forEach((hunk, h) => {
    rows.push({type: 'hunk', key: `h${h}`, header: hunk.header});
    const {cells: hunkCells, fold} = cells[h];
    let i = 0;
    while (i < hunkCells.length) {
      // The fold sits where a run of changes starts or ends, never inside one.
      if (fold != null && fold.at === i) {
        rows.push({type: 'fold', key: `h${h}f`, fold});
      }
      const cell = hunkCells[i];
      if (cell.line.kind === 'context') {
        rows.push({type: 'pair', key: `h${h}l${i}`, old: cell, new: cell});
        i++;
        continue;
      }
      const removed: LineCell[] = [];
      const added: LineCell[] = [];
      while (i < hunkCells.length && hunkCells[i].line.kind === 'removed') {
        removed.push(hunkCells[i++]);
      }
      while (i < hunkCells.length && hunkCells[i].line.kind === 'added') {
        added.push(hunkCells[i++]);
      }
      const count = Math.max(removed.length, added.length);
      for (let r = 0; r < count; r++) {
        rows.push({
          type: 'pair',
          key: `h${h}l${i}r${r}`,
          old: removed[r] ?? null,
          new: added[r] ?? null,
        });
      }
    }
    if (fold != null && fold.at === hunkCells.length) {
      rows.push({type: 'fold', key: `h${h}f`, fold});
    }
  });
  return rows;
}

interface Piece {
  start: number;
  end: number;
  type: string | null;
  isChanged: boolean;
}

/**
 * Cut a line into pieces at every syntax-token and inline-highlight boundary,
 * so each piece carries one token type and one changed/unchanged state.
 */
function buildPieces(
  text: string,
  tokens: SyntaxToken[],
  emphasis: ReadonlyArray<InlineRange>,
): Piece[] {
  const segments: {start: number; end: number; type: string | null}[] = [];
  let cursor = 0;
  for (const token of tokens) {
    const start = Math.max(token.start, cursor);
    const end = Math.min(token.end, text.length);
    if (start > cursor) {
      segments.push({start: cursor, end: start, type: null});
    }
    if (end > start) {
      segments.push({start, end, type: token.type});
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < text.length) {
    segments.push({start: cursor, end: text.length, type: null});
  }

  const cuts = new Set<number>();
  for (const [start, end] of emphasis) {
    cuts.add(start);
    cuts.add(end);
  }
  const isChanged = (offset: number) =>
    emphasis.some(([start, end]) => offset >= start && offset < end);

  const pieces: Piece[] = [];
  for (const segment of segments) {
    let start = segment.start;
    for (let offset = segment.start + 1; offset < segment.end; offset++) {
      if (cuts.has(offset)) {
        pieces.push({
          start,
          end: offset,
          type: segment.type,
          isChanged: isChanged(start),
        });
        start = offset;
      }
    }
    pieces.push({
      start,
      end: segment.end,
      type: segment.type,
      isChanged: isChanged(start),
    });
  }
  return pieces;
}

function renderPiece(text: string, piece: Piece): ReactNode {
  const slice = text.slice(piece.start, piece.end);
  return piece.type == null ? (
    <Fragment key={piece.start}>{slice}</Fragment>
  ) : (
    <span key={piece.start} className={`astryx-token-${piece.type}`}>
      {slice}
    </span>
  );
}

function buildSpans(
  text: string,
  tokens: SyntaxToken[],
  emphasis: ReadonlyArray<InlineRange>,
  changeXstyle: stylex.StyleXStyles,
): ReactNode {
  if (text === '') {
    return '\u200b';
  }
  if (tokens.length === 0 && emphasis.length === 0) {
    return text;
  }
  const pieces = buildPieces(text, tokens, emphasis);
  const parts: ReactNode[] = [];
  let i = 0;
  while (i < pieces.length) {
    if (!pieces[i].isChanged) {
      parts.push(renderPiece(text, pieces[i]));
      i++;
      continue;
    }
    // One highlight per changed range, holding its syntax-token spans.
    const run: ReactNode[] = [];
    const first = pieces[i].start;
    while (i < pieces.length && pieces[i].isChanged) {
      run.push(renderPiece(text, pieces[i]));
      i++;
    }
    parts.push(
      <span key={`c${first}`} {...stylex.props(changeXstyle)}>
        {run}
      </span>,
    );
  }
  return parts;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const TAB_SIZE = 2;

const BAR_WIDTH = `calc(3 * ${borderVars['--border-width']})`;

// Column widths, also used to place pinned cells and size split panes.
const MARKER_WIDTH: Record<CodeDiffChangeIndicator, string> = {
  classic: `calc(1ch + ${spacingVars['--spacing-1']} + ${spacingVars['--spacing-2']})`,
  bars: spacingVars['--spacing-3'],
  // The marker cell's padding, so the pinned cell never covers the code.
  none: `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-2']})`,
};

function gutterWidth(digits: number): string {
  return `calc(${digits}ch + 2 * ${spacingVars['--spacing-2']})`;
}

const styles = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    overflow: 'hidden',
    // The pinned cells' z-index stacks inside the CodeDiff, never against
    // the host page (a sticky page header stays on top).
    isolation: 'isolate',
    borderRadius: radiusVars['--radius-element'],
    borderWidth: borderVars['--border-width'],
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    backgroundColor: 'var(--color-syntax-background)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
    minWidth: 0,
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
    backgroundColor: colorVars['--color-background-surface'],
    color: colorVars['--color-text-primary'],
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  headerDivider: {
    borderBottomWidth: borderVars['--border-width'],
    borderBottomStyle: 'solid',
    borderBottomColor: colorVars['--color-border'],
  },
  toggle: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderStyle: 'none',
    borderRadius: radiusVars['--radius-element'],
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  chevron: {
    display: 'inline-flex',
    flexShrink: 0,
    color: colorVars['--color-icon-secondary'],
  },
  // On the chevron's Icon: the glyph is the element that rotates and the
  // element a theme targets, so one selector reaches both.
  chevronIcon: {
    transitionProperty: 'transform',
    transitionDuration: {
      default: durationVars['--duration-fast'],
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    transitionTimingFunction: easeVars['--ease-standard'],
  },
  chevronExpanded: {
    transform: 'rotate(90deg)',
  },
  path: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontFamily: typographyVars['--font-family-code'],
    fontWeight: fontWeightVars['--font-weight-medium'],
  },
  stats: {
    display: 'inline-flex',
    gap: spacingVars['--spacing-1'],
    flexShrink: 0,
    fontFamily: typographyVars['--font-family-code'],
  },
  statAdded: {
    color: colorVars['--color-text-green'],
  },
  statRemoved: {
    color: colorVars['--color-text-red'],
  },
  endContent: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
    marginInlineStart: 'auto',
    flexShrink: 0,
  },
  // The hunk area reads left-to-right in every page direction, as code
  // editors do. Line numbers stay on the left, and a line wider than the
  // viewer opens at its start. Under RTL a mirrored table would open scrolled
  // to the lines' ends, cutting off every line's start.
  viewport: {
    minWidth: 0,
    direction: 'ltr',
  },
  message: {
    paddingBlock: spacingVars['--spacing-3'],
    paddingInline: spacingVars['--spacing-4'],
    color: 'var(--color-syntax-punctuation)',
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  table: {
    borderCollapse: 'collapse',
    borderSpacing: 0,
    fontFamily: typographyVars['--font-family-code'],
    fontSize: typeScaleVars['--text-code-size'],
    lineHeight: typeScaleVars['--text-code-leading'],
    color: 'var(--color-syntax-variable)',
    tabSize: TAB_SIZE,
  },
  tableScroll: {
    width: 'max-content',
    minWidth: '100%',
  },
  tableWrapped: {
    width: '100%',
    tableLayout: 'fixed',
  },
  gutter: {
    paddingBlock: 0,
    paddingInline: spacingVars['--spacing-2'],
    textAlign: 'end',
    verticalAlign: 'top',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    color: 'var(--color-syntax-punctuation)',
  },
  gutterAdded: {
    color: 'var(--color-syntax-added-marker)',
  },
  gutterRemoved: {
    color: 'var(--color-syntax-removed-marker)',
  },
  gutterButton: {
    display: 'inline',
    // The press band below is positioned against the button.
    position: 'relative',
    padding: 0,
    margin: 0,
    borderWidth: 0,
    borderStyle: 'none',
    borderRadius: radiusVars['--radius-element'],
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    textDecorationLine: {
      default: 'none',
      ':hover:where(:not(:disabled,[aria-disabled="true"]))': {
        '@media (hover: hover)': 'underline',
      },
    },
    // An invisible band gives a narrow line number a press area at least
    // 24px wide. The band keeps the row height, so it takes no presses
    // from other rows.
    '::before': {
      content: '""',
      position: 'absolute',
      insetBlock: 0,
      insetInline: 'min(0px, calc((100% - 24px) / 2))',
    },
  },
  marker: {
    position: 'relative',
    paddingBlock: 0,
    paddingInlineStart: spacingVars['--spacing-1'],
    paddingInlineEnd: spacingVars['--spacing-2'],
    verticalAlign: 'top',
    whiteSpace: 'pre',
    userSelect: 'none',
    color: 'var(--color-syntax-punctuation)',
  },
  // The bar sits at the start of the indicator column, beside the code.
  // Added lines get a solid bar, removed lines a dashed one, so the two read
  // apart without relying on colour. Forced colors drop background colours
  // and gradients, so there the bar paints as a border of the same width.
  bar: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    boxSizing: 'border-box',
    width: BAR_WIDTH,
    borderInlineStartWidth: {
      default: null,
      '@media (forced-colors: active)': BAR_WIDTH,
    },
    borderInlineStartColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
  },
  barAdded: {
    backgroundColor: 'var(--color-syntax-added-marker)',
    borderInlineStartStyle: {
      default: null,
      '@media (forced-colors: active)': 'solid',
    },
  },
  barRemoved: {
    backgroundImage: `repeating-linear-gradient(to bottom, var(--color-syntax-removed-marker) 0 calc(2 * ${borderVars['--border-width']}), transparent calc(2 * ${borderVars['--border-width']}) calc(4 * ${borderVars['--border-width']}))`,
    borderInlineStartStyle: {
      default: null,
      '@media (forced-colors: active)': 'dashed',
    },
  },
  // With no indicator, only the row tint, if any, marks a change on screen.
  // Forced colors drop the tint, so the bar shows there, tinted or not.
  barWhenForced: {
    display: {default: 'none', '@media (forced-colors: active)': 'block'},
  },
  // Line numbers and change indicators stay put while unwrapped code scrolls
  // sideways. They paint the syntax background under their tint so scrolled
  // code does not show through.
  sticky: {
    position: 'sticky',
    zIndex: 1,
    backgroundColor: 'var(--color-syntax-background)',
  },
  markerAdded: {
    color: 'var(--color-syntax-added-marker)',
  },
  markerRemoved: {
    color: 'var(--color-syntax-removed-marker)',
  },
  // Code, hunk headers, paths, and counts read left-to-right in every page
  // direction.
  ltr: {
    direction: 'ltr',
    unicodeBidi: 'isolate',
  },
  code: {
    textAlign: 'start',
    paddingBlock: 0,
    paddingInlineStart: 0,
    paddingInlineEnd: spacingVars['--spacing-4'],
    verticalAlign: 'top',
    whiteSpace: 'pre',
  },
  // Break at spaces first, and inside a token only when a word cannot fit.
  codeWrapped: {
    whiteSpace: 'pre-wrap',
    wordBreak: 'normal',
    overflowWrap: 'anywhere',
    // Text inside reads this value, so its long words wrap the same way.
    '--_astryx-text-overflow-wrap': 'anywhere',
  },
  // Row tints are a background-image layer so a pinned (sticky) cell can lay
  // them over an opaque syntax background.
  added: {
    backgroundImage:
      'linear-gradient(var(--color-syntax-added), var(--color-syntax-added))',
  },
  removed: {
    backgroundImage:
      'linear-gradient(var(--color-syntax-removed), var(--color-syntax-removed))',
  },
  // The changed words of a paired line: two more layers of the row tint. So
  // a syntax theme's tint styles both, and the words stand out with or
  // without the row tint under them.
  change: {
    borderRadius: radiusVars['--radius-inner'],
    boxDecorationBreak: 'clone',
  },
  changeAdded: {
    backgroundColor: 'var(--color-syntax-added)',
    backgroundImage:
      'linear-gradient(var(--color-syntax-added), var(--color-syntax-added))',
  },
  changeRemoved: {
    backgroundColor: 'var(--color-syntax-removed)',
    backgroundImage:
      'linear-gradient(var(--color-syntax-removed), var(--color-syntax-removed))',
  },
  // The empty half of a split row whose other side has no counterpart.
  filler: {
    backgroundColor: 'var(--color-syntax-diff-header)',
  },
  hunk: {
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-3'],
    textAlign: 'start',
    backgroundColor: 'var(--color-syntax-diff-header)',
    color: 'var(--color-syntax-punctuation)',
    whiteSpace: 'pre',
    borderBlockWidth: borderVars['--border-width'],
    borderBlockStyle: 'solid',
    borderBlockColor: colorVars['--color-border'],
  },
  fold: {
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
    textAlign: 'start',
    backgroundColor: 'var(--color-syntax-diff-header)',
    color: 'var(--color-syntax-punctuation)',
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    borderBlockWidth: borderVars['--border-width'],
    borderBlockStyle: 'solid',
    borderBlockColor: colorVars['--color-border'],
  },
  foldContent: {
    display: 'inline-flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacingVars['--spacing-3'],
  },
  // Unwrapped, the header text stays at the visible start while the code
  // scrolls.
  hunkTextSticky: {
    position: 'sticky',
    insetInlineStart: spacingVars['--spacing-3'],
  },
  // Split view: two panes in one grid. Each pane spans every row track and
  // shares them through `subgrid`. So a row is as tall as its taller side
  // (wrapped code, an annotation), while each pane scrolls sideways alone.
  split: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
  },
  pane: {
    display: 'grid',
    gridRow: '1 / -1',
    gridTemplateRows: 'subgrid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    minWidth: 0,
  },
  paneOld: {
    gridColumn: 1,
    borderInlineEndWidth: borderVars['--border-width'],
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: colorVars['--color-border'],
  },
  paneNew: {
    gridColumn: 2,
  },
  paneTable: {
    display: 'grid',
    gridRow: '1 / -1',
    gridTemplateRows: 'subgrid',
  },
  paneTableScroll: {
    width: 'max-content',
    minWidth: '100%',
  },
  paneTableWrapped: {
    width: '100%',
  },
  paneRow: {
    display: 'grid',
    gridColumn: '1 / -1',
    gridTemplateColumns: 'subgrid',
  },
  paneSpan: {
    gridColumn: '1 / -1',
  },
  invisible: {
    visibility: 'hidden',
  },
  // Unwrapped split view: a zero-height, invisible row in both panes holding
  // the widest line of either side. Both code columns, and so both scroll
  // widths, then match, and the panes can scroll in lockstep.
  sizer: {
    gridColumn: '-2 / -1',
    height: 0,
    visibility: 'hidden',
    pointerEvents: 'none',
  },
  // Column headers exist for assistive technology only: their text is
  // visually hidden, so the header row takes no height.
  columnHeader: {
    padding: 0,
    borderWidth: 0,
  },

  // Annotation cells stay left-to-right like the rest of the hunk area, so
  // they start at its visible left edge and the split divider stays put.
  annotation: {
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
    verticalAlign: 'top',
    whiteSpace: 'normal',
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    color: colorVars['--color-text-primary'],
    backgroundColor: colorVars['--color-background-surface'],
    borderBlockWidth: borderVars['--border-width'],
    borderBlockStyle: 'solid',
    borderBlockColor: colorVars['--color-border'],
  },
});

// The caller's content (review comments) reads in the page's direction. Its
// row stays in the left-to-right hunk area and scrolls with the code, as in a
// code editor. Inline-size containment keeps the content out of the table's
// max-content width. So a long comment wraps within the width the code sets
// instead of widening the table, and long unbroken words wrap too.
const annotationStyles = stylex.create({
  content: {
    direction: {default: null, ':is([dir="rtl"] *)': 'rtl'},
    overflowWrap: 'anywhere',
    // Text inside reads this value, so its long words wrap the same way.
    '--_astryx-text-overflow-wrap': 'anywhere',
    contain: 'inline-size',
  },
});

const dynamicStyles = stylex.create({
  columnWidth: (width: string) => ({
    width,
  }),
  stickyAt: (offset: string) => ({
    insetInlineStart: offset,
  }),
  maxHeight: (maxHeight: string) => ({
    maxHeight,
  }),
  splitRows: (count: number) => ({
    gridTemplateRows: `repeat(${count}, auto)`,
  }),
  paneColumns: (columns: string) => ({
    gridTemplateColumns: columns,
  }),
});

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

// File status is a category of change, not an alert, so it is a coloured
// Token rather than a status Badge.
const STATUS_COLORS: Partial<Record<DiffFileStatus, TokenColor>> = {
  added: 'green',
  deleted: 'red',
  renamed: 'blue',
};

type CellTag = 'td' | 'div';

interface CodeDiffPaneProps {
  side: CodeDiffSide;
  label: string;
  /** The pane's `grid-template-columns`. */
  columns: string;
  isWrapped: boolean;
  viewportRef?: Ref<HTMLDivElement>;
  onScroll?: (event: UIEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

/**
 * One side of split view: a sideways scroller (keyboard-reachable once it
 * overflows) around that side's ARIA table.
 */
function CodeDiffPane({
  side,
  label,
  columns,
  isWrapped,
  viewportRef,
  onScroll,
  children,
}: CodeDiffPaneProps) {
  // Contained sideways overscroll: no back/forward swipe and no scroll
  // chaining while a reader scrolls a pane's code.
  const {getViewportProps, getContentProps} = useScrollableArea({
    axis: 'inline',
    keyboardAccess: {owner: 'viewport', role: 'group', label},
    overscroll: 'contain',
  });
  return (
    <div
      {...getViewportProps<HTMLDivElement>({
        ...stylex.props(
          styles.pane,
          side === 'old' ? styles.paneOld : styles.paneNew,
        ),
        ref: viewportRef,
        onScroll,
      })}>
      <div
        role="table"
        {...getContentProps<HTMLDivElement>(
          stylex.props(
            styles.table,
            styles.paneTable,
            isWrapped ? styles.paneTableWrapped : styles.paneTableScroll,
            dynamicStyles.paneColumns(columns),
          ),
        )}>
        {children}
      </div>
    </div>
  );
}

/**
 * The line of `lines` likely to render widest, by its length with tabs
 * expanded and wide (East Asian, emoji) characters counted twice.
 */
function widestLine(lines: Iterable<string>): string {
  let widest = '';
  let widestWidth = -1;
  for (const line of lines) {
    let width = 0;
    for (const char of line) {
      const code = char.codePointAt(0) ?? 0;
      width += char === '\t' ? TAB_SIZE : code >= 0x1100 ? 2 : 1;
    }
    if (width > widestWidth) {
      widest = line;
      widestWidth = width;
    }
  }
  return widest;
}

/**
 * Read-only, syntax-highlighted diff of one file, in unified or split view,
 * for code review surfaces. Supports review-comment annotation rows under any
 * line and actionable line numbers.
 *
 * @example
 * ```
 * <CodeDiff source={{before, after, path: 'src/app.ts'}} viewMode="split" />
 * <CodeDiff source={{patch}} />
 * ```
 */
export function CodeDiff({
  ref,
  source,
  viewMode = 'unified',
  language: languageProp,
  codeLanguages,
  hasLineNumbers = true,
  isWrapped = false,
  changeIndicator = 'classic',
  inlineHighlight = 'word',
  hasChangeBackground = true,
  collapsible = true,
  endContent,
  renderLineAnnotation,
  onLineNumberClick,
  maxHeight,
  syntaxTheme,
  xstyle,
  className,
  style,
  ...props
}: CodeDiffProps) {
  const t = useComponentTranslator();
  const bodyId = useId();

  // Syncs the document's shared syntax-token stylesheet. The rules go in one
  // time, before layout reads.
  useInsertionEffect(() => {
    ensureHighlightStyles();
  }, []);

  // Memoize on the source's field values, not the object. A new object
  // with the same values does not diff again.
  const {
    before,
    after,
    patch,
    path: sourcePath,
    oldPath: sourceOldPath,
    contextLines,
  } = source;
  const file = useMemo(
    () =>
      readInput({
        before,
        after,
        patch,
        path: sourcePath,
        oldPath: sourceOldPath,
        contextLines,
      }),
    [before, after, patch, sourcePath, sourceOldPath, contextLines],
  );
  // The source's `path` wins. A deleted file's model keeps only its old path.
  const path = sourcePath ?? file.newPath ?? file.oldPath;
  const language = languageProp ?? inferLanguage(path, codeLanguages);
  const displayPath =
    file.status === 'renamed' && file.oldPath != null && file.newPath != null
      ? t('@astryx.codeDiff.renamedPath', {
          oldPath: file.oldPath,
          newPath: file.newPath,
        })
      : path;

  const {
    isEnabled: isCollapsible,
    isOpen,
    toggle: toggleOpen,
  } = useCollapsible({isCollapsible: collapsible});
  const canCollapse = isCollapsible && displayPath != null;
  const isCollapsed = canCollapse && !isOpen;

  let unfoldedChangedLines = 0;
  let hasReplacedBlock = false;
  for (const hunk of file.hunks) {
    if (hunk.isReplacedBlock === true) {
      hasReplacedBlock = true;
      continue;
    }
    for (const line of hunk.lines) {
      if (line.kind !== 'context') {
        unfoldedChangedLines++;
      }
    }
  }
  const isLargeFile = unfoldedChangedLines > MAX_UNFOLDED_CHANGED_LINES;
  const notes = collectAnnotations(file, renderLineAnnotation);
  const annotatedHunks =
    isLargeFile || hasReplacedBlock ? findAnnotatedHunks(file, notes) : null;

  // A large file and a replaced block start folded unless a line they would
  // hide is annotated. The reader's toggles are kept per file; a new file
  // starts over.
  const [fileToggle, setFileToggle] = useState<{
    file: DiffFile;
    isExpanded: boolean;
  } | null>(null);
  const isFileFolded =
    isLargeFile &&
    !(fileToggle?.file === file
      ? fileToggle.isExpanded
      : (annotatedHunks?.size ?? 0) > 0);
  const toggleFile = () => {
    setFileToggle({file, isExpanded: isFileFolded});
  };

  const [blockToggles, setBlockToggles] = useState<{
    file: DiffFile;
    isExpanded: ReadonlyMap<number, boolean>;
  } | null>(null);
  const toggles = blockToggles?.file === file ? blockToggles.isExpanded : null;
  const isBlockExpanded = (hunkIndex: number) =>
    toggles?.get(hunkIndex) ?? annotatedHunks?.has(hunkIndex) ?? false;
  const toggleBlock = (hunkIndex: number) => {
    const next = new Map(toggles);
    next.set(hunkIndex, !isBlockExpanded(hunkIndex));
    setBlockToggles({file, isExpanded: next});
  };
  // A key of the open blocks keeps the set stable across renders, so the
  // cells are built again only when a block opens or closes.
  const expandedKey = file.hunks
    .flatMap((hunk, hunkIndex) =>
      hunk.isReplacedBlock === true && isBlockExpanded(hunkIndex)
        ? [hunkIndex]
        : [],
    )
    .join(',');
  const expandedBlocks = useMemo(
    () => new Set(expandedKey === '' ? [] : expandedKey.split(',').map(Number)),
    [expandedKey],
  );

  // A folded file builds no cells, so its lines are not tokenized.
  const cells = useMemo(
    () =>
      isFileFolded
        ? []
        : buildCells(file, language, inlineHighlight, expandedBlocks),
    [isFileFolded, file, language, inlineHighlight, expandedBlocks],
  );
  const unifiedRows = useMemo(
    () =>
      viewMode === 'unified' && !isFileFolded
        ? buildUnifiedRows(file, cells)
        : [],
    [viewMode, isFileFolded, file, cells],
  );
  const splitRows = useMemo(
    () =>
      viewMode === 'split' && !isFileFolded ? buildSplitRows(file, cells) : [],
    [viewMode, isFileFolded, file, cells],
  );

  let addedCount = 0;
  let removedCount = 0;
  let maxLineNumber = 1;
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.kind === 'added') {
        addedCount++;
      } else if (line.kind === 'removed') {
        removedCount++;
      }
      maxLineNumber = Math.max(
        maxLineNumber,
        line.oldLineNumber ?? 0,
        line.newLineNumber ?? 0,
      );
    }
  }
  const digits = String(maxLineNumber).length;

  // Split view's panes scroll sideways on their own, so the shared viewport
  // only scrolls vertically there.
  const {getViewportProps, getContentProps} = useScrollableArea({
    axis: viewMode === 'split' ? 'block' : 'both',
    keyboardAccess: {
      owner: 'viewport',
      role: 'group',
      label: displayPath ?? t('@astryx.codeDiff.label'),
    },
  });

  // --- cells ---------------------------------------------------------------

  // Unwrapped, the line numbers and the change indicator are pinned at the
  // start of their scroller; these are their offsets from its edge.
  const isPinned = !isWrapped;
  const gutter = gutterWidth(digits);
  const markerWidth = MARKER_WIDTH[changeIndicator];
  const pinAt = (offset: string | null) =>
    isPinned &&
    offset != null && [styles.sticky, dynamicStyles.stickyAt(offset)];

  const tint = (kind: DiffLine['kind'] | undefined) =>
    hasChangeBackground &&
    (kind === 'added' ? styles.added : kind === 'removed' && styles.removed);

  const cellRole = (tag: CellTag) => (tag === 'div' ? {role: 'cell'} : {});

  const renderGutter = (
    tag: CellTag,
    cell: LineCell | null,
    side: CodeDiffSide,
    key: string,
    pinOffset: string,
  ) => {
    if (!hasLineNumbers) {
      return null;
    }
    const Cell = tag;
    const number =
      cell == null
        ? null
        : side === 'old'
          ? cell.line.oldLineNumber
          : cell.line.newLineNumber;
    const kind = cell?.line.kind;
    // Only the gutter of the line's own anchor side is a button. A context
    // line anchors to its new number, so its old number stays plain text. A
    // second button there would name a line it does not report.
    const actionRef =
      number != null && cell != null && cell.ref.side === side
        ? cell.ref
        : null;
    return (
      <Cell
        key={key}
        {...cellRole(tag)}
        {...stylex.props(
          styles.gutter,
          pinAt(pinOffset),
          tint(kind),
          kind === 'added' && styles.gutterAdded,
          kind === 'removed' && styles.gutterRemoved,
          cell == null && styles.filler,
        )}>
        {actionRef != null && onLineNumberClick != null ? (
          <button
            type="button"
            aria-label={t('@astryx.codeDiff.lineNumberButton', {
              side,
              line: number,
            })}
            onClick={event => onLineNumberClick(actionRef, event)}
            {...focusOutlineProps.focusVisible(styles.gutterButton)}>
            {number}
          </button>
        ) : (
          number
        )}
      </Cell>
    );
  };

  const renderMarker = (
    tag: CellTag,
    cell: LineCell | null,
    key: string,
    pinOffset: string,
  ) => {
    const Cell = tag;
    const kind = cell?.line.kind;
    const isChange = kind === 'added' || kind === 'removed';
    return (
      <Cell
        key={key}
        {...cellRole(tag)}
        {...stylex.props(
          styles.marker,
          pinAt(pinOffset),
          tint(kind),
          kind === 'added' && styles.markerAdded,
          kind === 'removed' && styles.markerRemoved,
          cell == null && styles.filler,
        )}>
        {isChange && changeIndicator === 'classic' && (
          <span aria-hidden="true">{kind === 'added' ? '+' : '-'}</span>
        )}
        {isChange && changeIndicator === 'bars' && (
          <span
            aria-hidden="true"
            {...stylex.props(
              styles.bar,
              kind === 'added' ? styles.barAdded : styles.barRemoved,
            )}
          />
        )}
        {/* With no glyph or bar, forced colours still draw the bar, so a
            change never reads through colour alone. */}
        {isChange && changeIndicator === 'none' && (
          <span
            aria-hidden="true"
            {...stylex.props(
              styles.bar,
              kind === 'added' ? styles.barAdded : styles.barRemoved,
              styles.barWhenForced,
            )}
          />
        )}
        {isChange && (
          <VisuallyHidden>
            {kind === 'added'
              ? t('@astryx.codeDiff.added')
              : t('@astryx.codeDiff.removed')}
          </VisuallyHidden>
        )}
      </Cell>
    );
  };

  const renderCode = (tag: CellTag, cell: LineCell | null, key: string) => {
    const Cell = tag;
    const kind = cell?.line.kind;
    return (
      <Cell
        key={key}
        {...cellRole(tag)}
        {...stylex.props(
          styles.code,
          styles.ltr,
          isWrapped && styles.codeWrapped,
          tint(kind),
          cell == null && styles.filler,
        )}>
        {cell != null &&
          buildSpans(cell.line.content, cell.tokens, cell.emphasis, [
            styles.change,
            kind === 'added' ? styles.changeAdded : styles.changeRemoved,
          ])}
      </Cell>
    );
  };

  const renderFoldControl = (
    changedLines: number,
    isExpanded: boolean,
    onToggle: () => void,
    isSticky: boolean,
  ) => (
    <span
      {...stylex.props(styles.foldContent, isSticky && styles.hunkTextSticky)}>
      <span>{t('@astryx.codeDiff.largeChange', {count: changedLines})}</span>
      <Button
        size="sm"
        variant="secondary"
        label={
          isExpanded
            ? t('@astryx.codeDiff.hideFullDiff')
            : t('@astryx.codeDiff.showFullDiff')
        }
        aria-expanded={isExpanded}
        onClick={onToggle}
      />
    </span>
  );

  const renderFold = (fold: ReplacedBlockFold) =>
    renderFoldControl(
      fold.changedLines,
      fold.isExpanded,
      () => toggleBlock(fold.hunkIndex),
      isPinned,
    );

  const renderHunkText = (header: string) => (
    <span {...stylex.props(styles.ltr, isPinned && styles.hunkTextSticky)}>
      {header}
    </span>
  );

  const annotationFor = (cell: LineCell | null): ReactNode =>
    cell == null ? null : (notes.get(refKey(cell.ref)) ?? null);

  // Name every column, so a screen reader moving across a row hears which
  // number is which. In split view it also hears which side's code it is in.
  const columnHeader = (tag: 'th' | 'div', key: string, label: string) => {
    const Header = tag;
    return (
      <Header
        key={key}
        {...(tag === 'th' ? {scope: 'col'} : {role: 'columnheader'})}
        {...stylex.props(styles.columnHeader)}>
        <VisuallyHidden>{label}</VisuallyHidden>
      </Header>
    );
  };

  // --- unified table -------------------------------------------------------

  const renderUnified = () => {
    const columns = (hasLineNumbers ? 2 : 0) + 2;
    const markerPin = hasLineNumbers ? `calc(2 * ${gutter})` : '0px';
    return (
      <table
        {...stylex.props(
          styles.table,
          isWrapped ? styles.tableWrapped : styles.tableScroll,
        )}>
        <colgroup>
          {hasLineNumbers && (
            <col {...stylex.props(dynamicStyles.columnWidth(gutter))} />
          )}
          {hasLineNumbers && (
            <col {...stylex.props(dynamicStyles.columnWidth(gutter))} />
          )}
          <col {...stylex.props(dynamicStyles.columnWidth(markerWidth))} />
          <col />
        </colgroup>
        <thead>
          <tr>
            {hasLineNumbers &&
              columnHeader('th', 'og', t('@astryx.codeDiff.columnOldLine'))}
            {hasLineNumbers &&
              columnHeader('th', 'ng', t('@astryx.codeDiff.columnNewLine'))}
            {columnHeader('th', 'm', t('@astryx.codeDiff.columnChange'))}
            {columnHeader('th', 'c', t('@astryx.codeDiff.columnCode'))}
          </tr>
        </thead>
        <tbody>
          {unifiedRows.map(row => {
            if (row.type === 'hunk') {
              return (
                <tr key={row.key}>
                  <td colSpan={columns} {...stylex.props(styles.hunk)}>
                    {renderHunkText(row.header)}
                  </td>
                </tr>
              );
            }
            if (row.type === 'fold') {
              return (
                <tr key={row.key}>
                  <td colSpan={columns} {...stylex.props(styles.fold)}>
                    {renderFold(row.fold)}
                  </td>
                </tr>
              );
            }
            const note = annotationFor(row.cell);
            return (
              <Fragment key={row.key}>
                <tr>
                  {renderGutter('td', row.cell, 'old', 'og', '0px')}
                  {renderGutter('td', row.cell, 'new', 'ng', gutter)}
                  {renderMarker('td', row.cell, 'm', markerPin)}
                  {renderCode('td', row.cell, 'c')}
                </tr>
                {isRenderable(note) && (
                  <tr>
                    <td colSpan={columns} {...stylex.props(styles.annotation)}>
                      <div {...stylex.props(annotationStyles.content)}>
                        {note}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    );
  };

  // --- split panes ---------------------------------------------------------

  // Unwrapped, the two panes scroll sideways in lockstep. Setting the other
  // pane's scrollLeft fires a scroll event there too. The expected value it
  // lands on marks that event as our own echo, so it is not mirrored back.
  // Mirroring it would fight momentum scrolling on the side the reader drives.
  const paneElementsRef = useRef<Record<CodeDiffSide, HTMLDivElement | null>>({
    old: null,
    new: null,
  });
  // Stable per side: a new callback ref every render would re-attach the
  // pane's scroll measurement each time.
  const paneRefCallbacks = useMemo(
    () => ({
      old: (node: HTMLDivElement | null) => {
        paneElementsRef.current.old = node;
      },
      new: (node: HTMLDivElement | null) => {
        paneElementsRef.current.new = node;
      },
    }),
    [],
  );
  const scrollEchoRef = useRef<{side: CodeDiffSide; left: number} | null>(null);
  const syncPaneScroll = (
    side: CodeDiffSide,
    event: UIEvent<HTMLDivElement>,
  ) => {
    const left = event.currentTarget.scrollLeft;
    const echo = scrollEchoRef.current;
    if (echo != null && echo.side === side) {
      scrollEchoRef.current = null;
      if (Math.abs(echo.left - left) < 1) {
        return;
      }
    }
    const otherSide = side === 'old' ? 'new' : 'old';
    const other = paneElementsRef.current[otherSide];
    if (other == null || Math.abs(other.scrollLeft - left) < 1) {
      return;
    }
    other.scrollLeft = left;
    scrollEchoRef.current = {side: otherSide, left: other.scrollLeft};
  };

  const renderSplit = () => {
    const items = splitRows.map(row =>
      row.type !== 'pair'
        ? {row, oldNote: null, newNote: null}
        : {
            row,
            // A context line anchors to its new side, so only that side
            // carries its annotation.
            oldNote:
              row.old?.line.kind === 'context' ? null : annotationFor(row.old),
            newNote: annotationFor(row.new),
          },
    );
    const hasSizer = !isWrapped;
    const sizerText = hasSizer
      ? widestLine(
          cells.flatMap(hunk => hunk.cells.map(cell => cell.line.content)),
        )
      : '';
    const rowCount =
      1 +
      (hasSizer ? 1 : 0) +
      items.reduce(
        (count, item) =>
          count + 1 + (item.oldNote != null || item.newNote != null ? 1 : 0),
        0,
      );
    const columns = `${hasLineNumbers ? `${gutter} ` : ''}${markerWidth} ${
      isWrapped ? 'minmax(0, 1fr)' : '1fr'
    }`;
    const markerPin = hasLineNumbers ? gutter : '0px';

    const renderSide = (side: CodeDiffSide) => {
      const isOld = side === 'old';
      const rows: ReactNode[] = [
        <div key="head" role="row" {...stylex.props(styles.paneRow)}>
          {hasLineNumbers &&
            columnHeader(
              'div',
              'g',
              t(
                isOld
                  ? '@astryx.codeDiff.columnOldLine'
                  : '@astryx.codeDiff.columnNewLine',
              ),
            )}
          {columnHeader('div', 'm', t('@astryx.codeDiff.columnChange'))}
          {columnHeader(
            'div',
            'c',
            t(
              isOld
                ? '@astryx.codeDiff.columnOldCode'
                : '@astryx.codeDiff.columnNewCode',
            ),
          )}
        </div>,
      ];
      for (const {row, oldNote, newNote} of items) {
        if (row.type === 'hunk') {
          // The new side repeats the header for its own table's readers but
          // shows only the band.
          rows.push(
            <div key={row.key} role="row" {...stylex.props(styles.paneRow)}>
              <div
                role="cell"
                {...stylex.props(
                  styles.hunk,
                  styles.paneSpan,
                  // A side is half as wide as the unified header's row.
                  isWrapped && styles.codeWrapped,
                )}>
                {isOld ? (
                  renderHunkText(row.header)
                ) : (
                  <>
                    {/* Takes the same width as the old side's header. So a
                        header wider than the code widens both panes alike,
                        and they still scroll in lockstep. */}
                    <span
                      aria-hidden="true"
                      {...stylex.props(styles.ltr, styles.invisible)}>
                      {row.header}
                    </span>
                    <VisuallyHidden>{row.header}</VisuallyHidden>
                  </>
                )}
              </div>
            </div>,
          );
          continue;
        }
        if (row.type === 'fold') {
          // Only the old side holds the control; the new side keeps its row
          // as tall and gives its own table's readers the label.
          rows.push(
            <div key={row.key} role="row" {...stylex.props(styles.paneRow)}>
              <div
                role="cell"
                {...stylex.props(
                  styles.fold,
                  styles.paneSpan,
                  isWrapped && styles.codeWrapped,
                )}>
                {isOld ? (
                  renderFold(row.fold)
                ) : (
                  <>
                    <span
                      aria-hidden="true"
                      {...stylex.props(styles.invisible)}>
                      {renderFold(row.fold)}
                    </span>
                    <VisuallyHidden>
                      {t('@astryx.codeDiff.largeChange', {
                        count: row.fold.changedLines,
                      })}
                    </VisuallyHidden>
                  </>
                )}
              </div>
            </div>,
          );
          continue;
        }
        const cell = isOld ? row.old : row.new;
        rows.push(
          <div
            key={row.key}
            role="row"
            // The empty half of an unpaired change is spacing, not a line.
            aria-hidden={cell == null ? true : undefined}
            {...stylex.props(styles.paneRow)}>
            {renderGutter('div', cell, side, 'g', '0px')}
            {renderMarker('div', cell, 'm', markerPin)}
            {renderCode('div', cell, 'c')}
          </div>,
        );
        if (oldNote != null || newNote != null) {
          const note = isOld ? oldNote : newNote;
          rows.push(
            <div
              key={`${row.key}n`}
              role="row"
              aria-hidden={note == null ? true : undefined}
              {...stylex.props(styles.paneRow)}>
              <div
                role="cell"
                {...stylex.props(styles.annotation, styles.paneSpan)}>
                {isRenderable(note) && (
                  <div {...stylex.props(annotationStyles.content)}>{note}</div>
                )}
              </div>
            </div>,
          );
        }
      }
      if (hasSizer) {
        rows.push(
          <div key="sizer" aria-hidden="true" {...stylex.props(styles.paneRow)}>
            <div {...stylex.props(styles.code, styles.ltr, styles.sizer)}>
              {sizerText}
            </div>
          </div>,
        );
      }
      return (
        <CodeDiffPane
          key={side}
          side={side}
          label={t(
            isOld
              ? '@astryx.codeDiff.columnOldCode'
              : '@astryx.codeDiff.columnNewCode',
          )}
          columns={columns}
          isWrapped={isWrapped}
          viewportRef={paneRefCallbacks[side]}
          onScroll={
            hasSizer ? event => syncPaneScroll(side, event) : undefined
          }>
          {rows}
        </CodeDiffPane>
      );
    };

    return (
      <div {...stylex.props(styles.split, dynamicStyles.splitRows(rowCount))}>
        {renderSide('old')}
        {renderSide('new')}
      </div>
    );
  };

  let body: ReactNode;
  if (file.isBinary) {
    body = (
      <div {...stylex.props(styles.message)}>
        {t('@astryx.codeDiff.binary')}
      </div>
    );
  } else if (file.hunks.length === 0) {
    body = (
      <div {...stylex.props(styles.message)}>
        {t('@astryx.codeDiff.noChanges')}
      </div>
    );
  } else {
    // The fold row stays first whether the file is folded or not, so its
    // button keeps focus when it toggles.
    body = (
      <>
        {isLargeFile && (
          <div {...stylex.props(styles.fold)}>
            {renderFoldControl(
              unfoldedChangedLines,
              !isFileFolded,
              toggleFile,
              false,
            )}
          </div>
        )}
        {!isFileFolded && (
          <div
            {...getViewportProps<HTMLDivElement>({
              ...stylex.props(
                styles.viewport,
                maxHeight != null &&
                  dynamicStyles.maxHeight(
                    typeof maxHeight === 'number'
                      ? `${maxHeight}px`
                      : maxHeight,
                  ),
              ),
            })}>
            <div {...getContentProps<HTMLDivElement>({})}>
              {viewMode === 'split' ? renderSplit() : renderUnified()}
            </div>
          </div>
        )}
      </>
    );
  }

  // --- header --------------------------------------------------------------

  const statusColor = STATUS_COLORS[file.status];
  const statusLabel =
    file.status === 'added'
      ? t('@astryx.codeDiff.statusAdded')
      : file.status === 'deleted'
        ? t('@astryx.codeDiff.statusDeleted')
        : file.status === 'renamed'
          ? t('@astryx.codeDiff.statusRenamed')
          : null;

  const pathEl = (
    <span
      {...mergeProps(
        themeProps('code-diff-path'),
        stylex.props(styles.path, styles.ltr),
      )}>
      {displayPath}
    </span>
  );

  const header =
    displayPath != null || isRenderable(endContent) ? (
      <div
        {...mergeProps(
          themeProps('code-diff-header'),
          stylex.props(styles.header, !isCollapsed && styles.headerDivider),
        )}>
        {canCollapse ? (
          <button
            type="button"
            aria-expanded={!isCollapsed}
            aria-controls={bodyId}
            onClick={toggleOpen}
            {...focusOutlineProps.focusVisible(styles.toggle)}>
            {/* The collapsed chevron points toward the inline end, so it
                mirrors in RTL. The glyph's own transform holds the rotation,
                so the mirror sits on this box. Rotated down, the mirrored
                glyph still points down. */}
            <span {...stylex.props(styles.chevron, rtlStyles.mirror)}>
              <Icon
                icon="chevronRight"
                size="xsm"
                color="inherit"
                xstyle={[
                  styles.chevronIcon,
                  !isCollapsed && styles.chevronExpanded,
                ]}
              />
            </span>
            {pathEl}
          </button>
        ) : (
          pathEl
        )}
        {statusColor != null && statusLabel != null && (
          <Token size="sm" color={statusColor} label={statusLabel} />
        )}
        {(addedCount > 0 || removedCount > 0) && (
          <span {...stylex.props(styles.stats, styles.ltr)}>
            <span aria-hidden="true" {...stylex.props(styles.statAdded)}>
              {t('@astryx.codeDiff.addedCount', {count: addedCount})}
            </span>
            <span aria-hidden="true" {...stylex.props(styles.statRemoved)}>
              {t('@astryx.codeDiff.removedCount', {count: removedCount})}
            </span>
            <VisuallyHidden>
              {t('@astryx.codeDiff.stats', {
                added: addedCount,
                removed: removedCount,
              })}
            </VisuallyHidden>
          </span>
        )}
        {isRenderable(endContent) && (
          <div {...stylex.props(styles.endContent)}>{endContent}</div>
        )}
      </div>
    ) : null;

  const root = (
    <div
      ref={ref}
      {...mergeProps(
        themeProps('code-diff', {viewMode}),
        stylex.props(styles.root, xstyle),
        className,
        style,
      )}
      {...props}>
      {header}
      <div id={bodyId} hidden={isCollapsed}>
        {isCollapsed ? null : body}
      </div>
    </div>
  );

  return syntaxTheme ? (
    <SyntaxTheme theme={syntaxTheme}>{root}</SyntaxTheme>
  ) : (
    root
  );
}

CodeDiff.displayName = 'CodeDiff';
