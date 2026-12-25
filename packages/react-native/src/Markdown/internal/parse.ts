// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/parse.ts
 * @input A Markdown source string and the autolink option
 * @output A readonly block tree (headings, paragraphs, lists with GFM task items, fenced and indented code,
 *   blockquotes, thematic breaks, GFM tables, HTML blocks kept as text) whose inline content is parsed by inline.ts
 * @position The Markdown component's parser, and the implementation of the public `./markdown` entry
 *   (src/markdown-parser, under RN-specific names): its tree shape is public API, so a change to it is a CHANGELOG
 *   entry. The library's own small parser (no third-party Markdown library). Two
 *   passes, as CommonMark describes: block structure first (collecting link reference definitions), then inline
 *   content against every definition. It covers the common CommonMark + GFM block rules; the simplifications are
 *   listed in Markdown's gaps (lazy continuation is approximate, HTML blocks end at a blank line, no footnotes).
 *   Container nesting deeper than MAX_BLOCK_DEPTH is read as paragraph text so a hostile input cannot exhaust the stack.
 */
import {
  normalizeLabel,
  parseInline,
  unescapeText,
  type InlineNode,
  type LinkDefinition,
} from './inline';

export type {InlineNode} from './inline';

export type TableAlign = 'start' | 'center' | 'end' | null;

export interface ListItem {
  /** GFM task state: true `[x]`, false `[ ]`, null for a plain item. */
  readonly checked: boolean | null;
  readonly children: readonly BlockNode[];
}

export type BlockNode =
  | {
      readonly type: 'heading';
      readonly depth: 1 | 2 | 3 | 4 | 5 | 6;
      readonly children: readonly InlineNode[];
    }
  | {readonly type: 'paragraph'; readonly children: readonly InlineNode[]}
  | {
      readonly type: 'code';
      readonly language: string | undefined;
      readonly value: string;
    }
  | {readonly type: 'blockquote'; readonly children: readonly BlockNode[]}
  | {
      readonly type: 'list';
      readonly ordered: boolean;
      readonly start: number;
      readonly delimiter: '.' | ')' | null;
      readonly isTight: boolean;
      readonly items: readonly ListItem[];
    }
  | {readonly type: 'thematicBreak'}
  | {
      readonly type: 'table';
      readonly align: readonly TableAlign[];
      readonly header: readonly (readonly InlineNode[])[];
      readonly rows: readonly (readonly (readonly InlineNode[])[])[];
    }
  | {readonly type: 'html'; readonly value: string};

export interface ParseOptions {
  /** `'gfm'`: also link GFM literal autolinks (bare `www.` and `https://` text); off by default, like Markdown's `autolink` prop. */
  readonly autolink?: 'gfm' | undefined;
}

export const MAX_BLOCK_DEPTH = 32;

// Raw blocks: the block pass keeps inline content as text until every link definition is known.
type RawBlock =
  | {type: 'heading'; depth: 1 | 2 | 3 | 4 | 5 | 6; text: string}
  | {type: 'paragraph'; text: string}
  | {type: 'code'; language: string | undefined; value: string}
  | {type: 'blockquote'; children: RawBlock[]}
  | {
      type: 'list';
      ordered: boolean;
      start: number;
      delimiter: '.' | ')' | null;
      isTight: boolean;
      items: Array<{checked: boolean | null; children: RawBlock[]}>;
    }
  | {type: 'thematicBreak'}
  | {type: 'table'; align: TableAlign[]; header: string[]; rows: string[][]}
  | {type: 'html'; value: string};

