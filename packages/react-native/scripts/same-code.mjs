// Copyright (c) Meta Platforms, Inc. and affiliates.

// Whether a committed generated file is the same code as what its generator writes now, whatever layout a formatter
// gave either. Prettier does not print one layout per program: it keeps an object literal expanded when the input had
// a line break after its `{`, and a second pass over its own output can differ from the first. So a generated file
// that a later formatting pass (with any settings) laid out differently is still current when it is the same code.
//
//   codeForm(text) -> string                 the normalised tokens (platform/contracts/normalize.mjs), then the
//                                            comments, in order, each with its whitespace and `*` gutters collapsed
//   sameCode(a, b) -> boolean                same code form
//   sameGenerated(file, current, expected)   exact bytes, or for a TypeScript file the same code form
//
// The token form keeps every name, keyword, value and operator: only quoting, spacing, wrapping, trailing separators
// and optional parentheses (what a formatter changes) do not count. Comments count word for word.

import {normalizeSpecSource} from '../platform/contracts/normalize.mjs';

/** TypeScript and TSX: the files compared as code. Every other file compares as bytes. */
export const CODE_FILE = /\.(ts|tsx|mts|cts)$/;

// A `/` after one of these characters (or at the start) starts a regular expression, not a division.
const REGEX_AFTER = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);

/** The comments of a source, in order: each one's text with line gutters (`*`) and whitespace runs collapsed. */
export function commentsOf(text) {
  const source = String(text).replace(/\r\n?/g, '\n');
  const comments = [];
  // One entry per open template expression `${`: its brace depth.
  const templates = [];
  let previous = '';
  let i = 0;
  const skipTemplate = start => {
    let j = start;
    while (j < source.length) {
      if (source[j] === '\\') j += 2;
      else if (source[j] === '`') return j + 1;
      else if (source[j] === '$' && source[j + 1] === '{') {
        templates.push(0);
        return j + 2;
      } else j += 1;
    }
    return j;
  };
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '/' && (next === '*' || next === '/')) {
      const block = next === '*';
      const end = block ? source.indexOf('*/', i + 2) : source.indexOf('\n', i);
      const body = source.slice(i + 2, end < 0 ? source.length : end);
      i = end < 0 ? source.length : end + (block ? 2 : 0);
      const words = body
        .split('\n')
        .map(line => (block ? line.replace(/^\s*\*(?!\/)/, '') : line).trim())
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      comments.push(words);
      continue;
    }
    if (ch === "'" || ch === '"') {
      let j = i + 1;
      while (j < source.length && source[j] !== ch && source[j] !== '\n') j += source[j] === '\\' ? 2 : 1;
      i = j + 1;
      previous = 'a';
      continue;
    }
    if (ch === '`' || (ch === '}' && templates.length && templates[templates.length - 1] === 0)) {
      if (ch === '}') templates.pop();
      i = skipTemplate(i + 1);
      previous = 'a';
      continue;
    }
    if (ch === '/' && REGEX_AFTER.has(previous)) {
      let j = i + 1;
      let inClass = false;
      while (j < source.length && source[j] !== '\n') {
        if (source[j] === '\\') j += 1;
        else if (source[j] === '[') inClass = true;
        else if (source[j] === ']') inClass = false;
        else if (source[j] === '/' && !inClass) break;
        j += 1;
      }
      i = j + 1;
      previous = 'a';
      continue;
    }
    if (/[\w$]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[\w$]/.test(source[j])) j += 1;
      const word = source.slice(i, j);
      // After these words an expression starts, so a `/` is a regular expression.
      previous = ['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof'].includes(word) ? '(' : 'a';
      i = j;
      continue;
    }
    if (templates.length) {
      if (ch === '{') templates[templates.length - 1] += 1;
      else if (ch === '}') templates[templates.length - 1] -= 1;
    }
    previous = ch === ')' || ch === ']' ? 'a' : ch;
    i += 1;
  }
  return comments;
}

/** The code form of a TypeScript text: its normalised tokens, then its comments, one per line. */
export const codeForm = text => [normalizeSpecSource(String(text)), ...commentsOf(text)].join('\n');

/** Whether two TypeScript texts are the same code (tokens and comments), whatever their layout. */
export const sameCode = (a, b) => codeForm(a) === codeForm(b);

/**
 * Whether a committed generated file (`current`, a string or Buffer; null when absent) is what the generator writes
 * (`expected`): the same bytes, or, for a TypeScript file, the same code.
 */
export function sameGenerated(file, current, expected) {
  if (current === null || current === undefined) return false;
  const a = Buffer.isBuffer(current) ? current : Buffer.from(current, 'utf8');
  const b = Buffer.isBuffer(expected) ? expected : Buffer.from(expected, 'utf8');
  if (a.equals(b)) return true;
  if (!CODE_FILE.test(file) || Buffer.isBuffer(expected)) return false;
  return sameCode(a.toString('utf8'), b.toString('utf8'));
}
