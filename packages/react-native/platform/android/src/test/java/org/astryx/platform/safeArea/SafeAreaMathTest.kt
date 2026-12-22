// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the safe-area arithmetic (SafeAreaMath): which part of the window's insets falls inside a view, and
// that an ancestor's lowered dispatch never shrinks the root insets.
package org.astryx.platform.safeArea

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SafeAreaMathTest {
  // A 1080 x 2400 px portrait window: status bar 144, navigation bar 63, no side insets.
  private val window = SafeAreaEdges(top = 144f, right = 0f, bottom = 63f, left = 0f)

  @Test
  fun aFullWindowViewGetsTheWindowsInsets() {
    assertEquals(window, SafeAreaMath.insetsWithin(window, 1080f, 2400f, SafeAreaFrame(0f, 0f, 1080f, 2400f)))
  }

  @Test
  fun aViewBelowTheStatusBarGetsNoTopInsetAndAViewAboveTheNavigationBarNoBottom() {
    assertEquals(SafeAreaEdges(0f, 0f, 63f, 0f), SafeAreaMath.insetsWithin(window, 1080f, 2400f, SafeAreaFrame(0f, 200f, 1080f, 2200f)))
    assertEquals(SafeAreaEdges(144f, 0f, 0f, 0f), SafeAreaMath.insetsWithin(window, 1080f, 2400f, SafeAreaFrame(0f, 0f, 1080f, 2000f)))
    // Part-way under the status bar: the part still covered.
    assertEquals(SafeAreaEdges(44f, 0f, 63f, 0f), SafeAreaMath.insetsWithin(window, 1080f, 2400f, SafeAreaFrame(0f, 100f, 1080f, 2300f)))
  }

  @Test
  fun sideInsetsLandscapeCutoutAndClampingToTheViewsSize() {
    val landscape = SafeAreaEdges(top = 0f, right = 63f, bottom = 0f, left = 144f)
    assertEquals(SafeAreaEdges(0f, 63f, 0f, 144f), SafeAreaMath.insetsWithin(landscape, 2400f, 1080f, SafeAreaFrame(0f, 0f, 2400f, 1080f)))
    // A 100 px strip at the left edge: the 144 px cutout is clamped to the strip's width, and no right inset reaches it.
    assertEquals(SafeAreaEdges(0f, 0f, 0f, 100f), SafeAreaMath.insetsWithin(landscape, 2400f, 1080f, SafeAreaFrame(0f, 0f, 100f, 1080f)))
  }

  @Test
  fun dispatchedInsetsOnlyAdd() {
    assertEquals(window, SafeAreaMath.max(window, SafeAreaEdges(0f, 0f, 0f, 0f)))
    assertEquals(SafeAreaEdges(144f, 0f, 90f, 0f), SafeAreaMath.max(window, SafeAreaEdges(0f, 0f, 90f, 0f)))
    assertEquals(window, SafeAreaMath.max(window, null))
  }

  @Test
  fun changesSmallerThanTheThresholdAreNotChanges() {
    assertFalse(window.differsFrom(SafeAreaEdges(144.3f, 0f, 63f, 0f), 0.5f))
    assertTrue(window.differsFrom(SafeAreaEdges(145f, 0f, 63f, 0f), 0.5f))
    assertTrue(window.differsFrom(null, 0.5f))
  }
}
