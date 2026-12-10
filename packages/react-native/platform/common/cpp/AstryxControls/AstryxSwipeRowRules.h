// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native swipe row's gesture decisions (ios/controls/AstryxSwipeRow.mm) as pure functions with no UIKit
// dependency, so a plain C++ test holds them (tests/AstryxSwipeRowRulesTests.cpp, `npm run platform:test:native-cpp`);
// the Kotlin twin is android/src/controls/java/…/gestures/SwipeRowRules.kt.
//
// Sides are logical: the leading panel is uncovered by a drag toward the inline end (rightward in left-to-right, leftward
// in right-to-left), which is also the back direction. Each side has a drag rule (the view's `leadingDrag` /
// `trailingDrag`, revision 2):
// - Panel: a closed row takes a drag toward the side when the side has a panel (revision 1's rule);
// - None: a closed row never takes it, so the row's pan fails at once and an enclosing gesture (iOS 26's full-width back
//   swipe, a scroll view) has the drag; the side still opens through snapTo, and a row already open on it drags closed;
// - Hold: a closed row takes it even without a panel and only rubber-bands (it never opens or fires), so no enclosing
//   pan begins.
// An open or moving row takes a horizontal drag either way (it closes first: Mail's rule). A drag is bound to one side
// (where an open row is, else its direction) and its travel never goes below zero, so it never crosses into the other side.
#pragma once

#include <algorithm>
#include <cmath>

namespace astryx::controls {

enum class SwipeDragRule { Panel, None, Hold };

struct SwipeRowSides {
  double leadingWidth = 0;
  double trailingWidth = 0;
  SwipeDragRule leading = SwipeDragRule::Panel;
  SwipeDragRule trailing = SwipeDragRule::Panel;
  bool isRTL = false;
};

/** +1 when the leading side is uncovered by a rightward move (left-to-right), -1 in right-to-left. */
inline double swipeLeadingSign(bool isRTL) {
  return isRTL ? -1 : 1;
}

/** Below this the row counts as closed (pt / dp: sub-pixel rounding). */
inline constexpr double kSwipeClosedEpsilon = 0.5;

/** The side a drag is bound to (true: leading): where an open row is, else the drag's horizontal direction. */
inline bool swipeDragIsLeading(double offset, double dx, bool isRTL) {
  double sign = swipeLeadingSign(isRTL);
  return std::fabs(offset) > kSwipeClosedEpsilon ? offset * sign > 0 : dx * sign > 0;
}

/** Whether the row's pan begins for a drag of (dx, dy) so far: horizontal, then open or moving rows take it, else the side's rule. */
inline bool swipePanBegins(double dx, double dy, double offset, bool isMoving, const SwipeRowSides &sides) {
  if (std::fabs(dx) <= std::fabs(dy)) return false;  // a vertical drag stays the list's
  if (std::fabs(offset) > kSwipeClosedEpsilon || isMoving) return true;  // close first
  bool leading = dx * swipeLeadingSign(sides.isRTL) > 0;
  switch (leading ? sides.leading : sides.trailing) {
    case SwipeDragRule::None:
      return false;
    case SwipeDragRule::Hold:
      return true;
    case SwipeDragRule::Panel:
      return (leading ? sides.leadingWidth : sides.trailingWidth) > 0;
  }
  return false;
}

/** Width (points) of the leading screen-edge strip, the stack's back-swipe zone (the back-swipe gate's). */
inline constexpr double kSwipeBackEdgeZone = 20;

/**
 * Whether the row leaves a drag to the back swipe because it began in the leading screen-edge strip: a back-direction
 * drag (the leading side's: toward the inline end) from the strip is the back swipe's under every rule, open or closed,
 * whenever the enclosing stack's pop would begin (UIKit's rule: the edge swipe wins over content). `startX` and
 * `containerWidth` are in the stack's own (unflipped) coordinates, so a stack not at the window's leading edge (a form
 * sheet, a split column) yields at its own edge; `dx` is the drag so far.
 */
inline bool swipeYieldsToEdge(double startX, double containerWidth, double dx, bool isRTL, bool popCanBegin) {
  if (!popCanBegin || dx * swipeLeadingSign(isRTL) <= 0) return false;
  return isRTL ? startX >= containerWidth - kSwipeBackEdgeZone : startX <= kSwipeBackEdgeZone;
}

/** Whether a drag bound to `leading` that began `base` open on that side may open the row (else it stays at closed or rubber-bands). */
inline bool swipeDragOpens(bool leading, double base, const SwipeRowSides &sides) {
  double width = leading ? sides.leadingWidth : sides.trailingWidth;
  if (width <= 0) return false;
  switch (leading ? sides.leading : sides.trailing) {
    case SwipeDragRule::Panel:
      return true;
    case SwipeDragRule::None:
      return base > kSwipeClosedEpsilon;  // opened by snapTo (an accessibility action): it may drag on, and closed
    case SwipeDragRule::Hold:
      return false;
  }
  return false;
}

/** Whether a drag bound to `leading` from closed rubber-bands in place (`Hold`). */
inline bool swipeDragHolds(bool leading, double base, const SwipeRowSides &sides) {
  return (leading ? sides.leading : sides.trailing) == SwipeDragRule::Hold && base <= kSwipeClosedEpsilon;
}

/**
 * The row's travel toward its bound side (≥ 0) for the finger's travel toward that side plus `base`: free up to the
 * commit point, resisted past it; zero when the side may not open; a held side rubber-bands, capped at `holdCap`.
 */
inline double swipeDragTravel(double fingerTowardSide, double base, bool opens, bool holds, double commitPoint, double resistance, double holdCap) {
  if (holds) return std::min(std::max(0.0, fingerTowardSide) * resistance, holdCap);
  if (!opens) return 0;
  double raw = std::max(0.0, fingerTowardSide + base);
  return raw <= commitPoint ? raw : commitPoint + (raw - commitPoint) * resistance;
}

enum class SwipeRelease { Closed, Open, Out };

/**
 * Where a released drag goes: out (fire) past the commit point or on a fling, open past the rest fraction (`reveal`),
 * else closed. A side that may not open, or has no panel, always closes.
 */
inline SwipeRelease swipeRelease(bool opens, double panelWidth, double raw, double commitPoint, double velocityTowardSide, double flingVelocity, double flingMin, bool reveal, double restFraction) {
  if (!opens || panelWidth <= 0) return SwipeRelease::Closed;
  bool flung = velocityTowardSide >= flingVelocity && raw >= flingMin;
  if (raw >= commitPoint || flung) return SwipeRelease::Out;
  if (reveal && raw >= panelWidth * restFraction) return SwipeRelease::Open;
  return SwipeRelease::Closed;
}

}  // namespace astryx::controls
