// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Markdown inline parser in its recursive form, kept as the test oracle: it parses each link and image label by a recursive call on a copy of the
 * label, so ~2,000 nested images overflow the call stack. The library's parser must build the same trees on every input
 * this one handles (src/Markdown/internal/inlineNesting.test.ts). Test-only; never imported by the library.
 */
import {
  decodeCodePoint,
  decodeNamedReference,
} from '../src/Markdown/internal/entities';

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

/** The words of an inline tree, as a screen reader or an image alt reads them. */
export function plainText(nodes: readonly InlineNode[]): string {
  return nodes
    .map(node => {
      switch (node.type) {
        case 'text':
        case 'code':
          return node.value;
        case 'image':
          return node.alt;
        case 'break':
          return '\n';
        case 'softbreak':
          return ' ';
        default:
          return plainText(node.children);
      }
    })
    .join('');
}

function backtickRun(text: string, at: number): number {
  let run = 0;
  while (text[at + run] === '`') {
    run += 1;
  }
  return run;
}

/**
 * One text's lookups, each built once on first use, so the parser stays linear in the text's length: an unclosed `[` or
 * backtick run is not scanned to the end of the text once per bracket or run (which would take 9 s on a text of
 * 32,000 unclosed `[`).
 * Nothing here copies the text (Hermes copies a string slice; see the CodeBlock lexer's note).
 */
class InlineScan {
  /** Maximal backtick runs' start indices, by run length, ascending. */
  private runs: Map<number, number[]> | null = null;
  /** The `]` closing each `[` (-1: unclosed; -2: not a token start as seen from `closersFrom`). */
  private closers: Int32Array | null = null;
  private closersFrom = -1;

  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  /** Index just past the closing backtick run of the code span opened by `length` backticks at `start`, or -1. */
  codeSpanEnd(start: number, length: number): number {
    if (this.runs === null) {
      const runs = new Map<number, number[]>();
      const {text} = this;
      for (let p = text.indexOf('`'); p >= 0; p = text.indexOf('`', p)) {
        const run = backtickRun(text, p);
        const list = runs.get(run);
        if (list === undefined) {
          runs.set(run, [p]);
        } else {
          list.push(p);
        }
        p += run;
      }
      this.runs = runs;
    }
    // The closer is the first maximal run of exactly `length` backticks after the opener (CommonMark code spans).
    const list = this.runs.get(length);
    if (list === undefined) {
      return -1;
    }
    const from = start + length;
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
    return lo < list.length ? (list[lo] as number) + length : -1;
  }

  /**
   * Index of the `]` closing the link label opened at `open`, skipping escapes and code spans; -1 when unbalanced. One
   * pass pairs every bracket (a stack is the same depth count a scan from each `[` makes); a `[` that pass did not reach
   * as a token start (it read it as escaped or inside a code span, seen from an earlier start) gets a pass from itself.
   */
  labelEnd(open: number): number {
    if (
      this.closers === null ||
      open < this.closersFrom ||
      this.closers[open] === -2
    ) {
      this.pairBrackets(open);
    }
    return (this.closers as Int32Array)[open] as number;
  }

  private pairBrackets(from: number): void {
    const {text} = this;
    const closers = new Int32Array(text.length).fill(-2);
    const open: number[] = [];
    for (let p = from; p < text.length; p += 1) {
      const ch = text[p];
      if (ch === '\\') {
        p += 1;
      } else if (ch === '`') {
        const run = backtickRun(text, p);
        const end = this.codeSpanEnd(p, run);
        p = end < 0 ? p + run - 1 : end - 1;
      } else if (ch === '[') {
        closers[p] = -1;
        open.push(p);
      } else if (ch === ']') {
        const opener = open.pop();
        if (opener !== undefined) {
          closers[opener] = p;
        }
      }
    }
    this.closers = closers;
    this.closersFrom = from;
  }
}

interface Destination {
  readonly href: string;
  readonly title?: string;
  readonly end: number;
}

