// Copyright (c) Meta Platforms, Inc. and affiliates.

// A measured length rounded up to the next device pixel (not to whole points), so a control reports the size the system
// draws it at: UIKit's medium button is 34.333 pt tall (103 px at 3x), which whole-point rounding reported as 35.
// Header-only, no UIKit: ios/Tests/AstryxPixelRoundingTests.mm checks it.
#pragma once

#include <cmath>

/** A pixel fraction this small above a whole pixel is measurement noise (34.333… × 3 = 102.999… or 103.000…1), not a pixel. */
static const double kAstryxPixelRoundingTolerance = 1e-3;

/**
 * `value` (points) rounded up to the next whole pixel at `scale` pixels per point, never smaller than `value` by more
 * than the tolerance; a scale of 0 or less (no screen yet) counts as 1.
 */
static inline double AstryxCeilToPixel(double value, double scale)
{
  const double pixels = scale > 0 ? scale : 1;
  return std::ceil(value * pixels - kAstryxPixelRoundingTolerance) / pixels;
}