const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const ATX = /^ {0,3}(#{1,6})(?=[ \t]|$)(.*)$/;
const THEMATIC_BREAK =
  /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const BLOCKQUOTE = /^ {0,3}>/;
const BULLET = /^( {0,3})([-+*])(?=[ \t]|$)/;
const ORDERED = /^( {0,3})(\d{1,9})([.)])(?=[ \t]|$)/;
const SETEXT_1 = /^ {0,3}=+[ \t]*$/;
const SETEXT_2 = /^ {0,3}-+[ \t]*$/;
const HTML_START =
  /^ {0,3}<(?:\/?[A-Za-z][A-Za-z0-9-]*(?:[\s/>]|$)|!--|\?|![A-Za-z]|!\[CDATA\[)/;
const TABLE_DELIMITER =
  /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const DEFINITION =
  /^ {0,3}\[((?:[^\\\]]|\\.){1,999})\]:[ \t]*(<[^<>\n]*>|\S+)(?:[ \t]+("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\((?:[^()\\]|\\.)*\)))?[ \t]*$/;

function isBlank(line: string): boolean {
  return /^[ \t]*$/.test(line);
}

/** True when the line holds only spaces and tabs from `from` on. */
function isBlankFrom(line: string, from: number): boolean {
  for (let i = from; i < line.length; i += 1) {
    if (line[i] !== ' ' && line[i] !== '\t') {
      return false;
    }
  }
  return true;
}

/** Leading tabs become spaces to the next multiple of four (CommonMark tab stops), so indentation is countable. */
function expandIndent(line: string): string {
  let column = 0;
  let i = 0;
  for (; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === ' ') {
      column += 1;
    } else if (ch === '\t') {
      column += 4 - (column % 4);
    } else {
      break;
    }
  }
  return i === 0 ? line : ' '.repeat(column) + line.slice(i);
}

function indentOf(line: string): number {
  return /^ */.exec(line)?.[0].length ?? 0;
}

/** Removes up to `count` leading spaces. */
function dedent(line: string, count: number): string {
  const strip = Math.min(count, indentOf(line));
  return line.slice(strip);
}

interface Marker {
  readonly key: string;
  readonly ordered: boolean;
  readonly start: number;
  readonly delimiter: '.' | ')' | null;
  /** Columns up to and including the marker. */
  readonly width: number;
}

function listMarker(line: string): Marker | undefined {
  const bullet = BULLET.exec(line);
  if (bullet) {
    return {
      key: bullet[2] as string,
      ordered: false,
      start: 1,
      delimiter: null,
      width: (bullet[1] as string).length + 1,
    };
  }
  const ordered = ORDERED.exec(line);
  if (ordered) {
    const delimiter = ordered[3] as '.' | ')';
    return {
      key: delimiter,
      ordered: true,
      start: parseInt(ordered[2] as string, 10),
      delimiter,
      width: (ordered[1] as string).length + (ordered[2] as string).length + 1,
    };
  }
  return undefined;
}

function isFenceStart(line: string): boolean {
  const m = FENCE.exec(line);
  return (
    m !== null &&
    !((m[2] as string).startsWith('`') && (m[3] as string).includes('`'))
  );
}

/** Lines that end a paragraph without a blank line (CommonMark "can interrupt a paragraph"). */
function interruptsParagraph(line: string): boolean {
  if (
    isFenceStart(line) ||
    ATX.test(line) ||
    THEMATIC_BREAK.test(line) ||
    BLOCKQUOTE.test(line) ||
    HTML_START.test(line)
  ) {
    return true;
  }
  const marker = listMarker(line);
  if (!marker) {
    return false;
  }
  const content = line.slice(marker.width);
  if (isBlank(content)) {
    return false;
  }
  return !marker.ordered || marker.start === 1;
}

function startsBlock(line: string): boolean {
  return (
    isBlank(line) ||
    isFenceStart(line) ||
    ATX.test(line) ||
    THEMATIC_BREAK.test(line) ||
    BLOCKQUOTE.test(line) ||
    HTML_START.test(line) ||
    listMarker(line) !== undefined
  );
}

/** Splits a GFM table row on unescaped pipes; `\|` becomes a literal pipe inside a cell. */
function splitRow(line: string): string[] {
  const text = line.trim();
  // The row between its outer pipes, by index (no copy of the row per trim).
  const from = text.startsWith('|') ? 1 : 0;
  const to =
    text.length > from && text.endsWith('|') && !text.endsWith('\\|')
      ? text.length - 1
      : text.length;
  // Each cell is copied once from the row (with `\\|` read as `|`), never grown a character at a time.
  const cells: string[] = [];
  let pieces: string[] = [];
  let start = from;
  for (let i = from; i < to; i += 1) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < to && text[i + 1] === '|') {
      pieces.push(text.slice(start, i), '|');
      i += 1;
      start = i + 1;
    } else if (ch === '|') {
      pieces.push(text.slice(start, i));
      cells.push(pieces.join('').trim());
      pieces = [];
      start = i + 1;
    }
  }
  pieces.push(text.slice(start, to));
  cells.push(pieces.join('').trim());
  return cells;
}

