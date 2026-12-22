// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pan and zoom surface's settled camera after a one-finger touch (AstryxPanZoomView.kt, PanZoomCamera.release): the
// twin of the iOS hosted XCTests (controls/tests/hosted/AstryxPanZoomViewTests.mm). A pan with no fling settles at the
// lift; a fling glides and settles when the glide ends (the view's fling step); a touch that stopped a fling settles at
// its lift; a pinch or a running animation reports its own settle. Android's pan clamps at the edges (no bounce).
package org.astryx.platform.gestures

import org.astryx.platform.gestures.PanZoomCamera.Release
import org.junit.Assert.assertEquals
import org.junit.Test

class PanZoomSettleTest {
  private val minFling = 50

  @Test
  fun aPanWithNoFlingSettlesAtTheLift() {
    assertEquals(Release.SETTLE, PanZoomCamera.release(true, false, false, false, false, 0f, 0f, minFling))
    assertEquals(Release.SETTLE, PanZoomCamera.release(true, false, false, false, false, 49f, -49f, minFling))
  }

  @Test
  fun aFlingGlides() {
    assertEquals(Release.FLING, PanZoomCamera.release(true, false, false, false, false, -1800f, 0f, minFling))
    assertEquals(Release.FLING, PanZoomCamera.release(true, false, false, false, false, 0f, 60f, minFling))
  }

  @Test
  fun aCancelledPanSettlesWithoutAGlide() {
    assertEquals(Release.SETTLE, PanZoomCamera.release(true, false, false, false, true, -1800f, 0f, minFling))
  }

  @Test
  fun aTouchThatStoppedAFlingSettlesAtItsLift() {
    assertEquals(Release.SETTLE, PanZoomCamera.release(false, true, false, false, false, 0f, 0f, minFling))
    assertEquals(Release.SETTLE, PanZoomCamera.release(false, true, false, false, true, 0f, 0f, minFling))
  }

  @Test
  fun aTapWithNoFlingReportsNothing() {
    assertEquals(Release.NONE, PanZoomCamera.release(false, false, false, false, false, 0f, 0f, minFling))
  }

  @Test
  fun aPinchOrAnAnimationReportsItsOwnSettle() {
    assertEquals(Release.NONE, PanZoomCamera.release(true, false, true, false, false, 0f, 0f, minFling))
    assertEquals(Release.NONE, PanZoomCamera.release(true, false, false, true, false, -1800f, 0f, minFling))
    assertEquals(Release.NONE, PanZoomCamera.release(false, true, false, true, false, 0f, 0f, minFling))
  }
}