/** Parses `(destination "title")` starting at the `(`; undefined when it is not an inline link tail. */
function inlineDestination(
  text: string,
  open: number,
): Destination | undefined {
  let p = open + 1;
  const skipSpace = () => {
    while (p < text.length && /[ \t\n]/.test(text[p] as string)) {
      p += 1;
    }
  };
  skipSpace();
  let href = '';
  if (text[p] === '<') {
    const close = text.indexOf('>', p + 1);
    if (close < 0) {
      return undefined;
    }
    href = text.slice(p + 1, close);
    if (/[\n<]/.test(href)) {
      return undefined;
    }
    p = close + 1;
  } else {
    const start = p;
    let parens = 0;
    while (p < text.length) {
      const ch = text[p] as string;
      if (
        ch === '\\' &&
        p + 1 < text.length &&
        ASCII_PUNCTUATION.includes(text[p + 1] as string)
      ) {
        p += 2;
        continue;
      }
      if (/\s/.test(ch) || hasControl(ch)) {
        break;
      }
      if (ch === '(') {
        parens += 1;
      }
      if (ch === ')') {
        if (parens === 0) {
          break;
        }
        parens -= 1;
      }
      p += 1;
    }
    if (parens !== 0) {
      return undefined;
    }
    href = text.slice(start, p);
  }
  const beforeTitle = p;
  skipSpace();
  let title: string | undefined;
  const quote = text[p];
  if (p > beforeTitle && (quote === '"' || quote === "'" || quote === '(')) {
    const closing = quote === '(' ? ')' : quote;
    let q = p + 1;
    while (q < text.length && text[q] !== closing) {
      q += text[q] === '\\' ? 2 : 1;
    }
    if (q >= text.length) {
      return undefined;
    }
    title = unescapeText(text.slice(p + 1, q));
    p = q + 1;
    skipSpace();
  }
  if (text[p] !== ')') {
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

function stickyMatch(
  pattern: RegExp,
  text: string,
  at: number,
): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

/** Parses inline Markdown. `inLink` turns links off inside a link label (CommonMark: links do not nest). */
export function parseInline(
  text: string,
  context: InlineContext,
  inLink = false,
): InlineNode[] {
  const scan = new InlineScan(text);
  const tokens: Token[] = [];
  // A text run gathers its pieces and is joined once when something else follows: never rebuilt piece by piece.
  let pieces: string[] = [];
  const flushText = () => {
    if (pieces.length === 0) {
      return;
    }
    tokens.push({
      k: 'text',
      v: pieces.length === 1 ? (pieces[0] as string) : pieces.join(''),
    });
    pieces = [];
  };
  const pushText = (value: string) => {
    if (value !== '') {
      pieces.push(value);
    }
  };
  const push = (token: Token) => {
    flushText();
    tokens.push(token);
  };
  let p = 0;
  while (p < text.length) {
    SPECIAL.lastIndex = p;
    const special = SPECIAL.exec(text)?.index ?? text.length;
    if (special !== p) {
      pushText(text.slice(p, special));
      p = special;
      continue;
    }
    const ch = text[p] as string;
    if (ch === '\\') {
      const next = text[p + 1] ?? '';
      if (next === '\n') {
        push({k: 'node', n: {type: 'break'}, d: 0});
        p += 2;
        while (text[p] === ' ' || text[p] === '\t') {
          p += 1;
        }
      } else if (next !== '' && ASCII_PUNCTUATION.includes(next)) {
        pushText(next);
        p += 2;
      } else {
        pushText('\\');
        p += 1;
      }
      continue;
    }
    if (ch === '`') {
      const run = backtickRun(text, p);
      const end = scan.codeSpanEnd(p, run);
      if (end < 0) {
        pushText('`'.repeat(run));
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
      push({k: 'node', n: {type: 'code', value}, d: 0});
      p = end;
      continue;
    }
    if (ch === '*' || ch === '_' || ch === '~') {
      let run = 0;
      while (text[p + run] === ch) {
        run += 1;
      }
      if (ch === '~' && run > 2) {
        pushText(ch.repeat(run));
        p += run;
        continue;
      }
      const before = p > 0 ? (text[p - 1] as string) : '';
      const after = text[p + run] ?? '';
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
      push({k: 'delim', ch, count: run, orig: run, canOpen, canClose});
      p += run;
      continue;
    }
    if (ch === '!') {
      // Only `![` may start an image. A bare `!` is text: it once fell through to the line-break branch below, which
      // read it as a soft break ("up! This" drew "up This").
      const link =
        text[p + 1] === '[' ? tryLink(scan, p + 1, true, context) : undefined;
      if (link) {
        push({k: 'node', n: link.node, d: 0});
        p = link.end;
      } else {
        pushText('!');
        p += 1;
      }
      continue;
    }
    if (ch === '[') {
      const link = inLink ? undefined : tryLink(scan, p, false, context);
      if (link) {
        push({k: 'node', n: link.node, d: 1});
        p = link.end;
      } else {
        pushText('[');
        p += 1;
      }
      continue;
    }
    if (ch === '<') {
      const angle = inLink ? null : stickyMatch(ANGLE_URL, text, p);
      const url = angle && !hasControl(angle[1] as string) ? angle : null;
      const email = inLink || url ? null : stickyMatch(ANGLE_EMAIL, text, p);
      if (url) {
        const target = url[1] as string;
        push({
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
        push({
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
        pushText('<');
        p += 1;
      }
      continue;
    }
    if (ch === '&') {
      const entity = stickyMatch(ENTITY, text, p);
      const decoded =
        entity === null
          ? undefined
          : entity[1] !== undefined
            ? decodeCodePoint(parseInt(entity[1], 16))
            : entity[2] !== undefined
              ? decodeCodePoint(parseInt(entity[2], 10))
              : decodeNamedReference(entity[3] as string);
      if (entity && decoded !== undefined) {
        pushText(decoded);
        p += entity[0].length;
      } else {
        pushText('&');
        p += 1;
      }
      continue;
    }
    // Every other special character is handled above, so here ch === '\n': a hard break after two or more spaces, else a
    // soft break; trailing and leading spaces go.
    flushText();
    const last = tokens[tokens.length - 1];
    let hard = false;
    if (last?.k === 'text') {
      const trailing = /[ \t]*$/.exec(last.v)?.[0].length ?? 0;
      hard = trailing >= 2;
      last.v = last.v.slice(0, last.v.length - trailing);
      if (last.v === '') {
        tokens.pop();
      }
    }
    push({k: 'node', n: {type: hard ? 'break' : 'softbreak'}, d: 0});
    p += 1;
    while (text[p] === ' ' || text[p] === '\t') {
      p += 1;
    }
  }
  flushText();
  const nodes = toNodes(processEmphasis(tokens));
  return context.autolink && !inLink ? autolinkLiterals(nodes) : nodes;
}

function tryLink(
  scan: InlineScan,
  open: number,
  isImage: boolean,
  context: InlineContext,
): {node: InlineNode; end: number} | undefined {
  const {text} = scan;
  const close = scan.labelEnd(open);
  if (close < 0) {
    return undefined;
  }
  const label = text.slice(open + 1, close);
  let target: LinkDefinition | undefined;
  let end = close + 1;
  if (text[end] === '(') {
    const destination = inlineDestination(text, end);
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
  if (!target && text[end] === '[') {
    const refClose = text.indexOf(']', end + 1);
    if (refClose >= 0) {
      const ref = text.slice(end + 1, refClose);
      const found = context.definitions.get(
        normalizeLabel(ref === '' ? label : ref),
      );
      if (found) {
        target = found;
        end = refClose + 1;
      }
    }
  }
  if (!target) {
    target = context.definitions.get(normalizeLabel(label));
    end = close + 1;
  }
  if (!target) {
    return undefined;
  }
  const titled = target.title === undefined ? null : {title: target.title};
  if (isImage) {
    const alt = plainText(
      parseInline(
        label,
        {definitions: context.definitions, autolink: false},
        true,
      ),
    );
    return {node: {type: 'image', src: target.href, alt, ...titled}, end};
  }
  return {
    node: {
      type: 'link',
      href: target.href,
      ...titled,
      children: parseInline(label, context, true),
    },
    end,
  };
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
 * `pos` orders slots (a slot's index; a slot added beside its neighbours gets a position between theirs), and each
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
  /** A new slot between `a` and `b` (adjacent slots, `a` before `b`). */
  const insert = (token: Token, a: number, b: number): number => {
    const slot = tokens.length;
    tokens.push(token);
    pos.push(((pos[a] as number) + (pos[b] as number)) / 2);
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
const LITERAL =
  /(?:https?:\/\/|www\.)[^\s<]*|[A-Za-z0-9._+-]+@[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+/g;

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
  let last = 0;
  LITERAL.lastIndex = 0;
  for (let m = LITERAL.exec(value); m; m = LITERAL.exec(value)) {
    const before = m.index > 0 ? (value[m.index - 1] as string) : '';
    if (before !== '' && !/[\s*_~(]/.test(before)) {
      continue;
    }
    const found = linkLiteral(m[0]);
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
    LITERAL.lastIndex = last;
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