function alignOf(cell: string): TableAlign {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) {
    return 'center';
  }
  if (right) {
    return 'end';
  }
  if (left) {
    return 'start';
  }
  return null;
}

interface BlockResult {
  readonly blocks: RawBlock[];
  /** A blank line separated two blocks at this level (a list item with it is loose). */
  readonly blankBetween: boolean;
}

function parseBlocks(
  lines: readonly string[],
  depth: number,
  definitions: Map<string, LinkDefinition>,
): BlockResult {
  const blocks: RawBlock[] = [];
  let blankBetween = false;
  let sawBlank = false;
  let i = 0;
  const push = (block: RawBlock) => {
    if (sawBlank && blocks.length > 0) {
      blankBetween = true;
    }
    sawBlank = false;
    blocks.push(block);
  };
  while (i < lines.length) {
    const line = lines[i] as string;
    if (isBlank(line)) {
      sawBlank = true;
      i += 1;
      continue;
    }
    // Indented code (cannot interrupt a paragraph, so it is only seen here at a block start).
    if (indentOf(line) >= 4) {
      const body: string[] = [];
      while (
        i < lines.length &&
        (isBlank(lines[i] as string) || indentOf(lines[i] as string) >= 4)
      ) {
        body.push(dedent(lines[i] as string, 4));
        i += 1;
      }
      while (body.length > 0 && isBlank(body[body.length - 1] as string)) {
        body.pop();
      }
      push({type: 'code', language: undefined, value: body.join('\n')});
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence && isFenceStart(line)) {
      const indent = (fence[1] as string).length;
      const marker = fence[2] as string;
      const info = unescapeText((fence[3] as string).trim());
      const language = info === '' ? undefined : info.split(/\s+/)[0];
      const body: string[] = [];
      i += 1;
      // An unclosed fence runs to the end of its container (and a streaming fence renders as code while it grows).
      while (i < lines.length) {
        const next = lines[i] as string;
        const close = FENCE_CLOSE.exec(next);
        i += 1;
        if (
          close &&
          (close[1] as string)[0] === marker[0] &&
          (close[1] as string).length >= marker.length
        ) {
          break;
        }
        body.push(dedent(next, indent));
      }
      push({type: 'code', language, value: body.join('\n')});
      continue;
    }
    const atx = ATX.exec(line);
    if (atx) {
      const text = (atx[2] as string)
        .replace(/(?:^|[ \t]+)#+[ \t]*$/, '')
        .trim();
      push({
        type: 'heading',
        depth: (atx[1] as string).length as 1 | 2 | 3 | 4 | 5 | 6,
        text,
      });
      i += 1;
      continue;
    }
    if (THEMATIC_BREAK.test(line)) {
      push({type: 'thematicBreak'});
      i += 1;
      continue;
    }
    if (BLOCKQUOTE.test(line) && depth < MAX_BLOCK_DEPTH) {
      const quoted: string[] = [];
      while (i < lines.length) {
        const next = lines[i] as string;
        if (BLOCKQUOTE.test(next)) {
          quoted.push(expandIndent(next.replace(/^ {0,3}> ?/, '')));
        } else if (
          !isBlank(next) &&
          quoted.length > 0 &&
          !isBlank(quoted[quoted.length - 1] as string) &&
          !startsBlock(next) &&
          !isFenceStart(quoted[quoted.length - 1] as string)
        ) {
          // Lazy continuation: a paragraph line inside the quote may drop its `>`.
          quoted.push(next);
        } else {
          break;
        }
        i += 1;
      }
      push({
        type: 'blockquote',
        children: parseBlocks(quoted, depth + 1, definitions).blocks,
      });
      continue;
    }
    const marker = listMarker(line);
    if (marker && depth < MAX_BLOCK_DEPTH) {
      const list = parseList(lines, i, marker, depth, definitions);
      push(list.block);
      i = list.next;
      continue;
    }
    if (HTML_START.test(line)) {
      // Raw HTML is never rendered: the block is kept as written text, up to the next blank line.
      const body: string[] = [];
      while (i < lines.length && !isBlank(lines[i] as string)) {
        body.push(lines[i] as string);
        i += 1;
      }
      push({type: 'html', value: body.join('\n')});
      continue;
    }
    const delimiter = lines[i + 1];
    if (
      line.includes('|') &&
      delimiter !== undefined &&
      delimiter.includes('|') &&
      TABLE_DELIMITER.test(delimiter)
    ) {
      const header = splitRow(line);
      const aligns = splitRow(delimiter).map(alignOf);
      if (aligns.length === header.length) {
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && !startsBlock(lines[i] as string)) {
          const cells = splitRow(lines[i] as string);
          rows.push(header.map((_, column) => cells[column] ?? ''));
          i += 1;
        }
        push({type: 'table', align: aligns, header, rows});
        continue;
      }
    }
    // Paragraph (or setext heading), with link reference definitions taken from its start.
    const text: string[] = [line.trimStart()];
    let setext: 1 | 2 | 0 = 0;
    i += 1;
    while (i < lines.length) {
      const next = lines[i] as string;
      if (isBlank(next)) {
        break;
      }
      if (SETEXT_1.test(next)) {
        setext = 1;
        i += 1;
        break;
      }
      if (SETEXT_2.test(next)) {
        setext = 2;
        i += 1;
        break;
      }
      if (interruptsParagraph(next)) {
        break;
      }
      text.push(next.trimStart());
      i += 1;
    }
    while (text.length > 0) {
      const definition = DEFINITION.exec(text[0] as string);
      if (!definition) {
        break;
      }
      const label = normalizeLabel(definition[1] as string);
      const rawHref = definition[2] as string;
      const href = unescapeText(
        rawHref.startsWith('<') ? rawHref.slice(1, -1) : rawHref,
      );
      const title =
        definition[3] === undefined
          ? undefined
          : unescapeText(definition[3].slice(1, -1));
      if (label !== '' && !definitions.has(label)) {
        definitions.set(label, {
          href,
          ...(title === undefined ? null : {title}),
        });
      }
      text.shift();
    }
    if (text.length === 0) {
      continue;
    }
    const joined = text.join('\n').replace(/[ \t]+$/, '');
    push(
      setext === 0
        ? {type: 'paragraph', text: joined}
        : {type: 'heading', depth: setext, text: joined},
    );
  }
  return {blocks, blankBetween};
}

