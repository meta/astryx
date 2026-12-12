// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pan and zoom surface's single tap (AstryxPanZoomView revision 3, PanZoomCamera.tapReported): a confirmed single tap
// is reported only for a touch the surface never took (no pan past the slop, no pinch), with one finger, that did not
// just stop a fling, while gestures are on. The double-tap timing itself is GestureDetector's (onSingleTapConfirmed),
// driven with real MotionEvents by the instrumented PanZoomTapsTest; the iOS twin is the hosted XCTest
// (controls/tests/hosted/AstryxPanZoomViewTests.mm, "single tap").
package org.astryx.platform.gestures

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PanZoomTapTest {
  @Test
  fun aPlainTapIsReported() {
    assertTrue(PanZoomCamera.tapReported(taken = false, multiTouch = false, stoppedFling = false, enabled = true))
  }

  @Test
  fun aPanOrPinchIsNotATap() {
    assertFalse(PanZoomCamera.tapReported(taken = true, multiTouch = false, stoppedFling = false, enabled = true))
  }

  @Test
  fun aSecondFingerIsNotATap() {
    assertFalse(PanZoomCamera.tapReported(taken = false, multiTouch = true, stoppedFling = false, enabled = true))
  }

  @Test
  fun aTouchThatStoppedAFlingIsNotATap() {
    assertFalse(PanZoomCamera.tapReported(taken = false, multiTouch = false, stoppedFling = true, enabled = true))
  }

  @Test
  fun noTapWhileGesturesAreOff() {
    assertFalse(PanZoomCamera.tapReported(taken = false, multiTouch = false, stoppedFling = false, enabled = false))
  }
}
