// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for an inert container (android/…/focus/AstryxInertView.kt), Android only: a View whose subtree, while
 * `inert`, takes no keyboard focus. Android moves keyboard focus (Tab, the arrow keys, a D-pad, switch access) by
 * geometry over every focusable view in the window, so a control in a subtree that is drawn transparent and hidden from
 * assistive technology still gets the focus. While `inert`, the view blocks focus for its descendants (they keep their
 * own focusable state) and passes on a focus one of them holds, so the window's focus leaves the subtree. Not inert, it
 * is a plain View again. The subtree stays mounted and laid out; touch and the accessibility tree are the caller's
 * (`pointerEvents`, `importantForAccessibility`). The drawn tabs view wraps each tab in one: an unselected tab is inert.
 * iOS does not register it: a view with `pointerEvents="none"` has user interaction off, which UIKit's keyboard focus
 * system requires of a focusable view and its ancestors, and `accessibilityElementsHidden` hides it from VoiceOver.
 *
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-12-18. Stability: lab.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  inert?: CodegenTypes.WithDefault<boolean, false>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxInertView',
) as HostComponent<NativeProps>;
