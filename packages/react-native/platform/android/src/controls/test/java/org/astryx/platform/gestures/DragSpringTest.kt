// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's settle step (DragSpring in AstryxDragSnap.kt): the spring advances by the real time since the
// last frame, so a settle on a UI thread that drops frames (a keyboard show on a loaded device, ~140 ms frames) ends in
// the same wall time as at 60 fps. It was capped at 50 ms per frame and ran at a third of its speed there (measured: a
// 373 px return took 2.3 s; the Social Comments composer sat under the arriving keyboard meanwhile).
package org.astryx.platform.gestures

import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DragSpringTest {
  private val stiffness = 158.0
  private val damping = 25.0
  private val mass = 1.0

  /** The view's settle loop (step()): frames [frameS] apart until it crosses the target or comes to rest; its wall time. */
  private fun settleTime(from: Double, target: Double, frameS: Double, advance: (Double, Double, Double) -> Pair<Double, Double>): Double {
    var p = from
    var v = 0.0
    var t = 0.0
    while (t < 10.0) {
      val previous = p
      val (np, nv) = advance(p, v, frameS)
      p = np
      v = nv
      t += frameS
      val crossed = (previous - target) * (p - target) < 0
      if (crossed || (abs(p - target) < 0.5 && abs(v) < 20)) return t
    }
    return t
  }

  private fun step(p: Double, v: Double, dt: Double): Pair<Double, Double> {
    val out = DoubleArray(2)
    DragSpring.advance(p, v, 0.0, stiffness, damping, mass, dt, out)
    return Pair(out[0], out[1])
  }

  private fun real(p: Double, v: Double, dt: Double) = step(p, v, dt)

  /** The old step: at most 50 ms of spring per frame. */
  private fun capped(p: Double, v: Double, dt: Double) = step(p, v, minOf(0.05, dt))

  @Test
  fun aSettleOn140msFramesEndsInTheSameWallTimeAsOn16msFrames() {
    val from = 142.0 // dp: the measured drag's 373 px at 2.625 px/dp
    val smooth = settleTime(from, 0.0, 1.0 / 60, ::real)
    val dropped = settleTime(from, 0.0, 0.140, ::real)
    // Within one dropped frame of the 60 fps settle.
    assertTrue("60 fps $smooth s vs 140 ms frames $dropped s", abs(dropped - smooth) <= 0.140 + 1e-9)
    // The old 50 ms cap: the same settle took about 2.8 times as long.
    val old = settleTime(from, 0.0, 0.140, ::capped)
    assertTrue("capped settle $old s should be far slower than $smooth s", old > 2.0 * smooth)
  }

  @Test
  fun normalFramesAreUnchanged() {
    // At 60 fps the step is the old one exactly (dt below the old cap).
    var a = Pair(142.0, -300.0)
    var b = Pair(142.0, -300.0)
    repeat(30) {
      a = real(a.first, a.second, 1.0 / 60)
      b = capped(b.first, b.second, 1.0 / 60)
    }
    assertEquals(b.first, a.first, 1e-12)
    assertEquals(b.second, a.second, 1e-12)
  }

  @Test
  fun aStallLongerThanHalfASecondAdvancesHalfASecond() {
    val half = real(142.0, 0.0, DragSpring.MAX_FRAME_S)
    val stall = real(142.0, 0.0, 3.0)
    assertEquals(half.first, stall.first, 1e-12)
    assertEquals(half.second, stall.second, 1e-12)
  }

  @Test
  fun noTimeMovesNothing() {
    assertEquals(Pair(10.0, 5.0), real(10.0, 5.0, 0.0))
    assertEquals(Pair(10.0, 5.0), real(10.0, 5.0, -0.01))
  }
}
