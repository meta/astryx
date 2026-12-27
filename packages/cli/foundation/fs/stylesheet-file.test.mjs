// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests the file part of a stylesheet or asset import.
 * @input `bundlerFilePart` and `isBundlerFile` from stylesheet-file.mjs
 * @output Checks where a query or hash ends the file part, and that a folder
 *   name with `#` or `?` stays whole
 * @position Tests beside stylesheet-file.mjs
 */

import {describe, expect, it} from 'vitest';
import {bundlerFilePart, isBundlerFile} from './stylesheet-file.mjs';

describe('bundlerFilePart', () => {
  it.each([
    ['./p.css', './p.css'],
    ['./p.css?inline', './p.css'],
    ['./p.css#top', './p.css'],
    ['./p.css?v=a/b', './p.css'],
    ['/work/C# work/p.css', '/work/C# work/p.css'],
    ['/work/C# work/p.css?inline', '/work/C# work/p.css'],
    ['C:\\Users\\a\\C# work\\p.css', 'C:\\Users\\a\\C# work\\p.css'],
    ['C:\\Users\\a\\what?\\logo.svg?url', 'C:\\Users\\a\\what?\\logo.svg'],
  ])('reads %s as %s', (specifier, file) => {
    expect(bundlerFilePart(specifier)).toBe(file);
  });

  it.each([['./p.js'], ['./p.js?raw'], ['react'], ['']])(
    'reads %s as no bundler file',
    specifier => {
      expect(bundlerFilePart(specifier)).toBeNull();
      expect(isBundlerFile(specifier)).toBe(false);
    },
  );
});
