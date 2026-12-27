// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BackGestureView: says when the back gesture may begin on a drag that starts inside it (`backGesture`, default
 * `atLeadingEdge`). Wrap any content: a React Native horizontal ScrollView or FlatList, a web view, a drawing surface,
 * a map. The library's own scrollers and drag controls take the same `backGesture` prop instead.
 * - `always`: a drag toward the back direction (trailing: right, left under right-to-left) goes back, even while a
 *   scroll view inside is scrolled away from its leading edge; every other drag stays the content's.
 * - `atLeadingEdge`: it goes back only while the scroll view under the finger shows its leading edge (what iOS does for
 *   any horizontal scroll view); content that does not scroll horizontally behaves as `always`.
 * - `never`: the content keeps every horizontal drag; the content-wide back swipe never starts on it.
 * Under every value the leading screen-edge strip stays the back swipe's on iOS; a screen that must own it sets the
 * route's `gestureEnabled: false`. Drag controls that own the edge by their own rule (Slider, ResizeHandle) keep it unless
 * their `backGesture` hands the back direction over (`'always'`, or `'atLeadingEdge'`, which acts as `'always'` for them).
 *
 * Where it is honoured: on iOS inside the platform's native stack (the `navigation` capability), whose per-screen gate
 * reads the nearest declaration under the finger at touch begin, for scroll views and other views alike. Android does
 * not read it yet (`never` is to become a system-gesture exclusion rect over the view, which there takes the edge too,
 * at most 200 dp per edge). Elsewhere — web, Jest, an app without the platform package — it is a plain View.
 * Simulator evidence only; not a device or support claim.
 */
import React from 'react';
import type {View, ViewProps} from 'react-native';
import {GestureOwnerViewContent} from './GestureOwnerView';
import {reportUnknownProps} from './warnings';
import type {BackGesture, GestureOwns} from './gestureOwner/types';

export interface BackGestureViewProps extends ViewProps {
  /** When the back gesture may begin on a drag that starts inside this view. Default `atLeadingEdge`. */
  readonly backGesture?: BackGesture;
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
  readonly children?: React.ReactNode;
}

/** The view owns no drag itself: it only declares (the native owner recognizer stays off). */
const OWNS_NOTHING: GestureOwns = Object.freeze({});

export function BackGestureView(
  allProps: BackGestureViewProps,
): React.JSX.Element {
  // Checked under this view's name; the gesture owner view it renders skips the check.
  if (__DEV__) {
    reportUnknownProps('BackGestureView', allProps);
  }
  const {backGesture = 'atLeadingEdge', children, ...props} = allProps;
  return GestureOwnerViewContent({
    ...props,
    owns: OWNS_NOTHING,
    backGesture,
    children,
  });
}
