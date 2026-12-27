// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Astryx scroll-edge view (ios/material/AstryxScrollEdgeView.mm: UIKit). Lab code: not a support
 * claim. The view wraps an app-drawn bar (a header, a tab bar, a toolbar) that floats over a scroll view's edge. Its
 * React children render as usual. On iOS 26+ it sets that scroll view's edge effect for `edge` (`topEdgeEffect` /
 * `bottomEdgeEffect`: `UIScrollEdgeEffect.style` automatic, soft or hard, or `hidden`) and adds a
 * `UIScrollEdgeElementContainerInteraction` for that scroll view and edge to itself, so the effect follows the bar's
 * own elements (labels, glass, controls) as it does under a system bar. Below iOS 26 it is a plain container. iOS only:
 * Android has no scroll-edge effect (the JS face renders a plain View there). The JS face is `NativeScrollEdgeView`
 * (src/material/NativeScrollEdgeView.tsx), which renders a plain View wherever this view is absent.
 *
 * Props:
 * - `edge`: `top` or `bottom` (default `top`): the scroll view edge the bar covers.
 * - `effect`: `automatic`, `soft`, `hard` or `hidden` (default `automatic`): the edge effect's style.
 * - `scrollViewNativeID`: the `nativeID` of the scroll view the bar covers (a ScrollView, FlatList or SectionList takes
 *   it as a prop). Empty: the nearest scroll view beside the bar in the same screen (its siblings' subtrees, then its
 *   ancestors' siblings', up to the view controller's root view; text views are skipped). The lookup is Core's shared,
 *   router-free AstryxScrollTarget (ios/scrollView/AstryxScrollTarget.h), which native stack and tab hosts use too, so one
 *   `nativeID` names a page's scroll view for every piece of chrome.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-10.
 * Stability: lab.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  edge?: CodegenTypes.WithDefault<'top' | 'bottom', 'top'>;
  effect?: CodegenTypes.WithDefault<
    'automatic' | 'soft' | 'hard' | 'hidden',
    'automatic'
  >;
  scrollViewNativeID?: CodegenTypes.WithDefault<string, ''>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxScrollEdgeView',
) as HostComponent<NativeProps>;
