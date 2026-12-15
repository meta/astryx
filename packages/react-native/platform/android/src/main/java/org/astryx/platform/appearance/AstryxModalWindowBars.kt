// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The system bars of the windows React Native opens beside the activity's: every Modal
// on Android
// (the drawn sheets, router form sheets and full-screen modal routes, Dialog, Lightbox) is its own Dialog window, with
// its own decor and its own insets controller. React Native sets that window's bars once, when it shows it
// (ReactModalHostView, RN 0.88: updateProperties → enableEdgeToEdge, the navigation bar glyphs from the mode then;
// updateSystemAppearance, the status bar glyphs copied from the activity window then). A live light/dark switch while it
// is up (the activity handles `uiMode` itself, so nothing is recreated) re-themed only the activity window
// (AstryxStatusBarAppearance.follow): the Dialog window on top kept the old glyphs
// (switched to dark with a sheet open, the status glyphs stayed dark
// on the dark scrim and the 3-button band stayed light).
//
// React Native announces each such window (ReactContext.onExtraWindowCreate / onExtraWindowDestroy, the hook its own
// StatusBar module uses). This listener keeps the showing ones (weakly) and makes each follow the app's mode:
// - when it is shown (after React Native's own setup: what the window was created with is replaced by the mode now);
// - at every configuration change its activity handles (AstryxShellHooks, right after the activity window follows, and
//   once more on the next main-loop turn, as AstryxNightMode checks: a host's own listeners can run before AppCompat
//   applied its night mode);
// - whenever a navigation host writes the activity's status bar (StatusBarOwner), which while it holds the bar happens
//   after the configuration change, when its bars rebuild for the new mode.
// What it writes:
// - status bar glyphs: the app's mode (or a navigation host's explicit style on the activity), as React Native copies
//   the activity's look, under the window's own asks
//   (AstryxWindowStatusBars: a route's `statusBarStyle`, a stack host inside it), which win as usual; visibility is
//   left to those asks and React Native's copy;
// - navigation bar: React Native's own edge-to-edge rule for the mode (AstryxStatusBarAppearance.navigationBarPlan), on
//   windows React Native made edge-to-edge (`navigationBarTranslucent`, which every Astryx window sets); a window that
//   kept its theme's opaque bar is left alone, as React Native leaves it.
// It is registered on every React context of the app's host (the shell hooks, at each activity's creation, through the
// host's context-initialized event, so a reload's new context is covered) and on any context that loads AstryxAppearance
// (a namespaced runtime's own host). Main thread only.
package org.astryx.platform.appearance

import android.app.Activity
import android.app.Application
import android.content.Context
import android.content.ContextWrapper
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Window
import androidx.core.view.WindowCompat
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.interfaces.ExtraWindowEventListener
import java.util.Collections
import java.util.WeakHashMap

/** The rules, pure (JVM-tested). */
internal object ModalWindowBarRules {
  /**
   * Whether React Native made the Dialog window edge-to-edge (its `navigationBarTranslucent`): from API 35 every window
   * draws edge-to-edge; on API 29–34 React Native's enableEdgeToEdge left the navigation bar colour transparent; below
   * 29 it left one of its two scrims. A window that kept another colour kept its theme's bar.
   */
  fun edgeToEdge(sdkInt: Int, navigationBarColor: Int): Boolean =
      when {
        sdkInt >= Build.VERSION_CODES.VANILLA_ICE_CREAM -> true
        sdkInt >= Build.VERSION_CODES.Q -> navigationBarColor == TRANSPARENT
        else -> navigationBarColor == AstryxStatusBarAppearance.LIGHT_NAVIGATION_SCRIM || navigationBarColor == AstryxStatusBarAppearance.DARK_NAVIGATION_SCRIM
      }

  private const val TRANSPARENT = 0
}

/** The showing windows, each with the activity it belongs to (weakly). Pure (JVM-tested with any key types). */
internal class OwnedWindows<W : Any, A : Any> {
  private val windows = WeakHashMap<W, java.lang.ref.WeakReference<A>?>()

  fun add(window: W, owner: A?) {
    windows[window] = owner?.let { java.lang.ref.WeakReference(it) }
  }

  fun remove(window: W) {
    windows.remove(window)
  }

  /** The showing windows of [owner]. */
  fun of(owner: A): List<W> = windows.entries.filter { it.value?.get() === owner }.map { it.key }

  fun all(): List<W> = windows.keys.toList()
}

