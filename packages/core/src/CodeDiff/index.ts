// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input Imports from CodeDiff.tsx, createCodeDiffFile.ts, diffTypes.ts
 * @output Exports CodeDiff, createCodeDiffFile, and the diff model types
 * @position Entry point for @astryxdesign/core/CodeDiff; re-exported by
 *   /packages/core/src/index.ts
 *
 * SYNC: When modified, update /packages/core/src/CodeDiff/CodeDiff.doc.mjs
 */

export {CodeDiff} from './CodeDiff';
export type {
  CodeDiffChangeIndicator,
  CodeDiffInlineHighlight,
  CodeDiffProps,
  CodeDiffViewMode,
} from './CodeDiff';
export {createCodeDiffFile} from './createCodeDiffFile';
export type {CreateCodeDiffFileOptions} from './createCodeDiffFile';
export type {
  CodeDiffFile,
  CodeDiffFileStatus,
  CodeDiffHunk,
  CodeDiffLine,
  CodeDiffLineKind,
  CodeDiffLineRef,
  CodeDiffSide,
} from './diffTypes';
