// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CodeBlock/internal/tokenize.ts
 * @input A code string and a built-in language name (core CodeBlock `language`)
 * @output Highlight spans per line, each with a SyntaxTheme role (keyword, string, comment, …) or none
 * @position Private to CodeBlock. A small regex lexer written for this library (no third-party runtime dependency;
 *   upstream-gaps G23): it approximates core's tokenizers for the built-in names; it is not core's grammar.
 *   Unknown names and `plaintext` give unstyled lines.
 *   Linear in the code's length: every pattern is matched at an index of the code (sticky regexes, `startsWith(…, i)`),
 *   never against a copy of the rest. Hermes copies a string slice, so one `code.slice(i)` per token made a long block's
 *   lexing quadratic (a 5,000-line fence took 3 s to mount on the iPhone Air simulator).
 */
import type {SyntaxTokenKey} from '../../theme/syntaxTypes';

export type SpanRole = Exclude<SyntaxTokenKey, 'background'>;
export interface Span {
  readonly text: string;
  readonly role?: SpanRole;
}

interface LanguageSpec {
  readonly id: string;
  readonly lineComments: readonly string[];
  readonly blockComments: ReadonlyArray<readonly [string, string]>;
  readonly quotes: readonly string[];
  /** Quotes whose strings may continue over a line break (template literals, triple quotes). */
  readonly multilineQuotes?: readonly string[];
  readonly keywords: ReadonlySet<string>;
  readonly caseInsensitive?: boolean;
  /** `<tag attr="…">` markup (HTML family) or embedded JSX (tsx/jsx). */
  readonly markup?: 'document' | 'jsx';
  /** `name:` before a value is a property (JSON, YAML, CSS). */
  readonly keyColon?: boolean;
  /** `$name` is a variable (shell, PHP, SCSS). */
  readonly dollarVariables?: boolean;
  /** `@name` is an attribute/decorator (Python, TS, Kotlin, Swift, CSS at-rules read as keywords). */
  readonly atWords?: 'attribute' | 'keyword';
  readonly identifierDash?: boolean;
  readonly markdown?: boolean;
}

const words = (text: string): ReadonlySet<string> =>
  new Set(text.split(/\s+/).filter(Boolean));

const JS_KEYWORDS =
  'abstract as async await break case catch class const continue debugger declare default delete do else enum export extends finally for from function get if implements import in infer instanceof interface is keyof let namespace new of private protected public readonly return satisfies set static super switch this throw try type typeof var void while with yield';
const C_KEYWORDS =
  'auto break case char const constexpr continue default delete do double else enum explicit extern float for friend goto if inline int long namespace new noexcept operator private protected public register return short signed sizeof static struct switch template this throw try typedef typename union unsigned using virtual void volatile while class bool nullptr include define ifdef ifndef endif pragma';

const C_LIKE = {
  lineComments: ['//'],
  blockComments: [['/*', '*/']] as const,
  quotes: ['"', "'"],
};

