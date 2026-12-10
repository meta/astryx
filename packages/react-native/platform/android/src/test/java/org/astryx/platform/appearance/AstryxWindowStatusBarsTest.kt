// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of a dialog window's status bar rules (AstryxWindowStatusBars.kt): a React Native Modal's Dialog window
// shows the activity's look (React Native's copy) until the route asks for its own (`statusBarStyle` /
// `statusBarHidden`, AstryxWindowStatusBarView), and a stack host inside the window asks over the route; each lets go
// back to the one below (a story's `light` showed dark glyphs).
package org.astryx.platform.appearance

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWindowStatusBarsTest {
  private val lightModeActivity = WindowBarLook(lightIcons = true, hidden = false)
  private val darkModeActivity = WindowBarLook(lightIcons = false, hidden = false)

  @Test
  fun aStoryAskingForLightShowsLightGlyphsOverTheLightModeActivityLook() {
    val look = WindowBarRules.resolve(hosts = emptyList(), base = WindowBarRequest("light", "auto"), mirror = lightModeActivity)
    assertEquals(WindowBarLook(lightIcons = false, hidden = false), look)
  }

  @Test
  fun darkModeIsUnchangedByALightRoute() {
    assertEquals(darkModeActivity, WindowBarRules.resolve(emptyList(), WindowBarRequest("light", "auto"), darkModeActivity))
  }

  @Test
  fun aRouteThatAsksNothingKeepsTheActivitysLook() {
    assertEquals(lightModeActivity, WindowBarRules.resolve(emptyList(), null, lightModeActivity))
    assertEquals(lightModeActivity, WindowBarRules.resolve(emptyList(), WindowBarRequest("auto", "auto"), lightModeActivity))
  }

  @Test
  fun statusBarHiddenHidesAndAnExplicitShownShowsOverAHiddenActivityBar() {
    assertEquals(WindowBarLook(lightIcons = true, hidden = true), WindowBarRules.resolve(emptyList(), WindowBarRequest("auto", "hidden"), lightModeActivity))
    val hiddenActivity = WindowBarLook(lightIcons = true, hidden = true)
    assertEquals(WindowBarLook(lightIcons = true, hidden = false), WindowBarRules.resolve(emptyList(), WindowBarRequest("auto", "shown"), hiddenActivity))
  }

  @Test
  fun theNewestStackHostInsideTheWindowAsksOverTheRouteAndAutoFallsToTheRoute() {
    val route = WindowBarRequest("light", "auto")
    assertEquals(WindowBarLook(lightIcons = true, hidden = false), WindowBarRules.resolve(listOf(WindowBarRequest("light", "shown"), WindowBarRequest("dark", "shown")), route, lightModeActivity))
    assertEquals(WindowBarLook(lightIcons = false, hidden = true), WindowBarRules.resolve(listOf(WindowBarRequest("auto", "hidden")), route, lightModeActivity))
  }

  @Test
  fun aHostsAutoAndShownIsNoAsk() {
    assertNull(WindowBarRules.hostRequest("auto", hide = false))
    assertEquals(WindowBarRequest("auto", "hidden"), WindowBarRules.hostRequest("auto", hide = true))
    assertEquals(WindowBarRequest("light", "shown"), WindowBarRules.hostRequest("light", hide = false))
  }

  // dc2682a0: root insets lag a hide/show until the next dispatch, so a hide then a show in one frame must both be
  // written: the decision compares with the last written look, never with the insets.
  @Test
  fun visibilityIsWrittenFirstTimeAndOnEveryChangeFromTheLastWrittenLook() {
    val shown = WindowBarLook(lightIcons = false, hidden = false)
    val hidden = WindowBarLook(lightIcons = false, hidden = true)
    assertTrue(WindowBarRules.writesVisibility(null, shown))
    assertTrue(WindowBarRules.writesVisibility(shown, hidden))
    assertTrue(WindowBarRules.writesVisibility(hidden, shown))
    assertFalse(WindowBarRules.writesVisibility(shown, shown.copy(lightIcons = true)))
  }

  @Test
  fun theTableKeepsOneAskPerHostAcrossWindowsAndEmptiesWhenAllLetGo() {
    val table = WindowBarTable<String>()
    val host = Any()
    table.setBase("story", WindowBarRequest("light", "auto"))
    assertEquals(setOf("story"), table.request("story", host, WindowBarRequest("dark", "shown")))
    // The host moved to another window: its ask on the first is dropped (both windows change).
    assertEquals(setOf("story", "review"), table.request("review", host, WindowBarRequest("light", "hidden")))
    assertTrue(table.hosts("story").isEmpty())
    assertEquals(listOf(WindowBarRequest("light", "hidden")), table.hosts("review"))
    assertEquals(setOf("review"), table.release(host))
    assertTrue(table.isEmpty("review"))
    // The route left (dismiss, back, a programmatic pop): nothing asks, so the activity's look comes back.
    table.setBase("story", null)
    assertTrue(table.isEmpty("story"))
  }
}