function parseList(
  lines: readonly string[],
  from: number,
  first: Marker,
  depth: number,
  definitions: Map<string, LinkDefinition>,
): {block: RawBlock; next: number} {
  const items: Array<{checked: boolean | null; children: RawBlock[]}> = [];
  let isTight = true;
  let i = from;
  while (i < lines.length) {
    const line = lines[i] as string;
    const marker = listMarker(line);
    if (!marker || marker.key !== first.key || THEMATIC_BREAK.test(line)) {
      break;
    }
    // The text after the marker, read by index: the line is copied once, as the item's first line.
    let spaces = 0;
    while (line[marker.width + spaces] === ' ') {
      spaces += 1;
    }
    let contentIndent: number;
    let firstLine: string;
    if (isBlankFrom(line, marker.width)) {
      contentIndent = marker.width + 1;
      firstLine = '';
    } else if (spaces >= 5) {
      contentIndent = marker.width + 1;
      firstLine = line.slice(marker.width + 1);
    } else {
      contentIndent = marker.width + spaces;
      firstLine = line.slice(marker.width + spaces);
    }
    let checked: boolean | null = null;
    const task = /^\[([ xX])\](?=[ \t]|$)[ \t]?/.exec(firstLine);
    if (task) {
      checked = task[1] !== ' ';
      firstLine = firstLine.slice(task[0].length);
    }
    const body: string[] = [firstLine];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] as string;
      if (isBlank(next)) {
        // An item may start with at most one blank line.
        if (body.length === 1 && body[0] === '') {
          break;
        }
        body.push('');
        i += 1;
        continue;
      }
      if (indentOf(next) >= contentIndent) {
        body.push(next.slice(contentIndent));
        i += 1;
        continue;
      }
      const previous = body[body.length - 1] as string;
      if (
        previous !== '' &&
        !startsBlock(next) &&
        !FENCE.test(body[0] as string)
      ) {
        body.push(next.trimStart());
        i += 1;
        continue;
      }
      break;
    }
    let trailingBlank = 0;
    while (body.length > 1 && body[body.length - 1] === '') {
      body.pop();
      trailingBlank += 1;
    }
    const parsed = parseBlocks(body, depth + 1, definitions);
    if (parsed.blankBetween) {
      isTight = false;
    }
    items.push({checked, children: parsed.blocks});
    const following = lines[i];
    if (
      trailingBlank > 0 &&
      following !== undefined &&
      listMarker(following)?.key === first.key &&
      !THEMATIC_BREAK.test(following)
    ) {
      isTight = false;
    }
    // Blank lines after the last item belong to the enclosing container, not to the list.
    if (
      trailingBlank > 0 &&
      (following === undefined || listMarker(following)?.key !== first.key)
    ) {
      break;
    }
  }
  return {
    block: {
      type: 'list',
      ordered: first.ordered,
      start: first.start,
      delimiter: first.delimiter,
      isTight,
      items,
    },
    next: i,
  };
}

