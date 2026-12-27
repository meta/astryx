// Copyright (c) Meta Platforms, Inc. and affiliates.

// The swipe row's decisions (SwipeRowRules.kt): the cases of common/cpp/AstryxControls/tests/AstryxSwipeRowRulesTests.cpp,
// left-to-right and right-to-left.
package org.astryx.platform.gestures

import org.astryx.platform.gestures.SwipeRowRules.DragRule
import org.astryx.platform.gestures.SwipeRowRules.Release
import org.astryx.platform.gestures.SwipeRowRules.Sides
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SwipeRowRulesTest {
  private val p = DragRule.PANEL
  private val n = DragRule.NONE
  private val h = DragRule.HOLD

  @Test
  fun decisionsInBothDirections() {
    for (rtl in listOf(false, true)) {
      val back = if (rtl) -20.0 else 20.0
      val forward = -back
      val trailingOpen = -SwipeRowRules.leadingSign(rtl) * 80
      val leadingOpen = SwipeRowRules.leadingSign(rtl) * 80

      val both = Sides(80.0, 80.0, p, p, rtl)
      assertTrue(SwipeRowRules.panBegins(back, 2.0, 0.0, false, both))
      assertFalse("panel: no leading panel", SwipeRowRules.panBegins(back, 2.0, 0.0, false, Sides(0.0, 80.0, p, p, rtl)))
      assertFalse("vertical", SwipeRowRules.panBegins(3.0, 10.0, 0.0, false, Sides(80.0, 80.0, h, h, rtl)))

      val yields = Sides(80.0, 80.0, n, p, rtl)
      assertFalse("none: closed row yields", SwipeRowRules.panBegins(back, 2.0, 0.0, false, yields))
      assertTrue("none: other side opens", SwipeRowRules.panBegins(forward, 2.0, 0.0, false, yields))
      assertTrue("none: open trailing row closes first", SwipeRowRules.panBegins(back, 2.0, trailingOpen, false, yields))
      assertFalse(SwipeRowRules.dragIsLeading(trailingOpen, back, rtl))
      assertFalse(SwipeRowRules.dragOpens(true, 0.0, yields))
      assertEquals(Release.CLOSED, SwipeRowRules.release(false, 80.0, 200.0, 128.0, 2.0, 0.6, 44.0, true, 0.5))
      assertTrue("none: snapped open drags on", SwipeRowRules.dragOpens(true, 80.0, yields) && SwipeRowRules.dragIsLeading(leadingOpen, forward, rtl))
      assertEquals(20.0, SwipeRowRules.dragTravel(-60.0, 80.0, true, false, 128.0, 0.35, 24.0), 1e-9)
      assertEquals(0.0, SwipeRowRules.dragTravel(-200.0, 80.0, true, false, 128.0, 0.35, 24.0), 1e-9)

      val holds = Sides(0.0, 80.0, h, p, rtl)
      assertTrue("hold: taken", SwipeRowRules.panBegins(back, 2.0, 0.0, false, holds))
      assertTrue(SwipeRowRules.dragHolds(true, 0.0, holds))
      assertFalse(SwipeRowRules.dragOpens(true, 0.0, Sides(80.0, 80.0, h, p, rtl)))
      assertEquals(24.0, SwipeRowRules.dragTravel(100.0, 0.0, false, true, 128.0, 0.35, 24.0), 1e-9)
      assertEquals(7.0, SwipeRowRules.dragTravel(20.0, 0.0, false, true, 128.0, 0.35, 24.0), 1e-9)

      assertEquals(Release.OUT, SwipeRowRules.release(true, 80.0, 130.0, 128.0, 0.0, 0.6, 44.0, true, 0.5))
      assertEquals(Release.OUT, SwipeRowRules.release(true, 80.0, 50.0, 128.0, 0.7, 0.6, 44.0, true, 0.5))
      assertEquals(Release.OPEN, SwipeRowRules.release(true, 80.0, 45.0, 128.0, 0.0, 0.6, 44.0, true, 0.5))
      assertEquals(Release.CLOSED, SwipeRowRules.release(true, 80.0, 30.0, 128.0, 0.0, 0.6, 44.0, true, 0.5))
    }
  }

  @Test
  fun propValues() {
    assertEquals(DragRule.NONE, SwipeRowRules.ruleOf("none"))
    assertEquals(DragRule.HOLD, SwipeRowRules.ruleOf("hold"))
    assertEquals(DragRule.PANEL, SwipeRowRules.ruleOf("panel"))
    assertEquals(DragRule.PANEL, SwipeRowRules.ruleOf(null))
  }
}
