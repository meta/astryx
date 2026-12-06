// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file messageFormat.ts
 * @input An ICU MessageFormat 1 message, its values and a locale
 * @output Exports `formatMessage`, which formats the message to a string
 * @position Internal formatter for resolve.ts. It reads the MessageFormat 1
 *   syntax: simple, number, date, time, plural, selectordinal and select
 *   arguments, `#`, `offset:`, tags and apostrophe quoting. It formats
 *   through the platform's `Intl` objects.
 */

import {warnOnce} from '../utils/devWarning';
import {sharedMap} from '../utils/sharedRealm';

type Part = string | Argument | Tag;

interface Argument {
  kind: 'argument';
  name: string;
  /** Absent for a simple argument such as `{name}`. */
  type?: string;
  style?: string;
  offset?: number;
  options?: Map<string, Part[]>;
}

interface Tag {
  kind: 'tag';
  name: string;
  children: Part[];
}

const POUND: Argument = {kind: 'argument', name: '#'};
const CHOICE_TYPES = new Set(['plural', 'selectordinal', 'select']);
const SIMPLE_TYPES = new Set(['number', 'date', 'time']);
// The ICU parser's lexical rules: Pattern_White_Space between tokens, and a
// name that stops at White_Space or Pattern_Syntax.
const PATTERN_SPACE = /[\t-\r \u0085\u200E\u200F\u2028\u2029]/;
const IDENTIFIER = new RegExp('[^\\p{White_Space}\\p{Pattern_Syntax}]*', 'uy');
const DECIMAL = /[+-]?\d+/y;
const ASCII_LETTER = /[A-Za-z]/;

/** A character the ICU parser reads as part of a tag name. */
function isTagNameChar(c: number): boolean {
  return (
    c === 0x2d ||
    c === 0x2e ||
    (c >= 0x30 && c <= 0x39) ||
    c === 0x5f ||
    (c >= 0x61 && c <= 0x7a) ||
    (c >= 0x41 && c <= 0x5a) ||
    c === 0xb7 ||
    (c >= 0xc0 && c <= 0xd6) ||
    (c >= 0xd8 && c <= 0xf6) ||
    (c >= 0xf8 && c <= 0x37d) ||
    (c >= 0x37f && c <= 0x1fff) ||
    (c >= 0x200c && c <= 0x200d) ||
    (c >= 0x203f && c <= 0x2040) ||
    (c >= 0x2070 && c <= 0x218f) ||
    (c >= 0x2c00 && c <= 0x2fef) ||
    (c >= 0x3001 && c <= 0xd7ff) ||
    (c >= 0xf900 && c <= 0xfdcf) ||
    (c >= 0xfdf0 && c <= 0xfffd) ||
    (c >= 0x10000 && c <= 0xeffff)
  );
}

/** The option for `key`, else `other`, which the parser requires. */
function optionFor(
  options: Map<string, Part[]> | undefined,
  key: string,
): Part[] {
  return options?.get(key) ?? options?.get('other') ?? [];
}

