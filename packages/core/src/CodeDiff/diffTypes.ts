// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file diffTypes.ts
 * @input None (type-only module)
 * @output Exports the structured diff model CodeDiff renders: CodeDiffFile,
 *   CodeDiffHunk, CodeDiffLine, CodeDiffLineKind, CodeDiffFileStatus,
 *   CodeDiffSide, CodeDiffLineRef
 * @position Core data model; produced by createCodeDiffFile or the caller, and
 *   consumed by CodeDiff
 *
 * SYNC: When modified, update:
 * - /packages/core/src/CodeDiff/CodeDiff.doc.mjs (types in the props table)
 * - /packages/core/src/CodeDiff/index.ts (type exports)
 */

/** What one line of a hunk does: adds, removes, or keeps a line. */
export type CodeDiffLineKind = 'added' | 'removed' | 'context';

/** How the file changed as a whole. */
export type CodeDiffFileStatus = 'added' | 'deleted' | 'modified' | 'renamed';

/**
 * Which version of the file a line number belongs to: `old` is the original
 * (left in split view), `new` the changed version (right in split view).
 */
export type CodeDiffSide = 'old' | 'new';

/** One line of a hunk, without its leading `+`/`-`/space glyph. */
export interface CodeDiffLine {
  kind: CodeDiffLineKind;
  /** The line's text with the diff glyph removed. */
  content: string;
  /** 1-based line number in the old file; `null` for an added line. */
  oldLineNumber: number | null;
  /** 1-based line number in the new file; `null` for a removed line. */
  newLineNumber: number | null;
}

/** One `@@` hunk: a run of changed lines with their surrounding context. */
export interface CodeDiffHunk {
  /** The hunk header as written, e.g. `@@ -12,7 +12,9 @@ function save()`. */
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: CodeDiffLine[];
  /**
   * True when the change was too large to compare line by line, so the hunk
   * lists every old line as removed and every new line as added instead of a
   * minimal diff. `createCodeDiffFile` sets it; CodeDiff folds the changed lines
   * behind a labeled control that shows them on request.
   */
  isReplacedBlock?: boolean;
}

/** One file's changes. */
export interface CodeDiffFile {
  /** Path before the change; `null` when the file was added. */
  oldPath: string | null;
  /** Path after the change; `null` when the file was deleted. */
  newPath: string | null;
  status: CodeDiffFileStatus;
  /** True when the patch reports a binary change with no line hunks. */
  isBinary: boolean;
  hunks: CodeDiffHunk[];
}

/**
 * Identifies one line of a rendered diff for annotations and line-number
 * clicks. Every line has exactly one ref, the same in unified and split view,
 * so `side` + `lineNumber` is a stable anchor (e.g. for a review comment): an
 * added line is `new`, a removed line is `old`, and a context line is `new`.
 */
export interface CodeDiffLineRef {
  side: CodeDiffSide;
  lineNumber: number;
  line: CodeDiffLine;
  hunkIndex: number;
}
