// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/rowStop.tsx
 * @input One row (or the header) of a List, as drawn
 * @output The same content; on Android, content that is not a library row is framed in a view TalkBack focuses as one
 *   stop (`screenReaderFocusable`, API 28+)
 * @position List's row collections (internal/RowList in flow, internal/RecycledRows, the in-flow grid): every row is one
 *   screen-reader stop, and the List's `list` role names no container stop.
 * Why (React Native 0.88, ReactAccessibilityDelegate): a view with a role and no label of its own gets a computed
 *   content description — the words of every non-focusable descendant, off-screen rows included — so a `list` whose rows
 *   are not focusable is one container stop that reads every row. A focusable row is left out of that description, and
 *   TalkBack reads it as one stop. Library rows (ListItem) are one element already (a static List row is one element
 *   through RowElementContext; a pressable row is its Pressable); an app's own row (a Text, a View of texts) gets this frame. A frame
 *   around a row whose words are all in focusable children (an app's pressable row) has nothing of its own to say, and
 *   TalkBack skips it. iOS: VoiceOver has no computed container label; the rows keep their own elements (no frame).
 *   `screenReaderFocusable` (not `accessible`): the frame is no keyboard focus stop and never hides its children.
 */
import React from 'react';
import {View} from 'react-native';
import type {ViewProps} from 'react-native';
import {isAndroid} from '../../platform/constants';
import {astryxPartOf} from '../../internal/composition';

/** React Native's Android `screenReaderFocusable` view prop (BaseViewManager; in the Android view config), kept native: the frame is never flattened away. */
const STOP_FRAME = {
  screenReaderFocusable: true,
  collapsable: false,
} as unknown as ViewProps;

/** A library row that is one screen-reader element by itself (ListItem): no frame. A bare Item is framed (outside a ListItem or ListRowFrame its parts read on their own). */
function isLibraryRow(node: React.ReactNode): boolean {
  return React.isValidElement(node) && astryxPartOf(node) === 'ListItem';
}

/** Whether rows need the stop frame on this platform (Android only). */
export function needsRowStops(): boolean {
  return isAndroid();
}

/** `node` framed as one TalkBack stop on Android unless it is a library row or nothing; unchanged elsewhere. */
export function rowStop(node: React.ReactNode): React.ReactNode {
  if (
    !needsRowStops() ||
    node === null ||
    node === undefined ||
    typeof node === 'boolean' ||
    isLibraryRow(node)
  ) {
    return node;
  }
  return <View {...STOP_FRAME}>{node}</View>;
}
