// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pan and zoom surface's per-frame camera (AstryxPanZoomView revision 2, AstryxPanZoomView.kt): the frame gate sends
// a frame per camera change and none at rest, and the frames an animateTo or a pinch produces move monotonically toward
// their target (the camera maths the view applies each frame; the hosted XCTest runs the iOS twin in a window).
package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PanZoomFramesTest {
  private fun cam(x: Double, y: Double, s: Double) = PanZoomCamera.Camera(x, y, s)

  @Test
  fun theGateSendsEachChangeOnceAndNothingAtRest() {
    val gate = PanZoomCamera.FrameGate()
    assertTrue(gate.shouldSend(cam(1000.0, 1000.0, 1.0)))
    assertFalse(gate.shouldSend(cam(1000.0, 1000.0, 1.0)))
    assertTrue(gate.shouldSend(cam(1001.0, 1000.0, 1.0)))
    assertTrue(gate.shouldSend(cam(1001.0, 1000.0, 1.5)))
    assertFalse(gate.shouldSend(cam(1001.0, 1000.0, 1.5)))
    // Turning frames on again (or a new emitter) sends the current camera once more.
    gate.reset()
    assertTrue(gate.shouldSend(cam(1001.0, 1000.0, 1.5)))
  }

  @Test
  fun animateToFramesAreMonotonicAndTheLastIsTheTargetThenNoneAfterSettling() {
    val gate = PanZoomCamera.FrameGate()
    val from = cam(1000.0, 1000.0, 1.0)
    val to = cam(1048.0, 1000.0, 2.0)
    val sent = mutableListOf<PanZoomCamera.Camera>()
    for (i in 0..10) {
      val c = PanZoomCamera.interpolate(from, to, i / 10.0)
      if (gate.shouldSend(c)) sent += c
    }
    // Held at the target after the animator ends: nothing more.
    repeat(5) { if (gate.shouldSend(to)) sent += to }
    assertEquals(11, sent.size)
    for (i in 1 until sent.size) {
      assertTrue(sent[i].scale > sent[i - 1].scale)
      assertTrue(sent[i].x > sent[i - 1].x)
    }
    assertEquals(2.0, sent.last().scale, 1e-9)
    assertEquals(1048.0, sent.last().x, 1e-9)
  }

  @Test
  fun pinchFramesFollowTheRubberBandPastMax() {
    val gate = PanZoomCamera.FrameGate()
    val scales = listOf(1.2, 1.6, 2.4, 3.6, 5.0, 7.0).map { PanZoomCamera.rubberScale(it, 0.5, 4.0) }
    var sent = 0
    for (i in scales.indices) {
      if (gate.shouldSend(cam(1000.0, 1000.0, scales[i]))) sent++
      if (i > 0) assertTrue(scales[i] > scales[i - 1])
    }
    assertEquals(scales.size, sent)
    assertTrue(scales.last() > 4.0 && scales.last() < 7.0)
  }
}