internal object AstryxModalWindowBars : ExtraWindowEventListener {
  private val windows = OwnedWindows<Window, Activity>()
  private val contexts = Collections.newSetFromMap(WeakHashMap<ReactContext, Boolean>())
  private val hosts = Collections.newSetFromMap(WeakHashMap<ReactHost, Boolean>())

  /** Listens on [context]'s windows (idempotent). Main thread. */
  fun watch(context: ReactContext) {
    if (contexts.add(context)) context.addExtraWindowEventListener(this)
  }

  /** Listens on every context of [application]'s React host, the current one and each one after a reload. Main thread. */
  fun watch(application: Application?) {
    val host = runCatching { (application as? ReactApplication)?.reactHost }.getOrNull() ?: return
    if (!hosts.add(host)) return
    host.currentReactContext?.let { watch(it) }
    host.addReactInstanceEventListener(
        object : ReactInstanceEventListener {
          override fun onReactContextInitialized(context: ReactContext) {
            UiThreadUtil.runOnUiThread { watch(context) }
          }
        })
  }

  override fun onExtraWindowCreate(window: Window) {
    windows.add(window, activityOf(window.context))
    follow(window)
    // A stack screen's own appearance on the activity's bars (AstryxStatusBarAppearance.hostNavigationLight): the new
    // window takes it on its first frame, once its decor exists (it has none yet at creation; measured on API 36: a sheet
    // opened from a dark screen kept a dark handle for 7 frames, until the next follow).
    if (AstryxStatusBarAppearance.hostNavigationLight != null && window.peekDecorView() == null) window.decorView.post { follow(window) }
  }

  override fun onExtraWindowDestroy(window: Window) {
    windows.remove(window)
  }

  /** A configuration change [activity] handled: its showing windows follow now and once more on the next turn. */
  fun configurationChanged(activity: Activity) {
    followAll(activity)
    Handler(Looper.getMainLooper()).post { if (!activity.isDestroyed) followAll(activity) }
  }

  /**
   * The activity window's status bar was written by a navigation host (StatusBarOwner): its showing Dialog windows follow.
   * While a host holds the activity's bar the activity's own follow leaves it alone, and the hosts re-apply their style
   * only after the configuration change (their bars rebuild for the new mode), so the dialogs must follow that write too
   * (diagnosed: held by a host, the dialogs copied the activity's style before the host updated it).
   */
  fun activityBarWritten(window: Window) {
    val activity = activityOf(window.context) ?: return
    if (activity.window !== window) return
    followAll(activity)
  }

  private fun followAll(activity: Activity) {
    for (window in windows.of(activity)) follow(window)
  }

  /** Makes [window] show the bars of the mode its activity is in now. */
  private fun follow(window: Window) {
    val decor = window.peekDecorView() ?: return
    val resources = (activityOf(window.context) ?: window.context).resources
    // Status bar: the activity's look under the window's own asks (AstryxWindowStatusBars resolves and writes them).
    AstryxWindowStatusBars.follow(window)
    @Suppress("DEPRECATION") val navigationBarColor = window.navigationBarColor
    // A stack screen's own appearance on the activity's bars wins over the app's mode (AstryxStackScreen `appearance`).
    val screenLight = AstryxStatusBarAppearance.hostNavigationLight
    val controller = WindowCompat.getInsetsController(window, decor)
    val plan =
        AstryxStatusBarAppearance.navigationBarPlan(
            Build.VERSION.SDK_INT,
            ModalWindowBarRules.edgeToEdge(Build.VERSION.SDK_INT, navigationBarColor),
            AstryxStatusBarAppearance.enforcesNavigationBarContrast(window),
            screenLight ?: AstryxStatusBarAppearance.lightBarFor(resources.configuration.uiMode))
    if (plan == null) {
      if (screenLight != null && controller.isAppearanceLightNavigationBars != screenLight) controller.isAppearanceLightNavigationBars = screenLight
      return
    }
    @Suppress("DEPRECATION") plan.scrimColor?.let { if (window.navigationBarColor != it) window.navigationBarColor = it }
    if (controller.isAppearanceLightNavigationBars != plan.lightIcons) controller.isAppearanceLightNavigationBars = plan.lightIcons
  }

  private fun activityOf(context: Context?): Activity? {
    var current = context
    while (current != null && current !is Activity) current = (current as? ContextWrapper)?.baseContext
    return current as? Activity
  }
}
