// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of ControlShape: the theme's element radius on a system button (the iOS twin is
// AstryxControlShapeTests.mm). The MaterialButton itself is emulator evidence.
package org.astryx.platform.controls

import org.junit.Assert.assertEquals
import org.junit.Test

class ControlShapeTest {
  @Test
  fun aStandardButtonTakesTheThemesElementRadius() {
    assertEquals(10f, ControlShape.buttonCornerRadiusDp(10f, isElevated = false), 1e-6f)
    assertEquals(6.5f, ControlShape.buttonCornerRadiusDp(6.5f, isElevated = false, heightDp = 40f), 1e-6f)
  }

  @Test
  fun noRadiusKeepsMaterialsOwnCorners() {
    assertEquals(0f, ControlShape.buttonCornerRadiusDp(0f, isElevated = false), 0f)
    assertEquals(0f, ControlShape.buttonCornerRadiusDp(-4f, isElevated = false), 0f)
    assertEquals(0f, ControlShape.buttonCornerRadiusDp(Float.NaN, isElevated = false), 0f)
    assertEquals(0f, ControlShape.buttonCornerRadiusDp(Float.POSITIVE_INFINITY, isElevated = false), 0f)
  }

  @Test
  fun anElevatedButtonKeepsMaterialsShape() {
    assertEquals(0f, ControlShape.buttonCornerRadiusDp(10f, isElevated = true), 0f)
    assertEquals(0f, ControlShape.buttonCornerRadiusDp(9999f, isElevated = true, heightDp = 40f), 0f)
  }

  @Test
  fun theRadiusIsCappedAtHalfTheHeightWhenKnown() {
    assertEquals(20f, ControlShape.buttonCornerRadiusDp(9999f, isElevated = false, heightDp = 40f), 1e-6f)
    assertEquals(20f, ControlShape.buttonCornerRadiusDp(20f, isElevated = false, heightDp = 40f), 1e-6f)
    // An unknown height (0 or less) caps nothing.
    assertEquals(9999f, ControlShape.buttonCornerRadiusDp(9999f, isElevated = false, heightDp = 0f), 1e-6f)
  }
}
