// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/inline.ts
 * @input One block's inline Markdown text (lines joined by `\n`), the document's link reference definitions
 * @output A readonly inline tree: text, strong, emphasis, delete, code, link, image, break, softbreak
 * @position The Markdown component's inline parser (its tree is public through the `./markdown` entry, as
 *   `MarkdownInline`); the library's own parser (no third-party Markdown library). It follows
 *   CommonMark's inline rules where they matter for prose: backslash escapes, code spans, the delimiter-run
 *   algorithm for `*`/`_` (flanking, the rule of three), GFM `~~` strikethrough, inline and reference links and
 *   images, angle autolinks, character references and hard/soft breaks. Raw HTML is never interpreted: `<tag>`
 *   stays as written text. GFM literal autolinks are applied only when the caller asks (`autolink="gfm"`).
 *   Differences from the spec are listed in Markdown's gaps.
 *   Linear in the text's length on any engine: patterns match at an index (sticky regexes), brackets and backtick runs are
 *   paired in one pass (`InlineScan`), emphasis collapses in a linked token list, and text runs are joined once; no copy of
 *   the rest of the text is taken, since Hermes copies a slice (copyBudget.test.ts). Link and image labels are parsed in
 *   place on an explicit stack of frames, never by a call per nesting level, so no input's nesting reaches the engine's
 *   call stack (100,000 nested images parse). Still quadratic: nested labels that each hold a backtick run whose code span
 *   closes just past the label's `]` (each pairs its own label).
 */
import {decodeCodePoint, decodeNamedReference} from './entities';

export type InlineNode =
  | {readonly type: 'text'; readonly value: string}
  | {
      readonly type: 'strong' | 'emphasis' | 'delete';
      readonly children: readonly InlineNode[];
    }
  | {readonly type: 'code'; readonly value: string}
  | {
      readonly type: 'link';
      readonly href: string;
      readonly title?: string;
      readonly children: readonly InlineNode[];
    }
  | {
      readonly type: 'image';
      readonly src: string;
      readonly alt: string;
      readonly title?: string;
    }
  | {readonly type: 'break'}
  | {readonly type: 'softbreak'};

export interface LinkDefinition {
  readonly href: string;
  readonly title?: string;
}

export interface InlineContext {
  readonly definitions: ReadonlyMap<string, LinkDefinition>;
  readonly autolink: boolean;
}

/** core: "Emphasis nested more than 100 levels deep stays as written text." */
export const MAX_EMPHASIS_DEPTH = 100;

type Token =
  | {k: 'text'; v: string}
  | {k: 'node'; n: InlineNode; d: number}
  | {
      k: 'delim';
      ch: '*' | '_' | '~';
      count: number;
      orig: number;
      canOpen: boolean;
      canClose: boolean;
    };

const ASCII_PUNCTUATION = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
const SPECIAL = /[\\`*_~![<&\n]/g;

/** True when the text holds an ASCII control character (U+0000–U+001F or U+007F). */
function hasControl(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isWhitespace(ch: string): boolean {
  return ch === '' || /\s/.test(ch);
}

/** ASCII punctuation plus the common Unicode punctuation and symbol blocks (no `\p{…}`, which not every engine has). */
function isPunctuation(ch: string): boolean {
  if (ch === '') {
    return false;
  }
  if (ASCII_PUNCTUATION.includes(ch)) {
    return true;
  }
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x00a1 && code <= 0x00bf) ||
    code === 0x00d7 ||
    code === 0x00f7 ||
    (code >= 0x2010 && code <= 0x2027) ||
    (code >= 0x2030 && code <= 0x205e) ||
    (code >= 0x2190 && code <= 0x23ff) ||
    (code >= 0x2500 && code <= 0x27bf) ||
    (code >= 0x3000 && code <= 0x303f) ||
    (code >= 0xff01 && code <= 0xff0f) ||
    (code >= 0xff1a && code <= 0xff20) ||
    (code >= 0xff3b && code <= 0xff40) ||
    (code >= 0xff5b && code <= 0xff65)
  );
}

/** Link labels match case-insensitively with inner whitespace collapsed (CommonMark label normalisation, ASCII-ish folding). */
export function normalizeLabel(label: string): string {
  return label.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Backslash escapes and character references inside a link destination or title. */
export function unescapeText(text: string): string {
  return text.replace(
    /\\([!-/:-@[-`{-~])|&(?:#[xX]([0-9a-fA-F]{1,6})|#([0-9]{1,7})|([A-Za-z][A-Za-z0-9]{1,31}));/g,
    (whole, escaped?: string, hex?: string, dec?: string, name?: string) => {
      if (escaped !== undefined) {
        return escaped;
      }
      if (hex !== undefined) {
        return decodeCodePoint(parseInt(hex, 16));
      }
      if (dec !== undefined) {
        return decodeCodePoint(parseInt(dec, 10));
      }
      return (
        (name !== undefined ? decodeNamedReference(name) : undefined) ?? whole
      );
    },
  );
}

/**
 * The words of an inline tree, as a screen reader or an image alt reads them. Walks the tree with its own stack, so the
 * depth of the tree never reaches the engine's call stack.
 */
export function plainText(nodes: readonly InlineNode[]): string {
  const out: string[] = [];
  const stack: {readonly nodes: readonly InlineNode[]; next: number}[] = [
    {nodes, next: 0},
  ];
  while (stack.length > 0) {
    const top = stack[stack.length - 1] as {
      readonly nodes: readonly InlineNode[];
      next: number;
    };
    if (top.next >= top.nodes.length) {
      stack.pop();
      continue;
    }
    const node = top.nodes[top.next] as InlineNode;
    top.next += 1;
    switch (node.type) {
      case 'text':
      case 'code':
        out.push(node.value);
        break;
      case 'image':
        out.push(node.alt);
        break;
      case 'break':
        out.push('\n');
        break;
      case 'softbreak':
        out.push(' ');
        break;
      default:
        stack.push({nodes: node.children, next: 0});
    }
  }
  return out.join('');
}

/** An alt still in parts: strings and nested parts, in reading order (joined once, by `joinParts`). */
type AltParts = readonly (string | AltParts)[];

/** The alt parts of images parsed inside another image's label (their `alt` is empty until then; they never leave it). */
const PENDING_ALTS = new WeakMap<InlineNode, AltParts>();

