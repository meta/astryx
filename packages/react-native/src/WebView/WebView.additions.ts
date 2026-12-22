// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for WebView (rn-library.md section 4). LIBRARY ADDITION: core
// has no web view; the contract beside it is hand-written.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'WebView',
  doc: null,
  contractFrom: 'packages/core/src/ScrollableArea/ScrollableArea.doc.mjs',
  /** The view's root; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {label: 'text'},
  callbacks: [
    'onLoadStart',
    'onLoad',
    'onError',
    'onProgress',
    'onContentHeight',
    'onMessage',
    'onOpenExternal',
  ],
};
