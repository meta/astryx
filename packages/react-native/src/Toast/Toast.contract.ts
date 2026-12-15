// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Toast/Toast.doc.mjs) with this library's additions (./Toast.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   renderContent (render function; it returns web UI)
// diverges from upstream:
//   backGesture (Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component)
// library additions (core does not document them; offered on iOS and Android): backGesture
// type overrides:
//   onHide (doc type replaced by `(reason: 'auto' | 'manual') => void`, DECISIONS A5)
//   onDismiss (doc type replaced by `(reason: 'auto' | 'manual') => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Toast core contract: shared by iOS and Android. */
export interface ToastCoreProps extends AstryxSharedBaseProps {
  /** Primary message content. */
  body: React.ReactNode;
  /** Toast type controlling background color. Error toasts persist until dismissed. */
  type?: 'info' | 'error';
  /** Whether the toast auto-dismisses. Defaults to true for info, false for error. */
  isAutoHide?: boolean;
  /** Duration in ms before auto-dismiss. Timed content must satisfy WCAG 2.2.1. */
  autoHideDuration?: number;
  /** Content rendered at the trailing end (e.g. Undo button, link). Keep action labels short. */
  endContent?: React.ReactNode;
  /** Unique identifier for deduplication. */
  uniqueID?: string;
  /** Behavior when a toast with matching uniqueID already exists. */
  collisionBehavior?: 'overwrite' | 'ignore';
  /** Callback fired when the toast is removed. */
  onHide?: (reason: 'auto' | 'manual') => void;
  /** Callback fired when the toast is dismissed. */
  onDismiss: (reason: 'auto' | 'manual') => void;
  /** When the back gesture may begin on a drag that starts on the toast. Unset: the toast keeps the drags toward the edge it dismisses to (the content-wide back swipe yields). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps that direction too. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
}

export const TOAST_CONTRACT: ContractData = {
  name: 'Toast',
  baseTarget: 'root',
  core: {
    body: {kind: 'content', required: true},
    type: {
      kind: 'enum',
      required: false,
      values: ['info', 'error'],
      default: 'info',
    },
    isAutoHide: {kind: 'boolean', required: false},
    autoHideDuration: {kind: 'number', required: false, default: 5000},
    endContent: {kind: 'content', required: false},
    uniqueID: {kind: 'string', required: false},
    collisionBehavior: {
      kind: 'enum',
      required: false,
      values: ['overwrite', 'ignore'],
      default: 'overwrite',
    },
    onHide: {kind: 'fn', required: false},
    onDismiss: {kind: 'fn', required: true},
    backGesture: {
      kind: 'enum',
      required: false,
      values: ['always', 'atLeadingEdge', 'never'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['renderContent'],
  divergesFromUpstream: ['backGesture'],
  typeOverrides: ['onHide', 'onDismiss'],
};