/** Reads one message. Throws a SyntaxError on a message it cannot read. */
function parse(message: string): Part[] {
  let index = 0;

  const fail = (reason: string): never => {
    throw new SyntaxError(`${reason} at ${index} in "${message}"`);
  };

  const skipSpace = () => {
    while (index < message.length && PATTERN_SPACE.test(message[index])) {
      index++;
    }
  };

  const readTagName = (): string => {
    const start = index;
    index++;
    while (index < message.length) {
      const code = message.codePointAt(index) ?? 0;
      if (!isTagNameChar(code)) {
        break;
      }
      index += code > 0xffff ? 2 : 1;
    }
    return message.slice(start, index);
  };

  const readWord = (): string => {
    skipSpace();
    IDENTIFIER.lastIndex = index;
    const word = IDENTIFIER.exec(message)?.[0] ?? '';
    index += word.length;
    return word;
  };

  /** A safe decimal integer with an optional sign, as written. */
  const readInteger = (what: string): string => {
    DECIMAL.lastIndex = index;
    const digits = DECIMAL.exec(message)?.[0] ?? '';
    if (digits === '' || !Number.isSafeInteger(Number(digits))) {
      fail(`Invalid ${what}`);
    }
    index += digits.length;
    return digits;
  };

  /** A simple argument's style: text up to the first unquoted `}`. */
  const readStyle = (): string => {
    const start = index;
    while (index < message.length && message[index] !== '}') {
      if (message[index] === "'") {
        const close = message.indexOf("'", index + 1);
        if (close === -1) {
          fail('Unclosed quote in style');
        }
        index = close + 1;
      } else {
        index++;
      }
    }
    return message.slice(start, index).trimEnd();
  };

  // An apostrophe quotes text only before a syntax character. `''` is one
  // apostrophe, inside or outside a quote.
  const isQuotable = (char: string | undefined, inChoice: boolean) =>
    char === '{' ||
    char === '}' ||
    char === '<' ||
    char === '>' ||
    (inChoice && char === '#');

  const readParts = (
    inChoice: boolean,
    depth: number,
    closingTag: string | null,
  ): Part[] => {
    const parts: Part[] = [];
    let text = '';
    const flush = () => {
      if (text !== '') {
        parts.push(text);
        text = '';
      }
    };
    while (index < message.length) {
      const char = message[index];
      if (char === "'") {
        const next = message[index + 1];
        if (next === "'") {
          text += "'";
          index += 2;
        } else if (isQuotable(next, inChoice)) {
          index++;
          while (index < message.length) {
            if (message[index] === "'") {
              if (message[index + 1] === "'") {
                text += "'";
                index += 2;
                continue;
              }
              index++;
              break;
            }
            text += message[index++];
          }
        } else {
          text += char;
          index++;
        }
      } else if (char === '{') {
        flush();
        index++;
        parts.push(readArgument(depth));
      } else if (char === '}') {
        if (depth === 0) {
          // A `}` outside every argument is text.
          text += char;
          index++;
          continue;
        }
        break;
      } else if (char === '#' && inChoice) {
        flush();
        parts.push(POUND);
        index++;
      } else if (char === '<') {
        const next = message[index + 1];
        if (next === '/') {
          if (closingTag !== null) {
            break;
          }
          fail('Closing tag without an opening tag');
        }
        if (next === undefined || !ASCII_LETTER.test(next)) {
          text += char;
          index++;
          continue;
        }
        index++;
        const name = readTagName();
        skipSpace();
        if (message.startsWith('/>', index)) {
          // A self-closing tag is text.
          text += `<${name}/>`;
          index += 2;
          continue;
        }
        if (message[index] !== '>') {
          fail(`Invalid tag <${name}`);
        }
        index++;
        flush();
        const children = readParts(inChoice, depth + 1, name);
        if (!message.startsWith('</', index)) {
          fail(`Unclosed tag <${name}>`);
        }
        index += 2;
        if (
          !ASCII_LETTER.test(message[index] ?? '') ||
          readTagName() !== name
        ) {
          fail(`Mismatched closing tag for <${name}>`);
        }
        skipSpace();
        if (message[index] !== '>') {
          fail(`Invalid closing tag for <${name}>`);
        }
        index++;
        parts.push({kind: 'tag', name, children});
      } else {
        text += char;
        index++;
      }
    }
    flush();
    return parts;
  };

  const readArgument = (depth: number): Argument => {
    const name = readWord();
    if (name === '') {
      fail('Missing argument name');
    }
    skipSpace();
    if (message[index] === '}') {
      index++;
      return {kind: 'argument', name};
    }
    if (message[index] !== ',') {
      fail('Expected "," or "}"');
    }
    index++;
    const type = readWord();
    skipSpace();
    if (!CHOICE_TYPES.has(type)) {
      if (!SIMPLE_TYPES.has(type)) {
        fail(`Unknown argument type "${type}"`);
      }
      let style: string | undefined;
      if (message[index] === ',') {
        index++;
        skipSpace();
        style = readStyle();
        if (
          style === '' ||
          (style.startsWith('::') && style.slice(2).trimStart() === '')
        ) {
          fail('Empty argument style');
        }
      }
      if (message[index] !== '}') {
        fail('Unclosed argument');
      }
      index++;
      return {kind: 'argument', name, type, style};
    }
    if (message[index] !== ',') {
      fail(`Expected "," after ${type}`);
    }
    index++;
    let offset = 0;
    const options = new Map<string, Part[]>();
    let selector = readWord();
    if (type !== 'select' && selector === 'offset') {
      if (message[index] !== ':') {
        fail('Expected ":" after offset');
      }
      index++;
      skipSpace();
      offset = Number(readInteger('offset'));
      selector = readWord();
    }
    for (;;) {
      if (selector === '') {
        if (type === 'select' || message[index] !== '=') {
          break;
        }
        index++;
        selector = `=${readInteger('selector')}`;
      }
      if (options.has(selector)) {
        fail(`Duplicate selector "${selector}"`);
      }
      skipSpace();
      if (message[index] !== '{') {
        fail(`Expected "{" after selector "${selector}"`);
      }
      index++;
      options.set(selector, readParts(type !== 'select', depth + 1, null));
      if (message[index] !== '}') {
        fail('Unclosed option');
      }
      index++;
      selector = readWord();
    }
    if (options.size === 0) {
      fail(`The ${type} argument "${name}" has no options`);
    }
    if (message[index] !== '}') {
      fail('Unclosed argument');
    }
    index++;
    if (!options.has('other')) {
      fail(`The ${type} argument "${name}" has no "other" option`);
    }
    return {kind: 'argument', name, type, offset, options};
  };

  return readParts(false, 0, null);
}