const SPECS: readonly LanguageSpec[] = [
  {
    id: 'ts',
    ...C_LIKE,
    quotes: ['"', "'", '`'],
    multilineQuotes: ['`'],
    keywords: words(JS_KEYWORDS),
    atWords: 'attribute',
  },
  {
    id: 'tsx',
    ...C_LIKE,
    quotes: ['"', "'", '`'],
    multilineQuotes: ['`'],
    keywords: words(JS_KEYWORDS),
    atWords: 'attribute',
    markup: 'jsx',
  },
  {
    id: 'js',
    ...C_LIKE,
    quotes: ['"', "'", '`'],
    multilineQuotes: ['`'],
    keywords: words(JS_KEYWORDS),
  },
  {
    id: 'jsx',
    ...C_LIKE,
    quotes: ['"', "'", '`'],
    multilineQuotes: ['`'],
    keywords: words(JS_KEYWORDS),
    markup: 'jsx',
  },
  {
    id: 'json',
    lineComments: [],
    blockComments: [],
    quotes: ['"'],
    keywords: words(''),
    keyColon: true,
  },
  {
    id: 'html',
    lineComments: [],
    blockComments: [['<!--', '-->']],
    quotes: ['"', "'"],
    keywords: words(''),
    markup: 'document',
  },
  {
    id: 'css',
    lineComments: [],
    blockComments: [['/*', '*/']],
    quotes: ['"', "'"],
    keywords: words('important'),
    keyColon: true,
    atWords: 'keyword',
    identifierDash: true,
  },
  {
    id: 'scss',
    ...C_LIKE,
    keywords: words(
      'important if else each for mixin include extend use forward function return',
    ),
    keyColon: true,
    atWords: 'keyword',
    identifierDash: true,
    dollarVariables: true,
  },
  {
    id: 'python',
    lineComments: ['#'],
    blockComments: [],
    quotes: ['"""', "'''", '"', "'"],
    multilineQuotes: ['"""', "'''"],
    atWords: 'attribute',
    keywords: words(
      'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case',
    ),
  },
  {
    id: 'bash',
    lineComments: ['#'],
    blockComments: [],
    quotes: ['"', "'"],
    dollarVariables: true,
    identifierDash: true,
    keywords: words(
      'if then else elif fi for in do done while until case esac function return local export readonly declare set unset echo exit source',
    ),
  },
  {
    id: 'php',
    lineComments: ['//', '#'],
    blockComments: [['/*', '*/']],
    quotes: ['"', "'"],
    dollarVariables: true,
    keywords: words(
      'abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile extends final finally fn for foreach function global goto if implements include instanceof insteadof interface isset list match namespace new or print private protected public readonly require return static switch throw trait try unset use var while yield',
    ),
  },
  {
    id: 'hack',
    lineComments: ['//', '#'],
    blockComments: [['/*', '*/']],
    quotes: ['"', "'"],
    dollarVariables: true,
    keywords: words(
      'abstract arraykey as async await bool break case catch class const continue default dict do else enum extends final finally float for foreach function if implements int interface keyset mixed namespace new newtype nonnull noreturn num private protected public return shape static string switch throw trait try type use vec void while yield',
    ),
  },
  {
    id: 'yaml',
    lineComments: ['#'],
    blockComments: [],
    quotes: ['"', "'"],
    keywords: words(''),
    keyColon: true,
    identifierDash: true,
  },
  {
    id: 'markdown',
    lineComments: [],
    blockComments: [['<!--', '-->']],
    quotes: [],
    keywords: words(''),
    markdown: true,
  },
  {id: 'c', ...C_LIKE, keywords: words(C_KEYWORDS)},
  {id: 'cpp', ...C_LIKE, keywords: words(C_KEYWORDS)},
  {
    id: 'sql',
    lineComments: ['--'],
    blockComments: [['/*', '*/']],
    quotes: ["'", '"'],
    caseInsensitive: true,
    keywords: words(
      'add all alter and as asc between by case check column constraint create database default delete desc distinct drop else end exists foreign from full group having in index inner insert into is join key left like limit not null on or order outer primary references right select set table then top truncate union unique update values view when where with',
    ),
  },
  {
    id: 'rust',
    ...C_LIKE,
    quotes: ['"'],
    atWords: 'attribute',
    keywords: words(
      'as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while',
    ),
  },
  {
    id: 'kotlin',
    ...C_LIKE,
    quotes: ['"', "'"],
    multilineQuotes: ['"""'],
    atWords: 'attribute',
    keywords: words(
      'abstract as break by catch class companion const constructor continue data do else enum external final finally for fun if import in init inline interface internal is lateinit object open operator out override package private protected public return sealed super suspend this throw try typealias val var vararg when where while',
    ),
  },
  {
    id: 'swift',
    ...C_LIKE,
    quotes: ['"'],
    multilineQuotes: ['"""'],
    atWords: 'attribute',
    keywords: words(
      'actor as associatedtype async await break case catch class continue default defer deinit do else enum extension fallthrough fileprivate for func guard if import in init inout internal is let mutating open operator private protocol public repeat rethrows return self Self some static struct subscript super switch throw throws try typealias var where while',
    ),
  },
  {
    id: 'go',
    ...C_LIKE,
    quotes: ['"', "'", '`'],
    multilineQuotes: ['`'],
    keywords: words(
      'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var',
    ),
  },
];

