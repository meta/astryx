// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The status bar of a window that is not the activity's: React Native's Modal on Android
// is its own Dialog window (a drawn full-screen modal route, ModalWindow), and while it is up that focused window owns
// the bar's look. React Native copies the activity window's light-status-bar flag and bar visibility into the dialog
// once, when it creates it (ReactModalHostView.updateSystemAppearance, RN 0.88), and nothing after that reaches it:
// StatusBarOwner
// (the stack hosts) and React Native's StatusBar module write only the activity window, under the dialog
// (a story's `statusBarStyle: 'light'` showed dark glyphs).
//
// Per dialog window (keyed by its decor view, weakly), the look is, from the bottom up:
// - the activity window's current look (what React Native copied; also what comes back when nothing asks any more),
// - the route's own ask (`base`: AstryxWindowStatusBarView, which the drawn modal renders with the route's
//   `statusBarStyle` / `statusBarHidden`),
// - the newest ask of a stack host inside that window (its top screen's, as StatusBarOwner keeps for the activity).
// `auto` (style) and `auto` (visibility) take the look below. Only the dialog window's own insets controller is written:
// the activity window is never touched, so dismissing the dialog shows the activity's look as it was. The navigation
// bar is left alone here (AstryxModalWindowBars re-applies React Native's rule for the dialog's after a live switch;
// AstryxStatusBarAppearance the activity's). A live light/dark switch re-resolves every showing dialog window (follow).
// Main thread only. Process-wide state: the table below (weak keys).
package org.astryx.platform.appearance

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.view.View
import android.view.Window
import androidx.activity.ComponentDialog
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.lang.ref.WeakReference
import java.util.WeakHashMap

/** One ask on a window's status bar: `style` light | dark | auto, `visibility` hidden | shown | auto. */
internal data class WindowBarRequest(val style: String, val visibility: String)

/** A window's status bar look: dark glyphs (`lightIcons`, the platform's "light status bar") and whether it is hidden. */
internal data class WindowBarLook(val lightIcons: Boolean, val hidden: Boolean)

/** The rules, pure (JVM-tested). */
internal object WindowBarRules {
  /** `light` = light content (light glyphs), `dark` = dark glyphs, anything else = [below]. */
  fun lightIconsFor(style: String, below: Boolean): Boolean =
      when (style) {
        "light" -> false
        "dark" -> true
        else -> below
      }

  fun hiddenFor(visibility: String, below: Boolean): Boolean =
      when (visibility) {
        "hidden" -> true
        "shown" -> false
        else -> below
      }

  /**
   * The glyph style a dialog window mirrors from its activity: the app's mode (the activity's resources, as the next
   * view built reads it) while the app owns the activity's bar, the activity window's own style while a navigation host
   * holds it (its request: an explicit style as asked, `auto` the mode; unknown → the activity window's style as written
   * there; AstryxModalWindowBars also follows every such write). While the app owns the bar
   * the mode is read rather than the activity window's controller, so the order of the configuration-change callbacks
   * does not matter. Pure.
   */
  fun mirrorLightIcons(heldByHost: Boolean, activityLightIcons: Boolean, uiMode: Int, hostStyle: String? = null): Boolean =
      when {
        !heldByHost -> AstryxStatusBarAppearance.lightBarFor(uiMode)
        hostStyle == "light" -> false
        hostStyle == "dark" -> true
        hostStyle == "auto" -> AstryxStatusBarAppearance.lightBarFor(uiMode)
        else -> activityLightIcons
      }

  /** A stack host's ask (its top screen's `statusBarStyle` and `statusBarHidden`), as StatusBarOwner reads it. */
  fun hostRequest(style: String, hide: Boolean): WindowBarRequest? =
      if (style == "auto" && !hide) null else WindowBarRequest(style, if (hide) "hidden" else "shown")

