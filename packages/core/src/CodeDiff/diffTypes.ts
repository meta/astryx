// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file diffTypes.ts
 * @input None (type-only module)
 * @output Exports the internal file model that CodeDiff reads its input
 *   into: DiffFile, DiffHunk, DiffLine, DiffLineKind, DiffFileStatus
 * @position Internal to CodeDiff and not exported from the package; produced
 *   by diffTexts and readUnifiedDiff, and consumed by CodeDiff
 */

/** What one line of a hunk does: adds, removes, or keeps a line. */
export type DiffLineKind = 'added' | 'removed' | 'context';

/** How the file changed as a whole. */
export type DiffFileStatus = 'added' | 'deleted' | 'modified' | 'renamed';

/** One line of a hunk, without its leading `+`, `-`, or space glyph. */
export interface DiffLine {
  kind: DiffLineKind;
  /** The line's text with the diff glyph removed. */
  content: string;
  /** 1-based line number in the old file; `null` for an added line. */
  oldLineNumber: number | null;
  /** 1-based line number in the new file; `null` for a removed line. */
  newLineNumber: number | null;
}

/** One `@@` hunk: a run of changed lines with their surrounding context. */
export interface DiffHunk {
  /** The hunk header as written, e.g. `@@ -12,7 +12,9 @@ function save()`. */
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
  /**
   * True when the change was too large to compare line by line. The hunk
   * then lists every old line as removed and every new line as added.
   * CodeDiff folds those lines behind a labeled control.
   */
  isReplacedBlock?: boolean;
}

/** One file's changes. */
export interface DiffFile {
  /** Path before the change; `null` when the file was added. */
  oldPath: string | null;
  /** Path after the change; `null` when the file was deleted. */
  newPath: string | null;
  status: DiffFileStatus;
  /** True when the patch reports a binary change with no line hunks. */
  isBinary: boolean;
  hunks: DiffHunk[];
}
