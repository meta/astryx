// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the live light/dark switch path (AstryxNightMode.kt): the night bits, when a view built in one mode is
// built again, when the window background follows the theme (only while it is still the theme's colour), that listeners
// are told and a removed one is not, and the wiring — both hosts' configuration hook reaches AstryxNightMode and both
// navigation hosts listen and rebuild their bars (pinned on the sources, as the shell's other source-reading tests do).
package org.astryx.platform.appearance

import android.content.res.Configuration
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxNightModeTest {
  private val day = Configuration.UI_MODE_NIGHT_NO
  private val night = Configuration.UI_MODE_NIGHT_YES

  @Test
  fun nightBitsIgnoreTheRestOfUiMode() {
    assertEquals(night, AstryxNightMode.nightOf(Configuration.UI_MODE_NIGHT_YES or Configuration.UI_MODE_TYPE_NORMAL))
    assertEquals(day, AstryxNightMode.nightOf(Configuration.UI_MODE_NIGHT_NO or Configuration.UI_MODE_TYPE_TELEVISION))
    assertEquals(Configuration.UI_MODE_NIGHT_UNDEFINED, AstryxNightMode.nightOf(Configuration.UI_MODE_TYPE_NORMAL))
  }

  @Test
  fun aChangeIsToldOnceSomethingWasSeen() {
    assertTrue(AstryxNightMode.changed(day, night))
    assertTrue(AstryxNightMode.changed(night, day))
    assertFalse(AstryxNightMode.changed(night, night))
    // The first look at an activity is its baseline, not a switch.
    assertFalse(AstryxNightMode.changed(null, night))
  }

  @Test
  fun theWindowBackgroundFollowsTheThemeOnlyWhileItIsTheThemes() {
    val light = 0xFFFAFAFA.toInt() // AppCompat's light colorBackground (a stock template's page in frame 02)
    val dark = 0xFF303030.toInt()
    // Still the theme's colour: the new mode's.
    assertEquals(dark, AstryxNightMode.windowBackgroundAfterSwitch(current = light, previousTheme = light, nextTheme = dark))
    assertEquals(light, AstryxNightMode.windowBackgroundAfterSwitch(current = dark, previousTheme = dark, nextTheme = light))
    // The app set its own colour: kept.
    assertNull(AstryxNightMode.windowBackgroundAfterSwitch(current = 0xFF123456.toInt(), previousTheme = light, nextTheme = dark))
    // Not a plain colour (a drawable background, or a theme drawable): left alone.
    assertNull(AstryxNightMode.windowBackgroundAfterSwitch(current = null, previousTheme = light, nextTheme = dark))
    assertNull(AstryxNightMode.windowBackgroundAfterSwitch(current = light, previousTheme = null, nextTheme = dark))
    assertNull(AstryxNightMode.windowBackgroundAfterSwitch(current = light, previousTheme = light, nextTheme = null))
    // A theme with one colour for both modes: nothing to do.
    assertNull(AstryxNightMode.windowBackgroundAfterSwitch(current = light, previousTheme = light, nextTheme = light))
  }

  @Test
  fun listenersAreToldAndARemovedOneIsNot() {
    var stack = 0
    var tabs = 0
    val stackListener = AstryxNightMode.Listener { stack++ }
    val tabsListener = AstryxNightMode.Listener { tabs++ }
    AstryxNightMode.add(stackListener)
    AstryxNightMode.add(tabsListener)
    try {
      AstryxNightMode.dispatch()
      assertEquals(1, stack)
      assertEquals(1, tabs)
      AstryxNightMode.remove(tabsListener)
      AstryxNightMode.dispatch()
      assertEquals(2, stack)
      assertEquals(1, tabs)
      // A listener that removes itself while being told does not break the others (the call iterates a copy).
      val selfRemoving = object : AstryxNightMode.Listener {
        override fun nightModeChanged() = AstryxNightMode.remove(this)
      }
      AstryxNightMode.add(selfRemoving)
      AstryxNightMode.dispatch()
      assertEquals(3, stack)
    } finally {
      AstryxNightMode.remove(stackListener)
      AstryxNightMode.remove(tabsListener)
    }
  }

  private fun source(path: String): String {
    val moduleDir = System.getProperty("astryx.moduleDir") ?: error("astryx.moduleDir is set by the module's Test tasks")
    return File(moduleDir, path).readText()
  }

  @Test
  fun bothHostsConfigurationHookReachesTheSwitchPath() {
    val hooks = source("src/main/java/org/astryx/platform/app/AstryxShellHooks.kt")
    assertTrue("activityCreated records the baseline", hooks.contains("AstryxNightMode.activityCreated(activity)"))
    assertTrue("configurationChanged tells the switch", hooks.contains("AstryxNightMode.configurationChanged(activity)"))
    // The generated shell's activity and the app-lifecycle host both call the shared hook.
    assertTrue(source("src/main/java/org/astryx/platform/app/AstryxReactActivity.kt").contains("AstryxShellHooks.configurationChanged(this, newConfig)"))
    assertTrue(source("src/main/java/org/astryx/platform/app/AstryxAppLifecycleHost.kt").contains("AstryxShellHooks.configurationChanged(activity, configuration)"))
  }

  @Test
  fun bothNavigationHostsListenWhileAttachedAndRecolourTheirBars() {
    for (path in listOf(
        "src/navigation/java/org/astryx/platform/navigation/stack/AstryxStackHostView.kt",
        "src/navigation/java/org/astryx/platform/navigation/tabs/AstryxTabsHostView.kt")) {
      val text = source(path)
      assertTrue("$path adds its listener", text.contains("AstryxNightMode.add(nightListener)"))
      assertTrue("$path removes its listener", text.contains("AstryxNightMode.remove(nightListener)"))
    }
    // The stack's app bars are recoloured in place (never built again: a new bar left the screen for 2-7 frames).
    val stack = source("src/navigation/java/org/astryx/platform/navigation/stack/AstryxStackHostView.kt")
    assertTrue(stack.contains("barMode.nightChanged(currentNight())"))
    assertTrue(stack.contains("screen.systemNightChanged()"))
    val screen = source("src/navigation/java/org/astryx/platform/navigation/stack/AstryxStackScreenView.kt")
    assertTrue(screen.contains("container.followSystemNight()"))
    assertTrue(screen.contains("appBar.recolor(colorScheme)"))
    assertTrue("one app bar per container, built once", screen.split("AstryxScreenAppBar(").size - 1 == 1)
  }
}