  /** Whether a write of [look] calls hide or show: always for the first write, then only when it differs from [last]. */
  fun writesVisibility(last: WindowBarLook?, look: WindowBarLook): Boolean = last == null || last.hidden != look.hidden

  /** The look of a window: [mirror] (the activity's), then the route's [base], then the newest of [hosts]. */
  fun resolve(hosts: List<WindowBarRequest>, base: WindowBarRequest?, mirror: WindowBarLook): WindowBarLook {
    var look = mirror
    for (request in listOfNotNull(base, hosts.lastOrNull())) {
      look = WindowBarLook(lightIconsFor(request.style, look.lightIcons), hiddenFor(request.visibility, look.hidden))
    }
    return look
  }
}

/** The asks per window: the route's base and the hosts' (newest last; a host asks on one window at a time). Pure. */
internal class WindowBarTable<W : Any> {
  private class Entry {
    var base: WindowBarRequest? = null
    val hosts = ArrayList<Pair<WeakReference<Any>, WindowBarRequest>>()
  }

  private val entries = WeakHashMap<W, Entry>()

  fun setBase(window: W, request: WindowBarRequest?) {
    if (request == null) entries[window]?.base = null else entries.getOrPut(window) { Entry() }.base = request
    dropIfEmpty(window)
  }

  /** [host] asks [request] on [window] (dropping its ask on any other window). Returns the windows whose asks changed. */
  fun request(window: W, host: Any, request: WindowBarRequest): Set<W> {
    val changed = release(host).toMutableSet()
    entries.getOrPut(window) { Entry() }.hosts.add(WeakReference(host) to request)
    changed.add(window)
    return changed
  }

  /** [host] no longer asks anywhere. Returns the windows it asked on. */
  fun release(host: Any): Set<W> {
    val changed = HashSet<W>()
    for ((window, entry) in entries.entries.toList()) {
      if (entry.hosts.removeAll { (ref, _) -> ref.get().let { it == null || it === host } }) changed.add(window)
    }
    changed.forEach { dropIfEmpty(it) }
    return changed
  }

  fun base(window: W): WindowBarRequest? = entries[window]?.base

  fun hosts(window: W): List<WindowBarRequest> {
    val entry = entries[window] ?: return emptyList()
    entry.hosts.removeAll { (ref, _) -> ref.get() == null }
    return entry.hosts.map { it.second }
  }

  fun isEmpty(window: W): Boolean = base(window) == null && hosts(window).isEmpty()

  private fun dropIfEmpty(window: W) {
    if (isEmpty(window)) entries.remove(window)
  }
}

internal object AstryxWindowStatusBars {
  /** Keyed by the dialog window's decor view. */
  private val table = WindowBarTable<View>()
  private val windows = WeakHashMap<View, WeakReference<Window>>()
  /** The look last written on each window (present while an ask holds it; restored to the activity's when none is left). */
  private val applied = WeakHashMap<View, WindowBarLook>()

  /**
   * The Dialog window [view] is drawn in (a React Native Modal's: a ComponentDialog sets itself as its decor view's
   * back dispatcher owner), or null when [view] is in the activity's own window or not attached.
   */
  fun dialogWindowOf(view: View): Window? {
    if (!view.isAttachedToWindow) return null
    val dialog = view.findViewTreeOnBackPressedDispatcherOwner() as? ComponentDialog ?: return null
    return dialog.window?.takeIf { it.decorView === view.rootView }
  }

  /** The route's own ask on [window] (null: none). */
  fun setBase(window: Window, request: WindowBarRequest?) {
    windows[window.decorView] = WeakReference(window)
    table.setBase(window.decorView, request)
    settle(window.decorView)
  }

  /** Drops the route's ask on the window whose decor view is [decor] (the view left it). */
  fun clearBase(decor: View) {
    table.setBase(decor, null)
    settle(decor)
  }

