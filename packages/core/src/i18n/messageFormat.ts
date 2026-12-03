// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file messageFormat.ts
 * @input An ICU MessageFormat 1 message, its values and a locale
 * @output Exports `formatMessage`, which formats the message to a string
 * @position Internal formatter for resolve.ts. It reads the MessageFormat 1
 *   syntax: simple, number, date, time, plural, selectordinal and select
 *   arguments, `#`, `offset:` and apostrophe quoting. It formats through the
 *   platform's `Intl` objects.
 */

import {warnOnce} from '../utils/devWarning';

type Part = string | Argument;

interface Argument {
  name: string;
  /** Absent for a simple argument such as `{name}`. */
  type?: string;
  style?: string;
  offset?: number;
  options?: Map<string, Part[]>;
}

const CHOICE_TYPES = new Set(['plural', 'selectordinal', 'select']);

/** The option for `key`, else `other`, which the parser requires. */
function optionFor(
  options: Map<string, Part[]> | undefined,
  key: string,
): Part[] {
  return options?.get(key) ?? options?.get('other') ?? [];
}

/** Reads one message. Throws on a syntax error, as the ICU parser does. */
function parse(message: string): Part[] {
  let index = 0;

  const fail = (reason: string): never => {
    throw new SyntaxError(`${reason} at ${index} in "${message}"`);
  };

  const skipSpace = () => {
    while (index < message.length && /\s/.test(message[index])) {
      index++;
    }
  };

  const readWord = (): string => {
    skipSpace();
    const start = index;
    while (index < message.length && !/[\s,{}]/.test(message[index])) {
      index++;
    }
    return message.slice(start, index);
  };

  // An apostrophe quotes text only before a syntax character. `''` is one
  // apostrophe, inside or outside a quote.
  const readParts = (inChoice: boolean, depth: number): Part[] => {
    const parts: Part[] = [];
    let text = '';
    while (index < message.length) {
      const char = message[index];
      if (char === "'") {
        const next = message[index + 1];
        if (next === "'") {
          text += "'";
          index += 2;
        } else if (next === '{' || next === '}' || (inChoice && next === '#')) {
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
        if (text !== '') {
          parts.push(text);
          text = '';
        }
        index++;
        parts.push(readArgument(depth));
      } else if (char === '}') {
        if (depth === 0) {
          fail('Unexpected "}"');
        }
        break;
      } else if (char === '#' && inChoice) {
        if (text !== '') {
          parts.push(text);
          text = '';
        }
        parts.push({name: '#'});
        index++;
      } else {
        text += char;
        index++;
      }
    }
    if (text !== '') {
      parts.push(text);
    }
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
      return {name};
    }
    if (message[index] !== ',') {
      fail('Expected "," or "}"');
    }
    index++;
    const type = readWord();
    skipSpace();
    if (!CHOICE_TYPES.has(type)) {
      let style: string | undefined;
      if (message[index] === ',') {
        index++;
        skipSpace();
        const start = index;
        while (index < message.length && message[index] !== '}') {
          index++;
        }
        style = message.slice(start, index).trim();
      }
      if (message[index] !== '}') {
        fail('Unclosed argument');
      }
      index++;
      return {name, type, style};
    }
    if (message[index] !== ',') {
      fail(`Expected "," after ${type}`);
    }
    index++;
    let offset = 0;
    const options = new Map<string, Part[]>();
    for (;;) {
      skipSpace();
      if (message[index] === '}') {
        index++;
        break;
      }
      const selector = readWord();
      if (selector === '') {
        fail('Missing selector');
      }
      if (selector.startsWith('offset:') && options.size === 0) {
        offset = Number(selector.slice('offset:'.length));
        continue;
      }
      skipSpace();
      if (message[index] !== '{') {
        fail(`Expected "{" after selector "${selector}"`);
      }
      index++;
      options.set(selector, readParts(type !== 'select', depth + 1));
      if (message[index] !== '}') {
        fail('Unclosed option');
      }
      index++;
    }
    if (!options.has('other')) {
      fail(`The ${type} argument "${name}" has no "other" option`);
    }
    return {name, type, offset, options};
  };

  const parts = readParts(false, 0);
  if (index < message.length) {
    fail('Unexpected "}"');
  }
  return parts;
}

const parsedMessages = new Map<string, Part[]>();
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const pluralRules = new Map<string, Intl.PluralRules>();

function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  let value = cache.get(key);
  if (value === undefined) {
    value = make();
    cache.set(key, value);
  }
  return value;
}

/**
 * The number options of a style: `integer`, `percent`, or a skeleton after
 * `::`. A skeleton token this formatter does not read warns once and is
 * left out.
 */
