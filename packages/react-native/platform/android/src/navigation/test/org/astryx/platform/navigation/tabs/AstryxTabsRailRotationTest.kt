// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.tabs

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

// The rail through rotations: the numbers are an API 36 phone emulator's
// in landscape, 2400 × 1080 px, a 136 px cut-out on the short edge that is on the left at ROTATION_90 and on the right at
// ROTATION_270, a 74 px status bar and a 63 px gesture bar; the rail's own body is 210 px wide.
class AstryxTabsRailRotationTest {
  private val width = 2400
  private val railBody = 210
  private val rotation0Portrait = EdgesPx(left = 0, top = 136, right = 0, bottom = 63)
  private val rotation90 = EdgesPx(left = 136, top = 74, right = 0, bottom = 63)
  private val rotation180Portrait = EdgesPx(left = 0, top = 74, right = 0, bottom = 199)
  private val rotation270 = EdgesPx(left = 0, top = 74, right = 136, bottom = 63)

  /** What the host does on a pass: pad the rail for the current insets, then lay the rail and the content out. */
  private fun layout(system: EdgesPx, rtl: Boolean): Pair<RailPadding, RailFrames> {
    val padding = AstryxTabsLogic.railPadding(system, rtl)
    val railWidth = railBody + padding.start + padding.end
    return padding to AstryxTabsLogic.railFrames(width, railWidth, rtl)
  }

  @Test
  fun railPadsOnlyTheEdgeTheCutOutIsOnNow() {
    // ROTATION_90: the cut-out is at the rail's start edge (left in LTR): the rail pads it and grows by it.
    assertEquals(RailPadding(start = 136, top = 74, end = 0, bottom = 63), AstryxTabsLogic.railPadding(rotation90, isRtl = false))
    // ROTATION_270: the cut-out is on the far edge: no start padding (it was kept at 136 px before the fix).
    assertEquals(RailPadding(start = 0, top = 74, end = 0, bottom = 63), AstryxTabsLogic.railPadding(rotation270, isRtl = false))
    // Portrait rotations (a wide window can keep the rail): only top and bottom.
    assertEquals(RailPadding(start = 0, top = 136, end = 0, bottom = 63), AstryxTabsLogic.railPadding(rotation0Portrait, isRtl = false))
    assertEquals(RailPadding(start = 0, top = 74, end = 0, bottom = 199), AstryxTabsLogic.railPadding(rotation180Portrait, isRtl = false))
  }

  @Test
  fun rtlRailPadsTheRightEdge() {
    // RTL: the rail is at the right edge, so ROTATION_270's right cut-out is its start edge and ROTATION_90's is not.
    assertEquals(RailPadding(start = 136, top = 74, end = 0, bottom = 63), AstryxTabsLogic.railPadding(rotation270, isRtl = true))
    assertEquals(RailPadding(start = 0, top = 74, end = 0, bottom = 63), AstryxTabsLogic.railPadding(rotation90, isRtl = true))
  }

  @Test
  fun contentSitsBesideTheRailAfterEveryTurn() {
    for (rtl in listOf(false, true)) {
      // 90 → 270 → 90 → 0 → 180 → 270: each pass reads only the current insets, so no earlier edge leaks into the next.
      for (system in listOf(rotation90, rotation270, rotation90, rotation0Portrait, rotation180Portrait, rotation270)) {
        val (padding, frames) = layout(system, rtl)
        val railWidth = frames.railRight - frames.railLeft
        assertEquals(railBody + padding.start, railWidth)
        if (rtl) {
          assertEquals(width, frames.railRight)
          assertEquals(0, frames.contentLeft)
          assertEquals(frames.railLeft, frames.contentRight) // beside the rail: no overlap, no gap
        } else {
          assertEquals(0, frames.railLeft)
          assertEquals(frames.railRight, frames.contentLeft)
          assertEquals(width, frames.contentRight)
        }
      }
    }
    // The exact frames of the bug's two poses (LTR): content starts at 346 at ROTATION_90 and at 210 at ROTATION_270.
    assertEquals(RailFrames(0, 346, 346, 2400), layout(rotation90, rtl = false).second)
    assertEquals(RailFrames(0, 210, 210, 2400), layout(rotation270, rtl = false).second)
    assertEquals(RailFrames(2054, 2400, 0, 2054), layout(rotation270, rtl = true).second)
    assertEquals(RailFrames(2190, 2400, 0, 2190), layout(rotation90, rtl = true).second)
  }

