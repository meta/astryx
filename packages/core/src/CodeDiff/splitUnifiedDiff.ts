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
 * - /packages/core/src/CodeDiff/CodeDiff.doc.mjs (usage and examples)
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
 * quoted paths are decoded. A `diff -ru` command line goes with the file it
 * introduces; a line that belongs to no file, such as `Only in`, is left out.
 * Text that holds no diff returns an empty array.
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
  return readUnifiedDiff(text).map(({file, lineStart, lineEnd}) => ({
    oldPath: file.oldPath,
    newPath: file.newPath,
    patch: `${lines.slice(lineStart, lineEnd).join('\n')}\n`,
  }));
}
