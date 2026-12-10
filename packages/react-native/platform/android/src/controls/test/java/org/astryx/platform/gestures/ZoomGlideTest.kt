// Copyright (c) Meta Platforms, Inc. and affiliates.

// The zoom pager's release glide (ZoomGlide.kt): the cases of common/cpp/AstryxControls/tests/AstryxZoomGlideTests.cpp
// and the library's zoomPager.test.ts.
package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class ZoomGlideTest {
  private data class Run(val axis: ZoomGlide.Axis, val peak: Double)

  private fun run(start: ZoomGlide.Axis, bound: Double, rate: Double, frameMs: Double = 16.0): Run {
    var axis = start
    var t = 0.0
    var peak = start.x
    while (!axis.done && t < 10000) {
      axis = ZoomGlide.step(axis, bound, rate, frameMs)
      t += frameMs
      if (abs(axis.x) > abs(peak)) peak = axis.x
    }
    return Run(axis, peak)
  }

  @Test
  fun aFlingInsideTheBoundsStopsWhereUIScrollViewProjectsIt() {
    val fast = run(ZoomGlide.start(0.0, 1.5, 2000.0), 2000.0, ZoomGlide.FAST)
    assertTrue(fast.axis.done)
    assertTrue("fast ≈ 1.5 / −ln 0.99: ${fast.axis.x}", fast.axis.x > 145 && fast.axis.x < 150)
    val normal = run(ZoomGlide.start(0.0, 1.5, 2000.0), 2000.0, ZoomGlide.NORMAL)
    assertTrue("normal ≈ 1.5 / −ln 0.998: ${normal.axis.x}", normal.axis.x > 740 && normal.axis.x < 750)
    assertEquals(ZoomGlide.NORMAL, ZoomGlide.rate("normal"), 0.0)
    assertEquals(ZoomGlide.FAST, ZoomGlide.rate("fast"), 0.0)
    assertEquals(ZoomGlide.FAST, ZoomGlide.rate(null), 0.0)
  }

  @Test
  fun thePathDoesNotDependOnTheFrameRate() {
    val at60 = run(ZoomGlide.start(10.0, -2.0, 300.0), 300.0, ZoomGlide.FAST, 16.67)
    val at120 = run(ZoomGlide.start(10.0, -2.0, 300.0), 300.0, ZoomGlide.FAST, 8.33)
    assertTrue(abs(at60.axis.x - at120.axis.x) < 1)
  }

  @Test
  fun aFlingThatReachesAnEdgeGlidesPastItAndSpringsBack() {
    val r = run(ZoomGlide.start(80.0, 3.0, 100.0), 100.0, ZoomGlide.FAST)
    assertTrue("peak ${r.peak}", r.peak > 100 && r.peak < 200)
    assertEquals(ZoomGlide.Axis(100.0, 0.0, true), r.axis)
  }

  @Test
  fun aReleasePastAnEdgeSpringsBackToIt() {
    assertEquals(-100.0, run(ZoomGlide.start(-140.0, 0.0, 100.0), 100.0, ZoomGlide.FAST).axis.x, 0.0)
    val outward = run(ZoomGlide.start(-140.0, -1.0, 100.0), 100.0, ZoomGlide.FAST)
    assertTrue(outward.peak < -140)
    assertEquals(-100.0, outward.axis.x, 0.0)
    // Past the edge the spring starts at the rubber-banded speed: a smaller overshoot.
    val banded = run(ZoomGlide.start(-140.0, -1.0, 100.0, 0.35), 100.0, ZoomGlide.FAST)
    assertTrue(banded.peak > outward.peak && banded.peak < -140)
    assertEquals(-100.0, banded.axis.x, 0.0)
    assertEquals(1.0, ZoomGlide.start(50.0, 1.0, 100.0, 0.35).v, 0.0)
  }

  @Test
  fun anAxisWhoseContentFitsDoesNotGlide() {
    assertEquals(0.0, ZoomGlide.start(12.0, 2.0, 0.0).v, 0.0)
    val r = run(ZoomGlide.start(12.0, 2.0, 0.0), 0.0, ZoomGlide.FAST)
    assertEquals(12.0, r.peak, 0.0)
    assertEquals(ZoomGlide.Axis(0.0, 0.0, true), r.axis)
  }

  @Test
  fun aSlowReleaseRestsAtOnce() {
    val axis = ZoomGlide.step(ZoomGlide.start(5.0, 0.005, 100.0), 100.0, ZoomGlide.FAST, 16.0)
    assertTrue(axis.done)
    assertEquals(0.0, axis.v, 0.0)
  }
}
