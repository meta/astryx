// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one normaliser the native contracts file (contracts.json) hashes spec sources with, shipped as plain JavaScript so
 * a consumer of the file (an emulator of the native side, a release gate) can recompute a hash from a spec without
 * React Native, Metro or a TypeScript build: `import {normalizeSpecSource} from '@astryxdesign/react-native/contracts/normalize'`.
 *
 * `normalizeSpecSource(text)`: the source as a canonical token string, so formatting changes nothing and a prop, event,
 * command, method or type change does. The source is split into tokens and written back as follows:
 * - comments are dropped (a reworded doc comment changes nothing);
 * - a string literal is kept by its value, written in one quoting (`JSON.stringify` of the value), so `'x'`, `"x"` and
 *   an escaped quote are the same; a quoted property name that is a plain identifier (`'x': T` after `{`, `,` or `;`)
 *   is the bare name; template literal text and regular expressions keep their text; a number without separators or
 *   a suffix is written as its value (`1.50` is `1.5`), any other number lower-cased;
 * - whitespace is kept only where two word tokens (names, keywords, numbers) meet, as one space;
 * - `;` and `,` separators are one separator, and a separator right before a closing `}`, `)`, `]` or `>` (a trailing
 *   comma or semicolon) or at the end is dropped;
 * - a leading `|` or `&` of a wrapped union or intersection (right after `=`, `(`, `<`, `,`, `;`, `:`, `[`, `?`, `=>`,
 *   `as`, `satisfies`, `extends`, `is`, `keyof` or `readonly`) is dropped;
 * - an arrow function's single bare parameter is the same with or without parentheses (`(x) =>` is `x =>`), and so is a
 *   whole arrow body, returned or thrown value (`=> (a ? b : c)` is `=> a ? b : c`; an object literal or a sequence
 *   keeps its parentheses).
 * So the hashes are the same before and after a code formatter (Prettier) rewrites the spec, and the same for any
 * whitespace, quoting or trailing-separator style.
 * `exportedTypeDeclarations(text)`: the exported `type` and `interface` declarations, in source order, each normalised
 * the same way — what `typesHash` is taken over. `hashOf(text)`: `sha256:<64 hex>` of a string.
 * `stripComments(text)`: the source text with comments removed (string literals kept), for readers that scan the text.
 */
import crypto from 'node:crypto';

/** The source with comments removed (string literals kept) and line endings normalised to LF. */
export function stripComments(text) {
  let out = '';
  let i = 0;
  const source = text.replace(/\r\n?/g, '\n');
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 2;
      out += ' ';
    } else if (ch === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      i = end < 0 ? source.length : end;
    } else if (ch === '\'' || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < source.length && source[j] !== ch) j += source[j] === '\\' ? 2 : 1;
      out += source.slice(i, j + 1);
      i = j + 1;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

// ---- Tokens ----
// A token is {type, value}: `word` (a name or keyword), `number`, `string` (value: the canonical literal), `template`
// (a template literal's text up to and including `${`, or from the `}` that ends an expression), `regex` or `punct`.

const WORD_START = /[A-Za-z_$\u0080-\uffff\\]/;
const WORD_CHAR = /[\w$\u0080-\uffff\\]/;
const NUMBER = /0[xXoObB][\da-fA-F_]+n?|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?n?/y;
// Longest first; anything else is a one-character punctuator.
const PUNCTUATORS = ['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '&&=', '||=', '??=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<'];
// After these words a `/` starts a regular expression, not a division.
const REGEX_AFTER_WORDS = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'instanceof', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'of']);

/** A string literal's value (the text between the quotes, escapes resolved). */
function stringValue(body) {
  return body.replace(/\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|(\r\n|[\s\S]))/g, (whole, point, unit, hex, ch) => {
    if (point !== undefined) return String.fromCodePoint(parseInt(point, 16));
    if (unit !== undefined) return String.fromCharCode(parseInt(unit, 16));
    if (hex !== undefined) return String.fromCharCode(parseInt(hex, 16));
    if (ch === '\n' || ch === '\r\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029') return ''; // a line continuation
    return {n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0'}[ch] ?? ch;
  });
}

/** A number literal in one spelling: a plain decimal or prefixed number as its value, anything else lower-cased. */
function numberValue(raw) {
  if (!/[_n]/.test(raw)) {
    const value = Number(raw);
    if (Number.isFinite(value)) return String(value);
  }
  return raw.toLowerCase();
}

/** Whether a `/` after `previous` starts a regular expression. */
function regexAllowed(previous) {
  if (!previous) return true;
  if (previous.type === 'punct') return !(previous.value === ')' || previous.value === ']' || previous.value === '}');
  if (previous.type === 'word') return REGEX_AFTER_WORDS.has(previous.value);
  return false;
}