function toBlock(
  raw: RawBlock,
  inline: (text: string) => InlineNode[],
): BlockNode {
  switch (raw.type) {
    case 'heading':
      return {type: 'heading', depth: raw.depth, children: inline(raw.text)};
    case 'paragraph':
      return {type: 'paragraph', children: inline(raw.text)};
    case 'blockquote':
      return {
        type: 'blockquote',
        children: raw.children.map(child => toBlock(child, inline)),
      };
    case 'list':
      return {
        ...raw,
        items: raw.items.map(item => ({
          checked: item.checked,
          children: item.children.map(child => toBlock(child, inline)),
        })),
      };
    case 'table':
      return {
        type: 'table',
        align: raw.align,
        header: raw.header.map(inline),
        rows: raw.rows.map(row => row.map(inline)),
      };
    default:
      return raw;
  }
}

function sourceLines(source: string): string[] {
  return source
    .replace(/\r\n?/g, '\n')
    .split('\u0000')
    .join('\uFFFD')
    .split('\n')
    .map(expandIndent);
}

/** Parses a Markdown document into blocks. */
export function parseMarkdown(
  source: string,
  options: ParseOptions = {},
): BlockNode[] {
  const definitions = new Map<string, LinkDefinition>();
  const {blocks} = parseBlocks(sourceLines(source), 0, definitions);
  const context = {definitions, autolink: options.autolink === 'gfm'};
  return blocks.map(block =>
    toBlock(block, text => parseInline(text, context)),
  );
}

/** Parses Markdown as one inline run (core `display="inline"`): block syntax is not read; line ends are soft breaks. */
export function parseInlineMarkdown(
  source: string,
  options: ParseOptions = {},
): InlineNode[] {
  const text = source
    .replace(/\r\n?/g, '\n')
    .split('\u0000')
    .join('\uFFFD')
    .trim();
  return parseInline(text, {
    definitions: new Map(),
    autolink: options.autolink === 'gfm',
  });
}
