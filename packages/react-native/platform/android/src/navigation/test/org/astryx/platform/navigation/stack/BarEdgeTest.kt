// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The app bar's live bottom edge an Android stack screen reports (`onBarEdge`, StackPlan.barEdgeInScreen): the router's
 * header search row sits on it. Numbers from the Pixel 7 emulator (API 36, 420 dpi, density 2.625) with a large title:
 * the expanded bar is 430 px tall (status bar included) and collapses by translating up 126 px, not the 52 dp (137 px)
 * the offset arithmetic assumed, which left a 121 px band at focus and a 10 px overlap after a scroll.
 */
class BarEdgeTest {
  private val density = 2.625f

  private fun edge(translationY: Float = 0f, shown: Boolean = true, contentBelowBar: Boolean = false, barHeight: Int = 430, screenTop: Int = 0): Int? =
      StackPlan.barEdgeInScreen(barShown = shown, contentBelowBar = contentBelowBar, barTop = 0, barHeight = barHeight, barTranslationY = translationY, screenTop = screenTop)

  @Test
  fun atRestTheEdgeIsTheExpandedBarsBottomAndEqualsTheTopInset() {
    // The screen's top inset with a large title is the expanded bar (maxOf(safe top, bar height)): the row rests there.
    assertEquals(430, edge())
    assertEquals(163.8f, edge()!! / density, 0.05f)
  }

  @Test
  fun theEdgeFollowsTheCollapseTranslationFrameByFrame() {
    assertEquals(430 - 40, edge(translationY = -40f))
    assertEquals(430 - 126, edge(translationY = -126f)) // fully collapsed: 304 px, where the row must sit (no overlap)
    assertEquals(430 - 63, edge(translationY = -62.6f)) // a fractional translation rounds to the drawn pixel
  }

  @Test
  fun aTransparentSmallBarReportsItsBottomTheContentLiesUnderIt() {
    assertEquals(200, edge(barHeight = 200))
  }

  @Test
  fun nothingToAnchorToReportsNoEdge() {
    assertNull("a hidden bar", edge(shown = false))
    assertNull("a bar with no frame", edge(barHeight = 0))
    // An opaque small bar lays the screen out below it: its edge is the screen's top and never moves.
    assertNull("content below an opaque small bar", edge(contentBelowBar = true, barHeight = 200, screenTop = 200))
  }

  @Test
  fun neverNegative() {
    assertEquals(0, edge(translationY = -500f))
  }
}
