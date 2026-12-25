// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The drag-and-snap view's release target during a drag (onDragThreshold, AstryxDragSnap
// r2; the Android twin is DragThreshold in AstryxDragSnap.kt). Header-only, no UIKit:
// ios/Tests/AstryxDragThresholdTests.mm checks it.
//
// The target is the stop a release at the current position with no velocity would choose: the nearest detent, or
// dismiss once past a dismiss line (when the view can be dismissed). With stepPerFling (`stepDirection` ±1, the drag's
// direction) the dismiss line on the drag's side is a step line, as the release treats it: past it the target is the
// stop after the last stop the position has passed (dragSnapRelease's passed stop: on a stop within half a point has
// not passed it), or, with no stop left before the end, dismiss when the view can be dismissed and the end stop when it
// cannot. It changes only once the position is
// `kAstryxDragThresholdHysteresis` past the boundary between the two targets (the midpoint between neighbouring detents,
// or the dismiss line), so a finger jittering on a boundary reports one crossing, not many; moving back reports again.
#pragma once

#include <cmath>
#include <vector>

/** dp past a boundary before the target changes (both ways). */
static const double kAstryxDragThresholdHysteresis = 4;
/** The dismiss target. */
static const int kAstryxDragThresholdDismiss = -1;
/** No target yet (before a drag starts). */
static const int kAstryxDragThresholdNone = -2;

struct AstryxDragThreshold {
  int current = kAstryxDragThresholdNone;
  /** Which dismiss line the target crossed into dismiss by (−1 before, +1 after): the anchor on the way back. */
  int dismissSide = 0;

  /** A drag starts from detent `restIndex`. */
  void begin(int restIndex)
  {
    current = restIndex;
    dismissSide = 0;
  }

  static bool isLine(double value) { return std::isfinite(value) && std::fabs(value) < 1e8; }

  /**
   * The stop a stepping release at `position` counts from (dragSnapRelease's passed stop): the largest stop at least
   * half a point below `position` (`direction` +1) or the smallest at least half a point above it (−1); `fallback` when
   * none lies behind it.
   */
  static int passedIndex(double position, const std::vector<double> &detents, int direction, int fallback)
  {
    int passed = -1;
    for (int i = 0; i < (int)detents.size(); i++) {
      const double d = detents[(size_t)i];
      if (direction > 0 && d <= position - 0.5 && (passed < 0 || d > detents[(size_t)passed])) passed = i;
      if (direction < 0 && d >= position + 0.5 && (passed < 0 || d < detents[(size_t)passed])) passed = i;
    }
    return passed < 0 ? fallback : passed;
  }

  /**
   * The target at `position`, without hysteresis. Dismiss lines: NaN or beyond ±1e8 is none. `stepDirection` 0: no
   * stepPerFling; ±1: stepPerFling, the drag's direction (only the line on that side counts, as in the release).
   */
  static int targetAt(double position, const std::vector<double> &detents, double dismissBefore, double dismissAfter, bool canDismiss, int stepDirection = 0)
  {
    if (stepDirection != 0 && !detents.empty()) {
      const int count = (int)detents.size();
      const double line = stepDirection > 0 ? dismissAfter : dismissBefore;
      const bool past = isLine(line) && (stepDirection > 0 ? position >= line : position <= line);
      if (past) {
        int nearest = 0;
        for (int i = 1; i < count; i++) {
          if (std::fabs(detents[(size_t)i] - position) < std::fabs(detents[(size_t)nearest] - position)) nearest = i;
        }
        const int from = passedIndex(position, detents, stepDirection, nearest);
        if (stepDirection > 0 && from < count - 1 && position <= detents.back()) return from + 1;
        if (stepDirection < 0 && from > 0 && position >= detents.front()) return from - 1;
        if (canDismiss) return kAstryxDragThresholdDismiss;
        return stepDirection > 0 ? count - 1 : 0;
      }
    } else if (canDismiss) {
      if (std::isfinite(dismissBefore) && std::fabs(dismissBefore) < 1e8 && position <= dismissBefore) return kAstryxDragThresholdDismiss;
      if (std::isfinite(dismissAfter) && std::fabs(dismissAfter) < 1e8 && position >= dismissAfter) return kAstryxDragThresholdDismiss;
    }
    int best = 0;
    for (int i = 1; i < (int)detents.size(); i++) {
      if (std::fabs(detents[(size_t)i] - position) < std::fabs(detents[(size_t)best] - position)) best = i;
    }
    return detents.empty() ? kAstryxDragThresholdNone : best;
  }

  /**
   * The new target when the position is far enough past a boundary to change it, else kAstryxDragThresholdNone. The
   * change must hold `kAstryxDragThresholdHysteresis` back toward where the position came from.
   */
  int update(double position, const std::vector<double> &detents, double dismissBefore, double dismissAfter, bool canDismiss, int stepDirection = 0)
  {
    const int next = targetAt(position, detents, dismissBefore, dismissAfter, canDismiss, stepDirection);
    if (next == current || next == kAstryxDragThresholdNone) return kAstryxDragThresholdNone;
    // Where the current target sits: its detent, or (dismiss) the line it crossed into dismiss by.
    double anchor;
    if (current >= 0 && current < (int)detents.size()) anchor = detents[(size_t)current];
    else anchor = dismissSide < 0 ? dismissBefore : dismissAfter;
    const double back = position > anchor ? -kAstryxDragThresholdHysteresis : kAstryxDragThresholdHysteresis;
    if (targetAt(position + back, detents, dismissBefore, dismissAfter, canDismiss, stepDirection) != next) return kAstryxDragThresholdNone;
    if (next == kAstryxDragThresholdDismiss) dismissSide = isLine(dismissBefore) && position <= dismissBefore ? -1 : 1;
    current = next;
    return next;
  }
};

/**
 * Whether a drag toward `direction` (+1 after, −1 before) has anywhere to go: a dismiss line on that side (a value of
 * magnitude 1e8 or more is none), an end that is not held (`end` ≠ 0), or a detent beyond `position`. A horizontal drag
 * with nowhere to go is not taken (it stays the system's back swipe or an outer scroll's).
 */
static inline bool AstryxDragHasRoom(double direction, double end, double dismissLine, const std::vector<double> &detents, double position)
{
  if ((std::isfinite(dismissLine) && std::fabs(dismissLine) < 1e8) || end != 0) return true;
  for (double detent : detents) {
    if (direction > 0 ? detent > position + 0.5 : detent < position - 0.5) return true;
  }
  return false;
}
