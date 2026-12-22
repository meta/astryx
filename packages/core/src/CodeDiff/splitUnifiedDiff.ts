// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file splitUnifiedDiff.ts
 * @input Multi-file unified-diff text, such as the output of `git diff` or
 *   `diff -ru`
 * @output Exports splitUnifiedDiff(text) → UnifiedDiffFile[] and the
 *   UnifiedDiffFile type. Each file gets one entry, with its own unified-diff
 *   text, its paths, its kind of change, and its added and removed line
 *   counts. Each entry is a CodeDiff patch source.
 * @position Core utility beside CodeDiff, in its own module so that a bundle
 *   that does not import it does not hold it
 *
 * SYNC: When modified, update:
 * - /packages/core/src/CodeDiff/splitUnifiedDiff.test.ts
 * - /packages/core/src/CodeDiff/CodeDiff.doc.mjs (usage and examples)
 */

import type {DiffFile} from './diffTypes';
import {readUnifiedDiff} from './readUnifiedDiff';

/**
 * One file of a multi-file unified diff. It is a CodeDiff patch source as it
 * stands: `<CodeDiff source={file} />`.
 */
export interface UnifiedDiffFile {
  /** The file's own unified-diff text, header included. */
  patch: string;
  /** Path after the change; absent when the file was deleted. */
  path?: string;
  /** Path before the change; absent when the file was added. */
  oldPath?: string;
  /**
   * How the file changed: `binary` for a binary change with no line hunks,
   * else `added`, `deleted`, `renamed`, or `modified`.
   */
  change: 'modified' | 'added' | 'deleted' | 'renamed' | 'binary';
  /** Number of added lines in the file's hunks. */
  added: number;
  /** Number of removed lines in the file's hunks. */
  removed: number;
}

function countLines(file: DiffFile, kind: 'added' | 'removed'): number {
  let count = 0;
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.kind === kind) {
        count++;
      }
    }
  }
  return count;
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
 *   <CodeDiff key={file.path ?? file.oldPath} source={file} />
 * ));
 * ```
 */
export function splitUnifiedDiff(text: string): UnifiedDiffFile[] {
  const lines = text.split('\n');
  return readUnifiedDiff(text).map(({file, lineStart, lineEnd}) => ({
    patch: `${lines.slice(lineStart, lineEnd).join('\n')}\n`,
    ...(file.newPath != null && {path: file.newPath}),
    ...(file.oldPath != null && {oldPath: file.oldPath}),
    change: file.isBinary ? 'binary' : file.status,
    added: countLines(file, 'added'),
    removed: countLines(file, 'removed'),
  }));
}