/** The source's tokens, comments and whitespace dropped. */
function tokenize(text) {
  const source = text.replace(/\r\n?/g, '\n');
  const tokens = [];
  // One entry per open `${`: the brace depth inside that template expression.
  const templates = [];
  let i = 0;
  const readTemplate = start => {
    // From just after a backtick or an expression's closing `}`: to the closing backtick or the next `${`.
    let j = start;
    while (j < source.length) {
      if (source[j] === '\\') j += 2;
      else if (source[j] === '`') return {end: j + 1, open: false};
      else if (source[j] === '$' && source[j + 1] === '{') return {end: j + 2, open: true};
      else j += 1;
    }
    return {end: source.length, open: false};
  };
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (/\s/.test(ch)) {
      i += 1;
    } else if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 2;
    } else if (ch === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      i = end < 0 ? source.length : end;
    } else if (ch === '\'' || ch === '"') {
      let j = i + 1;
      while (j < source.length && source[j] !== ch && source[j] !== '\n') j += source[j] === '\\' ? 2 : 1;
      tokens.push({type: 'string', value: JSON.stringify(stringValue(source.slice(i + 1, j)))});
      i = j + 1;
    } else if (ch === '`' || (ch === '}' && templates.length && templates[templates.length - 1] === 0)) {
      if (ch === '}') templates.pop();
      const {end, open} = readTemplate(i + 1);
      tokens.push({type: 'template', value: source.slice(i, end)});
      if (open) templates.push(0);
      i = end;
    } else if (ch === '/' && regexAllowed(tokens[tokens.length - 1])) {
      let j = i + 1;
      let inClass = false;
      while (j < source.length && source[j] !== '\n') {
        if (source[j] === '\\') j += 1;
        else if (source[j] === '[') inClass = true;
        else if (source[j] === ']') inClass = false;
        else if (source[j] === '/' && !inClass) break;
        j += 1;
      }
      j += 1;
      while (j < source.length && /[a-z]/i.test(source[j])) j += 1;
      tokens.push({type: 'regex', value: source.slice(i, j)});
      i = j;
    } else if (/\d/.test(ch) || (ch === '.' && /\d/.test(next ?? ''))) {
      NUMBER.lastIndex = i;
      const raw = NUMBER.exec(source)[0];
      tokens.push({type: 'number', value: numberValue(raw)});
      i += raw.length;
    } else if (WORD_START.test(ch)) {
      let j = i + 1;
      while (j < source.length && WORD_CHAR.test(source[j])) j += 1;
      tokens.push({type: 'word', value: source.slice(i, j)});
      i = j;
    } else {
      // `?.` before a digit is a `?` and a number (`a?.5:1`).
      const punct = PUNCTUATORS.find(candidate => source.startsWith(candidate, i) && !(candidate === '?.' && /\d/.test(source[i + 2] ?? ''))) ?? ch;
      if (templates.length) {
        if (punct === '{') templates[templates.length - 1] += 1;
        else if (punct === '}') templates[templates.length - 1] -= 1;
      }
      tokens.push({type: 'punct', value: punct});
      i += punct.length;
    }
  }
  return tokens;
}

// ---- The canonical string ----

const SEPARATORS = new Set([';', ',']);
const CLOSERS = new Set(['}', ')', ']', '>']);
const BEFORE_LEADING_OPERATOR = new Set(['=', '(', '<', ',', ';', ':', '[', '?', '=>']);
const WORDS_BEFORE_LEADING_OPERATOR = new Set(['as', 'satisfies', 'extends', 'is', 'keyof', 'readonly']);
const PLAIN_NAME = /^"[A-Za-z_$][\w$]*"$/;
const isWordLike = token => token.type === 'word' || token.type === 'number';
const isPunct = (token, value) => token?.type === 'punct' && token.value === value;
/** Whether an operand starts after `previous`, so a `|` or `&` there is the leading one of a wrapped type. */
const leadsOperand = previous => !previous || (previous.type === 'punct' && BEFORE_LEADING_OPERATOR.has(previous.value)) || (previous.type === 'word' && WORDS_BEFORE_LEADING_OPERATOR.has(previous.value));

const BODY_END = new Set([',', ';', ')', ']', '}']);

/**
 * The index of the `)` that closes the `(` at `open` when that group is a whole arrow body or returned value with no
 * top-level separator (the next token ends it); -1 otherwise.
 */
function parenthesizedBody(tokens, open) {
  let depth = 0;
  for (let i = open; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.type !== 'punct') continue;
    if ('{(['.includes(token.value)) depth += 1;
    else if ('})]'.includes(token.value)) {
      depth -= 1;
      if (depth === 0) {
        const following = tokens[i + 1];
        return !following || (following.type === 'punct' && BODY_END.has(following.value)) ? i : -1;
      }
    } else if (depth === 1 && SEPARATORS.has(token.value)) return -1;
  }
  return -1;
}

