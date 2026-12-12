// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the Modal Dialog windows' bars after a live light/dark switch (AstryxModalWindowBars.kt):
// Switched to dark with a sheet open (its own Dialog window), the
// status glyphs stayed dark on the dark scrim and the 3-button band stayed light. On a switch, every showing window of
// the activity follows: the status glyphs take the activity's new look under the window's own asks, and the navigation
// bar takes React Native's edge-to-edge rule for the new mode on windows React Native made edge-to-edge.
package org.astryx.platform.appearance

import android.content.res.Configuration
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxModalWindowBarsTest {
  private val dark = Configuration.UI_MODE_NIGHT_YES or Configuration.UI_MODE_TYPE_NORMAL
  private val light = Configuration.UI_MODE_NIGHT_NO or Configuration.UI_MODE_TYPE_NORMAL

  /** What a showing Dialog window gets at a switch to `uiMode` (the same steps AstryxModalWindowBars.follow takes). */
  private fun afterSwitch(uiMode: Int, sdkInt: Int = 36, navigationBarColor: Int = 0, base: WindowBarRequest? = null, hosts: List<WindowBarRequest> = emptyList()): Pair<WindowBarLook, AstryxStatusBarAppearance.NavigationBarPlan?> {
    // The activity window has just followed the mode (AstryxStatusBarAppearance.follow): its look is the copy source.
    // While the app owns the activity's bar the mirror reads the mode, not the activity window's controller.
    val staleActivityLight = !AstryxStatusBarAppearance.lightBarFor(uiMode)
    val activityLook = WindowBarLook(lightIcons = WindowBarRules.mirrorLightIcons(heldByHost = false, activityLightIcons = staleActivityLight, uiMode = uiMode), hidden = false)
    val status = WindowBarRules.resolve(hosts, base, activityLook)
    val navigation =
        AstryxStatusBarAppearance.navigationBarPlan(
            sdkInt, ModalWindowBarRules.edgeToEdge(sdkInt, navigationBarColor), enforceContrast = true, light = AstryxStatusBarAppearance.lightBarFor(uiMode))
    return status to navigation
  }

  @Test
  fun aSheetOpenAcrossLightToDarkShowsLightStatusGlyphsAndDarkNavigationGlyphStyle() {
    val (status, navigation) = afterSwitch(dark)
    assertFalse("status glyphs light on the dark scrim", status.lightIcons)
    assertEquals(AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = false, scrimColor = null), navigation)
  }

  @Test
  fun aSheetOpenAcrossDarkToLightShowsDarkGlyphsOnBothBars() {
    val (status, navigation) = afterSwitch(light)
    assertTrue(status.lightIcons)
    assertEquals(AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = true, scrimColor = null), navigation)
  }

  @Test
  fun aRoutesOwnStatusBarStyleStillWinsAfterTheSwitch() {
    // A story route asked `light` (light content): it stays light content in either mode.
    assertFalse(afterSwitch(light, base = WindowBarRequest("light", "auto")).first.lightIcons)
    assertFalse(afterSwitch(dark, base = WindowBarRequest("light", "auto")).first.lightIcons)
    // A stack host inside the window asked `dark` over the route.
    assertTrue(afterSwitch(dark, base = WindowBarRequest("light", "auto"), hosts = listOf(WindowBarRequest("dark", "shown"))).first.lightIcons)
  }

  @Test
  fun belowApi29TheScrimColourFollowsTooAsReactNativeSetsIt() {
    val (_, toDark) = afterSwitch(dark, sdkInt = 28, navigationBarColor = AstryxStatusBarAppearance.LIGHT_NAVIGATION_SCRIM)
    assertEquals(AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = false, scrimColor = AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM), toDark)
    val (_, toLight) = afterSwitch(light, sdkInt = 28, navigationBarColor = AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM)
    assertEquals(AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = true, scrimColor = AstryxStatusBarAppearance.LIGHT_NAVIGATION_SCRIM), toLight)
  }

  @Test
  fun aWindowThatKeptItsThemesOpaqueBarIsLeftAlone() {
    assertNull(afterSwitch(dark, sdkInt = 33, navigationBarColor = 0xFFEAEAEA.toInt()).second)
    assertNull(afterSwitch(dark, sdkInt = 28, navigationBarColor = 0xFF000000.toInt()).second)
  }

  @Test
  fun edgeToEdgeIsReadFromTheBarReactNativeLeft() {
    assertTrue(ModalWindowBarRules.edgeToEdge(36, 0xFFEAEAEA.toInt())) // API 35+: every window is edge-to-edge
    assertTrue(ModalWindowBarRules.edgeToEdge(35, 0))
    assertTrue(ModalWindowBarRules.edgeToEdge(29, 0))
    assertFalse(ModalWindowBarRules.edgeToEdge(34, 0xFF000000.toInt()))
    assertTrue(ModalWindowBarRules.edgeToEdge(26, AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM))
    assertFalse(ModalWindowBarRules.edgeToEdge(26, 0))
  }

  @Test
  fun theMirrorFollowsTheModeUnlessANavigationHostHoldsTheActivitysBar() {
    // App owns the bar: the mode, whatever the activity controller still reads.
    assertFalse(WindowBarRules.mirrorLightIcons(heldByHost = false, activityLightIcons = true, uiMode = dark))
    assertTrue(WindowBarRules.mirrorLightIcons(heldByHost = false, activityLightIcons = false, uiMode = light))
    // A host asked an explicit style on the activity: that style, in either mode.
    assertFalse(WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = false, uiMode = light))
    assertTrue(WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = true, uiMode = dark))
  }

  // Diagnosed: a navigation host held the activity's bar, so the activity's own follow left it alone
  // and the dialogs copied the old style at the configuration change; the host re-applied the new mode's style after it.
  // The dialogs follow that later write (StatusBarOwner → activityBarWritten), so they end on the host's new style.
  @Test
  fun whileAHostHoldsTheActivitysBarTheDialogsEndOnTheHostsLaterWrite() {
    val atConfigurationChange = WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = true, uiMode = dark)
    assertTrue("before the host re-applies: still the old style", atConfigurationChange)
    val afterHostWrite = WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = AstryxStatusBarAppearance.lightBarFor(dark), uiMode = dark)
    assertFalse("after the host's write: light glyphs in dark", afterHostWrite)
    // Knowing the host's ask, the dialogs are right already at the configuration change (no ~0.5 s of old glyphs).
    assertFalse(WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = true, uiMode = dark, hostStyle = "auto"))
    assertTrue(WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = false, uiMode = light, hostStyle = "auto"))
    assertFalse(WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = true, uiMode = light, hostStyle = "light"))
    assertTrue(WindowBarRules.mirrorLightIcons(heldByHost = true, activityLightIcons = false, uiMode = dark, hostStyle = "dark"))
  }

  @Test
  fun everyShowingWindowOfTheSwitchingActivityFollowsAndOnlyThose() {
    val windows = OwnedWindows<String, String>()
    windows.add("sheet", "main")
    windows.add("comments", "main")
    windows.add("other", "settings")
    assertEquals(setOf("sheet", "comments"), windows.of("main").toSet())
    windows.remove("sheet")
    assertEquals(listOf("comments"), windows.of("main"))
    assertEquals(listOf("other"), windows.of("settings"))
  }
}
