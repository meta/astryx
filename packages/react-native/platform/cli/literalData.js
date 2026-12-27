// Copyright (c) Meta Platforms, Inc. and affiliates.

// The value of a data literal in a JavaScript or TypeScript source (a generated table read as data): objects, arrays,
// strings in either quote style, numbers, true, false and null, with bare or quoted keys, trailing commas and comments
// anywhere. JSON is one such literal; so is what a formatter makes of it (`{build: 55, platforms: ['ios', 'android'],}`).
// Anything else (a name, a call, a spread, a template with a placeholder) is refused with its position.

/** The value of the literal at the start of `text` (after blanks and comments), and the index just past it: {value, end}. */
function readLiteral(text, from = 0) {
  let i = from;
  const fail = what => {
    throw new SyntaxError(`${what} at position ${i} (a data literal holds objects, arrays, strings, numbers, true, false and null)`);
  };
  const blank = () => {
    for (;;) {
      if (/\s/.test(text[i] ?? '')) i += 1;
      else if (text.startsWith('//', i)) {
        const end = text.indexOf('\n', i);
        i = end < 0 ? text.length : end + 1;
      } else if (text.startsWith('/*', i)) {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) fail('an unclosed comment');
        i = end + 2;
      } else return;
    }
  };
  const string = () => {
    const quote = text[i];
    let out = '';
    i += 1;
    while (i < text.length && text[i] !== quote) {
      if (quote === '`' && text.startsWith('${', i)) fail('a template placeholder');
      if (text[i] === '\\') {
        const next = text[i + 1];
        const simple = {n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0'};
        if (next === 'u') {
          const braced = /^\{([0-9a-fA-F]+)\}/.exec(text.slice(i + 2, i + 12));
          const hex = braced ? braced[1] : text.slice(i + 2, i + 6);
          if (!/^[0-9a-fA-F]+$/.test(hex)) fail('a bad \\u escape');
          out += String.fromCodePoint(parseInt(hex, 16));
          i += braced ? braced[0].length + 2 : 6;
        } else if (next === 'x') {
          out += String.fromCharCode(parseInt(text.slice(i + 2, i + 4), 16));
          i += 4;
        } else if (next === '\n') {
          i += 2;
        } else {
          out += simple[next] ?? next;
          i += 2;
        }
        continue;
      }
      if (quote !== '`' && text[i] === '\n') fail('a line break in a string');
      out += text[i];
      i += 1;
    }
    if (text[i] !== quote) fail('an unclosed string');
    i += 1;
    return out;
  };
  const value = () => {
    blank();
    const ch = text[i];
    if (ch === '{') {
      const out = {};
      i += 1;
      for (;;) {
        blank();
        if (text[i] === '}') {
          i += 1;
          return out;
        }
        let key;
        if (text[i] === '"' || text[i] === "'") key = string();
        else {
          const name = /^[A-Za-z_$][\w$]*|^\d+(?:\.\d+)?/.exec(text.slice(i));
          if (!name) fail('a key');
          key = name[0];
          i += name[0].length;
        }
        blank();
        if (text[i] !== ':') fail('a key without a value');
        i += 1;
        out[key] = value();
        blank();
        if (text[i] === ',') i += 1;
        else if (text[i] !== '}') fail('a missing comma');
      }
    }
    if (ch === '[') {
      const out = [];
      i += 1;
      for (;;) {
        blank();
        if (text[i] === ']') {
          i += 1;
          return out;
        }
        out.push(value());
        blank();
        if (text[i] === ',') i += 1;
        else if (text[i] !== ']') fail('a missing comma');
      }
    }
    if (ch === '"' || ch === "'" || ch === '`') return string();
    const number = /^-?(?:0[xX][0-9a-fA-F]+|(?:\d[\d_]*)?\.?\d[\d_]*(?:[eE][-+]?\d+)?)/.exec(text.slice(i));
    if (number && number[0] !== '-') {
      i += number[0].length;
      return Number(number[0].replace(/_/g, ''));
    }
    for (const [word, result] of [['true', true], ['false', false], ['null', null]]) {
      if (text.startsWith(word, i) && !/[\w$]/.test(text[i + word.length] ?? '')) {
        i += word.length;
        return result;
      }
    }
    return fail('not a data literal');
  };
  const result = value();
  return {value: result, end: i};
}

/**
 * The data literal a source assigns to `name` (`export const NAME = <literal>`, with any `as const`, `satisfies …` or
 * type annotation), or undefined when the source declares no such constant.
 */
function constantLiteral(text, name) {
  const declaration = new RegExp(`\\b(?:const|let|var)\\s+${name.replace(/[$]/g, '\\$&')}\\b\\s*(?::[^=]*)?=`).exec(text);
  if (!declaration) return undefined;
  return readLiteral(text, declaration.index + declaration[0].length).value;
}

module.exports = {readLiteral, constantLiteral};
