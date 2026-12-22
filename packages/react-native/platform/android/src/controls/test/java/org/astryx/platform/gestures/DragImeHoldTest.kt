// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's IME hold (DragImeHold in AstryxDragSnap.kt, with KeyboardDockMath.clearance): a sheet in a
// keyboard dock dragged by its grabber while the IME is up or coming never carries its content under the IME's drawn top
// (Social Comments: a grabber drag begun before the IME rose left the composer under it 17 + 24 frames).
package org.astryx.platform.gestures

import kotlin.math.max
import org.astryx.platform.keyboard.KeyboardDockMath
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DragImeHoldTest {
  @Test
  fun aDownwardPositionStopsAtTheBasePlusTheRoom() {
    assertEquals(100.0, DragImeHold.limit(260.0, 100.0, 0.0), 1e-9)
    assertEquals(124.0, DragImeHold.limit(260.0, 100.0, 24.0), 1e-9)
    // Within the room, and every upward position: untouched.
    assertEquals(110.0, DragImeHold.limit(110.0, 100.0, 24.0), 1e-9)
    assertEquals(40.0, DragImeHold.limit(40.0, 100.0, 0.0), 1e-9)
    // A negative room (never measured, but rounding) holds at the base.
    assertEquals(100.0, DragImeHold.limit(130.0, 100.0, -3.0), 1e-9)
  }

  @Test
  fun aHeldReleaseKeepsNoDownwardSpeedOrTravel() {
    assertEquals(Pair(0.0, 0.0), DragImeHold.release(2400.0, 0.0))
    // Dragged up past its base and flung up: kept (it may move up a stop).
    assertEquals(Pair(-900.0, -60.0), DragImeHold.release(-900.0, -60.0))
    assertEquals(Pair(0.0, 0.0), DragImeHold.release(300.0, 12.0))
  }

  /**
   * The Social Comments sequence in window px (pixel_7: 2400 tall, a 63 px gesture bar = the resting inset, a 942 px IME): the
   * composer is focused, a grabber drag starts at once (300 px over 1.5 s at 60 fps), and the IME rises over 18 frames
   * from 0.8 s in. The dock stands the content's bottom at its desired inset on every frame; the drag moves it down by
   * the held offset. The content's bottom never goes below the IME's drawn top.
   */
  @Test
  fun aGrabberDragBegunBeforeTheImeRisesNeverPutsTheContentUnderIt() {
    val window = 2400f
    val rest = 63f
    val ime = 942f
    val base = 0.0
    var position = base
    var worst = 0f
    var lastFinger = 0.0
    for (frame in 0..120) {
      val finger = minOf(300.0, 300.0 * frame / 90.0)
      val imeFrame = frame - 48
      val imeNow = if (imeFrame <= 0) 0f else ime * minOf(1f, imeFrame / 18f)
      val now = KeyboardDockMath.overlap(window, window, imeNow)
      val full = KeyboardDockMath.overlap(window, window, ime)
      val desired = KeyboardDockMath.desiredInset(rest, now, full)
      // The finger's step, then the hold (follow), then the dock's IME frame (holdOnImeFrame).
      position += finger - lastFinger
      lastFinger = finger
      position = DragImeHold.limit(position, base, KeyboardDockMath.clearance(desired, now).toDouble())
      val contentBottom = window - desired + position.toFloat()
      val imeTop = window - imeNow
      if (imeNow > 0f) worst = max(worst, contentBottom - imeTop)
    }
    assertEquals(0f, worst, 1e-3f)
    // Before the IME rose the drag moved only within the resting band; once up, the sheet is at its base.
    assertEquals(base, position, 1e-9)
    assertTrue(KeyboardDockMath.clearance(rest, 0f) == rest)
  }
}