  @Test
  fun contentTakesTheFarEdgesInsetInEveryRotation() {
    fun dp(system: EdgesPx) = TabInsets(system.top.toFloat(), system.right.toFloat(), system.bottom.toFloat(), system.left.toFloat())
    // LTR: the rail pads the left edge; the content gets the right one (the cut-out at ROTATION_270), never the left.
    assertEquals(TabInsets(74f, 0f, 63f, 0f), AstryxTabsLogic.contentInsets(dp(rotation90), TabBarKind.RAIL, false, 0f, 0f, false))
    assertEquals(TabInsets(74f, 136f, 63f, 0f), AstryxTabsLogic.contentInsets(dp(rotation270), TabBarKind.RAIL, false, 0f, 0f, false))
    // RTL: mirrored.
    assertEquals(TabInsets(74f, 0f, 63f, 136f), AstryxTabsLogic.contentInsets(dp(rotation90), TabBarKind.RAIL, false, 0f, 0f, true))
    assertEquals(TabInsets(74f, 0f, 63f, 0f), AstryxTabsLogic.contentInsets(dp(rotation270), TabBarKind.RAIL, false, 0f, 0f, true))
  }

  @Test
  fun rotationGateReportsOnlyRealTurns() {
    val gate = DisplayRotationGate()
    // The first rotation seen (attach) is the baseline.
    assertFalse(gate.changed(1))
    // A 180° turn keeps the size: the gate still reports it (ROTATION_90 → ROTATION_270 and back).
    assertTrue(gate.changed(3))
    assertTrue(gate.changed(1))
    // Other display changes (refresh rate, brightness) arrive with the same rotation: nothing.
    assertFalse(gate.changed(1))
    assertFalse(gate.changed(1))
    assertTrue(gate.changed(0))
    assertTrue(gate.changed(2))
    // Detached and attached again: a new baseline.
    gate.reset()
    assertFalse(gate.changed(3))
  }

  @Test
  fun rootInsetsCheckRunsOnlyAfterATurnUntilTheInsetsMove() {
    val check = RotationInsetsCheck(budget = 5)
    // Idle (no turn): never armed, a frame does nothing.
    assertFalse(check.armed)
    assertFalse(check.frame(insetsChanged = true))
    // A turn arms it; frames where the root insets still equal the laid-out ones keep it armed.
    check.arm()
    assertTrue(check.frame(insetsChanged = false))
    assertTrue(check.frame(insetsChanged = false))
    // The first frame whose root insets differ is adopted, and the check stops there.
    assertFalse(check.frame(insetsChanged = true))
    assertFalse(check.armed)
    assertFalse(check.frame(insetsChanged = true))
  }

  @Test
  fun rootInsetsCheckStopsAfterItsBudgetWhenATurnMovesNothing() {
    val check = RotationInsetsCheck(budget = 3)
    check.arm()
    assertTrue(check.frame(false))
    assertTrue(check.frame(false))
    assertFalse(check.frame(false))
    assertFalse(check.armed)
    // A second turn re-arms with a fresh budget; detaching disarms.
    check.arm()
    assertTrue(check.armed)
    check.disarm()
    assertFalse(check.armed)
  }

  @Test
  fun adoptedRootInsetsGiveTheNewPosesRail() {
    // What the host lays out once the check adopts the root insets after each turn (gesture and 3-button navigation).
    val gesture90 = rotation90
    val gesture270 = rotation270
    val threeButton90 = EdgesPx(left = 136, top = 74, right = 126, bottom = 0)
    val threeButton270 = EdgesPx(left = 126, top = 74, right = 136, bottom = 0)
    assertEquals(346, layout(gesture90, rtl = false).second.railRight)
    assertEquals(210, layout(gesture270, rtl = false).second.railRight)
    assertEquals(346, layout(threeButton90, rtl = false).second.railRight)
    assertEquals(336, layout(threeButton270, rtl = false).second.railRight)
    // The content's far edge: the 3-button bar on the right at 90 (2400 − 126), the cut-out on the right at 270.
    fun dp(system: EdgesPx) = TabInsets(system.top.toFloat(), system.right.toFloat(), system.bottom.toFloat(), system.left.toFloat())
    assertEquals(126f, AstryxTabsLogic.contentInsets(dp(threeButton90), TabBarKind.RAIL, false, 0f, 0f, false).right)
    assertEquals(136f, AstryxTabsLogic.contentInsets(dp(threeButton270), TabBarKind.RAIL, false, 0f, 0f, false).right)
  }
}