const ALIASES: Readonly<Record<string, string>> = {
  typescript: 'ts',
  javascript: 'js',
  xml: 'html',
  svg: 'html',
  less: 'scss',
  sh: 'bash',
  zsh: 'bash',
  shell: 'bash',
  py: 'python',
  yml: 'yaml',
  md: 'markdown',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  h: 'c',
  rs: 'rust',
  kt: 'kotlin',
};

const CONSTANTS = words(
  'true false null undefined nil None True False NaN Infinity NULL',
);

/** The lexer for a language name, or null for plaintext and names that are not built in. */
export function languageSpec(language: string): LanguageSpec | null {
  const id = language.toLowerCase();
  const resolved = ALIASES[id] ?? id;
  return SPECS.find(spec => spec.id === resolved) ?? null;
}

/** True when the name selects one of the built-in lexers. */
export function isBuiltInLanguage(language: string): boolean {
  return languageSpec(language) !== null;
}

interface Token {
  start: number;
  end: number;
  role?: SpanRole;
}

// Sticky patterns, matched at an index of the code by `matchAt` (no `^`: a sticky regex is anchored at lastIndex).
const NUMBER =
  /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)[a-zA-Z%]*/y;
const IDENT = /[A-Za-z_][\w$]*/y;
const IDENT_DASH = /[A-Za-z_-][\w$-]*/y;
const OPERATOR = /[+\-*/%=!<>&|^~?:]+/y;
const PUNCT = /^[{}()[\];,.]/;
const BLANKS = /[ \t]+/y;
const SPACE = /\s+/y;
const MD_HEADING = /#{1,6} [^\n]*/y;
const MD_BULLET = /(?:[-*+]|\d+\.) /y;
const TAG_OPENS = /<\/?[A-Za-z]/y;
const TAG_LT = /<\/?/y;
const TAG_NAME = /[A-Za-z][\w.:-]*/y;
const TAG_END = /\/?>/y;
const TAG_ATTRIBUTE = /[A-Za-z_:@][\w:.-]*/y;
const DOLLAR = /\$\{?[\w@#?*!-]*\}?/y;
const AT_WORD = /@[A-Za-z_][\w.-]*/y;
const HEX_COLOR = /#[\da-fA-F]{3,8}\b/y;

/** The text a sticky pattern matches at index `i` of `code`, or null. */
function matchAt(pattern: RegExp, code: string, i: number): string | null {
  pattern.lastIndex = i;
  const match = pattern.exec(code);
  return match === null ? null : match[0];
}

/** The index of the first character at or after `from` that is not whitespace (what `trimStart` would skip). */
function skipWhitespace(code: string, from: number): number {
  let i = from;
  while (i < code.length && /\s/.test(code[i]!)) {
    i++;
  }
  return i;
}

function nextSignificant(code: string, from: number): string {
  for (let i = from; i < code.length; i++) {
    const ch = code[i]!;
    if (ch !== ' ' && ch !== '\t') {
      return ch;
    }
  }
  return '';
}

function lex(code: string, spec: LanguageSpec): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let lineStart = true;
  const push = (end: number, role?: SpanRole) => {
    tokens.push(role === undefined ? {start: i, end} : {start: i, end, role});
    i = end;
  };
  const lastRole = () => {
    for (let k = tokens.length - 1; k >= 0; k--) {
      const t = tokens[k]!;
      if (code.slice(t.start, t.end).trim() !== '') {
        return {role: t.role, text: code.slice(t.start, t.end)};
      }
    }
    return undefined;
  };
  while (i < code.length) {
    const ch = code[i]!;
    if (ch === '\n') {
      push(i + 1);
      lineStart = true;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      push(i + matchAt(BLANKS, code, i)!.length);
      continue;
    }
    const atLineStart = lineStart;
    lineStart = false;

    if (spec.markdown && atLineStart) {
      const heading = matchAt(MD_HEADING, code, i);
      if (heading !== null) {
        push(i + heading.length, 'keyword');
        continue;
      }
      const bullet = matchAt(MD_BULLET, code, i);
      if (bullet !== null) {
        push(i + bullet.length, 'punctuation');
        continue;
      }
    }
    if (spec.markdown && ch === '`') {
      const close = code.indexOf('`', i + 1);
      const newline = code.indexOf('\n', i + 1);
      if (close !== -1 && (newline === -1 || close < newline)) {
        push(close + 1, 'string');
        continue;
      }
    }

    const block = spec.blockComments.find(([open]) => code.startsWith(open, i));
    if (block) {
      const close = code.indexOf(block[1], i + block[0].length);
      push(close === -1 ? code.length : close + block[1].length, 'comment');
      continue;
    }
    const line = spec.lineComments.find(open => code.startsWith(open, i));
    if (
      line &&
      !(line === '#' && spec.id === 'bash' && /[\w$]/.test(code[i - 1] ?? ''))
    ) {
      const newline = code.indexOf('\n', i);
      push(newline === -1 ? code.length : newline, 'comment');
      continue;
    }

    if (spec.markup && ch === '<') {
      const previous = lastRole();
      const opensTag =
        matchAt(TAG_OPENS, code, i) !== null &&
        (spec.markup === 'document' ||
          previous === undefined ||
          previous.role === 'keyword' ||
          /[(=>?:,{&|]$/.test(previous.text));
      if (opensTag) {
        push(i + matchAt(TAG_LT, code, i)!.length, 'punctuation');
        push(i + matchAt(TAG_NAME, code, i)!.length, 'tag');
        while (i < code.length) {
          const space = matchAt(SPACE, code, i);
          if (space !== null) {
            push(i + space.length);
            continue;
          }
          const end = matchAt(TAG_END, code, i);
          if (end !== null) {
            push(i + end.length, 'punctuation');
            break;
          }
          const attribute = matchAt(TAG_ATTRIBUTE, code, i);
          if (attribute !== null) {
            push(i + attribute.length, 'attribute');
            continue;
          }
          const quote = code[i]!;
          if (quote === '"' || quote === "'") {
            const close = code.indexOf(quote, i + 1);
            push(close === -1 ? code.length : close + 1, 'string');
            continue;
          }
          if (quote === '{') {
            let depth = 0;
            let j = i;
            for (; j < code.length; j++) {
              if (code[j] === '{') {
                depth++;
              } else if (code[j] === '}' && --depth === 0) {
                break;
              }
            }
            // An expression container (`heading={<TopNavHeading heading="My App" />}`) is lexed as code between its
            // braces, so its strings, tags and operators are tokens like any other (round 7: it was one unstyled run,
            // which a wrapped block broke as prose, inside the string and between `/` and `>`).
            push(i + 1, 'punctuation');
            const close = Math.min(code.length, j);
            if (close > i) {
              for (const part of lex(code.slice(i, close), spec)) {
                tokens.push({
                  ...part,
                  start: part.start + i,
                  end: part.end + i,
                });
              }
              i = close;
            }
            if (code[i] === '}') {
              push(i + 1, 'punctuation');
            }
            continue;
          }
          push(i + 1, quote === '=' ? 'operator' : 'punctuation');
        }
        continue;
      }
    }

    const quote = spec.quotes.find(q => code.startsWith(q, i));
    if (quote) {
      const multiline = spec.multilineQuotes?.includes(quote) ?? false;
      let j = i + quote.length;
      while (j < code.length) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code.startsWith(quote, j)) {
          j += quote.length;
          break;
        }
        if (code[j] === '\n' && !multiline) {
          break;
        }
        j++;
      }
      const isKey = spec.keyColon === true && nextSignificant(code, j) === ':';
      push(Math.min(j, code.length), isKey ? 'property' : 'string');
      continue;
    }

    if (spec.dollarVariables && ch === '$') {
      push(i + Math.max(1, matchAt(DOLLAR, code, i)!.length), 'variable');
      continue;
    }
    if (spec.atWords && ch === '@') {
      const m = matchAt(AT_WORD, code, i);
      if (m !== null) {
        push(i + m.length, spec.atWords);
        continue;
      }
    }
    if ((spec.id === 'css' || spec.id === 'scss') && ch === '#') {
      const hex = matchAt(HEX_COLOR, code, i);
      if (hex !== null) {
        push(i + hex.length, 'number');
        continue;
      }
    }

    const number =
      /\d/.test(ch) && !/[\w$]/.test(code[i - 1] ?? '')
        ? matchAt(NUMBER, code, i)
        : null;
    if (number !== null) {
      push(i + number.length, 'number');
      continue;
    }

    const word = matchAt(spec.identifierDash ? IDENT_DASH : IDENT, code, i);
    if (word !== null) {
      const end = i + word.length;
      const key = spec.caseInsensitive ? word.toLowerCase() : word;
      const next = nextSignificant(code, end);
      const before = code[i - 1] ?? '';
      let role: SpanRole | undefined;
      if (spec.keywords.has(key)) {
        role = 'keyword';
      } else if (CONSTANTS.has(word)) {
        role = 'constant';
      } else if (
        spec.keyColon &&
        next === ':' &&
        !code.startsWith('::', skipWhitespace(code, end))
      ) {
        role = 'property';
      } else if (next === '(' && !spec.keyColon) {
        role = 'function';
      } else if (before === '.' && spec.id !== 'bash') {
        role = 'property';
      } else if (
        /^[A-Z]/.test(word) &&
        !spec.caseInsensitive &&
        spec.id !== 'yaml' &&
        spec.id !== 'markdown'
      ) {
        role = 'type';
      }
      push(end, role);
      continue;
    }

    const op = matchAt(OPERATOR, code, i);
    if (op !== null && !spec.markdown) {
      push(i + op.length, 'operator');
      continue;
    }
    if (PUNCT.test(ch) && !spec.markdown) {
      push(i + 1, 'punctuation');
      continue;
    }
    push(i + 1);
  }
  return tokens;
}

/**
 * Splits code into lines of spans; a token that crosses a line break is cut at it. Adjacent tokens of one role are
 * merged into one span unless `keepTokens` is set (then each span is one lexer token: the wrapped layout needs the
 * boundaries, see `internal/wrap`).
 */
export function highlightLines(
  code: string,
  language: string,
  {keepTokens = false}: {keepTokens?: boolean} = {},
): Span[][] {
  const spec = languageSpec(language);
  const tokens: Token[] = spec
    ? lex(code, spec)
    : [{start: 0, end: code.length}];
  const lines: Span[][] = [[]];
  for (const token of tokens) {
    const pieces = code.slice(token.start, token.end).split('\n');
    pieces.forEach((piece, index) => {
      if (index > 0) {
        lines.push([]);
      }
      if (piece === '') {
        return;
      }
      const current = lines[lines.length - 1]!;
      const last = current[current.length - 1];
      if (!keepTokens && last && last.role === token.role) {
        current[current.length - 1] =
          token.role === undefined
            ? {text: last.text + piece}
            : {text: last.text + piece, role: token.role};
      } else {
        current.push(
          token.role === undefined
            ? {text: piece}
            : {text: piece, role: token.role},
        );
      }
    });
  }
  return lines;
}

export type DiffKind = 'added' | 'removed' | 'header' | 'context';

/**
 * Unified diff lines (core `isDiff`): `+` added, `-` removed, `@@` a hunk header (a `--- `/`+++ ` pair directly
 * before one is a header too), anything else context. The glyph is split off so the rest keeps its highlighting.
 */
export function classifyDiff(
  lines: readonly string[],
): Array<{kind: DiffKind; glyph: string; body: string}> {
  const result = lines.map(line => {
    if (line.startsWith('@@')) {
      return {kind: 'header' as const, glyph: '', body: line};
    }
    if (line.startsWith('+')) {
      return {kind: 'added' as const, glyph: '+', body: line.slice(1)};
    }
    if (line.startsWith('-')) {
      return {kind: 'removed' as const, glyph: '-', body: line.slice(1)};
    }
    return {
      kind: 'context' as const,
      glyph: line.startsWith(' ') ? ' ' : '',
      body: line.startsWith(' ') ? line.slice(1) : line,
    };
  });
  for (let k = 1; k < lines.length - 1; k++) {
    if (
      lines[k - 1]!.startsWith('--- ') &&
      lines[k]!.startsWith('+++ ') &&
      lines[k + 1]!.startsWith('@@')
    ) {
      result[k - 1] = {kind: 'header', glyph: '', body: lines[k - 1]!};
      result[k] = {kind: 'header', glyph: '', body: lines[k]!};
    }
  }
  return result;
}
