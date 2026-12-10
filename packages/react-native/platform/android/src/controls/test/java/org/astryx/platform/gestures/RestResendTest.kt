// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The drag view re-sends its resting frame over the next frames (RestResend), so it is the last writer of the values it
 * drives even when an Animated operation JavaScript queued earlier runs a mount batch late.
 */
class RestResendTest {
  @Test
  fun aRestSendsOnEachOfTheNextFramesThenStops() {
    val resend = RestResend()
    var sent = 0
    assertTrue(resend.start())
    var frames = 0
    var again = true
    while (again) {
      again = resend.frame(idle = true) { sent++ }
      frames++
    }
    assertEquals(REST_RESEND_FRAMES, frames)
    assertEquals(REST_RESEND_FRAMES, sent)
    assertFalse(resend.frame(idle = true) { sent++ })
    assertEquals(REST_RESEND_FRAMES, sent)
  }

  @Test
  fun aNewRestWhilePendingRestartsTheCountWithoutASecondCallback() {
    val resend = RestResend()
    assertTrue(resend.start())
    resend.frame(idle = true) {}
    resend.frame(idle = true) {}
    assertFalse(resend.start())
    assertEquals(REST_RESEND_FRAMES, resend.left)
  }

  @Test
  fun aDragOrSettleMeanwhileSendsNothingButStillSpendsTheFrames() {
    val resend = RestResend()
    var sent = 0
    resend.start()
    repeat(REST_RESEND_FRAMES) { resend.frame(idle = false) { sent++ } }
    assertEquals(0, sent)
    assertEquals(0, resend.left)
  }

  @Test
  fun detachingCancelsAPendingResend() {
    val resend = RestResend()
    assertFalse(resend.cancel())
    resend.start()
    assertTrue(resend.cancel())
    assertFalse(resend.frame(idle = true) { error("sent after cancel") })
  }
}
