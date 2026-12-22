// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.astryx.platform.navigation.StateFeedbackGate
import org.astryx.platform.safeArea.SafeAreaEdges
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * measureInWindow inside an Android stack screen. The screen's shadow node is a measuring root (RootNodeKind): Fabric's
 * measureInWindow for a view inside it is the view's offset within the screen plus the screen's content origin offset,
 * which is the shared state's `contentOffset` (AstryxStackScreenShadowNode.h getContentOriginOffset;
 * AstryxStackScreenState.cpp keeps 0 for a number the payload does not carry). Natively the container lays the screen view
 * below a shown opaque small app bar, so without the offset a view there measured the bar's height short of where it is
 * on screen (the Showcase Chat composer sat under the keyboard: overlap 197 instead of 312.4 dp, Pixel 7 API 36).
 */
class ScreenWindowOriginTest {
  private val density = 2.625f
  private val toDp: (Float) -> Float = { it / density }

  /** Fabric's measureInWindow y (dp) for a view [yInScreen] dp below the top of a screen whose state is [state]. */
  private fun fabricMeasureInWindowY(state: Map<String, Any>, yInScreen: Float): Float {
    val offset = state["contentOffset"] as? Map<*, *>
    return ((offset?.get("y") as? Number)?.toFloat() ?: 0f) + yInScreen
  }

  /** What the container sends for a screen laid out in [containerChain] with its view [screenTop] px down. */
  private fun sentState(containerChain: List<StackPlan.LaidOut>, screenTop: Int, barBottomPx: Int): Map<String, Any> =
      ScreenMetrics.fromPx(
              1080,
              2400 - screenTop,
              SafeAreaEdges(0f, 0f, 63f, 0f),
              barBottomPx,
              StackPlan.screenOriginInWindow(containerChain, screenTop),
              toDp)
          .stateFields()

  @Test
  fun aViewInAScreenBelowAnOpaqueAppBarMeasuresItsOnScreenY() {
    // Pixel 7: the app bar with the status bar under it is 304 px; the host spans the window from its origin.
    val bar = 304
    val screenTop = StackPlan.screenTop(contentBelowBar = true, barHeight = bar)
    val containerChain = listOf(StackPlan.LaidOut(0, 0), StackPlan.LaidOut(0, 0), StackPlan.LaidOut(0, 0))
    val composerTopInScreen = 1750 // px
    val (_, onScreenPx) = StackPlan.layoutOrigin(listOf(StackPlan.LaidOut(0, composerTopInScreen), StackPlan.LaidOut(0, screenTop)) + containerChain)
    val measured = fabricMeasureInWindowY(sentState(containerChain, screenTop, barBottomPx = bar), toDp(composerTopInScreen.toFloat()))
    assertEquals("measureInWindow y equals the on-screen y", toDp(onScreenPx.toFloat()), measured, 0.01f)
  }

  @Test
  fun aScreenInAnOffsetHostCountsTheHostsWindowOrigin() {
    // A nested stack (or a sheet) whose host starts 400 px down the window, with its own opaque bar.
    val bar = 168
    val screenTop = StackPlan.screenTop(contentBelowBar = true, barHeight = bar)
    val containerChain = listOf(StackPlan.LaidOut(0, 0), StackPlan.LaidOut(0, 400), StackPlan.LaidOut(0, 0))
    val (_, onScreenPx) = StackPlan.layoutOrigin(listOf(StackPlan.LaidOut(0, 90), StackPlan.LaidOut(0, screenTop)) + containerChain)
    val measured = fabricMeasureInWindowY(sentState(containerChain, screenTop, barBottomPx = 400 + bar), toDp(90f))
    assertEquals(toDp(onScreenPx.toFloat()), measured, 0.01f)
  }

  @Test
  fun underALargeTitleOrATransparentBarTheScreenStartsAtTheContainersTop() {
    // The content lies under the bar: the origin is the container's (here the window's), so collapsing the title moves nothing.
    val screenTop = StackPlan.screenTop(contentBelowBar = false, barHeight = 430)
    assertEquals(0, screenTop)
    val containerChain = listOf(StackPlan.LaidOut(0, 0), StackPlan.LaidOut(0, 0))
    assertEquals(0f, fabricMeasureInWindowY(sentState(containerChain, screenTop, barBottomPx = 430), 0f), 0.01f)
  }

  @Test
  fun anIdleScreenSendsItsOriginOnceAndAMoveOnce() {
    val gate = StateFeedbackGate<ScreenMetrics> { sent, next -> next.differsFrom(sent) }
    val metrics = ScreenMetrics.fromPx(1080, 2096, SafeAreaEdges(0f, 0f, 63f, 0f), 304, 0 to 304, toDp)
    gate.wrapperArrived(present = true)
    assertTrue(gate.offer(metrics))
    repeat(100) {
      // The echo of our own update: a new wrapper for the same view, the container laying out at the same place.
      assertFalse(gate.wrapperArrived(present = true))
      assertFalse(gate.offer(metrics))
      assertFalse(gate.offer(ScreenMetrics.fromPx(1080, 2096, SafeAreaEdges(0f, 0f, 63f, 0f), 304, 0 to 305, toDp))) // px rounding
    }
    // The bar went away (headerShown false): the screen starts at the container's top; sent once.
    val moved = ScreenMetrics.fromPx(1080, 2400, SafeAreaEdges(63f, 0f, 63f, 0f), 0, 0 to 0, toDp)
    assertTrue(gate.offer(moved))
    assertFalse(gate.offer(moved))
  }
}
