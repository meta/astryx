// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The gesture owner view's props: the touch frame a library gesture draws itself in, with what it owns and how it
 * yields (`GestureOwnerView` on iOS and Android; a plain View where the native view is absent).
 *
 * - `owns`: the physical directions a drag starting on the frame is the owner's; an enclosing navigator (the platform's
 *   content-wide back swipe, a JavaScript navigator) defers a drag in those directions.
 * - `releasesScroll`: the frame wraps a horizontal scroller (a strip, a carousel). `owns` then names the directions the
 *   scroller can still scroll; a horizontal drag in a direction it does not own makes the scroller's pan fail, so a back
 *   swipe can take a drag at the scroller's leading edge instead of rubber-banding.
 * - `depth`: how many owner frames enclose this one (the library's registry counts it for the drawn arbitration). The
 *   native views ignore it: on both platforms the innermost frame wins by hit-testing, so nesting needs no number.
 * - `ownsEdge`: the screen-edge back swipe yields to the frame too (by default only the content-wide one does).
 * - `backGesture`: when the back gesture may begin on a drag that starts in the frame (`BackGesture`); the iOS native
 *   stack's per-screen gate reads the nearest declaring frame, for scroll views and other views alike.
 */
import type {View, ViewProps} from 'react-native';

/**
 * When the back gesture (iOS's back swipes; later Android's system back gesture) may begin on a drag that starts in a
 * view:
 * - `always`: a drag toward the back direction (trailing: right, left under right-to-left) goes back; the view keeps
 *   every other drag.
 * - `atLeadingEdge`: it goes back only while the view shows its leading edge (the default for horizontal scrollers);
 *   a view that does not scroll horizontally is always at its leading edge.
 * - `never`: the view keeps every horizontal drag.
 * Under every value the leading screen-edge strip stays the back swipe's on iOS (a screen that must own it sets the
 * route's `gestureEnabled: false`); drag controls that own the edge by their own rule (Slider, ResizeHandle) keep it
 * unless their value hands the back direction over (`always`, or `atLeadingEdge`, which acts as `always` for them). Android does not read it yet; `never` is to become a system-gesture exclusion rect
 * over the view, which does take the edge there (at most 200 dp per edge).
 */
export type BackGesture = 'always' | 'atLeadingEdge' | 'never';

/** The physical directions a drag starting on a frame is its owner's. */
export interface GestureOwns {
  readonly left?: boolean;
  readonly right?: boolean;
  readonly up?: boolean;
  readonly down?: boolean;
}

export type OwnerViewProps = ViewProps & {
  owns: GestureOwns;
  /** The frame wraps a horizontal scroller; `owns` are the directions it can still scroll (the file comment). */
  releasesScroll?: boolean;
  /** How many owner frames enclose this one (0: the outermost); set by the library. The native views ignore it (the file comment). */
  depth?: number;
  /** The screen-edge back swipe yields to this frame too (platform/dragOwner); a bridge may ignore it. */
  ownsEdge?: boolean;
  /** When the back gesture may begin on a drag starting in the frame (`BackGesture`). Undeclared: the frame says nothing. */
  backGesture?: BackGesture;
  ref?: React.Ref<React.ComponentRef<typeof View>>;
  children?: React.ReactNode;
};
