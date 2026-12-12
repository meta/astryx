// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The navigation hosts' `colorScheme` (`unspecified` | `light` | `dark`, the router's
// choice from the theme): the Material context their bars are built from. `unspecified` follows the system (DayNight
// resolves from the activity's configuration); `light`/`dark` override the night bits of that context only, so the
// bar's surfaces, text and icons take the scheme while the app around it keeps its own. Material views read their
// colours when they are created, so a scheme change or a live switch recolours the existing bars from a new context
// (the tab bar and the stack's app bars both recolour in place; neither is built again).
package org.astryx.platform.navigation

import android.content.Context
import android.content.res.Configuration
import android.view.ContextThemeWrapper

internal object NavigationTheme {
  /** The `uiMode` night bits a scheme forces, or null to follow the system. Pure. */
  fun nightBits(scheme: String?): Int? =
      when (scheme) {
        "light" -> Configuration.UI_MODE_NIGHT_NO
        "dark" -> Configuration.UI_MODE_NIGHT_YES
        else -> null
      }

  /** The normalised scheme a prop value names (`unspecified` for anything else). Pure. */
  fun schemeOf(value: String?): String = if (value == "light" || value == "dark") value else "unspecified"

  /**
   * Whether bars built in the system's [builtNight] bits must be built again at [night]: the system mode changed (a live
   * switch, AstryxNightMode) and the bars follow it (an `unspecified` [scheme]; a forced scheme already draws its own mode).
   * Pure.
   */
  fun rebuildsForNight(builtNight: Int, night: Int, scheme: String): Boolean = night != builtNight && schemeOf(scheme) == "unspecified"

  /** Whether [context]'s resources are in night mode (a forced scheme's context included). */
  fun isNight(context: Context): Boolean = (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

  /** A Material 3 context over [base] in [scheme]. Keeps [base] as its base context (React's context stays reachable). */
  fun materialContext(base: Context, scheme: String?): Context {
    val themed = ContextThemeWrapper(base, com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    val night = nightBits(scheme) ?: return themed
    // Only uiMode is defined in the override: every other field stays the base context's.
    val override = Configuration().apply { uiMode = (base.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or night }
    themed.applyOverrideConfiguration(override)
    return themed
  }
}

/**
 * When a host's bars take new colours (the stack host's app bars, recoloured in place): the scheme prop changed, or, while
 * the scheme follows the system, the system's night bits differ from the ones the bars were last coloured in. The bits are
 * read when the bars are coloured, and the scheme prop and an AppCompat switch (AstryxAppearance.setOverride, applied on
 * the main thread after JavaScript's call) can arrive in either order: a switch that lands after the prop still recolours
 * bars that follow the system, so they end in the mode the resources are in, never the old one. Pure.
 */
internal class BarModeTracker(scheme: String, night: Int) {
  var scheme: String = NavigationTheme.schemeOf(scheme)
    private set
  /** The system night bits the bars were last coloured in. */
  var colouredNight: Int = night
    private set

  /** A new scheme prop with the system's bits now [night]: true when the bars take new colours. */
  fun schemeChanged(next: String, night: Int): Boolean {
    val normalised = NavigationTheme.schemeOf(next)
    if (normalised == scheme) return false
    scheme = normalised
    colouredNight = night
    return true
  }

  /** The system's night bits are now [night] (a live switch, or a re-check on attach): true when the bars take new colours. */
  fun nightChanged(night: Int): Boolean {
    val recolor = NavigationTheme.rebuildsForNight(colouredNight, night, scheme)
    colouredNight = night
    return recolor
  }
}
