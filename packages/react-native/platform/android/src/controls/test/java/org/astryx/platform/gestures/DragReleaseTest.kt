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
  fun aPropUpdateFollowsTheSharedIdleRuleRetargetHoldMoveAnchor() {
    fun check(name: String, expected: DragRelease.IdleUpdate, actual: DragRelease.IdleUpdate) = assertEquals(name, expected, actual)
    check("first props anchor", DragRelease.IdleUpdate.ANCHOR, DragRelease.idleUpdate(false, false, false, 0, false, false, 0, 0, false, true))
    check("an index change moves on the timed curve", DragRelease.IdleUpdate.MOVE, DragRelease.idleUpdate(false, false, false, 0, false, true, 1, 0, true, true))
    check("an index change without a timed move anchors", DragRelease.IdleUpdate.ANCHOR, DragRelease.idleUpdate(false, false, false, 0, false, true, 1, 0, true, false))
    check("detents that moved anchor", DragRelease.IdleUpdate.ANCHOR, DragRelease.idleUpdate(false, false, false, 0, false, true, 0, 0, true, true))
    check("at rest: nothing", DragRelease.IdleUpdate.NONE, DragRelease.idleUpdate(false, false, false, 0, false, true, 1, 1, false, true))
    check("a second toggle retargets the view's own timed move", DragRelease.IdleUpdate.RETARGET, DragRelease.idleUpdate(false, true, true, 1, false, true, 0, 0, true, true))
    check("the same index during the move: nothing", DragRelease.IdleUpdate.NONE, DragRelease.idleUpdate(false, true, true, 1, false, true, 1, 0, true, true))
    check("a release's settle is not retargeted", DragRelease.IdleUpdate.NONE, DragRelease.idleUpdate(false, true, false, 1, false, true, 0, 0, true, true))
    check("a drag: nothing", DragRelease.IdleUpdate.NONE, DragRelease.idleUpdate(true, false, false, 0, false, true, 1, 0, true, true))
    check("after a dismissal the view holds", DragRelease.IdleUpdate.NONE, DragRelease.idleUpdate(false, false, false, 0, true, true, 0, 0, true, true))
    check("after a dismissal an index change holds too", DragRelease.IdleUpdate.NONE, DragRelease.idleUpdate(false, false, false, 0, true, true, 1, 0, true, true))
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

  @Test
  fun aFingerStillForTheStopTimeBeforeLiftingCarriesNoVelocity() {
    assertEquals(1.2, DragRelease.releaseVelocity(1.2, 0), 0.0)
    assertEquals(-0.8, DragRelease.releaseVelocity(-0.8, 39), 0.0)
    assertEquals(1.2, DragRelease.releaseVelocity(1.2, 40), 0.0)
    assertEquals(0.0, DragRelease.releaseVelocity(1.2, 41), 0.0)
    assertEquals(0.0, DragRelease.releaseVelocity(-0.8, 99), 0.0)
    assertEquals(0.0, DragRelease.releaseVelocity(-0.8, 1300), 0.0)
  }
}