/** `plainText` of a label's tree, in parts: an image inside it brings its pending parts instead of a joined alt. */
function altParts(nodes: readonly InlineNode[]): AltParts {
  const out: (string | AltParts)[] = [];
  const stack: {readonly nodes: readonly InlineNode[]; next: number}[] = [
    {nodes, next: 0},
  ];
  while (stack.length > 0) {
    const top = stack[stack.length - 1] as {
      readonly nodes: readonly InlineNode[];
      next: number;
    };
    if (top.next >= top.nodes.length) {
      stack.pop();
      continue;
    }
    const node = top.nodes[top.next] as InlineNode;
    top.next += 1;
    switch (node.type) {
      case 'text':
      case 'code':
        out.push(node.value);
        break;
      case 'image':
        out.push(PENDING_ALTS.get(node) ?? node.alt);
        break;
      case 'break':
        out.push('\n');
        break;
      case 'softbreak':
        out.push(' ');
        break;
      default:
        stack.push({nodes: node.children, next: 0});
    }
  }
  return out;
}

/** The string of alt parts, joined once (walked with its own stack: parts nest as deep as the images did). */
function joinParts(parts: AltParts): string {
  const out: string[] = [];
  const stack: {readonly parts: AltParts; next: number}[] = [{parts, next: 0}];
  while (stack.length > 0) {
    const top = stack[stack.length - 1] as {
      readonly parts: AltParts;
      next: number;
    };
    if (top.next >= top.parts.length) {
      stack.pop();
      continue;
    }
    const part = top.parts[top.next] as string | AltParts;
    top.next += 1;
    if (typeof part === 'string') {
      out.push(part);
    } else {
      stack.push({parts: part, next: 0});
    }
  }
  return out.join('');
}

/** The length of the backtick run at `at`, read no further than `end`. */
function backtickRun(text: string, at: number, end: number): number {
  let run = 0;
  while (at + run < end && text[at + run] === '`') {
    run += 1;
  }
  return run;
}

