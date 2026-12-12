// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shape a system button takes from the theme (README, "Theme tokens that reach the native views"), as a pure
// function (ControlShapeTest.kt holds it); the iOS twin is common/cpp/AstryxControls/AstryxControlShape.h.
//
// The appearance's `radius` is the theme's element radius (`radius.element`), 0 when the theme sends none. A standard
// button takes it as its corner radius; an elevated (floating) button keeps Material's shape; a radius that is not a
// positive finite number keeps Material's corners. Capped at half the button's height where known (a capsule at most).
package org.astryx.platform.controls

internal object ControlShape {
  /**
   * The corner radius (dp) a standard button draws at for the theme's element radius, or 0 for Material's own corners
   * (elevated, no radius, a radius that is not a positive finite number). `heightDp` <= 0: unknown, no cap.
   */
  fun buttonCornerRadiusDp(elementRadius: Float, isElevated: Boolean, heightDp: Float = 0f): Float {
    if (isElevated) return 0f
    if (!elementRadius.isFinite() || elementRadius <= 0f) return 0f
    if (heightDp > 0f && elementRadius > heightDp / 2f) return heightDp / 2f
    return elementRadius
  }
}
