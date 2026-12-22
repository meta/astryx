// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file delimiters.test.ts
 * @input Uses vitest and the Tokenizer delimiter helpers
 * @output Unit tests for toDelimiterPattern and splitOnDelimiters
 * @position Testing; validates delimiters.ts
 */

import {describe, it, expect} from 'vitest';
import {splitOnDelimiters, toDelimiterPattern} from './delimiters';

const split = (text: string, delimiters?: ReadonlyArray<string> | RegExp) =>
  splitOnDelimiters(text, toDelimiterPattern(delimiters));

describe('delimiters', () => {
  it('has no pattern without delimiters', () => {
    expect(toDelimiterPattern(undefined)).toBeNull();
    expect(toDelimiterPattern([])).toBeNull();
    expect(toDelimiterPattern([''])).toBeNull();
    expect(split('a,b')).toBeNull();
  });

  it('returns null for text with no delimiter', () => {
    expect(split('apple', [','])).toBeNull();
  });

  it('matches strings literally, longest first', () => {
    expect(split('a.b', ['.'])).toEqual(['a', 'b']);
    expect(split('a, b,c', [',', ', '])).toEqual(['a', 'b', 'c']);
    expect(split('a\r\nb', ['\n', '\r', '\r\n'])).toEqual(['a', 'b']);
  });

  it('keeps empty and trailing segments for the caller', () => {
    expect(split(',a,,b,', [','])).toEqual(['', 'a', '', 'b', '']);
  });

  it('ignores a RegExp group and its sticky flag, and reuses the pattern', () => {
    const pattern = toDelimiterPattern(/(,|;)/y);
    expect(splitOnDelimiters('a;b,c', pattern)).toEqual(['a', 'b', 'c']);
    expect(splitOnDelimiters('d,e', pattern)).toEqual(['d', 'e']);
  });

  it('counts no zero-width match as a delimiter', () => {
    expect(split('abc', /,*/)).toBeNull();
    expect(split('a,,b', /,*/)).toEqual(['a', 'b']);
    expect(split('😀x😀', /(?:)/u)).toBeNull();
  });
});