function numberOptions(style: string | undefined): Intl.NumberFormatOptions {
  if (style === undefined || style === '') {
    return {};
  }
  if (style === 'integer') {
    return {maximumFractionDigits: 0};
  }
  if (style === 'percent') {
    return {style: 'percent'};
  }
  const options: Intl.NumberFormatOptions = {};
  const tokens = style.startsWith('::')
    ? style.slice(2).trim().split(/\s+/)
    : [style];
  for (const token of tokens) {
    const precision = /^\.(0*)(#*)$/.exec(token);
    if (precision !== null) {
      options.minimumFractionDigits = precision[1].length;
      options.maximumFractionDigits = precision[1].length + precision[2].length;
    } else if (token === 'group-off' || token === ',_') {
      options.useGrouping = false;
    } else if (token === 'percent' || token === '%') {
      options.style = 'percent';
    } else if (token.startsWith('currency/')) {
      options.style = 'currency';
      options.currency = token.slice('currency/'.length);
    } else if (token.startsWith('measure-unit/') || token.startsWith('unit/')) {
      options.style = 'unit';
      options.unit = token.slice(token.lastIndexOf('-') + 1);
    } else if (token === 'compact-short' || token === 'K') {
      options.notation = 'compact';
      options.compactDisplay = 'short';
    } else if (token === 'compact-long' || token === 'KK') {
      options.notation = 'compact';
      options.compactDisplay = 'long';
    } else if (token === 'scientific') {
      options.notation = 'scientific';
    } else if (token === 'sign-always' || token === '+!') {
      options.signDisplay = 'always';
    } else if (token === 'sign-never' || token === '+_') {
      options.signDisplay = 'never';
    } else if (token === 'integer' || token === 'precision-integer') {
      options.maximumFractionDigits = 0;
    } else {
      warnOnce(
        `astryx-i18n:number-style:${token}`,
        'astryx-i18n',
        `The number style "${token}" is not supported; the number shows in the locale's default format.`,
      );
    }
  }
  return options;
}

function dateOptions(
  type: 'date' | 'time',
  style: string | undefined,
): Intl.DateTimeFormatOptions {
  const resolved = style === undefined || style === '' ? 'medium' : style;
  if (
    resolved === 'short' ||
    resolved === 'medium' ||
    resolved === 'long' ||
    resolved === 'full'
  ) {
    return type === 'date' ? {dateStyle: resolved} : {timeStyle: resolved};
  }
  warnOnce(
    `astryx-i18n:${type}-style:${resolved}`,
    'astryx-i18n',
    `The ${type} style "${resolved}" is not supported; the ${type} shows in the medium style.`,
  );
  return type === 'date' ? {dateStyle: 'medium'} : {timeStyle: 'medium'};
}

function formatNumber(
  locale: string,
  value: number,
  style: string | undefined,
): string {
  const key = `${locale}::${style ?? ''}`;
  return cached(
    numberFormats,
    key,
    () => new Intl.NumberFormat(locale, numberOptions(style)),
  ).format(value);
}

function formatParts(
  parts: Part[],
  values: Record<string, unknown>,
  locale: string,
  pluralNumber: string | null,
): string {
  let out = '';
  for (const part of parts) {
    if (typeof part === 'string') {
      out += part;
      continue;
    }
    if (part.name === '#' && part.type === undefined) {
      out += pluralNumber ?? '#';
      continue;
    }
    if (!(part.name in values)) {
      throw new Error(`The message needs a value for "${part.name}".`);
    }
    const value = values[part.name];
    switch (part.type) {
      case undefined:
        out +=
          typeof value === 'string' || typeof value === 'number'
            ? String(value)
            : '';
        break;
      case 'number':
        out += formatNumber(locale, Number(value), part.style);
        break;
      case 'date':
      case 'time': {
        const type = part.type;
        const key = `${locale}::${type}::${part.style ?? ''}`;
        out += cached(
          dateFormats,
          key,
          () => new Intl.DateTimeFormat(locale, dateOptions(type, part.style)),
        ).format(value as Date | number);
        break;
      }
      case 'select':
        out += formatParts(
          optionFor(part.options, String(value)),
          values,
          locale,
          pluralNumber,
        );
        break;
      case 'plural':
      case 'selectordinal': {
        const number = Number(value);
        let chosen = part.options?.get(`=${number}`);
        const shifted = number - (part.offset ?? 0);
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
        );
        break;
      }
      default:
        out +=
          typeof value === 'string' || typeof value === 'number'
            ? String(value)
            : '';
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
