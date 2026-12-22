// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The status bar glyphs follow the APP's appearance (AstryxAppearance's choice through
// AppCompat's night mode, else the system's): dark icons on a light page, light icons on a dark page. Nothing set them
// before
// (iOS had the matching bug): the generated AppTheme
// (Theme.AppCompat.DayNight.NoActionBar) sets no windowLightStatusBar and React Native's edge-to-edge sets only the
// navigation bar's, so the glyphs kept the window's default whatever the mode, and the activity handles `uiMode` itself
// (the manifest's configChanges), so a live switch never re-themed them. AstryxReactActivity applies it after onCreate
// (the activity's configuration already carries the launch's saved mode) and at every configuration change. While a
// navigation host has taken the bar (StatusBarOwner: a screen asked for `light`/`dark`), the host's request stays on
// screen and the app's style is what comes back when it lets go.
//
// The navigation bar follows the same mode. React Native's
// edge-to-edge (WindowUtil.kt enableEdgeToEdge, run once from ReactActivityDelegate.onCreate) sets
// isAppearanceLightNavigationBars from the LAUNCH mode only; with `uiMode` handled in place, a live switch (system, or
// AstryxAppearance.setOverride through AppCompat's night mode) left the 3-button glyphs in the launch style: white on the
// light scrim, or dark on the dark one. follow() re-applies React Native's own rule at every apply (navigationBarPlan):
// only when edge-to-edge is on; on API 29+ only when the theme enforces the contrast scrim (the system draws the scrim
// from the glyph style); below 29 also React Native's scrim colour. Gesture navigation draws no scrim and the handle
// picks its own contrast, so it is unaffected. A navigation host (StatusBarOwner) takes only the status bar, so the
// navigation bar follows the app even while a host holds the status bar. The Modal Dialog windows on top (sheets, modal
// routes) have their own bars: AstryxModalWindowBars makes them follow the same switch.
package org.astryx.platform.appearance

import android.content.res.Configuration
import android.os.Build
import android.view.Window
import androidx.core.view.WindowCompat
import com.facebook.react.views.view.isEdgeToEdgeFeatureFlagOn

internal object AstryxStatusBarAppearance {
  /** Whether the bar shows dark ("light status bar") icons for `uiMode`: everything but night. Pure. */
  fun lightBarFor(uiMode: Int): Boolean = (uiMode and Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_YES

  /** The app's own glyph style (null before any activity applied one): what a navigation host's `auto` shows. */
  @Volatile var appLight: Boolean? = null
    private set

  /** A navigation host has the bar (its request is on screen); the app's style is kept for when it lets go. */
  @Volatile var heldByHost: Boolean = false

  /**
   * While a navigation host holds the activity's bar: whether it has the bar hidden, as written (null when no host holds
   * it). AstryxWindowStatusBars reads it for the look a dialog window copies, since root insets lag a hide or show.
   */
  @Volatile var hostHidden: Boolean? = null

  /**
   * While a navigation host holds the activity's bar: the style it asked (`light` | `dark` | `auto`, null when no host
   * holds it). A dialog window on top mirrors it (AstryxWindowStatusBars): an explicit style as asked, `auto` the app's
   * mode, already at the configuration change, before the host re-applies it.
   */
  @Volatile var hostStyle: String? = null

  /**
   * While a navigation host's top screen has its own `appearance`: the navigation bar's
   * glyph style it asks (true = dark glyphs for a light screen), null when none does — the app's mode, as usual.
   */
  @Volatile var hostNavigationLight: Boolean? = null

  /** React Native's navigation bar scrims below API 29 (WindowUtil.kt LightNavigationBarColor / DarkNavigationBarColor). */
  const val LIGHT_NAVIGATION_SCRIM: Int = 0xE6FFFFFF.toInt()
  const val DARK_NAVIGATION_SCRIM: Int = 0x801B1B1B.toInt()

  /** What to set on the navigation bar: the glyph style, and below API 29 the scrim colour too. */
  data class NavigationBarPlan(val lightIcons: Boolean, val scrimColor: Int?)

  /**
   * React Native's edge-to-edge navigation bar rule (WindowUtil.kt enableEdgeToEdge) for the mode `light`, or null where
   * it leaves the bar alone (edge-to-edge off; API 29+ with the theme's enforceNavigationBarContrast off). Pure.
   */
  fun navigationBarPlan(sdkInt: Int, edgeToEdge: Boolean, enforceContrast: Boolean, light: Boolean): NavigationBarPlan? {
    if (!edgeToEdge) return null
    if (sdkInt >= Build.VERSION_CODES.Q) return if (enforceContrast) NavigationBarPlan(lightIcons = light, scrimColor = null) else null
    val lightIcons = sdkInt >= Build.VERSION_CODES.O && light
    return NavigationBarPlan(lightIcons = lightIcons, scrimColor = if (lightIcons) LIGHT_NAVIGATION_SCRIM else DARK_NAVIGATION_SCRIM)
  }

  fun follow(window: Window, configuration: Configuration) {
    val light = lightBarFor(configuration.uiMode)
    appLight = light
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    if (!heldByHost) controller.isAppearanceLightStatusBars = light
    val hostLight = hostNavigationLight
    if (hostLight != null) applyNavigationBar(window, hostLight, screenAsks = true) else applyNavigationBar(window, light)
  }

  /**
   * The navigation bar in the mode `light` by React Native's edge-to-edge rule (navigationBarPlan); nothing where it
   * leaves the bar alone — unless a screen's own appearance asks (`screenAsks`, AstryxStackScreen `appearance`): its
   * glyphs (and the gesture handle, which reads the same flag) are set even where the rule leaves the scrim alone,
   * measured on API 36 with gesture navigation, where the rule is null and the handle stayed dark on a dark screen.
   */
  fun applyNavigationBar(window: Window, light: Boolean, screenAsks: Boolean = false) {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    val plan = navigationBarPlan(Build.VERSION.SDK_INT, isEdgeToEdgeFeatureFlagOn, enforcesNavigationBarContrast(window), light)
    if (plan == null) {
      if (screenAsks && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) controller.isAppearanceLightNavigationBars = light
      return
    }
    @Suppress("DEPRECATION") plan.scrimColor?.let { window.navigationBarColor = it }
    controller.isAppearanceLightNavigationBars = plan.lightIcons
  }

  /** The theme's enforceNavigationBarContrast (default true), read as React Native reads it; only asked on API 29+. */
  internal fun enforcesNavigationBarContrast(window: Window): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return true
    val attributes = window.context.theme.obtainStyledAttributes(intArrayOf(android.R.attr.enforceNavigationBarContrast))
    return try {
      attributes.getBoolean(0, true)
    } finally {
      attributes.recycle()
    }
  }
}
