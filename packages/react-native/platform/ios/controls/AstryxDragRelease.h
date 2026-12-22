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
