// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file delimiters.ts
 * @input A delimiter set (literal strings or a RegExp) and input text
 * @output Exports splitOnDelimiters
 * @position Internal Tokenizer helper; no React, no DOM. Trimming, duplicates
 *   and `maxEntries` are Tokenizer's job.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Tokenizer/delimiters.test.ts
 * - /packages/core/src/Tokenizer/Tokenizer.tsx (consumer)
 */

/**
 * The raw text around each delimiter, or `null` when `text` holds none.
 * Strings match literally, longest first, so `[', ', ',']` splits `"a, b"`
 * into `a` and `b`. A RegExp keeps its flags; its groups never come back as
 * values, and a match of no text delimits nothing.
 */
export function splitOnDelimiters(
  text: string,
  delimiters: ReadonlyArray<string> | RegExp,
): string[] | null {
  const strings =
    delimiters instanceof RegExp
      ? null
      : delimiters.filter(Boolean).sort((a, b) => b.length - a.length);
  if (strings?.length === 0) {
    return null;
  }
  const pattern = new RegExp(
    strings
      ? strings.map(d => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
      : (delimiters as RegExp).source,
    strings ? 'g' : `${(delimiters as RegExp).flags.replace(/[gy]/g, '')}g`,
  );
  const segments: string[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match[0] !== '') {
      segments.push(text.slice(cursor, match.index));
      cursor = match.index + match[0].length;
    }
  }
  return segments.length === 0 ? null : [...segments, text.slice(cursor)];
}