const parsedMessages = sharedMap<string, Part[]>(
  'i18n/message-format/parsed',
  1,
);
const numberFormats = sharedMap<string, Intl.NumberFormat>(
  'i18n/message-format/number-formats',
  1,
);
const dateFormats = sharedMap<string, Intl.DateTimeFormat>(
  'i18n/message-format/date-formats',
  1,
);
const pluralRules = sharedMap<string, Intl.PluralRules>(
  'i18n/message-format/plural-rules',
  1,
);

function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  let value = cache.get(key);
  if (value === undefined) {
    value = make();
    cache.set(key, value);
  }
  return value;
}

function warnUnread(kind: string, token: string): void {
  warnOnce(
    `astryx-i18n:${kind}:${token}`,
    'astryx-i18n',
    `The ${kind} token "${token}" is not supported and is left out.`,
  );
}

interface NumberStyle {
  options: Intl.NumberFormatOptions;
  /** The skeleton's scale, or null when it names none (or `scale/0`). */
  scale: number | null;
}

/**
 * The number options of a style: `integer`, `percent`, `currency`, or a
 * skeleton after `::`. A skeleton token this formatter does not read warns
 * once and is left out.
 */
function numberStyle(style: string | undefined): NumberStyle {
  const options: Intl.NumberFormatOptions = {};
  let scale: number | null = null;
  if (style === undefined || style === '') {
    return {options, scale};
  }
  if (!style.startsWith('::')) {
    if (style === 'integer') {
      options.maximumFractionDigits = 0;
    } else if (style === 'percent') {
      options.style = 'percent';
    } else if (style === 'currency') {
      options.style = 'currency';
    }
    return {options, scale};
  }
  for (const token of style
    .slice(2)
    .trimStart()
    .split(PATTERN_SPACE)
    .filter(token => token !== '')) {
    const precision = /^\.(0*)(#*)$/.exec(token);
    if (precision !== null) {
      // With no `0`, the style keeps its own minimum (a currency's cents).
      if (precision[1].length > 0) {
        options.minimumFractionDigits = precision[1].length;
      }
      options.maximumFractionDigits = precision[1].length + precision[2].length;
    } else if (token === 'group-off' || token === ',_') {
      options.useGrouping = false;
    } else if (token === 'percent' || token === '%') {
      options.style = 'percent';
    } else if (token === '%x100') {
      options.style = 'percent';
      scale = 100;
    } else if (token.startsWith('scale/')) {
      scale = Number(token.slice('scale/'.length)) || null;
    } else if (token.startsWith('currency/')) {
      options.style = 'currency';
      options.currency = token.slice('currency/'.length);
    } else if (token.startsWith('measure-unit/') || token.startsWith('unit/')) {
      // `measure-unit/length-meter`: the unit follows its category.
      const stem = token.slice(token.indexOf('/') + 1);
      options.style = 'unit';
      options.unit = stem.includes('-')
        ? stem.slice(stem.indexOf('-') + 1)
        : stem;
    } else if (token === 'compact-short' || token === 'K') {
      options.notation = 'compact';
      options.compactDisplay = 'short';
    } else if (token === 'compact-long' || token === 'KK') {
      options.notation = 'compact';
      options.compactDisplay = 'long';
    } else if (token === 'scientific') {
      options.notation = 'scientific';
    } else if (token === 'engineering') {
      options.notation = 'engineering';
    } else if (token === 'sign-always' || token === '+!') {
      options.signDisplay = 'always';
    } else if (token === 'sign-never' || token === '+_') {
      options.signDisplay = 'never';
    } else if (token === 'sign-except-zero' || token === '+?') {
      options.signDisplay = 'exceptZero';
    } else if (token === 'precision-integer') {
      options.maximumFractionDigits = 0;
    } else if (token === 'unit-width-full-name') {
      options.unitDisplay = 'long';
      options.currencyDisplay = 'name';
    } else if (token === 'unit-width-narrow') {
      options.unitDisplay = 'narrow';
      options.currencyDisplay = 'narrowSymbol';
    } else if (token === 'unit-width-short') {
      options.unitDisplay = 'short';
      options.currencyDisplay = 'code';
    } else {
      warnUnread('number skeleton', token);
    }
  }
  return {options, scale};
}

const DATE_STYLES: Record<string, Intl.DateTimeFormatOptions> = {
  short: {month: 'numeric', day: 'numeric', year: '2-digit'},
  medium: {month: 'short', day: 'numeric', year: 'numeric'},
  long: {month: 'long', day: 'numeric', year: 'numeric'},
  full: {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'},
};

const TIME_STYLES: Record<string, Intl.DateTimeFormatOptions> = {
  short: {hour: 'numeric', minute: 'numeric'},
  medium: {hour: 'numeric', minute: 'numeric', second: 'numeric'},
  long: {
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    timeZoneName: 'short',
  },
  full: {
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    timeZoneName: 'short',
  },
};

type TextWidth = 'narrow' | 'short' | 'long';

function width(count: number): TextWidth {
  return count >= 5 ? 'narrow' : count === 4 ? 'long' : 'short';
}

/** The options of a date or time skeleton such as `::yyyyMMMd`. */
function dateSkeleton(skeleton: string): Intl.DateTimeFormatOptions {
  const options: Intl.DateTimeFormatOptions = {};
  for (const [field] of skeleton.matchAll(/(.)\1*/g)) {
    const letter = field[0];
    const count = field.length;
    const digits = count === 2 ? '2-digit' : 'numeric';
    switch (letter) {
      case 'G':
        options.era = width(count);
        break;
      case 'y':
        options.year = count === 2 ? '2-digit' : 'numeric';
        break;
      case 'M':
      case 'L':
        options.month = count <= 2 ? digits : width(count);
        break;
      case 'd':
        options.day = digits;
        break;
      case 'E':
      case 'e':
      case 'c':
        options.weekday = width(count);
        break;
      case 'a':
        options.hour12 = true;
        break;
      case 'h':
        options.hourCycle = 'h12';
        options.hour = digits;
        break;
      case 'H':
        options.hourCycle = 'h23';
        options.hour = digits;
        break;
      case 'K':
        options.hourCycle = 'h11';
        options.hour = digits;
        break;
      case 'k':
        options.hourCycle = 'h24';
        options.hour = digits;
        break;
      case 'j':
      case 'J':
      case 'C':
        options.hour = digits;
        break;
      case 'm':
        options.minute = digits;
        break;
      case 's':
        options.second = digits;
        break;
      case 'z':
        options.timeZoneName = count < 4 ? 'short' : 'long';
        break;
      default:
        warnUnread('date skeleton', field);
    }
  }
  return options;
}

function dateOptions(
  type: 'date' | 'time',
  style: string | undefined,
): Intl.DateTimeFormatOptions {
  if (style?.startsWith('::') === true) {
    return dateSkeleton(style.slice(2).trimStart());
  }
  const styles = type === 'date' ? DATE_STYLES : TIME_STYLES;
  if (style === undefined || style === '') {
    return type === 'date' ? {} : TIME_STYLES.medium;
  }
  return styles[style] ?? {};
}

function formatNumber(
  locale: string,
  value: unknown,
  style: string | undefined,
): string {
  const parsed = numberStyle(style);
  const key = `${locale}::${style ?? ''}`;
  const format = cached(
    numberFormats,
    key,
    () => new Intl.NumberFormat(locale, parsed.options),
  );
  // A bigint keeps every digit under an integer scale; a fractional scale
  // cannot apply to it. A numeric string keeps every digit only when the
  // skeleton names no scale.
  const scale = parsed.scale ?? 1;
  if (typeof value === 'bigint') {
    if (!Number.isInteger(scale)) {
      throw new TypeError('A bigint cannot take a fractional scale');
    }
    return format.format(value * BigInt(scale));
  }
  if (parsed.scale === null && typeof value === 'string') {
    // ES2023 Intl formats a numeric string exactly; the ES2022 types do not
    // name that overload.
    const formatText = format.format as unknown as (value: string) => string;
    return formatText.call(format, value);
  }
  return format.format(Number(value) * scale);
}

/**
 * A simple argument's text: strings and numbers as they are, nothing for an
 * absent value or `false`, and any other value's own text.
 */
function simpleText(value: unknown): string {
  switch (typeof value) {
    case 'string':
      return value;
    case 'number':
    case 'bigint':
      return String(value);
    case 'boolean':
      return value ? 'true' : '';
    case 'undefined':
      return '';
    case 'symbol':
    case 'object':
    case 'function':
      // eslint-disable-next-line @typescript-eslint/no-base-to-string
      return value === null ? '' : String(value);
  }
}

function formatParts(
  parts: Part[],
  values: Record<string, unknown>,
  locale: string,
  pluralNumber: string | null,
  // Set when a part writes output, even empty text: a tag whose content
  // writes none gets no chunk, as in the ICU runtime.
  emitted: {any: boolean} = {any: false},
): string {
  let out = '';
  for (const part of parts) {
    if (typeof part === 'string') {
      out += part;
      emitted.any ||= part !== '';
      continue;
    }
    if (part === POUND) {
      out += pluralNumber ?? '#';
      emitted.any = true;
      continue;
    }
    if (!(part.name in values)) {
      throw new Error(`The message needs a value for "${part.name}".`);
    }
    const value = values[part.name];
    if (part.kind === 'tag') {
      const inner = {any: false};
      const children = formatParts(
        part.children,
        values,
        locale,
        pluralNumber,
        inner,
      );
      if (typeof value !== 'function') {
        throw new Error(`The tag "${part.name}" needs a function value.`);
      }
      const result: unknown = value(inner.any ? [children] : []);
      out += Array.isArray(result) ? result.join('') : simpleText(result);
      emitted.any ||= !Array.isArray(result) || result.length > 0;
      continue;
    }
    if (
      part.type !== 'select' &&
      part.type !== 'plural' &&
      part.type !== 'selectordinal'
    ) {
      emitted.any = true;
    }
    switch (part.type) {
      case undefined:
        out += simpleText(value);
        break;
      case 'number':
        out += formatNumber(locale, value, part.style);
        break;
      case 'date':
      case 'time': {
        const type = part.type;
        const key = `${locale}::${type}::${part.style ?? ''}`;
        const format = cached(
          dateFormats,
          key,
          () =>
            new Intl.DateTimeFormat(locale, {
              ...dateOptions(type, part.style),
              calendar: 'gregory',
            }),
        );
        out += format.format(value as Date | number);
        break;
      }
      case 'select':
        out += formatParts(
          optionFor(part.options, String(value)),
          values,
          locale,
          pluralNumber,
          emitted,
        );
        break;
      case 'plural':
      case 'selectordinal': {
        const number = Number(value);
        const shifted = number - (part.offset ?? 0);
        // The exact option keys on the value as written, as the ICU runtime
        // compares it.
        let chosen = part.options?.get(`=${String(value)}`);
        if (chosen === undefined) {
          const type = part.type === 'plural' ? 'cardinal' : 'ordinal';
          const rules = cached(
            pluralRules,
            `${locale}::${type}`,
            () => new Intl.PluralRules(locale, {type}),
          );
          chosen = optionFor(part.options, rules.select(shifted));
        }
        out += formatParts(
          chosen,
          values,
          locale,
          formatNumber(locale, shifted, undefined),
          emitted,
        );
        break;
      }
      default:
        out += simpleText(value);
    }
  }
  return out;
}

/**
 * Formats an ICU MessageFormat 1 message with its values in `locale`. A
 * message is read once and kept, so a repeated format does not read it again.
 */
export function formatMessage(
  message: string,
  values: Record<string, unknown>,
  locale: string,
): string {
  const parts = cached(parsedMessages, message, () => parse(message));
  return formatParts(parts, values, locale, null);
}

/** Clears the kept messages and formats. Test-only. */
export function __resetMessageFormatForTests(): void {
  parsedMessages.clear();
  numberFormats.clear();
  dateFormats.clear();
  pluralRules.clear();
}
