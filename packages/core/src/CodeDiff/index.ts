// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input Imports from CodeDiff.tsx and splitUnifiedDiff.ts
 * @output Exports CodeDiff, its props, source, line anchor and value types,
 *   and splitUnifiedDiff with UnifiedDiffFile
 * @position Entry point for @astryxdesign/core/CodeDiff; re-exported by
 *   /packages/core/src/index.ts
 *
 * SYNC: When modified, update /packages/core/src/CodeDiff/CodeDiff.doc.mjs
 */

export {CodeDiff} from './CodeDiff';
export type {
  CodeDiffChangeIndicator,
  CodeDiffInlineHighlight,
  CodeDiffLineRef,
  CodeDiffProps,
  CodeDiffSource,
  CodeDiffViewMode,
} from './CodeDiff';
export {splitUnifiedDiff} from './splitUnifiedDiff';
export type {UnifiedDiffFile} from './splitUnifiedDiff';
