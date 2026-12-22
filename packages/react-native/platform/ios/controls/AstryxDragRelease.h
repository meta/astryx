// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. What the drag-and-snap view reports about a release (ios/controls/AstryxDragSnap.mm;
// the Android twin is DragRelease in AstryxDragSnap.kt). Header-only, no UIKit: ios/Tests/AstryxDragReleaseTests.mm
// checks it.
#pragma once

#include <cmath>

/**
 * The dismiss event's `velocity`: the release velocity along the locked axis in pt/ms (the bridge's dp/ms), signed like
 * the axis (+ down / + right), from the pan's pt/s. A velocity the recognizer could not measure (not finite) is 0, so the
 * component's exit starts from rest rather than from a nonsense speed.
 */
static inline double AstryxDragDismissVelocity(double pointsPerSecond)
{
  return std::isfinite(pointsPerSecond) ? pointsPerSecond / 1000.0 : 0.0;
}

/** What a prop update does to the view (dragSnap.ts dragSnapIdleUpdate). */
typedef enum { AstryxDragIdleNone = 0, AstryxDragIdleRetarget, AstryxDragIdleMove, AstryxDragIdleAnchor } AstryxDragIdleUpdateKind;

static inline AstryxDragIdleUpdateKind AstryxDragIdleUpdate(bool dragging, bool moving, bool ownTimedMove, long goalIndex,
                                                            bool dismissHeld, bool anchored, long wanted, long restIndex,
                                                            bool offRest, bool hasTimedMove)
{
  if (moving && ownTimedMove && !dragging && wanted != goalIndex) return AstryxDragIdleRetarget;
  if (dragging || moving || dismissHeld) return AstryxDragIdleNone;
  if (!anchored || wanted != restIndex || offRest) {
    return anchored && hasTimedMove && wanted != restIndex ? AstryxDragIdleMove : AstryxDragIdleAnchor;
  }
  return AstryxDragIdleNone;
}

/**
 * The detent nearest `at` (dragSnap.ts dragSnapNearestIndex); exactly between two, the higher with `tieHigher`, else the
 * lower. `detents` ascending.
 */
static inline long AstryxDragNearestIndex(double at, const double *detents, long count, bool tieHigher)
{
  long best = 0;
  for (long i = 1; i < count; i++) {
    const double d = std::fabs(detents[i] - at), b = std::fabs(detents[best] - at);
    if (d < b || (tieHigher && d == b)) best = i;
  }
  return best;
}

/** A finger still for longer than this (ms) before lifting has stopped (dragSnap.ts DRAG_SNAP_STOP_MS). */
static const double AstryxDragStopMs = 40;

/**
 * The release velocity the view decides with (dragSnap.ts dragSnapReleaseVelocity): none once the finger has been still
 * for longer than AstryxDragStopMs before lifting, so an earlier flick does not change the landing.
 */
static inline double AstryxDragReleaseVelocity(double velocity, double sinceLastMoveMs)
{
  return sinceLastMoveMs > AstryxDragStopMs ? 0 : velocity;
}

/**
 * The step flick's detent (dragSnap.ts dragSnapStepFlickIndex): the first one beyond `at` (by more than half a point)
 * in `direction`, else the end detent that way. `detents` ascending, `count` > 0.
 */
static inline long AstryxDragStepFlickIndex(double at, double direction, const double *detents, long count)
{
  const double onStop = 0.5;
  if (count <= 0) return 0;
  if (direction > 0) {
    for (long i = 0; i < count; i++) {
      if (detents[i] > at + onStop) return i;
    }
    return count - 1;
  }
  for (long i = count - 1; i >= 0; i--) {
    if (detents[i] < at - onStop) return i;
  }
  return 0;
}

/**
 * A timed move's eased share at `t` (0…1) on the cubic bezier (x1, y1, x2, y2), as CSS and React Native's
 * Easing.bezier: x(s) solved for s by Newton's method with a bisection fallback, then y(s).
 */
static inline double AstryxDragCubicBezier(double x1, double y1, double x2, double y2, double t)
{
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  auto bx = [&](double s) { return ((1 - 3 * x2 + 3 * x1) * s + (3 * x2 - 6 * x1)) * s * s + 3 * x1 * s; };
  auto by = [&](double s) { return ((1 - 3 * y2 + 3 * y1) * s + (3 * y2 - 6 * y1)) * s * s + 3 * y1 * s; };
  auto dx = [&](double s) { return 3 * (1 - 3 * x2 + 3 * x1) * s * s + 2 * (3 * x2 - 6 * x1) * s + 3 * x1; };
  double s = t;
  for (int i = 0; i < 8; i++) {
    const double err = bx(s) - t;
    if (std::fabs(err) < 1e-7) return by(s);
    const double slope = dx(s);
    if (std::fabs(slope) < 1e-6) break;
    s -= err / slope;
  }
  double lo = 0, hi = 1;
  s = t;
  for (int i = 0; i < 40; i++) {
    const double x = bx(s);
    if (std::fabs(x - t) < 1e-7) break;
    if (x < t) lo = s; else hi = s;
    s = (lo + hi) / 2;
  }
  return by(s);
}
