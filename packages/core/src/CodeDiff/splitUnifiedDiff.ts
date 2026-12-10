// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file splitUnifiedDiff.ts
 * @input Multi-file unified-diff text, such as the output of `git diff` or
 *   `diff -ru`
 * @output Exports splitUnifiedDiff(text) → UnifiedDiffFile[] and the
 *   UnifiedDiffFile type: one entry per file, with its paths and its own
 *   unified-diff text for CodeDiff's `patch`
 * @position Core utility beside CodeDiff, in its own module so that a bundle
 *   that does not import it does not hold it
 *
 * SYNC: When modified, update:
 * - /packages/core/src/CodeDiff/splitUnifiedDiff.test.ts
 * - /packages/core/src/CodeDiff/CodeDiff.doc.mjs (utilities section)
 */

import {readUnifiedDiff} from './readUnifiedDiff';

/** One file of a multi-file unified diff. */
export interface UnifiedDiffFile {
  /** Path before the change; `null` when the file was added. */
  oldPath: string | null;
  /** Path after the change; `null` when the file was deleted. */
  newPath: string | null;
  /** The file's own unified-diff text, header included, for `patch`. */
  patch: string;
}

/**
 * Split a multi-file unified diff into one entry per file, in order. Git's
 * quoted paths are decoded. Text that holds no diff returns an empty array.
 *
 * @example
 * ```
 * splitUnifiedDiff(gitDiffOutput).map(file => (
 *   <CodeDiff key={file.newPath ?? file.oldPath} patch={file.patch} />
 * ));
 * ```
 */
export function splitUnifiedDiff(text: string): UnifiedDiffFile[] {
  const lines = text.split('\n');
  return readUnifiedDiff(text).map(({file, lineStart, lineEnd}) => {
    const own = lines.slice(lineStart, lineEnd);
    // The text's own final newline leaves one empty piece after the last
    // line. An empty line inside a file can be a context line whose space a
    // tool stripped, so it stays.
    if (lineEnd === lines.length && own[own.length - 1] === '') {
      own.pop();
    }
    return {
      oldPath: file.oldPath,
      newPath: file.newPath,
      patch: `${own.join('\n')}\n`,
    };
  });
}
