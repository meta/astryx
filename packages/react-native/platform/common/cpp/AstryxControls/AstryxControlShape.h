// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shape a system button takes from the theme (README, "Theme tokens that reach the native views"), as a pure
// function with no UIKit dependency so the XCTest target (ios/Tests/AstryxControlShapeTests.mm) holds it; the Kotlin
// twin is android/src/controls/java/…/controls/ControlShape.kt (ControlShapeTest.kt).
//
// The appearance's `radius` is the theme's element radius (`radius.element`), 0 when the theme sends none. A standard
// button (filled, tinted, plain) takes it as a fixed corner radius; a glass button keeps the system's capsule; a radius
// that is not a positive finite number keeps the system's own corners. The radius is capped at half the button's height
// where the caller knows it (a capsule at most), so a theme's `full` radius never overshoots the shape.
#pragma once

#include <cmath>

namespace astryx::controls {

/**
 * The corner radius a standard button draws at for the theme's element radius, or 0 for the system's own corners
 * (glass, no radius, a radius that is not a positive finite number). `height` ≤ 0: unknown, no cap.
 */
inline double buttonCornerRadius(double elementRadius, bool isGlass, double height = 0) {
  if (isGlass) return 0;
  if (!std::isfinite(elementRadius) || elementRadius <= 0) return 0;
  if (height > 0 && elementRadius > height / 2) return height / 2;
  return elementRadius;
}

}  // namespace astryx::controls
