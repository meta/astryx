// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pinch source's rule (AstryxPinchScaleView.kt, PinchScaleSession): the twin of the iOS hosted XCTests
// (controls/tests/hosted/AstryxPinchScaleViewTests.mm). A second finger cancels the children's touch (the scroll view's
// drag) and holds them off until every finger lifts; one finger reaches them unchanged; a pinch begins once, reports
// scale 1 at its begin and the product of the detector's factors after; it ends exactly once (a finger lifting below two,
// the touch ending or cancelling, `pinchEnabled` off), with the scale's rate of change over the last 100 ms of moves; the
// next reset token change after an end sends one frame at scale 1 at the last focal point.
package org.astryx.platform.gestures

import org.astryx.platform.gestures.PinchScaleSession.Out
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PinchScaleSessionTest {
  private fun ends(out: List<Out>): List<Out.End> = out.filterIsInstance<Out.End>()

  @Test
  fun oneFingerReachesTheChildren() {
    val session = PinchScaleSession()
    assertTrue(session.fingersDown(1).isEmpty())
    assertTrue(session.routesToChildren())
    assertTrue(session.touchOver(false).isEmpty())
  }

  @Test
  fun aSecondFingerCancelsTheChildrenOnceAndHoldsThemOffUntilEveryFingerLifts() {
    val session = PinchScaleSession()
    session.fingersDown(1)
    assertEquals(listOf(Out.CancelChildren), session.fingersDown(2))
    assertFalse(session.routesToChildren())
    // A third finger cancels nothing more.
    assertTrue(session.fingersDown(3).isEmpty())
    // Down to one finger: still held off (the leftover finger of a pinch does not scroll).
    session.fingerUp(2)
    session.fingerUp(1)
    assertFalse(session.routesToChildren())
    session.touchOver(false)
    assertTrue(session.routesToChildren())
  }

  @Test
  fun disabledHoldsNothingAndBeginsNothing() {
    val session = PinchScaleSession()
    session.enabled = false
    assertTrue(session.fingersDown(2).isEmpty())
    assertTrue(session.routesToChildren())
    assertTrue(session.scaleBegan(10.0, 20.0, 0).isEmpty())
    assertFalse(session.pinching)
  }

  @Test
  fun aPinchBeginsAtScaleOneAndMultipliesTheFactors() {
    val session = PinchScaleSession()
    session.fingersDown(2)
    assertEquals(listOf(Out.Begin(100.0, 200.0), Out.Frame(1.0, 100.0, 200.0)), session.scaleBegan(100.0, 200.0, 1000))
    // A second begin while pinching is ignored.
    assertTrue(session.scaleBegan(0.0, 0.0, 1001).isEmpty())
    assertEquals(listOf(Out.Frame(1.1, 102.0, 204.0)), session.scaled(1.1, 102.0, 204.0, 1016).map { (it as Out.Frame).copy(scale = round(it.scale)) })
    session.scaled(1.1, 104.0, 208.0, 1033)
    assertEquals(1.21, round(session.scale), 0.0)
  }

  @Test
  fun theDetectorsFactorOneStepAtTheBeginSendsNoSecondFrame() {
    val session = PinchScaleSession()
    session.scaleBegan(100.0, 200.0, 1000)
    assertTrue(session.scaled(1.0, 100.0, 200.0, 1000).isEmpty())
    // A factor-1 step whose focal point moved is a frame (the fingers slid together).
    assertEquals(listOf(Out.Frame(1.0, 104.0, 200.0)), session.scaled(1.0, 104.0, 200.0, 1016))
  }

  @Test
  fun aFingerLiftingBelowTwoEndsThePinchOnceWithItsVelocity() {
    val session = PinchScaleSession()
    session.fingersDown(2)
    session.scaleBegan(100.0, 200.0, 1000)
    // 1.0 → 1.5 over 100 ms of moves: 5 per second.
    for (i in 1..10) session.scaled((1.0 + 0.05 * i) / (1.0 + 0.05 * (i - 1)), 100.0, 200.0, 1000L + 10 * i)
    val end = ends(session.fingerUp(1)).single()
    assertEquals(1.5, round(end.scale), 0.0)
    assertEquals(5.0, round(end.velocity), 0.0)
    assertFalse(end.cancelled)
    assertFalse(session.pinching)
    // The rest of the touch sends no second end.
    assertTrue(ends(session.fingerUp(0)).isEmpty())
    assertTrue(ends(session.touchOver(false)).isEmpty())
  }

  @Test
  fun theVelocityReadsOnlyTheLast100msOfMoves() {
    val session = PinchScaleSession()
    session.scaleBegan(0.0, 0.0, 0)
    // A fast spread long ago, then a slow close in the last 100 ms: the end reads the close.
    session.scaled(2.0, 0.0, 0.0, 50)
    for (i in 1..10) session.scaled(0.99, 0.0, 0.0, 1000L + 10 * i)
    assertTrue(session.velocity() < 0)
  }

  @Test
  fun aCancelledTouchEndsThePinchCancelled() {
    val session = PinchScaleSession()
    session.fingersDown(2)
    session.scaleBegan(5.0, 5.0, 0)
    session.scaled(0.8, 5.0, 5.0, 16)
    val end = ends(session.touchOver(true)).single()
    assertTrue(end.cancelled)
    assertEquals(0.8, round(end.scale), 0.0)
    assertTrue(session.routesToChildren())
  }

  @Test
  fun turningThePinchOffCancelsItOnce() {
    val session = PinchScaleSession()
    session.scaleBegan(5.0, 5.0, 0)
    assertTrue(ends(session.cancel()).single().cancelled)
    assertTrue(session.cancel().isEmpty())
  }

  @Test
  fun aSingleMoveHasNoVelocity() {
    val session = PinchScaleSession()
    session.scaleBegan(5.0, 5.0, 0)
    assertEquals(0.0, ends(session.touchOver(false)).single().velocity, 0.0)
  }

  @Test
  fun theContentTransformKeepsTheAnchorUnderTheFingers() {
    // Content point (100, 200) under the fingers at the begin; now at 1.5x with the fingers at (110, 230).
    val t = PinchScaleSession.contentTransform(100.0, 200.0, 110.0, 230.0, 1.5)
    // A View draws content point p at pivot + scale·(p − pivot) + translation: the anchor lands on the fingers.
    val drawnX = t.pivotX + t.scale * (100.0 - t.pivotX) + t.translationX
    val drawnY = t.pivotY + t.scale * (200.0 - t.pivotY) + t.translationY
    assertEquals(110.0, drawnX, 1e-9)
    assertEquals(230.0, drawnY, 1e-9)
    // Another point scales away from it.
    assertEquals(110.0 + 1.5 * 50.0, t.pivotX + t.scale * (150.0 - t.pivotX) + t.translationX, 1e-9)
  }

  @Test
  fun aNewResetTokenResetsAHeldScaleButNotAPinchUnderWay() {
    assertTrue(PinchScaleSession.resetsOnToken(1, 2, pinching = false))
    assertFalse(PinchScaleSession.resetsOnToken(2, 2, pinching = false))
    assertFalse(PinchScaleSession.resetsOnToken(1, 2, pinching = true))
  }

  @Test
  fun aResetAfterAnEndSendsOneFrameAtScaleOneAtTheLastFocalPoint() {
    val session = PinchScaleSession()
    // Nothing held before any pinch.
    assertTrue(session.tokenReset().isEmpty())
    session.fingersDown(2)
    session.scaleBegan(100.0, 200.0, 0)
    session.scaled(1.6, 110.0, 230.0, 16)
    // A reset while the pinch is under way sends nothing (the pinch keeps driving the values).
    assertTrue(session.tokenReset().isEmpty())
    ends(session.fingerUp(1)).single()
    assertTrue(session.holdsValues)
    assertEquals(listOf(Out.Frame(1.0, 110.0, 230.0)), session.tokenReset())
    assertFalse(session.holdsValues)
    // Once only: a second token change finds nothing held.
    assertTrue(session.tokenReset().isEmpty())
  }

  @Test
  fun aCancelledPinchAlsoResetsItsValues() {
    val session = PinchScaleSession()
    session.scaleBegan(5.0, 6.0, 0)
    session.scaled(0.5, 7.0, 8.0, 16)
    session.cancel()
    assertEquals(listOf(Out.Frame(1.0, 7.0, 8.0)), session.tokenReset())
  }

  @Test
  fun aNewPinchClearsTheHeldValuesItself() {
    val session = PinchScaleSession()
    session.scaleBegan(5.0, 6.0, 0)
    session.touchOver(false)
    // The next pinch's begin frame (scale 1) replaces the reset frame; a token change after that begin sends nothing.
    session.scaleBegan(9.0, 9.0, 100)
    assertFalse(session.holdsValues)
    assertTrue(session.tokenReset().isEmpty())
  }

  private fun round(value: Double): Double = Math.round(value * 1000) / 1000.0
}
