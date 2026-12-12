// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's split of one finger step between the view and its scroll view (DragSplit in
// AstryxDragSnap.kt; the library's rule is dragSnapSplit in platform/gestures/dragSnap.ts, the iOS twin is
// -split:view:content: in AstryxDragSnap.mm): view + content = the step, so a drag across the sheet's top stop loses
// no travel (UISheetPresentationController's tracked scroll view, Apple Maps' place sheet).
package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Test

class DragSplitTest {
  private fun assertSplit(view: Double, content: Double, actual: Pair<Double, Double>) {
    assertEquals("view", view, actual.first, 1e-9)
    assertEquals("content", content, actual.second, 1e-9)
  }

  @Test
  fun awayFromTheBoundaryOneSideTakesTheWholeStep() {
    assertSplit(-5.0, 0.0, DragSplit.split(-5.0, 200.0, 0.0, 0.0))
    assertSplit(5.0, 0.0, DragSplit.split(5.0, 200.0, 0.0, 40.0))
    assertSplit(0.0, -5.0, DragSplit.split(-5.0, 0.0, 0.0, 0.0))
    assertSplit(5.0, 0.0, DragSplit.split(5.0, 0.0, 0.0, 0.0))
    assertSplit(0.0, 5.0, DragSplit.split(5.0, 0.0, 0.0, 40.0))
  }

  @Test
  fun theStepThatCrossesTheTopStopGoingUpScrollsTheListWithTheRest() {
    assertSplit(-15.0, -25.0, DragSplit.split(-40.0, 15.0, 0.0, 0.0))
    assertSplit(-15.0, -25.0, DragSplit.split(-40.0, 115.0, 100.0, 0.0))
  }

  @Test
  fun theStepThatBringsTheListToItsTopGoingDownMovesTheSheetWithTheRest() {
    assertSplit(18.0, 12.0, DragSplit.split(30.0, 0.0, 0.0, 12.0))
  }

  @Test
  fun aWholeDragConservesTravel() {
    var position = 300.0
    var offset = 0.0
    var finger = 0.0
    for (delta in doubleArrayOf(-37.0, -41.0, -53.0, -61.0, -77.0, -29.0, 13.0, 44.0, 52.0, 66.0, 31.0, -18.0)) {
      val (view, content) = DragSplit.split(delta, position, 0.0, offset)
      assertEquals(delta, view + content, 1e-9)
      position += view
      offset -= content
      finger += delta
    }
    assertEquals(finger, position - 300.0 - offset, 1e-9)
  }
}
