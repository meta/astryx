// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's release report (DragRelease in AstryxDragSnap.kt; the iOS twin is AstryxDragReleaseTests.mm):
// the dismiss event carries the release velocity in dp/ms along the axis, signed, so a component's exit continues at the
// finger's speed.
package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DragReleaseTest {
  @Test
  fun theDismissVelocityIsTheTrackersVelocityInDpPerMillisecond() {
    assertEquals(1.8, DragRelease.dismissVelocity(1800.0), 1e-12)
    assertEquals("a release toward the before end stays negative", -0.64, DragRelease.dismissVelocity(-640.0), 1e-12)
    assertEquals(0.0, DragRelease.dismissVelocity(0.0), 1e-12)
  }

  @Test
  fun anUnmeasuredVelocityIsZero() {
    assertEquals(0.0, DragRelease.dismissVelocity(Double.NaN), 0.0)
    assertEquals(0.0, DragRelease.dismissVelocity(Double.POSITIVE_INFINITY), 0.0)
  }

  @Test
  fun theStepFlickPicksTheFirstDetentBeyondTheReleaseThatWayElseTheEnd() {
    val stops = doubleArrayOf(0.0, 100.0, 200.0)
    assertEquals(1, DragRelease.stepFlickIndex(40.0, 1.0, stops))
    assertEquals(2, DragRelease.stepFlickIndex(140.0, 1.0, stops))
    assertEquals(2, DragRelease.stepFlickIndex(200.0, 1.0, stops))
    assertEquals(2, DragRelease.stepFlickIndex(100.2, 1.0, stops))
    assertEquals(1, DragRelease.stepFlickIndex(160.0, -1.0, stops))
    assertEquals(0, DragRelease.stepFlickIndex(60.0, -1.0, stops))
    assertEquals(0, DragRelease.stepFlickIndex(-5.0, -1.0, stops))
    assertEquals(0, DragRelease.stepFlickIndex(5.0, 1.0, doubleArrayOf()))
  }

  @Test
  fun aSwitchThrownTowardAnEndTurnsThatWayWhereverTheThumbIs() {
    val stops = doubleArrayOf(0.0, 20.0)
    assertEquals(1, DragRelease.stepFlickIndex(2.0, 1.0, stops))
    assertEquals(0, DragRelease.stepFlickIndex(18.0, -1.0, stops))
    assertEquals(1, DragRelease.stepFlickIndex(20.0, 1.0, stops))
    assertEquals(0, DragRelease.stepFlickIndex(0.0, -1.0, stops))
  }

  @Test
  fun theTimedMoveEasesOnTheCubicBezierAsReactNativesEasingBezier() {
    // The theme's standard ease (0.24, 1, 0.4, 1) and CSS ease-in-out (0.42, 0, 0.58, 1): ends, symmetry, monotone.
    assertEquals(0.0, DragRelease.cubicBezier(0.24, 1.0, 0.4, 1.0, 0.0), 0.0)
    assertEquals(1.0, DragRelease.cubicBezier(0.24, 1.0, 0.4, 1.0, 1.0), 0.0)
    assertEquals(0.5, DragRelease.cubicBezier(0.42, 0.0, 0.58, 1.0, 0.5), 1e-6)
    assertEquals(0.25, DragRelease.cubicBezier(0.0, 0.0, 1.0, 1.0, 0.25), 1e-6)
    val easeInOutQuarter = DragRelease.cubicBezier(0.42, 0.0, 0.58, 1.0, 0.25)
    assertEquals(1.0 - easeInOutQuarter, DragRelease.cubicBezier(0.42, 0.0, 0.58, 1.0, 0.75), 1e-6)
    // CSS ease-in-out at 0.25 is 0.12916.
    assertEquals(0.12916, easeInOutQuarter, 1e-4)
    var previous = 0.0
    for (i in 1..100) {
      val y = DragRelease.cubicBezier(0.24, 1.0, 0.4, 1.0, i / 100.0)
      assertTrue("monotone at ${i / 100.0}", y >= previous - 1e-9)
      previous = y
    }
  }

  @Test
  fun theNearestDetentBreaksAnExactTieTowardTheHigherIndexWhenAsked() {
    assertEquals(0, DragRelease.nearestIndex(10.0, doubleArrayOf(0.0, 20.0), false))
    assertEquals(1, DragRelease.nearestIndex(10.0, doubleArrayOf(0.0, 20.0), true))
    assertEquals(0, DragRelease.nearestIndex(9.99, doubleArrayOf(0.0, 20.0), true))
    assertEquals(2, DragRelease.nearestIndex(150.0, doubleArrayOf(0.0, 100.0, 200.0), true))
    assertEquals(0, DragRelease.nearestIndex(-10.0, doubleArrayOf(-20.0, 0.0), false))
  }

  @Test
  fun aDismissalCancelsThePendingRestResendsSoNoOldFrameStopsTheExit() {
    val resends = RestResend(3)
    assertTrue(resends.start())
    var sent = 0
    assertTrue(resends.frame(true) { sent++ })
    // The dismissal: the pending re-sends are cancelled (the view removes its frame callback) and send nothing more.
    assertTrue(resends.cancel())
    assertEquals(false, resends.frame(true) { sent++ })
    assertEquals(1, sent)
  }
}
