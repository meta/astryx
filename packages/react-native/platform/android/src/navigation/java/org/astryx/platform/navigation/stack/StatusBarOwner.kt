// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The stack screens' `statusBarStyle` / `statusBarHidden` on Android: one owner per
// PROCESS at a time (not per window: a second window hosting stacks would need this keyed by window) — of the shown
// stack hosts whose top screen asks for a non-default bar, the last to ask (StatusBarRequests keeps each one's last
// request, newest last). The app's own appearance and visibility are saved when the first host takes the bar; when the
// owner lets go (its top screen back to `auto`/shown, the host hidden or deleted) the next newest request is applied,
// and with none left the app's own are restored. A Preview project's runtime must not share this slot with the app's
// (it serves no navigation views yet; docs/navigation/android-status.md, open items). A host nobody can see
// (StatusBarVisibility: under a fully transparent view, as an unfocused drawn tab is) neither asks nor keeps the bar,
// and asks again once it shows.
package org.astryx.platform.navigation.stack

import android.view.Window
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.lang.ref.WeakReference
import org.astryx.platform.appearance.AstryxModalWindowBars
import org.astryx.platform.appearance.AstryxStatusBarAppearance

/**
 * A host's status bar request: `light`/`dark`/`auto` and whether to hide the bar; `navigationLight` (a top screen
 * with its own `appearance`): the navigation bar's glyphs in that appearance (null: the app's).
 */
internal data class StatusBarRequest(val style: String, val hide: Boolean, val navigationLight: Boolean? = null)

/** The shown hosts' last status bar requests, newest last (weakly held: a host that goes away without releasing drops out). Pure. */
internal class StatusBarRequests {
  private val entries = ArrayList<Pair<WeakReference<Any>, StatusBarRequest>>()

  /** [host] asks for [request]: it becomes the newest. */
  fun request(host: Any, request: StatusBarRequest) {
    remove(host)
    entries.add(WeakReference(host) to request)
  }

  /** [host] no longer asks (its screen wants the default, or it hid or went away). */
  fun remove(host: Any) {
    entries.removeAll { (ref, _) -> ref.get().let { it == null || it === host } }
  }

  /** The newest live request and its host, or null. */
  fun newest(): Pair<Any, StatusBarRequest>? {
    entries.removeAll { (ref, _) -> ref.get() == null }
    val (ref, request) = entries.lastOrNull() ?: return null
    return (ref.get() ?: return null) to request
  }

  fun isEmpty(): Boolean = newest() == null
}

/**
 * Whether a host's stack can be seen at all, for the status bar: a host under a fully transparent view (its own alpha or
 * an ancestor's at 0) draws nothing, so it must not steer the window's bars even though Android still counts it as shown
 * (`isShown` reads visibility only). The drawn tabs keep visited tabs laid out at opacity 0; without this rule a stack
 * in such a tab that settled last (an off-screen tab mounting after a cold link) took the bar from the focused tab's top
 * screen. [alphas]: the host's own alpha, then each ancestor's. Pure.
 */
internal object StatusBarVisibility {
  fun drawsNothing(alphas: Sequence<Float>): Boolean = alphas.any { it <= 0f }
}

/**
 * Follows one host's [StatusBarVisibility] from frame to frame (the host's pre-draw), so the host lets go of the bar
 * when it stops being seen and asks again when it is seen again (a drawn tab switch changes only opacity: no
 * visibility callback runs). Pure.
 */
internal class StatusBarVisibilityTracker {
  private var drawsNothing = false

  /** The value at attach: no change is reported for it (the host's own ask reads it). */
  fun reset(drawsNothing: Boolean) {
    this.drawsNothing = drawsNothing
  }

  /** The value on this frame; true when it differs from the last one (the host then releases or asks again). */
  fun changed(drawsNothing: Boolean): Boolean {
    if (drawsNothing == this.drawsNothing) return false
    this.drawsNothing = drawsNothing
    return true
  }
}

