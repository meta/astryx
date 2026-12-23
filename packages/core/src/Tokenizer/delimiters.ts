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
  const parts = (
    delimiters instanceof RegExp
      ? text.replace(
          new RegExp(
            delimiters.source,
            `${delimiters.flags.replace(/[gy]/g, '')}g`,
          ),
          match => (match ? '\0' : match),
        )
      : [...delimiters]
          .sort((a, b) => b.length - a.length)
          .reduce((rest, d) => (d ? rest.split(d).join('\0') : rest), text)
  ).split('\0');
  return parts.length > 1 ? parts : null;
}
