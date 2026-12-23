// Copyright (c) Meta Platforms, Inc. and affiliates.

// The module specifiers a JavaScript or TypeScript file names, for the library's own checks and the release scripts.

/** The code right before a string literal that makes it a module specifier. */
const SPECIFIER_BEFORE = /(?:\bfrom|\bimport|\brequire(?:Actual|\.resolve)?\s*\(|\bimport\s*\(|[mM]ock\s*\(|\bdeclare\s+module)\s*$/;

/**
 * The module specifiers a JavaScript or TypeScript file names (`import … from 'x'`, `import 'x'`, `export … from 'x'`,
 * `require('x')`, `import('x')`, `jest.mock('x')`, `declare module 'x'`), with their line numbers. A small tokenizer:
 * strings, template literals, comments and regular-expression literals are skipped as units, so a specifier quoted
 * inside a message string or a comment is not one.
 */
export function moduleSpecifiers(text) {
  const out = [];
  const n = text.length;
  let i = 0;
  let line = 1;
  let code = ''; // the recent code, strings and comments elided: the context a string literal is judged by
  const regexAllowed = () => {
    const before = code.replace(/\s+$/, '');
    return before === '' || /[(,=:[!&|?{};+\-*%<>~^]$/.test(before) || /\b(?:return|typeof|case|do|else|in|of|void|yield|await)$/.test(before);
  };
  while (i < n) {
    const c = text[i];
    if (c === '\n') {
      line += 1;
      code += c;
      i += 1;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < n && text[i] !== '\n') i += 1;
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      for (let k = i; k < stop; k += 1) if (text[k] === '\n') line += 1;
      i = stop;
      code += ' ';
    } else if (c === '"' || c === "'" || c === '`') {
      const startLine = line;
      let j = i + 1;
      let value = '';
      while (j < n && text[j] !== c) {
        if (text[j] === '\\') {
          value += text[j + 1] ?? '';
          j += 2;
          continue;
        }
        if (text[j] === '\n') {
          line += 1;
          if (c !== '`') break;
        }
        value += text[j];
        j += 1;
      }
      if (c !== '`' && SPECIFIER_BEFORE.test(code)) out.push({value, line: startLine});
      code += '""';
      i = j + 1;
    } else if (c === '/' && regexAllowed()) {
      let j = i + 1;
      let inClass = false;
      while (j < n && text[j] !== '\n') {
        if (text[j] === '\\') {
          j += 2;
          continue;
        }
        if (text[j] === '[') inClass = true;
        else if (text[j] === ']') inClass = false;
        else if (text[j] === '/' && !inClass) break;
        j += 1;
      }
      i = j + 1;
      while (i < n && /[a-z]/i.test(text[i])) i += 1;
      code += '/r/';
    } else {
      code += c;
      if (code.length > 400) code = code.slice(-200);
      i += 1;
    }
  }
  return out;
}
