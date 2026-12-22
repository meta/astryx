// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file delimiters.ts
 * @input A delimiter set (literal strings or a RegExp) and input text
 * @output Exports toDelimiterPattern and splitOnDelimiters, pure helpers that
 *   turn delimited text into raw segments
 * @position Internal Tokenizer helper; no React, no DOM. Trimming, duplicates
 *   and `maxEntries` are Tokenizer's job.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Tokenizer/delimiters.test.ts
 * - /packages/core/src/Tokenizer/Tokenizer.tsx (consumer)
 */

function escapeDelimiter(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compiles a delimiter set into a global RegExp, or `null` when it has no
 * delimiter. Strings match literally, longest first, so `[', ', ',']` splits
 * `"a, b"` into `a` and `b`. A RegExp keeps its flags, made global and not
 * sticky.
 */
export function toDelimiterPattern(
  delimiters: ReadonlyArray<string> | RegExp | undefined,
): RegExp | null {
  if (delimiters == null) {
    return null;
  }
  if (delimiters instanceof RegExp) {
    const flags = delimiters.flags.replace(/[gy]/g, '');
    return new RegExp(delimiters.source, `${flags}g`);
  }
  const parts = delimiters
    .filter(d => d.length > 0)
    .sort((a, b) => b.length - a.length);
  return parts.length === 0
    ? null
    : new RegExp(parts.map(escapeDelimiter).join('|'), 'g');
}

/**
 * The raw segments between delimiter matches, or `null` when `text` holds no
 * delimiter. Segments are untrimmed and may be empty. An `exec` loop, not
 * `split`, so a RegExp's capturing groups never come back as segments; a
 * zero-width match delimits nothing.
 */
export function splitOnDelimiters(
  text: string,
  pattern: RegExp | null,
): string[] | null {
  if (pattern == null) {
    return null;
  }
  pattern.lastIndex = 0;
  const segments: string[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match[0].length === 0) {
      // Step a whole code point, so a `u` pattern never lands mid-pair.
      const cp = text.codePointAt(pattern.lastIndex);
      pattern.lastIndex += cp !== undefined && cp > 0xffff ? 2 : 1;
      continue;
    }
    segments.push(text.slice(cursor, match.index));
    cursor = match.index + match[0].length;
  }
  if (segments.length === 0) {
    return null;
  }
  segments.push(text.slice(cursor));
  return segments;
}