/** Index of the first entry of an ascending list that is at least `from` (the list's length when none is). */
function firstAtLeast(list: readonly number[], from: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if ((list[mid] as number) < from) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/**
 * One text's position lists, each built once on first use and shared by every window parsed over the text (the whole
 * text and the link and image labels inside it). Nothing here copies the text (Hermes copies a string slice; see the
 * CodeBlock lexer's note).
 */
class TextIndex {
  readonly text: string;
  /** Maximal backtick runs' start indices, by run length, ascending. */
  private runs: Map<number, number[]> | null = null;
  /** Every run's start, ascending, and the end of the code span it opens (the next run of its length; Infinity: none). */
  private runStarts: number[] = [];
  private runSpanEnds: number[] = [];
  /** The run lengths that occur more than once (only those open a code span), with their starts. */
  private pairedRuns: [number, number[]][] = [];
  /** The indices of one character (`]`, `>`), ascending, by character. */
  private readonly lists = new Map<string, number[]>();
  /** The last special-character search: from `specialFrom`, the first special character is at `specialAt`. */
  private specialFrom = -1;
  private specialAt = -1;

  constructor(text: string) {
    this.text = text;
  }

  backtickRuns(): Map<number, number[]> {
    if (this.runs === null) {
      const runs = new Map<number, number[]>();
      const {text} = this;
      for (let p = text.indexOf('`'); p >= 0; p = text.indexOf('`', p)) {
        const run = backtickRun(text, p, text.length);
        const list = runs.get(run);
        if (list === undefined) {
          runs.set(run, [p]);
        } else {
          list.push(p);
        }
        p += run;
      }
      this.runs = runs;
      const spanEnd = new Map<number, number>();
      for (const [length, list] of runs) {
        list.forEach((start, k) =>
          spanEnd.set(
            start,
            k + 1 < list.length ? (list[k + 1] as number) + length : Infinity,
          ),
        );
        if (list.length > 1) {
          this.pairedRuns.push([length, list]);
        }
      }
      this.runStarts = [...spanEnd.keys()].sort((a, b) => a - b);
      this.runSpanEnds = this.runStarts.map(
        start => spanEnd.get(start) as number,
      );
    }
    return this.runs;
  }

  /**
   * The smallest end above `hi` of a code span opened by a backtick run starting in `[lo, hi)` (Infinity when there is
   * none): within `[lo, hi)`, a window ending before it reads every backtick run as a window ending at `hi` does (a run
   * whose code span closes by the window's end is a code span; one closing past it is plain text). Answered from the runs
   * inside `[lo, hi)` or from the lengths that pair, whichever is fewer: only a length's last run in `[lo, hi)` can close
   * past `hi`, at the first run of that length after `hi`. A label without a backtick run costs one binary search.
   */
  codeSpanEscape(lo: number, hi: number): number {
    this.backtickRuns();
    const {runStarts, runSpanEnds, pairedRuns} = this;
    const first = firstAtLeast(runStarts, lo);
    const end = firstAtLeast(runStarts, hi);
    let escape = Infinity;
    if (end - first <= pairedRuns.length * 16) {
      for (let k = first; k < end; k += 1) {
        const spanEnd = runSpanEnds[k] as number;
        if (spanEnd > hi && spanEnd < escape) {
          escape = spanEnd;
        }
      }
      return escape;
    }
    for (const [length, list] of pairedRuns) {
      const inside = firstAtLeast(list, lo);
      if (inside >= list.length || (list[inside] as number) >= hi) {
        continue;
      }
      const after = firstAtLeast(list, hi);
      if (after < list.length) {
        escape = Math.min(escape, (list[after] as number) + length);
      }
    }
    return escape;
  }

  /** Bare destinations (`destinationEnd`): the parenthesis level at each position, `)` by level, the next stop character. */
  private parenLevel: Int32Array | null = null;
  private parenCloses: Map<number, number[]> | null = null;
  private nextStop: Int32Array | null = null;
  private finalParenLevel = 0;
  /** Titles (`nextUnescaped`): per closing character, its occurrences no backslash escapes, ascending. */
  private readonly unescaped = new Map<string, number[]>();

  /**
   * Where an inline link's bare destination starting at `start` ends inside a window ending at `hi` (CommonMark: no space
   * or control character, balanced parentheses, `\(` and `\)` escaped): the first space or control character, the
   * window's end, or the first `)` with no `(` of its own, whichever comes first; -1 when the parentheses there are
   * unbalanced. One pass over the text records the walk's parenthesis level at every position and, per level, the `)`
   * that reach it, so a text of many `[a](` with no tail costs one pass, not a walk to the end per label. `start` follows
   * a `(` or a space, so it is a position the walk reads as a token start, as the window's own walk would.
   */
  destinationEnd(start: number, hi: number): number {
    if (this.parenLevel === null) {
      this.indexParens();
    }
    const level = this.parenLevel as Int32Array;
    const base = level[start] as number;
    const list = (this.parenCloses as Map<number, number[]>).get(base - 1);
    const at = list === undefined ? 0 : firstAtLeast(list, start);
    const close =
      list !== undefined && at < list.length
        ? (list[at] as number)
        : this.text.length;
    const end = Math.min((this.nextStop as Int32Array)[start] as number, hi);
    if (close < end) {
      return close;
    }
    return (end < this.text.length
      ? (level[end] as number)
      : this.finalParenLevel) === base
      ? end
      : -1;
  }

  /**
   * The first `ch` at or after `from` that no backslash escapes (the run of backslashes right before it has even length),
   * as a link title's closing quote is found; -1 when none. `from` follows the opening quote, so a backslash run before a
   * candidate never starts before `from`: whether an occurrence is escaped does not depend on `from`, and one list per
   * character answers every title in any order.
   */
  nextUnescaped(ch: string, from: number): number {
    let list = this.unescaped.get(ch);
    if (list === undefined) {
      list = [];
      const {text} = this;
      for (let at = text.indexOf(ch); at >= 0; at = text.indexOf(ch, at + 1)) {
        let run = 0;
        while (at - run - 1 >= 0 && text[at - run - 1] === '\\') {
          run += 1;
        }
        if (run % 2 === 0) {
          list.push(at);
        }
      }
      this.unescaped.set(ch, list);
    }
    const index = firstAtLeast(list, from);
    return index < list.length ? (list[index] as number) : -1;
  }

  private indexParens(): void {
    const {text} = this;
    const level = new Int32Array(text.length);
    const closes = new Map<number, number[]>();
    let depth = 0;
    for (let p = 0; p < text.length; p += 1) {
      level[p] = depth;
      const ch = text[p] as string;
      if (
        ch === '\\' &&
        p + 1 < text.length &&
        ASCII_PUNCTUATION.includes(text[p + 1] as string)
      ) {
        p += 1;
        level[p] = depth;
      } else if (ch === '(') {
        depth += 1;
      } else if (ch === ')') {
        depth -= 1;
        const list = closes.get(depth);
        if (list === undefined) {
          closes.set(depth, [p]);
        } else {
          list.push(p);
        }
      }
    }
    const nextStop = new Int32Array(text.length + 1);
    nextStop[text.length] = text.length;
    for (let p = text.length - 1; p >= 0; p -= 1) {
      const ch = text[p] as string;
      nextStop[p] =
        /\s/.test(ch) || hasControl(ch) ? p : (nextStop[p + 1] as number);
    }
    this.parenLevel = level;
    this.parenCloses = closes;
    this.nextStop = nextStop;
    this.finalParenLevel = depth;
  }

  /** Index of the first `ch` at or after `from`, or -1. */
  nextOf(ch: string, from: number): number {
    let list = this.lists.get(ch);
    if (list === undefined) {
      list = [];
      for (
        let p = this.text.indexOf(ch);
        p >= 0;
        p = this.text.indexOf(ch, p + 1)
      ) {
        list.push(p);
      }
      this.lists.set(ch, list);
    }
    const index = firstAtLeast(list, from);
    return index < list.length ? (list[index] as number) : -1;
  }

  /**
   * Index of the first special character at or after `from` (the text's length when none follows). The parse reads its
   * windows in one left-to-right walk, so `from` never decreases and the answer of the last search is reused until the
   * walk passes it: every character is searched once, even when the next special character lies past a label's end.
   */
  nextSpecial(from: number): number {
    if (from < this.specialFrom || from > this.specialAt) {
      SPECIAL.lastIndex = from;
      this.specialFrom = from;
      this.specialAt = SPECIAL.exec(this.text)?.index ?? this.text.length;
    }
    return this.specialAt;
  }
}

/**
 * The lookups of one window `[lo, hi)` of a text: the whole text, or a link or image label inside it, which parses as if
 * it were a text of its own (a read at or past `hi` sees the end of the text). Each is built once on first use, so the
 * parser stays linear in the text's length: an unclosed `[` or backtick run is not scanned to the end of the text once per
 * bracket or run (which would take 9 s on a text of 32,000 unclosed `[`).
 */
class InlineScan {
  readonly index: TextIndex;
  readonly text: string;
  readonly lo: number;
  readonly hi: number;
  /** This window's bracket pairing when it answers its own labels, made on first use (see `labelEnd`). */
  private pairing: BracketPairing | null = null;
  /** The window whose bracket pairing answers this one's labels: itself, or an enclosing window (see `labelEnd`). */
  private readonly pairingOwner: InlineScan;

  constructor(
    index: TextIndex,
    lo: number,
    hi: number,
    parent: InlineScan | null,
  ) {
    this.index = index;
    this.text = index.text;
    this.lo = lo;
    this.hi = hi;
    if (parent === null) {
      this.pairingOwner = this;
    } else {
      const escape = index.codeSpanEscape(lo, hi);
      const shared = parent.pairingOwner;
      this.pairingOwner =
        shared.hi < escape ? shared : parent.hi < escape ? parent : this;
    }
  }

  /** Index just past the closing backtick run of the code span opened by `length` backticks at `start`, or -1. */
  codeSpanEnd(start: number, length: number): number {
    // The closer is the first maximal run of exactly `length` backticks after the opener (CommonMark code spans), inside
    // the window. A label's window starts after a `[` and ends at a `]`, so no run crosses its edges.
    const list = this.index.backtickRuns().get(length);
    if (list === undefined) {
      return -1;
    }
    const index = firstAtLeast(list, start + length);
    if (index >= list.length) {
      return -1;
    }
    const end = (list[index] as number) + length;
    return end <= this.hi ? end : -1;
  }

  /**
   * Index of the `]` closing the link label opened at `open` (a `[`), skipping escapes and code spans; -1 when unbalanced
   * in this window.
   *
   * A label shares an enclosing window's pairing when that window reads every token of the label the same way: when no
   * backtick run in the label opens a code span that closes past the label's end but by that window's end (a run whose
   * code span would close past a window's end is plain text there; `TextIndex.codeSpanEscape`). That window's walk from
   * `open` then matches this window's walk up to this window's end, so a `]` it finds before that end is the answer, and
   * one at or past it means none here. So nested labels share one pairing instead of each pairing its own label again.
   */
  labelEnd(open: number): number {
    const owner = this.pairingOwner;
    if (owner.pairing === null) {
      owner.pairing = new BracketPairing(owner);
    }
    const close = owner.pairing.closer(open);
    return close < this.hi ? close : -1;
  }
}

/**
 * Bracket pairing over one window, one lexing at a time. A lexing is the token walk from one start (escapes and code spans
 * read as units); two lexings that reach the same token start are the same from there on. Each position is owned by the
 * first lexing that read it as a token start (`owner`), with that lexing's bracket balance there (`balance`) and, for a
 * `[`, its closing `]` (`closers`, -1: unclosed). A `[` no lexing has read as a token start (an earlier walk read it as
 * escaped or inside a code span, while the parser reaches it after an autolink or a link destination) starts a new
 * lexing, which walks only until it meets an owned position and then answers its open brackets from that lexing's
 * balance levels. So each position is walked once per lexing that does not merge, not once per bracket. Walks stop at
 * the window's end; the arrays are indexed from its start.
 */
class BracketPairing {
  private readonly scan: InlineScan;
  private readonly owner: Int32Array;
  private readonly balance: Int32Array;
  private readonly closers: Int32Array;
  private readonly lexings: {
    levels: Map<number, number[]>;
    end: number;
    endBalance: number;
    next: number;
  }[] = [];

  constructor(scan: InlineScan) {
    this.scan = scan;
    const size = scan.hi - scan.lo;
    this.owner = new Int32Array(size).fill(-1);
    this.balance = new Int32Array(size);
    this.closers = new Int32Array(size).fill(-1);
  }

  /** The `]` closing the `[` at `open`, or -1. */
  closer(open: number): number {
    const at = open - this.scan.lo;
    if ((this.owner[at] as number) < 0) {
      this.lex(open);
    }
    return this.closers[at] as number;
  }

  /** Walks a new lexing from `from` until the window's end or an owned position, pairing its brackets (a stack is the depth count). */
  private lex(from: number): void {
    const {scan, owner, balance, closers} = this;
    const {text, lo, hi} = scan;
    const id = this.lexings.length;
    const lexing = {
      levels: new Map<number, number[]>(),
      end: hi,
      endBalance: 0,
      next: -1,
    };
    this.lexings.push(lexing);
    const open: number[] = [];
    let level = 0;
    for (let p = from; p < hi; p += 1) {
      const met = owner[p - lo] as number;
      if (met >= 0) {
        // The same walk as lexing `met` from here: its levels answer the brackets still open, innermost first.
        lexing.end = p;
        lexing.endBalance = level;
        lexing.next = met;
        for (let k = open.length - 1, drop = 1; k >= 0; k -= 1, drop += 1) {
          closers[(open[k] as number) - lo] = this.closerBelow(met, p, drop);
        }
        return;
      }
      owner[p - lo] = id;
      balance[p - lo] = level;
      const ch = text[p];
      if (ch === '\\') {
        p += 1;
      } else if (ch === '`') {
        const run = backtickRun(text, p, hi);
        const end = scan.codeSpanEnd(p, run);
        p = end < 0 ? p + run - 1 : end - 1;
      } else if (ch === '[') {
        closers[p - lo] = -1;
        open.push(p);
        level += 1;
      } else if (ch === ']') {
        level -= 1;
        const list = lexing.levels.get(level);
        if (list === undefined) {
          lexing.levels.set(level, [p]);
        } else {
          list.push(p);
        }
        const opener = open.pop();
        if (opener !== undefined) {
          closers[opener - lo] = p;
        }
      }
    }
  }

  /** The first `]` at or after `p` (a token start of lexing `id`) that brings the depth `drop` below `p`'s; -1 when none. */
  private closerBelow(id: number, p: number, drop: number): number {
    const {balance} = this;
    const {lo} = this.scan;
    let lexing = this.lexings[id];
    let at = p;
    let need = drop;
    while (lexing !== undefined) {
      // A `]` lowers the level by one, so the first `]` after `at` that ends at the target level is the first to reach it.
      const target = (balance[at - lo] as number) - need;
      const list = lexing.levels.get(target);
      if (list !== undefined) {
        const index = firstAtLeast(list, at);
        if (index < list.length) {
          return list[index] as number;
        }
      }
      if (lexing.next < 0) {
        return -1;
      }
      need = lexing.endBalance - target;
      at = lexing.end;
      lexing = this.lexings[lexing.next];
    }
    return -1;
  }
}

interface Destination {
  readonly href: string;
  readonly title?: string;
  readonly end: number;
}

/**
 * Parses `(destination "title")` starting at the `(`, reading no further than `hi`; undefined when it is not an inline
 * link tail. The scans are answered from the text's indexes (`TextIndex`), so a text of many `[a](` with no tail, or of
 * titles never closed, costs one pass instead of a walk to the window's end per label.
 */
function inlineDestination(
  index: TextIndex,
  open: number,
  hi: number,
): Destination | undefined {
  const {text} = index;
  let p = open + 1;
  const skipSpace = () => {
    while (p < hi && /[ \t\n]/.test(text[p] as string)) {
      p += 1;
    }
  };
  skipSpace();
  let href = '';
  if (p < hi && text[p] === '<') {
    const close = index.nextOf('>', p + 1);
    if (close < 0 || close >= hi) {
      return undefined;
    }
    // A line break or `<` before the `>` ends it: found by index, before any copy of the destination.
    const newline = index.nextOf('\n', p + 1);
    const angle = index.nextOf('<', p + 1);
    if ((newline >= 0 && newline < close) || (angle >= 0 && angle < close)) {
      return undefined;
    }
    href = text.slice(p + 1, close);
    p = close + 1;
  } else {
    const start = p;
    const end = index.destinationEnd(start, hi);
    if (end < 0) {
      return undefined;
    }
    href = text.slice(start, end);
    p = end;
  }
  const beforeTitle = p;
  skipSpace();
  let title: string | undefined;
  const quote = p < hi ? text[p] : undefined;
  if (p > beforeTitle && (quote === '"' || quote === "'" || quote === '(')) {
    const q = index.nextUnescaped(quote === '(' ? ')' : quote, p + 1);
    if (q < 0 || q >= hi) {
      return undefined;
    }
    title = unescapeText(text.slice(p + 1, q));
    p = q + 1;
    skipSpace();
  }
  if (p >= hi || text[p] !== ')') {
    return undefined;
  }
  return {
    href: unescapeText(href),
    ...(title === undefined ? null : {title}),
    end: p + 1,
  };
}

// Sticky (`y`) patterns read at the current position without copying the rest of the text.
const ANGLE_URL = /<([A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*)>/y;
const ANGLE_EMAIL =
  /<([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*)>/y;
const ENTITY =
  /&(?:#[xX]([0-9a-fA-F]{1,6})|#([0-9]{1,7})|([A-Za-z][A-Za-z0-9]{1,31}));/y;

/**
 * The match of a sticky pattern at `at` that ends by `hi`, or null. Each pattern here has at most one match at a position
 * (a run of one character class ended by a fixed character), so a match running past `hi` means the window has none.
 */
function stickyMatch(
  pattern: RegExp,
  text: string,
  at: number,
  hi: number,
): RegExpExecArray | null {
  pattern.lastIndex = at;
  const match = pattern.exec(text);
  return match !== null && at + match[0].length <= hi ? match : null;
}

/** A link or image whose label is being parsed: what its node needs once the label's inline tree is known. */
interface PendingLink {
  readonly isImage: boolean;
  readonly target: LinkDefinition;
  /** Index just past the link's tail (destination or reference), where its parent window carries on. */
  readonly end: number;
}

/**
 * One window being parsed: the whole text, or a link or image label. Labels are parsed in place on the parser's own stack
 * of frames, never by a call per nesting level, so a label nested 100,000 deep (`![![![…`) never reaches the engine's
 * call stack.
 */
interface Frame {
  readonly scan: InlineScan;
  readonly inLink: boolean;
  /** Where the next read starts. */
  p: number;
  readonly tokens: Token[];
  /** The text run being gathered; joined once when something else follows, never rebuilt piece by piece. */
  pieces: string[];
  /** The link or image this frame's window is the label of (undefined for the whole text). */
  readonly pending: PendingLink | undefined;
}

function openFrame(
  scan: InlineScan,
  inLink: boolean,
  pending: PendingLink | undefined,
): Frame {
  return {scan, inLink, p: scan.lo, tokens: [], pieces: [], pending};
}

function flushText(frame: Frame): void {
  if (frame.pieces.length === 0) {
    return;
  }
  frame.tokens.push({
    k: 'text',
    v:
      frame.pieces.length === 1
        ? (frame.pieces[0] as string)
        : frame.pieces.join(''),
  });
  frame.pieces = [];
}

function pushText(frame: Frame, value: string): void {
  if (value !== '') {
    frame.pieces.push(value);
  }
}

function pushToken(frame: Frame, token: Token): void {
  flushText(frame);
  frame.tokens.push(token);
}

/**
 * Parses inline Markdown. `inLink` turns links off inside a link label (CommonMark: links do not nest).
 *
 * An explicit stack of frames: a link or image found in a window opens a frame for its label (parsed in place, by index,
 * as a text of its own); when the label's frame ends, its tree becomes the link's children or the image's alt and the
 * window below carries on after the link. Same results as parsing each label by a recursive call on a copy of it, which
 * overflowed the call stack at ~2,000 nested images and copied each label once per level.
 */
export function parseInline(
  text: string,
  context: InlineContext,
  inLink = false,
): InlineNode[] {
  const index = new TextIndex(text);
  const stack: Frame[] = [
    openFrame(new InlineScan(index, 0, text.length, null), inLink, undefined),
  ];
  for (;;) {
    const frame = stack[stack.length - 1] as Frame;
    const label = readWindow(frame, context);
    if (label !== undefined) {
      stack.push(label);
      continue;
    }
    stack.pop();
    flushText(frame);
    const nodes = toNodes(processEmphasis(frame.tokens));
    const below = stack[stack.length - 1];
    const {pending} = frame;
    if (below === undefined || pending === undefined) {
      return context.autolink && !frame.inLink
        ? autolinkLiterals(nodes)
        : nodes;
    }
    const titled =
      pending.target.title === undefined ? null : {title: pending.target.title};
    if (pending.isImage) {
      // An image inside another image's label only ever becomes part of that image's alt, so its alt stays in parts
      // until an image outside any image label joins them: N nested images with words at each level join once, not
      // once per level (~N²/2 characters).
      const alt = altParts(nodes);
      const nested = below.pending?.isImage === true;
      const image: InlineNode = {
        type: 'image',
        src: pending.target.href,
        alt: nested ? '' : joinParts(alt),
        ...titled,
      };
      if (nested) {
        PENDING_ALTS.set(image, alt);
      }
      pushToken(below, {k: 'node', n: image, d: 0});
    } else {
      pushToken(below, {
        k: 'node',
        n: {
          type: 'link',
          href: pending.target.href,
          ...titled,
          children: nodes,
        },
        d: 1,
      });
    }
    below.p = pending.end;
  }
}

/**
 * Reads a frame's window from `frame.p` until it ends (undefined) or a link or image whose label must be parsed first
 * starts (its label's frame; `frame.p` is then the link's start).
 */
function readWindow(frame: Frame, context: InlineContext): Frame | undefined {
  const {scan, inLink, tokens} = frame;
  const {text, index, lo, hi} = scan;
  /** The character at `i`, or undefined at or past the window's end (a label reads as a text of its own). */
  const at = (i: number): string | undefined => (i < hi ? text[i] : undefined);
  let p = frame.p;
  while (p < hi) {
    const special = Math.min(index.nextSpecial(p), hi);
    if (special !== p) {
      pushText(frame, text.slice(p, special));
      p = special;
      continue;
    }
    const ch = text[p] as string;
    if (ch === '\\') {
      const next = at(p + 1) ?? '';
      if (next === '\n') {
        pushToken(frame, {k: 'node', n: {type: 'break'}, d: 0});
        p += 2;
        while (at(p) === ' ' || at(p) === '\t') {
          p += 1;
        }
      } else if (next !== '' && ASCII_PUNCTUATION.includes(next)) {
        pushText(frame, next);
        p += 2;
      } else {
        pushText(frame, '\\');
        p += 1;
      }
      continue;
    }
    if (ch === '`') {
      const run = backtickRun(text, p, hi);
      const end = scan.codeSpanEnd(p, run);
      if (end < 0) {
        pushText(frame, '`'.repeat(run));
        p += run;
        continue;
      }
      let value = text.slice(p + run, end - run).replace(/\n/g, ' ');
      if (
        value.length >= 2 &&
        value.startsWith(' ') &&
        value.endsWith(' ') &&
        value.trim() !== ''
      ) {
        value = value.slice(1, -1);
      }
      pushToken(frame, {k: 'node', n: {type: 'code', value}, d: 0});
      p = end;
      continue;
    }
    if (ch === '*' || ch === '_' || ch === '~') {
      let run = 0;
      while (at(p + run) === ch) {
        run += 1;
      }
      if (ch === '~' && run > 2) {
        pushText(frame, ch.repeat(run));
        p += run;
        continue;
      }
      const before = p > lo ? (text[p - 1] as string) : '';
      const after = at(p + run) ?? '';
      const leftFlanking =
        !isWhitespace(after) &&
        (!isPunctuation(after) ||
          isWhitespace(before) ||
          isPunctuation(before));
      const rightFlanking =
        !isWhitespace(before) &&
        (!isPunctuation(before) || isWhitespace(after) || isPunctuation(after));
      const canOpen =
        ch === '_'
          ? leftFlanking && (!rightFlanking || isPunctuation(before))
          : leftFlanking;
      const canClose =
        ch === '_'
          ? rightFlanking && (!leftFlanking || isPunctuation(after))
          : rightFlanking;
      pushToken(frame, {
        k: 'delim',
        ch,
        count: run,
        orig: run,
        canOpen,
        canClose,
      });
      p += run;
      continue;
    }
    if (ch === '!') {
      // Only `![` may start an image. A bare `!` is text: it once fell through to the line-break branch below, which
      // read it as a soft break ("up! This" drew "up This").
      const link =
        at(p + 1) === '[' ? resolveLink(scan, p + 1, context) : undefined;
      if (link) {
        frame.p = p;
        return openFrame(new InlineScan(index, p + 2, link.close, scan), true, {
          isImage: true,
          target: link.target,
          end: link.end,
        });
      }
      pushText(frame, '!');
      p += 1;
      continue;
    }
    if (ch === '[') {
      const link = inLink ? undefined : resolveLink(scan, p, context);
      if (link) {
        frame.p = p;
        return openFrame(new InlineScan(index, p + 1, link.close, scan), true, {
          isImage: false,
          target: link.target,
          end: link.end,
        });
      }
      pushText(frame, '[');
      p += 1;
      continue;
    }
    if (ch === '<') {
      const angle = inLink ? null : stickyMatch(ANGLE_URL, text, p, hi);
      const url = angle && !hasControl(angle[1] as string) ? angle : null;
      const email =
        inLink || url ? null : stickyMatch(ANGLE_EMAIL, text, p, hi);
      if (url) {
        const target = url[1] as string;
        pushToken(frame, {
          k: 'node',
          n: {
            type: 'link',
            href: target,
            children: [{type: 'text', value: target}],
          },
          d: 1,
        });
        p += url[0].length;
      } else if (email) {
        const address = email[1] as string;
        pushToken(frame, {
          k: 'node',
          n: {
            type: 'link',
            href: `mailto:${address}`,
            children: [{type: 'text', value: address}],
          },
          d: 1,
        });
        p += email[0].length;
      } else {
        // Raw HTML is never rendered: the angle bracket stays as written text.
        pushText(frame, '<');
        p += 1;
      }
      continue;
    }
    if (ch === '&') {
      const entity = stickyMatch(ENTITY, text, p, hi);
      const decoded =
        entity === null
          ? undefined
          : entity[1] !== undefined
            ? decodeCodePoint(parseInt(entity[1], 16))
            : entity[2] !== undefined
              ? decodeCodePoint(parseInt(entity[2], 10))
              : decodeNamedReference(entity[3] as string);
      if (entity && decoded !== undefined) {
        pushText(frame, decoded);
        p += entity[0].length;
      } else {
        pushText(frame, '&');
        p += 1;
      }
      continue;
    }
    // Every other special character is handled above, so here ch === '\n': a hard break after two or more spaces, else a
    // soft break; trailing and leading spaces go.
    flushText(frame);
    const last = tokens[tokens.length - 1];
    let hard = false;
    if (last?.k === 'text') {
      // Counted back by index: `/[ \t]*$/` retries every space of a long run before failing at the run's end.
      let kept = last.v.length;
      while (
        kept > 0 &&
        (last.v[kept - 1] === ' ' || last.v[kept - 1] === '\t')
      ) {
        kept -= 1;
      }
      const trailing = last.v.length - kept;
      hard = trailing >= 2;
      last.v = last.v.slice(0, last.v.length - trailing);
      if (last.v === '') {
        tokens.pop();
      }
    }
    pushToken(frame, {
      k: 'node',
      n: {type: hard ? 'break' : 'softbreak'},
      d: 0,
    });
    p += 1;
    while (at(p) === ' ' || at(p) === '\t') {
      p += 1;
    }
  }
  frame.p = p;
  return undefined;
}

/**
 * The target of the link or image whose label opens with the `[` at `open` (its `]`, the definition it points to, and the
 * index just past its tail), or undefined when it is not a link. The label itself is parsed by the caller, in place.
 */
function resolveLink(
  scan: InlineScan,
  open: number,
  context: InlineContext,
): {close: number; target: LinkDefinition; end: number} | undefined {
  const {text, index, hi} = scan;
  const close = scan.labelEnd(open);
  if (close < 0) {
    return undefined;
  }
  const {definitions} = context;
  // The label is copied only to look it up among the definitions (there may be none to look in).
  const lookUp = (label: () => string): LinkDefinition | undefined =>
    definitions.size === 0
      ? undefined
      : definitions.get(normalizeLabel(label()));
  const label = () => text.slice(open + 1, close);
  let target: LinkDefinition | undefined;
  let end = close + 1;
  if (end < hi && text[end] === '(') {
    const destination = inlineDestination(index, end, hi);
    if (destination) {
      target = {
        href: destination.href,
        ...(destination.title === undefined
          ? null
          : {title: destination.title}),
      };
      end = destination.end;
    }
  }
  if (!target && end < hi && text[end] === '[') {
    const found = index.nextOf(']', end + 1);
    const refClose = found < hi ? found : -1;
    if (refClose >= 0) {
      const refStart = end + 1;
      const ref = lookUp(() => {
        const written = text.slice(refStart, refClose);
        return written === '' ? label() : written;
      });
      if (ref) {
        target = ref;
        end = refClose + 1;
      }
    }
  }
  if (!target) {
    target = lookUp(label);
    end = close + 1;
  }
  if (!target) {
    return undefined;
  }
  return {close, target, end};
}

function delimText(
  token: Extract<Token, {k: 'delim'}>,
  count = token.count,
): Token {
  return {k: 'text', v: token.ch.repeat(count)};
}

/**
 * CommonMark "process emphasis" over the token list (openers bottom per kind, rule of three, GFM tildes); returns the
 * tokens left, in order. The list is linked by slot (`prev`/`next`), so a match collapses the tokens between its opener
 * and closer into one node in place: a paragraph of 32,000 emphasis pairs once took 22 s re-splicing one array per pair.
 * `pos` orders slots (a slot's index; a slot added beside its neighbours takes its left neighbour's), and each
 * `bottoms` entry is a position: no opener at or before it can match that kind of closer.
 */
function processEmphasis(input: readonly Token[]): Token[] {
  const tokens: Token[] = input.slice();
  const pos: number[] = tokens.map((_, index) => index);
  const prev: number[] = tokens.map((_, index) => index - 1);
  const next: number[] = tokens.map((_, index) =>
    index + 1 < tokens.length ? index + 1 : -1,
  );
  let head = tokens.length > 0 ? 0 : -1;
  const link = (a: number, b: number) => {
    if (a === -1) {
      head = b;
    } else {
      next[a] = b;
    }
    if (b !== -1) {
      prev[b] = a;
    }
  };
  const unlink = (slot: number) =>
    link(prev[slot] as number, next[slot] as number);
  /**
   * A new slot between `a` and `b` (adjacent slots, `a` before `b`). It takes `a`'s position: an inserted slot is text or a
   * node, never an opener, so a search that stops at it loses nothing (and no halving runs out of float precision).
   */
  const insert = (token: Token, a: number, b: number): number => {
    const slot = tokens.length;
    tokens.push(token);
    pos.push(pos[a] as number);
    prev.push(a);
    next.push(b);
    link(a, slot);
    link(slot, b);
    return slot;
  };
  const bottoms = new Map<string, number>();
  let c = head;
  while (c !== -1) {
    const closer = tokens[c] as Token;
    if (closer.k !== 'delim' || !closer.canClose || closer.count === 0) {
      c = next[c] as number;
      continue;
    }
    const key = `${closer.ch}${closer.canOpen ? 1 : 0}${closer.orig % 3}`;
    const bottom = bottoms.get(key) ?? -1;
    let found = -1;
    for (
      let o = prev[c] as number;
      o !== -1 && (pos[o] as number) > bottom;
      o = prev[o] as number
    ) {
      const opener = tokens[o] as Token;
      if (
        opener.k !== 'delim' ||
        opener.ch !== closer.ch ||
        !opener.canOpen ||
        opener.count === 0
      ) {
        continue;
      }
      if (closer.ch === '~') {
        if (opener.count === closer.count) {
          found = o;
          break;
        }
        continue;
      }
      const ruleOfThree =
        (opener.canClose || closer.canOpen) &&
        (opener.orig + closer.orig) % 3 === 0 &&
        !(opener.orig % 3 === 0 && closer.orig % 3 === 0);
      if (!ruleOfThree) {
        found = o;
        break;
      }
    }
    if (found < 0) {
      const before = prev[c] as number;
      bottoms.set(key, before === -1 ? -1 : (pos[before] as number));
      if (!closer.canOpen) {
        tokens[c] = delimText(closer);
      }
      c = next[c] as number;
      continue;
    }
    const opener = tokens[found] as Extract<Token, {k: 'delim'}>;
    // core: `***text***` draws strong around emphasis (the order RichText draws), so the inner pair is emphasis.
    const use =
      closer.ch === '~'
        ? closer.count
        : opener.orig === 3 &&
            closer.orig === 3 &&
            opener.count === 3 &&
            closer.count === 3
          ? 1
          : opener.count >= 2 && closer.count >= 2
            ? 2
            : 1;
    const innerSlots: number[] = [];
    for (let i = next[found] as number; i !== c; i = next[i] as number) {
      innerSlots.push(i);
    }
    const inner = innerSlots.map(slot => {
      const token = tokens[slot] as Token;
      return token.k === 'delim' ? delimText(token) : token;
    });
    const depth =
      1 +
      inner.reduce(
        (max, token) => (token.k === 'node' ? Math.max(max, token.d) : max),
        0,
      );
    if (depth > MAX_EMPHASIS_DEPTH) {
      // Too deep: the delimiters stay as written text around the inner tokens.
      innerSlots.forEach((slot, index) => {
        tokens[slot] = inner[index] as Token;
      });
      insert(delimText(opener, use), found, (innerSlots[0] ?? c) as number);
      insert(delimText(closer, use), prev[c] as number, c);
    } else {
      const node: Token = {
        k: 'node',
        n: {
          type:
            closer.ch === '~' ? 'delete' : use === 2 ? 'strong' : 'emphasis',
          children: toNodes(inner),
        },
        d: depth,
      };
      const first = innerSlots[0];
      if (first === undefined) {
        insert(node, found, c);
      } else {
        tokens[first] = node;
        link(found, first);
        link(first, c);
      }
    }
    opener.count -= use;
    closer.count -= use;
    const openerPos = pos[found] as number;
    for (const [k, b] of bottoms) {
      if (b > openerPos) {
        bottoms.set(k, openerPos);
      }
    }
    if (opener.count === 0) {
      const before = prev[found] as number;
      unlink(found);
      for (const [k, b] of bottoms) {
        if (b >= openerPos) {
          bottoms.set(k, before === -1 ? -1 : (pos[before] as number));
        }
      }
    }
    if (closer.count === 0) {
      const after = next[c] as number;
      unlink(c);
      c = after;
    }
  }
  const out: Token[] = [];
  for (let i = head; i !== -1; i = next[i] as number) {
    out.push(tokens[i] as Token);
  }
  return out;
}

function toNodes(tokens: readonly Token[]): InlineNode[] {
  const out: InlineNode[] = [];
  // Neighbouring text (a run beside unmatched delimiters) is joined once, not rebuilt per neighbour.
  let pieces: string[] = [];
  const flushText = () => {
    if (pieces.length === 0) {
      return;
    }
    out.push({
      type: 'text',
      value: pieces.length === 1 ? (pieces[0] as string) : pieces.join(''),
    });
    pieces = [];
  };
  for (const token of tokens) {
    if (token.k === 'node') {
      flushText();
      out.push(token.n);
      continue;
    }
    const value = token.k === 'text' ? token.v : token.ch.repeat(token.count);
    if (value !== '') {
      pieces.push(value);
    }
  }
  flushText();
  return out;
}

// GFM autolink literals (extension "autolink"): www., http(s):// and bare email addresses in plain text.
// GFM's literal is `(?:https?:\/\/|www\.)[^\s<]*|[A-Za-z0-9._+-]+@[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+` read left to right;
// as one regular expression its address branch retries a long run of address characters with no `@` from every one
// of its characters (40,000 letters: 1.9 s). `LiteralFinder` finds the same matches from the `@` signs instead.
const URL_LITERAL = /(?:https?:\/\/|www\.)[^\s<]*/g;
const ADDRESS_DOMAIN = /[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+/y;
const ADDRESS_CHARACTER = /[A-Za-z0-9._+-]/;

/**
 * The next GFM literal at or after a position, as the combined pattern's global `exec` finds it. `splitLiterals` asks with
 * a position that only moves forward, so each search's answer is kept until the walk passes it.
 */
class LiteralFinder {
  private readonly value: string;
  private url: {from: number; index: number; text: string} | null = null;
  private address: {
    from: number;
    at: number;
    start: number;
    end: number;
  } | null = null;

  constructor(value: string) {
    this.value = value;
  }

  next(from: number): {index: number; text: string} | null {
    const url = this.nextUrl(from);
    const address = this.nextAddress(from);
    // At one position the URL branch is tried first.
    if (url !== null && (address === null || url.index <= address.start)) {
      return url;
    }
    if (address === null) {
      return null;
    }
    return {
      index: address.start,
      text: this.value.slice(address.start, address.end),
    };
  }

  private nextUrl(from: number): {index: number; text: string} | null {
    const known = this.url;
    if (
      known === null ||
      from < known.from ||
      (known.index >= 0 && from > known.index)
    ) {
      URL_LITERAL.lastIndex = from;
      const match = URL_LITERAL.exec(this.value);
      this.url = {
        from,
        index: match === null ? -1 : match.index,
        text: match === null ? '' : match[0],
      };
    }
    const {index, text} = this.url as {index: number; text: string};
    return index < 0 ? null : {index, text};
  }

  /** The first `@` with address characters before it (from `from` on) and a domain after it; the match starts that run. */
  private nextAddress(from: number): {start: number; end: number} | null {
    const known = this.address;
    if (
      known !== null &&
      from >= known.from &&
      (known.at < 0 || from < known.at)
    ) {
      return known.at < 0
        ? null
        : {start: Math.max(from, known.start), end: known.end};
    }
    const {value} = this;
    for (
      let at = value.indexOf('@', from);
      at >= 0;
      at = value.indexOf('@', at + 1)
    ) {
      let start = at;
      while (
        start > from &&
        ADDRESS_CHARACTER.test(value[start - 1] as string)
      ) {
        start -= 1;
      }
      if (start === at) {
        continue;
      }
      ADDRESS_DOMAIN.lastIndex = at + 1;
      if (ADDRESS_DOMAIN.exec(value) === null) {
        continue;
      }
      this.address = {from, at, start, end: ADDRESS_DOMAIN.lastIndex};
      return {start, end: ADDRESS_DOMAIN.lastIndex};
    }
    this.address = {from, at: -1, start: -1, end: -1};
    return null;
  }
}

/**
 * The candidate without its trailing punctuation (GFM): entity references, `?!.,:*_~'"`, and a `)` without its `(`. Reads
 * back from the end by index, so a long tail costs one pass (it once re-sliced and re-split the candidate per character:
 * 50,000 trailing `)` took 18 s).
 */
function trimTrail(candidate: string): string {
  let end = candidate.length;
  let opens = -1;
  let closes = 0;
  for (;;) {
    if (candidate[end - 1] === ';') {
      let q = end - 2;
      while (q >= 0 && /[A-Za-z0-9]/.test(candidate[q] as string)) {
        q -= 1;
      }
      if (q < end - 2 && q >= 0 && candidate[q] === '&') {
        end = q;
        continue;
      }
    }
    const last = candidate[end - 1];
    if (last !== undefined && '?!.,:*_~\'"'.includes(last)) {
      end -= 1;
      continue;
    }
    if (last === ')') {
      if (opens < 0) {
        opens = 0;
        for (let i = 0; i < end; i += 1) {
          if (candidate[i] === '(') {
            opens += 1;
          } else if (candidate[i] === ')') {
            closes += 1;
          }
        }
      }
      if (closes > opens) {
        end -= 1;
        closes -= 1;
        continue;
      }
    }
    return end === candidate.length ? candidate : candidate.slice(0, end);
  }
}

function validDomain(domain: string): boolean {
  const parts = domain.split('.');
  if (parts.some(part => part === '' || !/^[A-Za-z0-9_-]+$/.test(part))) {
    return false;
  }
  return parts.slice(-2).every(part => !part.includes('_'));
}

function linkLiteral(match: string): {text: string; href: string} | undefined {
  if (match.includes('@') && !/^(?:https?:\/\/|www\.)/.test(match)) {
    const text = match.replace(/\.+$/, '');
    if (/[-_]$/.test(text) || !text.includes('.', text.indexOf('@'))) {
      return undefined;
    }
    return {text, href: `mailto:${text}`};
  }
  const text = trimTrail(match);
  const withoutScheme = text.replace(/^https?:\/\//, '');
  const domain = withoutScheme.split(/[/?#]/)[0] ?? '';
  if (
    !validDomain(domain) ||
    (text.startsWith('www.') && domain.split('.').length < 2) ||
    withoutScheme === ''
  ) {
    return undefined;
  }
  return {text, href: text.startsWith('www.') ? `http://${text}` : text};
}

function splitLiterals(value: string): InlineNode[] {
  const out: InlineNode[] = [];
  const finder = new LiteralFinder(value);
  let last = 0;
  let from = 0;
  for (let m = finder.next(from); m; m = finder.next(from)) {
    from = m.index + m.text.length;
    const before = m.index > 0 ? (value[m.index - 1] as string) : '';
    if (before !== '' && !/[\s*_~(]/.test(before)) {
      continue;
    }
    const found = linkLiteral(m.text);
    if (!found) {
      continue;
    }
    if (m.index > last) {
      out.push({type: 'text', value: value.slice(last, m.index)});
    }
    out.push({
      type: 'link',
      href: found.href,
      children: [{type: 'text', value: found.text}],
    });
    last = m.index + found.text.length;
    from = last;
  }
  if (last === 0) {
    return [{type: 'text', value}];
  }
  if (last < value.length) {
    out.push({type: 'text', value: value.slice(last)});
  }
  return out;
}

/** Literal autolinks in text nodes, skipping code, links and image alt text (as GFM does). */
export function autolinkLiterals(nodes: readonly InlineNode[]): InlineNode[] {
  return nodes.flatMap((node): InlineNode[] => {
    if (node.type === 'text') {
      return splitLiterals(node.value);
    }
    if (
      node.type === 'strong' ||
      node.type === 'emphasis' ||
      node.type === 'delete'
    ) {
      return [{type: node.type, children: autolinkLiterals(node.children)}];
    }
    return [node];
  });
}
