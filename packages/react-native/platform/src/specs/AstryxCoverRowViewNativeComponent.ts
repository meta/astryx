// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for a list row that a pinned sticky header covers (android/…/accessibility/AstryxCoverRowView.kt), Android
 * only. Android's accessibility tree has every view in the window, so TalkBack reaches the parts of a row that lie behind
 * a pinned header, and it orders the screen heading after a row whose bounds start above it. While `coverBottom` is 0 or
 * more (the header's bottom edge in the row's own coordinates, in dp), the row answers for its own accessibility tree
 * through a node provider of its own: views that end at or above the edge are out, views with a node that cross it are
 * virtual nodes clipped to their part below it, and views below it are in as themselves; an edge at or below the row's
 * bottom leaves the whole row out. It changes nothing on the views inside. While TalkBack's focus is on a row of the
 * list, the list's rows only give nodes back (−1 or an edge higher up applies at once); an edge that covers more waits
 * until a finger touches or explores a row. −2 clears at once (the screen is not focused).
 * At −1 (the default) it is a plain View. The screen's list cell renderer sets it while the scroll rests
 * (src/navigation/chrome/stickyCover.tsx). iOS does not register it: there whole rows leave the order through their
 * accessibility props, and the row the edge crosses stays whole.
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