/** Tokens as the canonical string the hashes are taken over (the rules in the header). */
function canonicalTokens(tokens) {
  const kept = [];
  const dropped = new Set();
  for (let k = 0; k < tokens.length; k += 1) {
    if (dropped.has(k)) continue;
    const token = tokens[k];
    const previous = kept[kept.length - 1];
    // `=> (body)`, `return (value)`, `throw (value)`: a whole arrow body or returned value in parentheses (a formatter
    // adds or removes them around a conditional or a wrapped expression) is the same without them, unless they are
    // needed: an object literal (`=> ({…})`) or a sequence (`=> (a, b)`).
    if (isPunct(token, '(') && (isPunct(previous, '=>') || (previous?.type === 'word' && (previous.value === 'return' || previous.value === 'throw'))) && !isPunct(tokens[k + 1], '{')) {
      const close = parenthesizedBody(tokens, k);
      if (close !== -1) {
        dropped.add(close);
        continue;
      }
    }
    // A leading `|` or `&` of a wrapped union or intersection.
    if ((isPunct(token, '|') || isPunct(token, '&')) && leadsOperand(previous)) continue;
    // `(x) =>`: the single bare parameter without its parentheses.
    if (isPunct(token, '(') && tokens[k + 1]?.type === 'word' && isPunct(tokens[k + 2], ')') && isPunct(tokens[k + 3], '=>')) {
      kept.push(tokens[k + 1]);
      k += 2;
      continue;
    }
    // A quoted property name that is a plain identifier, after `{`, `,` or `;` and before `:` or `?:`.
    if (token.type === 'string' && PLAIN_NAME.test(token.value) && previous?.type === 'punct' && ['{', ',', ';'].includes(previous.value) && (isPunct(tokens[k + 1], ':') || (isPunct(tokens[k + 1], '?') && isPunct(tokens[k + 2], ':')))) {
      kept.push({type: 'word', value: token.value.slice(1, -1)});
      continue;
    }
    if (token.type === 'punct' && SEPARATORS.has(token.value)) {
      const following = tokens[k + 1];
      // A trailing separator (before a closing bracket or at the end).
      if (!following || (following.type === 'punct' && CLOSERS.has(following.value))) continue;
      kept.push({type: 'punct', value: ';'});
      continue;
    }
    kept.push(token);
  }
  let out = '';
  kept.forEach((token, index) => {
    if (index > 0 && isWordLike(token) && isWordLike(kept[index - 1])) out += ' ';
    out += token.value;
  });
  return out;
}

/** The source as its canonical token string: what `specHash` is taken over. */
export const normalizeSpecSource = text => canonicalTokens(tokenize(text));

/** The exported type and interface declarations, in source order, each normalised: what `typesHash` is taken over. */
export function exportedTypeDeclarations(text) {
  const tokens = tokenize(text);
  const out = [];
  const isWord = (token, value) => token?.type === 'word' && (value === undefined || token.value === value);
  for (let start = 0; start < tokens.length; start += 1) {
    if (!isWord(tokens[start], 'export')) continue;
    const keyword = tokens[start + 1];
    if (!isWord(tokens[start + 2])) continue;
    let i = start + 3;
    if (isWord(keyword, 'type')) {
      // `export type Name<…> =`: a type alias runs to the first `;` outside braces, brackets and parentheses (angle
      // brackets are not counted: `=>` and `<T = X>` would unbalance them).
      if (isPunct(tokens[i], '<')) {
        let depth = 0;
        for (; i < tokens.length; i += 1) {
          if (isPunct(tokens[i], '<')) depth += 1;
          else if (isPunct(tokens[i], '>')) depth -= 1;
          else if (isPunct(tokens[i], '>=') && depth === 1) break; // `<T>=`: the list's end and the `=`
          if (depth <= 0) break;
        }
        if (!isPunct(tokens[i], '>=')) i += 1;
      }
      if (!isPunct(tokens[i], '=') && !isPunct(tokens[i], '>=')) continue;
      let depth = 0;
      for (i += 1; i < tokens.length; i += 1) {
        const token = tokens[i];
        if (token.type !== 'punct') continue;
        if ('{(['.includes(token.value)) depth += 1;
        else if ('})]'.includes(token.value)) depth -= 1;
        else if (token.value === ';' && depth === 0) break;
      }
      out.push(canonicalTokens(tokens.slice(start, i + 1)));
      start = i;
    } else if (isWord(keyword, 'interface')) {
      // `export interface Name … {`: to its closing brace.
      while (i < tokens.length && !isPunct(tokens[i], '{')) i += 1;
      let depth = 0;
      for (; i < tokens.length; i += 1) {
        if (isPunct(tokens[i], '{')) depth += 1;
        else if (isPunct(tokens[i], '}')) depth -= 1;
        if (depth === 0) break;
      }
      out.push(canonicalTokens(tokens.slice(start, i + 1)));
      start = i;
    }
  }
  return out;
}

/** `sha256:<64 lower-case hex>` of a string. */
export const hashOf = text => `sha256:${crypto.createHash('sha256').update(text).digest('hex')}`;

/** The two hashes of one spec source: `specHash` over the whole normalised source, `typesHash` over its exported types. */
export const hashesOf = text => ({specHash: hashOf(normalizeSpecSource(text)), typesHash: hashOf(exportedTypeDeclarations(text).join('\n'))});
