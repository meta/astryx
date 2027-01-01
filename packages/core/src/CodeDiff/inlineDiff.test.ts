// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect} from 'vitest';
import {diffInlineRanges} from './inlineDiff';

function changed(
  line: string,
  ranges: ReadonlyArray<readonly [number, number]>,
) {
  return ranges.map(([start, end]) => line.slice(start, end));
}

describe('diffInlineRanges', () => {
  it('reports the changed words on each side', () => {
    const a = 'const total = price * qty;';
    const b = 'const total = price * quantity;';
    const result = diffInlineRanges(a, b, 'word');
    expect(changed(a, result.old)).toEqual(['qty']);
    expect(changed(b, result.new)).toEqual(['quantity']);
  });

  it.each([
    [
      'German',
      'let größe = max + 1;',
      'let größer = max + 1;',
      'größe',
      'größer',
    ],
    [
      'Russian',
      'return "Новый заказ";',
      'return "Новая заказ";',
      'Новый',
      'Новая',
    ],
    // The accent is its own code point in decomposed text.
    [
      'decomposed French',
      'le cafe\u0301 noir est',
      'le cafe\u0301s noir est',
      'cafe\u0301',
      'cafe\u0301s',
    ],
    // A zero-width non-joiner sits inside the word.
    [
      'Persian',
      'x = "او می\u200Cرود امروز"',
      'x = "او می\u200Cروم امروز"',
      'می\u200Cرود',
      'می\u200Cروم',
    ],
  ])('reports whole changed words in %s', (_, a, b, oldWord, newWord) => {
    const result = diffInlineRanges(a, b, 'word');
    expect(changed(a, result.old)).toEqual([oldWord]);
    expect(changed(b, result.new)).toEqual([newWord]);
  });

  it.each([
    ['Chinese', '今天天气很好', '今天天气不好', '很', '不'],
    ['Japanese', 'これはペンです', 'これはペンだす', 'で', 'だ'],
    ['Thai', 'ฉันกินข้าว', 'ฉันกินข้าย', 'ว', 'ย'],
  ])(
    'reports only the changed characters in %s, which has no spaces between words',
    (_, a, b, oldText, newText) => {
      const result = diffInlineRanges(a, b, 'word');
      expect(changed(a, result.old)).toEqual([oldText]);
      expect(changed(b, result.new)).toEqual([newText]);
    },
  );

  it('marks nothing past 10,000 token edits, also when one side only adds', () => {
    const items = (count: number) =>
      Array.from({length: count}, (_, i) => i + 1).join(', ');
    // 8 tokens against 12,008: 12,000 insertions, 96,064 token pairs.
    const result = diffInlineRanges(
      'x = [1];',
      `x = [${items(4001)}];`,
      'word',
    );
    expect(result).toEqual({old: [], new: []});
    expect(
      diffInlineRanges(`x = [${items(4001)}];`, 'x = [1];', 'word'),
    ).toEqual({old: [], new: []});
  });

  it('still marks a one-sided change within 10,000 token edits', () => {
    const items = Array.from({length: 3001}, (_, i) => i + 1).join(', ');
    const b = `x = [${items}];`;
    const result = diffInlineRanges('x = [1];', b, 'word');
    expect(result.old).toEqual([]);
    expect(changed(b, result.new)).toEqual([items.slice(1)]);
  });

  it('reports a pure insertion only on the new side', () => {
    const a = 'f(a, b)';
    const b = 'f(a, b, c)';
    const result = diffInlineRanges(a, b, 'word');
    expect(result.old).toEqual([]);
    expect(changed(b, result.new)).toEqual([', c']);
  });

  it('bridges a whitespace gap between changed words', () => {
    const a = 'call(alpha beta, x, y, z)';
    const b = 'call(gamma delta, x, y, z)';
    const result = diffInlineRanges(a, b, 'word');
    expect(changed(a, result.old)).toEqual(['alpha beta']);
    expect(changed(b, result.new)).toEqual(['gamma delta']);
  });

  it('compares characters in char mode', () => {
    const a = 'color';
    const b = 'colour';
    const result = diffInlineRanges(a, b, 'char');
    expect(result.old).toEqual([]);
    expect(changed(b, result.new)).toEqual(['u']);
  });

  it('keeps UTF-16 offsets for characters outside the BMP', () => {
    const a = 'a😀b';
    const b = 'a😀c';
    const result = diffInlineRanges(a, b, 'char');
    expect(changed(a, result.old)).toEqual(['b']);
    expect(changed(b, result.new)).toEqual(['c']);
  });

  it('returns nothing for lines that share only whitespace', () => {
    expect(diffInlineRanges('foo bar', 'baz qux', 'word')).toEqual({
      old: [],
      new: [],
    });
  });

  it('returns nothing for mostly different lines', () => {
    // Only `=` and `;` in common.
    expect(
      diffInlineRanges('let total = 0;', 'const sum = items;', 'word'),
    ).toEqual({old: [], new: []});
  });

  it('drops whitespace-only ranges such as re-indentation', () => {
    const a = '  return value;';
    const b = '    return value + 1;';
    const result = diffInlineRanges(a, b, 'word');
    expect(result.old).toEqual([]);
    expect(changed(b, result.new)).toEqual([' + 1']);
  });

  it('returns nothing for identical, empty, or oversized lines', () => {
    expect(diffInlineRanges('same', 'same', 'word')).toEqual({
      old: [],
      new: [],
    });
    expect(diffInlineRanges('', 'x', 'word')).toEqual({old: [], new: []});
    const long = 'a'.repeat(600);
    expect(diffInlineRanges(long, `${long}b`, 'char')).toEqual({
      old: [],
      new: [],
    });
  });
});
