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
