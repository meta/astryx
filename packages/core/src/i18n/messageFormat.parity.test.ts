// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file messageFormat.parity.test.ts
 * @input Every message of the 31 shipped locale catalogs, sample values for
 *   its arguments, and intl-messageformat and its parser (development
 *   dependencies only)
 * @output Proof that messageFormat.ts formats every shipped message exactly
 *   as intl-messageformat does
 * @position Parity test for /packages/core/src/i18n/messageFormat.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  parse,
  TYPE,
  type MessageFormatElement,
} from '@formatjs/icu-messageformat-parser';
import IntlMessageFormat from 'intl-messageformat';
import {describe, expect, it} from 'vitest';
import {formatMessage} from './messageFormat';

const LOCALES_DIR = path.join(import.meta.dirname, '../../locales');
const NUMBERS = [0, 1, 2, 3, 5, 11, 21, 101, 1000.5, 1234567];
const DATE = new Date(Date.UTC(2026, 0, 15, 13, 5));

type Kind = 'string' | 'number' | 'date' | {select: string[]};

/** The arguments a message reads, with the kind of value each takes. */
function argumentsOf(
  elements: MessageFormatElement[],
  kinds = new Map<string, Kind>(),
): Map<string, Kind> {
  for (const element of elements) {
    if (element.type === TYPE.argument) {
      kinds.set(element.value, kinds.get(element.value) ?? 'string');
    } else if (element.type === TYPE.number) {
      kinds.set(element.value, 'number');
    } else if (element.type === TYPE.date || element.type === TYPE.time) {
      kinds.set(element.value, 'date');
    } else if (element.type === TYPE.plural) {
      kinds.set(element.value, 'number');
      for (const option of Object.values(element.options)) {
        argumentsOf(option.value, kinds);
      }
    } else if (element.type === TYPE.select) {
      kinds.set(element.value, {select: Object.keys(element.options)});
      for (const option of Object.values(element.options)) {
        argumentsOf(option.value, kinds);
      }
    }
  }
  return kinds;
}

function sampleValues(kinds: Map<string, Kind>): Record<string, unknown>[] {
  if (kinds.size === 0) {
    return [{}];
  }
  return NUMBERS.map((number, index) => {
    const values: Record<string, unknown> = {};
    for (const [name, kind] of kinds) {
      if (kind === 'number') {
        values[name] = number;
      } else if (kind === 'date') {
        values[name] = DATE;
      } else if (typeof kind === 'object') {
        values[name] = kind.select[index % kind.select.length];
      } else {
        values[name] = `V${name}`;
      }
    }
    return values;
  });
}

describe('messageFormat parity with intl-messageformat', () => {
  const files = fs
    .readdirSync(LOCALES_DIR)
    .filter(file => file.endsWith('.json'));

  it.each(files)('formats every message of %s the same', file => {
    const locale = file.replace(/\.json$/, '');
    const catalog = JSON.parse(
      fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8'),
    ) as Record<string, string | {defaultMessage?: string}>;
    const mismatches: string[] = [];
    for (const [key, entry] of Object.entries(catalog)) {
      const message = typeof entry === 'string' ? entry : entry.defaultMessage;
      if (message === undefined) {
        continue;
      }
      for (const values of sampleValues(argumentsOf(parse(message)))) {
        const expected = new IntlMessageFormat(message, locale).format(values);
        const actual = formatMessage(message, values, locale);
        if (actual !== expected) {
          mismatches.push(
            `${key} ${JSON.stringify(values)}: ${actual} ≠ ${String(expected)}`,
          );
        }
      }
    }
    expect(mismatches).toEqual([]);
  });
});
