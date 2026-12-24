// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's release target (DragThreshold in AstryxDragSnap.kt; the iOS twin is
// AstryxDragThresholdTests.mm): one event per crossing, past a 4 dp hysteresis, both ways, never repeatedly for a finger
// jittering on a boundary.
package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Test

class DragThresholdTest {
  private val detents = doubleArrayOf(0.0, 300.0, 600.0)

  private fun DragThreshold.at(position: Double) = update(position, detents, Double.NaN, 700.0, true)

  @Test
  fun aCrossingFiresOncePastTheHysteresis() {
    val threshold = DragThreshold().apply { begin(2) }
    assertEquals(DragThreshold.NONE, threshold.at(500.0))
    assertEquals(DragThreshold.NONE, threshold.at(448.0))
    assertEquals(1, threshold.at(445.0))
    assertEquals(DragThreshold.NONE, threshold.at(400.0))
  }

  @Test
  fun aJitteryFingerOnABoundaryFiresOnce() {
    val threshold = DragThreshold().apply { begin(2) }
    val fired = listOf(455.0, 445.0, 447.0, 453.0, 448.0, 452.0, 446.0, 451.0, 449.0, 453.0, 447.0).count { threshold.at(it) != DragThreshold.NONE }
    assertEquals(1, fired)
  }

  @Test
  fun movingBackFiresAgain() {
    val threshold = DragThreshold().apply { begin(2) }
    assertEquals(1, threshold.at(440.0))
    assertEquals(2, threshold.at(460.0))
  }

  @Test
  fun pastTheDismissLineAndBack() {
    val threshold = DragThreshold().apply { begin(2) }
    assertEquals(DragThreshold.NONE, threshold.at(702.0))
    assertEquals(DragThreshold.DISMISS, threshold.at(705.0))
    assertEquals(DragThreshold.NONE, threshold.at(698.0))
    assertEquals(2, threshold.at(695.0))
  }

  @Test
  fun noDismissWhenItCannotBeDismissed() {
    val threshold = DragThreshold().apply { begin(2) }
    assertEquals(DragThreshold.NONE, threshold.update(900.0, detents, Double.NaN, 700.0, false))
  }

  @Test
  fun aHorizontalDragTowardAHeldEndWithNothingThereHasNoRoom() {
    val one = doubleArrayOf(0.0)
    assertEquals(false, DragThreshold.hasRoom(1.0, 0.0, 1e9, one, 0.0))
    assertEquals(false, DragThreshold.hasRoom(-1.0, 0.0, -1e9, one, 0.0))
    assertEquals(true, DragThreshold.hasRoom(1.0, 0.0, 120.0, one, 0.0))
    assertEquals(true, DragThreshold.hasRoom(1.0, -1.0, 1e9, one, 0.0))
    val two = doubleArrayOf(0.0, 72.0)
    assertEquals(true, DragThreshold.hasRoom(1.0, 0.0, 1e9, two, 0.0))
    assertEquals(false, DragThreshold.hasRoom(-1.0, 0.0, -1e9, two, 0.0))
  }

  @Test
  fun leavingDismissAnchorsToTheLineItCrossedEvenWithBothLinesOnOneSide() {
    val stops = doubleArrayOf(500.0, 800.0)
    val threshold = DragThreshold().apply { begin(0) }
    assertEquals(DragThreshold.DISMISS, threshold.update(295.0, stops, 300.0, 900.0, true))
    assertEquals(DragThreshold.NONE, threshold.update(302.0, stops, 300.0, 900.0, true))
    assertEquals(0, threshold.update(305.0, stops, 300.0, 900.0, true))
  }

  // stepPerFling: the dismiss line on the drag's side is a step line, as release() treats it at zero velocity.

  @Test
  fun aStepLineArmsTheNextStopWhereTheReleaseWouldStep() {
    val stops = doubleArrayOf(0.0, 900.0)
    val threshold = DragThreshold().apply { begin(0) }
    assertEquals(DragThreshold.NONE, threshold.update(290.0, stops, Double.NaN, 300.0, false, 1))
    assertEquals(DragThreshold.NONE, threshold.update(302.0, stops, Double.NaN, 300.0, false, 1))
    assertEquals(1, threshold.update(305.0, stops, Double.NaN, 300.0, false, 1))
    assertEquals(DragThreshold.NONE, threshold.update(360.0, stops, Double.NaN, 300.0, false, 1))
    assertEquals(0, threshold.update(295.0, stops, Double.NaN, 300.0, false, 1))
  }

  @Test
  fun pastTheStepLineWithNoStopLeftTheEndOrDismiss() {
    val held = DragThreshold().apply { begin(0) }
    assertEquals(2, held.update(705.0, detents, Double.NaN, 700.0, false, 1))
    val dismissible = DragThreshold().apply { begin(0) }
    assertEquals(DragThreshold.DISMISS, dismissible.update(705.0, detents, Double.NaN, 700.0, true, 1))
  }

  @Test
  fun aStepLineInsideTheStopsStepsBeforeItDismisses() {
    assertEquals(1, DragThreshold.targetAt(105.0, detents, Double.NaN, 100.0, true, 1))
    assertEquals(2, DragThreshold.targetAt(305.0, detents, Double.NaN, 100.0, true, 1))
    assertEquals(DragThreshold.DISMISS, DragThreshold.targetAt(105.0, detents, Double.NaN, 100.0, true, 0))
  }

  @Test
  fun aDragAwayFromTheStepLineIgnoresIt() {
    val stops = doubleArrayOf(0.0, 900.0)
    assertEquals(1, DragThreshold.targetAt(800.0, stops, Double.NaN, 300.0, true, -1))
    assertEquals(0, DragThreshold.targetAt(400.0, stops, Double.NaN, 300.0, true, -1))
  }
}