internal object StatusBarOwner {
  /** The shown hosts' last requests (a process-wide table). */
  private val requests = StatusBarRequests()
  /** Whether a host has taken the bar (the app's own appearance is saved and must come back when none is left). */
  private var taken = false
  private var savedLight: Boolean? = null
  /** Whether the app had the status bar hidden when the first host took it (restored at the end, like savedLight). */
  private var savedHidden = false
  private var hidden = false

  fun apply(window: Window, host: Any, style: String, hide: Boolean, navigationLight: Boolean? = null) {
    if (style == "auto" && !hide && navigationLight == null) {
      release(window, host)
      return
    }
    if (!taken) {
      val controller = WindowCompat.getInsetsController(window, window.decorView)
      savedLight = controller.isAppearanceLightStatusBars
      AstryxStatusBarAppearance.heldByHost = true
      val insets = ViewCompat.getRootWindowInsets(window.decorView)
      savedHidden = insets != null && !insets.isVisible(WindowInsetsCompat.Type.statusBars())
      hidden = savedHidden
      taken = true
    }
    requests.request(host, StatusBarRequest(style, hide, navigationLight))
    settle(window)
  }

  fun release(window: Window, host: Any) {
    requests.remove(host)
    settle(window)
  }

  /**
   * Shows the newest live request, or the app's own once none is left. Re-run at every request and release, so a host
   * collected without releasing (its weak entry dropped) loses the bar at the next one (until then its style stays).
   */
  private fun settle(window: Window) {
    val newest = requests.newest()
    if (newest != null) {
      show(window, newest.second)
      return
    }
    if (!taken) return
    taken = false
    AstryxStatusBarAppearance.heldByHost = false
    // None left: back to the app's own appearance (as it is now: the mode may have changed meanwhile) and visibility.
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    (AstryxStatusBarAppearance.appLight ?: savedLight)?.let { controller.isAppearanceLightStatusBars = it }
    AstryxModalWindowBars.activityBarWritten(window)
    if (hidden != savedHidden) {
      if (savedHidden) controller.hide(WindowInsetsCompat.Type.statusBars()) else controller.show(WindowInsetsCompat.Type.statusBars())
    }
    hidden = false
    savedHidden = false
    savedLight = null
    AstryxStatusBarAppearance.hostHidden = null
    AstryxStatusBarAppearance.hostStyle = null
    restoreNavigationBar(window)
  }

  /** The navigation bar back in the app's mode once no request asks for a screen's. */
  private fun restoreNavigationBar(window: Window) {
    if (AstryxStatusBarAppearance.hostNavigationLight == null) return
    AstryxStatusBarAppearance.hostNavigationLight = null
    // Back to the app's glyphs as React Native's edge-to-edge set them at launch (its mode), also where the rule leaves the
    // scrim alone (the screen's write must not outlive it).
    (AstryxStatusBarAppearance.appLight ?: savedLight)?.let { AstryxStatusBarAppearance.applyNavigationBar(window, it, screenAsks = true) }
  }

  private fun show(window: Window, request: StatusBarRequest) {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    // `light` = light content (light icons on a dark bar); `dark` = dark icons; `auto` = the app's.
    if (request.style == "auto") (AstryxStatusBarAppearance.appLight ?: savedLight)?.let { controller.isAppearanceLightStatusBars = it } else controller.isAppearanceLightStatusBars = request.style == "dark"
    val hide = request.hide
    if (hide != hidden) {
      hidden = hide
      if (hide) controller.hide(WindowInsetsCompat.Type.statusBars()) else controller.show(WindowInsetsCompat.Type.statusBars())
    }
    AstryxStatusBarAppearance.hostHidden = hidden
    AstryxStatusBarAppearance.hostStyle = request.style
    // A screen's own appearance takes the navigation bar's glyphs too; without one, the app's come back.
    if (request.navigationLight != null) {
      AstryxStatusBarAppearance.hostNavigationLight = request.navigationLight
      AstryxStatusBarAppearance.applyNavigationBar(window, request.navigationLight, screenAsks = true)
    } else {
      restoreNavigationBar(window)
    }
    // A Modal Dialog window on top mirrors this bar: it follows the new style (after a live light/dark switch the hosts
    // re-apply here, after the activity's configuration change has passed).
    AstryxModalWindowBars.activityBarWritten(window)
  }
}
