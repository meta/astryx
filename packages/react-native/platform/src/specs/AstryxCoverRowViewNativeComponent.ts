// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for a list row that a pinned sticky header covers in part (android/…/accessibility/AstryxCoverRowView.kt),
 * Android only. Android's accessibility tree has every view in the window, so TalkBack reaches the parts of a row that
 * lie behind a pinned header: it passes them before it reaches the header, and it orders the screen heading after them.
 * While `coverBottom` is 0 or more (the header's bottom edge in the row's own coordinates, in dp), the row takes each
 * view inside it whose bounds end at or above that edge out of the accessibility tree; a view that ends below it stays.
 * It changes no view inside: it leaves them out of its own accessibility children and out of those of the views inside
 * that have accessibility nodes of their own. At −1 (the default) it is a plain View. The screen's list cell renderer
 * sets it only while the scroll rests (src/navigation/chrome/stickyCover.tsx).
 * iOS does not register it: there only whole rows leave the order, and the row the edge crosses keeps its covered parts.
 *
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-12-24. Stability: lab.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  coverBottom?: CodegenTypes.WithDefault<CodegenTypes.Double, -1>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxCoverRowView',
) as HostComponent<NativeProps>;
