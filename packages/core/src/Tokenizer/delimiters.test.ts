// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file delimiters.test.ts
 * @input Uses vitest and the Tokenizer delimiter helper
 * @output Unit tests for splitOnDelimiters
 * @position Testing; validates delimiters.ts
 */

import {describe, it, expect} from 'vitest';
import {splitOnDelimiters as split} from './delimiters';

describe('splitOnDelimiters', () => {
  it('splits nothing with no delimiter, or text with none in it', () => {
    expect(split('a,b', [])).toBeNull();
    expect(split('a,b', [''])).toBeNull();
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

  it('ignores a RegExp group and its sticky flag', () => {
    expect(split('a;b,c', /(,|;)/y)).toEqual(['a', 'b', 'c']);
  });

  it('counts no zero-width match as a delimiter', () => {
    expect(split('abc', /,*/)).toBeNull();
    expect(split('a,,b', /,*/)).toEqual(['a', 'b']);
    expect(split('😀x😀', /(?:)/u)).toBeNull();
  });
});