  /** A stack host inside [window] asks its top screen's style and visibility (`auto` and shown: no ask). */
  fun request(window: Window, host: Any, style: String, hide: Boolean) {
    val request = WindowBarRules.hostRequest(style, hide)
    if (request == null) {
      release(host)
      return
    }
    windows[window.decorView] = WeakReference(window)
    table.request(window.decorView, host, request).forEach { settle(it) }
  }

  fun release(host: Any) {
    table.release(host).forEach { settle(it) }
  }

  /**
   * [window] (a Dialog window React Native showed) follows the activity's look now: at its creation and after a live
   * light/dark switch (AstryxModalWindowBars). With asks on it, they resolve over the activity's new look; with none, the
   * glyphs take the activity's, as React Native copied them at creation (its visibility is left as it is).
   */
  fun follow(window: Window) {
    val decor = window.decorView
    if (!table.isEmpty(decor)) {
      windows[decor] = WeakReference(window)
      settle(decor)
      return
    }
    val look = activityLook(decor) ?: return
    // Written every time (idempotent), never skipped on a read-back of the dialog's own controller.
    WindowCompat.getInsetsController(window, decor).isAppearanceLightStatusBars = look.lightIcons
  }

  private fun settle(decor: View) {
    val window = windows[decor]?.get() ?: return
    val activityLook = activityLook(decor)
    if (table.isEmpty(decor)) {
      // Nothing asks any more: back to what React Native copied (the activity's look now), if an ask changed it.
      val last = applied.remove(decor)
      if (last != null && activityLook != null) write(window, activityLook, last)
      windows.remove(decor)
      return
    }
    val look = WindowBarRules.resolve(table.hosts(decor), table.base(decor), activityLook ?: currentLook(window))
    write(window, look, applied[decor])
    applied[decor] = look
  }

  /** The activity window's look (React Native's copy source), or null without an activity. */
  private fun activityLook(decor: View): WindowBarLook? {
    // The dialog's context wraps the activity it was created on (React Native creates it on the current activity).
    var context: Context? = decor.context
    while (context != null && context !is Activity) context = (context as? ContextWrapper)?.baseContext
    val activity = context as? Activity ?: return null
    val activityWindow = activity.window ?: return null
    if (activityWindow.decorView === decor) return null
    val read = currentLook(activityWindow)
    val look = read.copy(lightIcons = WindowBarRules.mirrorLightIcons(AstryxStatusBarAppearance.heldByHost, read.lightIcons, activity.resources.configuration.uiMode, AstryxStatusBarAppearance.hostStyle))
    // A navigation host holding the activity's bar (StatusBarOwner) knows its visibility as written; root insets lag a
    // hide or show until the next insets dispatch.
    return AstryxStatusBarAppearance.hostHidden?.let { look.copy(hidden = it) } ?: look
  }

  /** A window's look as it reads now (the visibility from its root insets: settled windows only, never one just written). */
  private fun currentLook(window: Window): WindowBarLook {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    val insets = ViewCompat.getRootWindowInsets(window.decorView)
    return WindowBarLook(controller.isAppearanceLightStatusBars, insets != null && !insets.isVisible(WindowInsetsCompat.Type.statusBars()))
  }

  /**
   * Writes [look] on [window]. The visibility is compared with what this coordinator last wrote there ([last]), never
   * read back from the root insets, which report a hide or show only after the next insets dispatch (and unreliably for
   * a dialog window below API 30): with nothing written yet, hide or show is called either way (both are no-ops on a
   * bar already so).
   */
  private fun write(window: Window, look: WindowBarLook, last: WindowBarLook?) {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    if (controller.isAppearanceLightStatusBars != look.lightIcons) controller.isAppearanceLightStatusBars = look.lightIcons
    if (WindowBarRules.writesVisibility(last, look)) {
      if (look.hidden) controller.hide(WindowInsetsCompat.Type.statusBars()) else controller.show(WindowInsetsCompat.Type.statusBars())
    }
  }
}
