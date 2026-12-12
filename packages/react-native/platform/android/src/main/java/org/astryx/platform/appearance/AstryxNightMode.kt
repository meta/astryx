// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A live light/dark switch while the activity stays (it handles `uiMode` itself,
// configChanges), told to the native views whose colours were resolved once, when they were created.
//
// Both hosts' activities handle `uiMode`, so neither a system dark-mode toggle nor AstryxAppearance.setOverride (AppCompat's
// default night mode, applied in place) recreates anything: React Native tells JavaScript, the bars' glyphs follow
// (AstryxStatusBarAppearance), and every resource read from then on is in the new mode. What was read before keeps the old
// mode: the window background the theme gave when the decor was installed, and Material views (the stack's app bars, the
// tab bar), which take their colours when they are built. An AppCompat switch also reaches only the activity's
// onConfigurationChanged (AppCompatDelegate calls it directly): the view tree hears nothing.
//
// So AstryxShellHooks (both hosts: the generated shell's activity, the app-lifecycle host's configuration listener) calls
// [configurationChanged] at every configuration change the activity handles; when the activity's night bits differ from
// the last ones seen, it
// - sets the window background again from the theme, where it is still the theme's colour (an app that set its own
//   background, or a theme whose background is not a plain colour, keeps it): the page behind views that draw none;
// - tells the registered listeners (the navigation hosts), which rebuild their bars when they follow the system.
// It reads the night bits from the activity's resources (what the next view built reads), not from the configuration
// passed in, and checks once more on the next main-loop turn: in an app's own activity ComponentActivity's listeners can run before
// AppCompatDelegate has applied its own night mode to the resources. Main thread; idempotent (a second check finds
// nothing changed).
package org.astryx.platform.appearance

import android.app.Activity
import android.content.res.Configuration
import android.graphics.drawable.ColorDrawable
import android.os.Handler
import android.os.Looper
import java.util.WeakHashMap

internal object AstryxNightMode {
  /** A view whose colours follow the system mode: re-checks its own context's night bits (it may belong to another activity). */
  fun interface Listener {
    fun nightModeChanged()
  }

  private val listeners = LinkedHashSet<Listener>()
  /** Each activity's night bits as last seen, and its theme's window background colour in that mode (null: not a colour). */
  private val seen = WeakHashMap<Activity, Seen>()

  private data class Seen(val night: Int, val themeBackground: Int?)

  /** The night bits of a `uiMode`. Pure. */
  fun nightOf(uiMode: Int): Int = uiMode and Configuration.UI_MODE_NIGHT_MASK

  /** Whether a view built in [builtNight] must be built again for [night]: a change, once something was built. Pure. */
  fun changed(builtNight: Int?, night: Int): Boolean = builtNight != null && builtNight != night

  /**
   * The window background to set after a switch: the theme's new colour when the window still shows the theme's colour
   * from before ([current] = [previousTheme]); null to leave the window alone (the app set its own, the theme's background
   * is not a plain colour, or nothing changed). Pure.
   */
  fun windowBackgroundAfterSwitch(current: Int?, previousTheme: Int?, nextTheme: Int?): Int? {
    if (current == null || previousTheme == null || nextTheme == null) return null
    if (current != previousTheme || nextTheme == previousTheme) return null
    return nextTheme
  }

  /** Registers [listener] (a navigation host, while attached). Main thread. */
  fun add(listener: Listener) {
    listeners.add(listener)
  }

  fun remove(listener: Listener) {
    listeners.remove(listener)
  }

  /** The activity's first configuration (its night bits and the theme's window background then). Main thread. */
  fun activityCreated(activity: Activity) {
    if (seen[activity] == null) seen[activity] = Seen(nightOf(activity.resources.configuration.uiMode), themeWindowBackground(activity))
  }

  /** A configuration change the activity handled itself: checks now and once more on the next main-loop turn. Main thread. */
  fun configurationChanged(activity: Activity) {
    check(activity)
    Handler(Looper.getMainLooper()).post { if (!activity.isDestroyed) check(activity) }
  }

  /** Tells every listener to re-check (tests, and a host that missed changes while detached calls its own re-check). */
  internal fun dispatch() {
    for (listener in listeners.toList()) listener.nightModeChanged()
  }

  private fun check(activity: Activity) {
    val night = nightOf(activity.resources.configuration.uiMode)
    val before = seen[activity]
    if (before == null) {
      seen[activity] = Seen(night, themeWindowBackground(activity))
      return
    }
    if (!changed(before.night, night)) return
    val nextTheme = themeWindowBackground(activity)
    seen[activity] = Seen(night, nextTheme)
    applyWindowBackground(activity, before.themeBackground, nextTheme)
    dispatch()
  }

  private fun applyWindowBackground(activity: Activity, previousTheme: Int?, nextTheme: Int?) {
    val window = activity.window ?: return
    val decor = window.peekDecorView() ?: return
    val current = (decor.background as? ColorDrawable)?.color
    val next = windowBackgroundAfterSwitch(current, previousTheme, nextTheme) ?: return
    window.setBackgroundDrawable(ColorDrawable(next))
  }

  /** The activity theme's `android:windowBackground` colour in the current mode, or null when it is not a plain colour. */
  private fun themeWindowBackground(activity: Activity): Int? {
    val attributes = runCatching { activity.theme.obtainStyledAttributes(intArrayOf(android.R.attr.windowBackground)) }.getOrNull() ?: return null
    return try {
      (runCatching { attributes.getDrawable(0) }.getOrNull() as? ColorDrawable)?.color
    } finally {
      attributes.recycle()
    }
  }
}
