// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the system bar glyph rules (AstryxStatusBarAppearance.kt): dark icons ("light status bar") unless the
// configuration is night, whatever else uiMode carries; and the navigation bar plan that mirrors React Native's
// edge-to-edge (WindowUtil.enableEdgeToEdge) so a live light/dark switch re-themes the 3-button glyphs too.
package org.astryx.platform.appearance

import android.content.res.Configuration
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxStatusBarAppearanceTest {
  @Test
  fun nightShowsLightIconsAndEverythingElseDarkIcons() {
    assertFalse(AstryxStatusBarAppearance.lightBarFor(Configuration.UI_MODE_NIGHT_YES or Configuration.UI_MODE_TYPE_NORMAL))
    assertTrue(AstryxStatusBarAppearance.lightBarFor(Configuration.UI_MODE_NIGHT_NO or Configuration.UI_MODE_TYPE_NORMAL))
    assertTrue(AstryxStatusBarAppearance.lightBarFor(Configuration.UI_MODE_NIGHT_UNDEFINED))
  }

  // Launched dark, then a live switch to light left the
  // navigation glyphs white on the light scrim. On API 29+ with the contrast scrim enforced, the glyphs follow each mode.
  @Test
  fun navigationGlyphsFollowEveryModeWhenTheContrastScrimIsEnforced() {
    val toLight = AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 36, edgeToEdge = true, enforceContrast = true, light = true)
    val toDark = AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 36, edgeToEdge = true, enforceContrast = true, light = false)
    assertEquals(AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = true, scrimColor = null), toLight)
    assertEquals(AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = false, scrimColor = null), toDark)
    assertEquals(true, AstryxStatusBarAppearance.navigationBarPlan(29, true, true, true)?.lightIcons)
  }

  @Test
  fun navigationBarIsLeftAloneWhereReactNativeLeavesIt() {
    // The theme turned the contrast scrim off: React Native sets no glyph style, so neither do we.
    assertNull(AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 36, edgeToEdge = true, enforceContrast = false, light = true))
    // Not edge-to-edge: React Native never touched the bar; the window's own theme draws it.
    assertNull(AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 36, edgeToEdge = false, enforceContrast = true, light = true))
    assertNull(AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 26, edgeToEdge = false, enforceContrast = true, light = false))
  }

  @Test
  fun belowApi29TheScrimColourFollowsTooAsReactNativeDraws() {
    assertEquals(
        AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = true, scrimColor = AstryxStatusBarAppearance.LIGHT_NAVIGATION_SCRIM),
        AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 28, edgeToEdge = true, enforceContrast = true, light = true))
    assertEquals(
        AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = false, scrimColor = AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM),
        AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 28, edgeToEdge = true, enforceContrast = false, light = false))
    // Light glyphs need API 26: below it React Native keeps dark-scrim light glyphs whatever the mode.
    assertEquals(
        AstryxStatusBarAppearance.NavigationBarPlan(lightIcons = false, scrimColor = AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM),
        AstryxStatusBarAppearance.navigationBarPlan(sdkInt = 25, edgeToEdge = true, enforceContrast = true, light = true))
    // React Native's own colours (WindowUtil.kt LightNavigationBarColor / DarkNavigationBarColor).
    assertEquals(0xE6FFFFFF.toInt(), AstryxStatusBarAppearance.LIGHT_NAVIGATION_SCRIM)
    assertEquals(0x801B1B1B.toInt(), AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM)
  }
}
