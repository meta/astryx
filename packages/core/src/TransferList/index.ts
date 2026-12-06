// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input Imports from TransferList.tsx, TransferListSelector.tsx, and
 *   tokens.stylex.ts
 * @output Exports TransferListSelector, TransferList, their prop types, and
 *   transferListVars
 * @position Entry point for @astryxdesign/core/TransferList; re-exported by
 *   /packages/core/src/index.ts
 *
 * SYNC: When modified, update TransferList.doc.mjs and
 * TransferListSelector.doc.mjs
 */

export {
  TransferList,
  type TransferListOption,
  type TransferListProps,
} from './TransferList';
export {
  TransferListSelector,
  type TransferListSelectorCommitBehavior,
  type TransferListSelectorProps,
} from './TransferListSelector';
export {transferListVars} from './tokens.stylex';
