// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's catch-up (DragTravel in AstryxDragSnap.kt; the iOS twin is AstryxDragTravelTests.mm): the
// drag is taken only past the claim, and the travel up to it must be the drag's first step, so the surface jumps to the
// finger when the drag is taken and then tracks it 1:1 — no offset trails the finger.
package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Test

class DragTravelTest {
  @Test
  fun theFirstStepWhenTakenCarriesTheTravelSinceTouchDown() {
    val steps = DragTravel()
    steps.begin()
    // Taken just past the 6 dp claim: the surface moves the 6.5 dp at once.
    assertEquals(6.5, steps.step(6.5), 1e-9)
    assertEquals(2.0, steps.step(8.5), 1e-9)
    assertEquals(-1.5, steps.step(7.0), 1e-9)
  }

  @Test
  fun theSurfaceStaysUnderTheFingerForTheWholeDrag() {
    val steps = DragTravel()
    steps.begin()
    val base = 400.0
    var surface = base
    // A 150 dp/s drag sampled at 60 fps, taken at its third sample (past the claim).
    for (frame in 3..90) {
      val finger = -2.5 * frame
      surface += steps.step(finger)
      assertEquals("no offset trails the finger at frame $frame", finger, surface - base, 1e-9)
    }
  }

  @Test
  fun eachDragCountsFromItsOwnTouchDown() {
    val steps = DragTravel()
    steps.begin()
    steps.step(-30.0)
    steps.step(-80.0)
    steps.begin()
    assertEquals(7.0, steps.step(7.0), 1e-9)
  }
}
