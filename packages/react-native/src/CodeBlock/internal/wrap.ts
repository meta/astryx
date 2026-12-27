// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CodeBlock/internal/wrap.ts
 * @input One line of lexer tokens (`highlightLines(…, {keepTokens: true})`), for a block with `isWrapped`
 * @output The same line as merged spans whose text tells the platform text layout where a wrapped line may break
 * @position Private to CodeBlock. React Native's Text breaks a wrapped line at spaces and at the Unicode line-break
 *   opportunities (after `/`, `-`, `(` …), and inside a run with no opportunity left it breaks between characters, so
 *   `navigation.navigate('Settings');` broke inside the string as `'Setting` / `s'` (round 6). This marks the line
 *   instead of measuring it (no width is known while rendering):
 *   - between two tokens where code may break (after `(`, `[`, `{`, `,`, `;`, before a word or a string) it inserts a
 *     ZERO WIDTH SPACE, a break opportunity that draws nothing;
 *   - inside a token it removes the opportunities: a space becomes a NO-BREAK SPACE and a WORD JOINER sits beside every
 *     ASCII punctuation mark, so the layout keeps the token whole on the next line when it fits there; only a token
 *     wider than the whole line is still broken inside, by the layout's own last-resort break.
 *   Comments and unstyled runs that contain spaces (plain text, diff headers) are prose: left as they are, they wrap at
 *   their spaces. Operators and member access stay joined to their operands (`a.b`, `x=>y`, `-1`).
 *   - a multi-character operator or tag mark (`JOINED_SEQUENCES`: `/>`, `</`, `=>`, `===`, `!==`, `&&`, `||`, `?.`,
 *     `??`, `...` …) is never split, wherever it falls: inside a token, across two tokens (`?` + `.`) or in prose
 *     (round 7: `heading="My App" />}` broke as `/` | `>}`). A WORD JOINER sits between its characters.
 *   The block's accessibility value carries the raw lines, so the inserted characters are never spoken; what a device
 *   draws is not measured here.
 */
import type {Span} from './tokenize';

/** A break opportunity that draws nothing (U+200B). */
export const BREAK = '\u200B';
/** No break on either side (U+2060). */
export const JOIN = '\u2060';
/** A space with no break opportunity (U+00A0). */
export const NO_BREAK_SPACE = '\u00A0';

const SPACE = /^[ \t]+$/;
const ASCII_PUNCT = /[!-/:-@[-`{-~]/;
const isPunct = (ch: string | undefined) =>
  ch !== undefined && ASCII_PUNCT.test(ch);

/**
 * Character sequences a wrapped line never splits: JSX self-closers and closing-tag openers, and multi-character
 * operators. Longest first, so `===` is matched before `==`.
 */
export const JOINED_SEQUENCES: readonly string[] = [
  '>>>=',
  '===',
  '!==',
  '...',
  '**=',
  '??=',
  '&&=',
  '||=',
  '<<=',
  '>>=',
  '>>>',
  '/>',
  '</',
  '=>',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '?.',
  '??',
  '++',
  '--',
  '->',
  '::',
  '**',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '<<',
  '>>',
];

/** The positions inside a line (index of the character after the boundary) that fall inside a joined sequence. */
export function joinedBoundaries(line: string): Set<number> {
  const inside = new Set<number>();
  for (let i = 0; i < line.length;) {
    const sequence = JOINED_SEQUENCES.find(candidate =>
      line.startsWith(candidate, i),
    );
    if (sequence === undefined) {
      i += 1;
      continue;
    }
    for (let k = 1; k < sequence.length; k++) {
      inside.add(i + k);
    }
    i += sequence.length;
  }
  return inside;
}

/** Prose with its joined sequences kept whole (`offset` is the text's index in its line). Spaces stay opportunities. */
function joinSequences(
  text: string,
  offset: number,
  inside: ReadonlySet<number>,
): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && inside.has(offset + i)) {
      out += JOIN;
    }
    out += text[i];
  }
  return out;
}

function isProse(span: Span): boolean {
  return (
    span.role === 'comment' ||
    (span.role === undefined && /\s/.test(span.text) && !SPACE.test(span.text))
  );
}

/** A token kept whole: no break opportunity inside it. */
export function glue(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (i > 0 && (isPunct(ch) || isPunct(text[i - 1]))) {
      out += JOIN;
    }
    out += ch === ' ' ? NO_BREAK_SPACE : ch;
  }
  return out;
}

/** True when the layout may break between these two adjacent tokens. */
export function breaksBetween(prev: Span, next: Span): boolean {
  if (SPACE.test(prev.text) || SPACE.test(next.text)) {
    return false;
  } // a space is an opportunity already
  if (prev.role === 'operator' || next.role === 'operator') {
    return false;
  }
  const last = prev.text[prev.text.length - 1]!;
  const first = next.text[0]!;
  if (last === '.' || last === '<' || last === '/') {
    return false;
  } // member access, an opening tag
  if (/[)\]},;:>/]/.test(first)) {
    return false;
  } // closing marks stay with what they close
  if (first === '.' && last !== ')' && last !== ']') {
    return false;
  } // `a.b` stays; `call().next` may break
  if ((first === '(' || first === '[') && /[\w$)\]'"`]/.test(last)) {
    return false;
  } // a call or an index
  return true;
}

/**
 * One wrapped line: tokens glued, opportunities between them, joined sequences kept whole, adjacent spans of one role
 * merged.
 */
export function wrapSpans(tokens: readonly Span[]): Span[] {
  const inside = joinedBoundaries(tokens.map(token => token.text).join(''));
  const out: Span[] = [];
  const append = (text: string, role: Span['role']) => {
    const last = out[out.length - 1];
    if (last && last.role === role) {
      out[out.length - 1] =
        role === undefined
          ? {text: last.text + text}
          : {text: last.text + text, role};
    } else {
      out.push(role === undefined ? {text} : {text, role});
    }
  };
  let offset = 0;
  tokens.forEach((token, index) => {
    const prev = tokens[index - 1];
    if (prev && inside.has(offset)) {
      append(JOIN, prev.role);
    } else if (prev && breaksBetween(prev, token)) {
      append(BREAK, prev.role);
    }
    const text = SPACE.test(token.text)
      ? token.text
      : isProse(token)
        ? joinSequences(token.text, offset, inside)
        : glue(token.text);
    append(text, token.role);
    offset += token.text.length;
  });
  return out;
}
