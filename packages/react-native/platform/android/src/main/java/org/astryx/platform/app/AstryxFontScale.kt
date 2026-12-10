// Copyright (c) Meta Platforms, Inc. and affiliates.

// A font-size change handled in place (`fontScale` in the activity's configChanges; the config plugin writes it for
// `android.fontScaleInPlace`), finished — as a process-start hook (install hooks; AstryxPlatformInitializer step
// FONT_SCALE, on when linked, the app's meta-data `org.astryx.platform.fontScale` = `disabled` opts out), so
// no app file carries it (docs/architecture/app-shell.md §2.4; this was the apps' FontScaleRefresh.kt).
//
// React Native 0.88 handles part of the change: ReactHost.onConfigurationChanged re-reads the display metrics and asks
// each surface to lay out again with the new font scale, and Fabric dirties every text node. Three things stay behind:
// - JavaScript is not told. DeviceInfoModule reports a font-scale change only from onHostResume (its cached font scale
//   is refreshed nowhere else), so `Dimensions` / `useWindowDimensions().fontScale` — which the library's scaled metrics
//   (control heights, icon sizes, the doc stage) read — keep the old value until the app is paused and resumed.
// - The relayout is not shown: the new layout reaches the screen with the next commit (the next touch that changes
//   anything). The re-render that `Dimensions` triggers is that commit.
// - react-native-screens' tab bar labels are sized in pixels from sp when the tab bar's appearance is applied, so they
//   keep the old size. The tab bar (one view, in the window whether shown or not) is rescaled by the change in font
//   scale here; the next time react-native-screens applies its appearance it computes the size afresh at the new scale.
//   A bar whose owner rebuilds it at the new size (the platform's own tabs host tags its bar) is left alone.
//   The native stack header's title is left alone: react-native-screens applies a screen's header again when that
//   screen comes back (a header off screen at the change would be sized twice), so it follows the new font size when
//   its header is next configured (a new page), not in place.
//
// The hook is an application ComponentCallbacks: Android tells it about the change in the same main-thread pass as the
// activity; the work is posted, so it runs after the activity's own onConfigurationChanged (React Native's handling)
// whichever is delivered first. It applies only to the activity in front and only when that activity declares
// `fontScale` in its configChanges — one Android recreates starts at the new scale and needs nothing.
package org.astryx.platform.app

import android.app.Activity
import android.app.Application
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.bridge.LifecycleEventListener
import java.util.concurrent.ConcurrentHashMap
import org.astryx.platform.AstryxActivities

internal object AstryxFontScale {
  const val META = "org.astryx.platform.fontScale"
  private const val DEVICE_INFO = "DeviceInfo"
  // Matched by class name: Material reaches the app only through its libraries.
  private const val NAVIGATION_BAR = "com.google.android.material.navigation.NavigationBarView"
  /** A navigation bar tagged `true` with this key is rebuilt at the new font size by its owner: the hook leaves it. */
  @JvmField internal val SIZES_ITSELF_TAG: Int = org.astryx.platform.R.id.astryx_sizes_itself_with_font_scale
  @Volatile private var tracking = false
  @Volatile private var lastScale = 0f

  /** Installs the hook once per process (the initializer calls it; calling it again is a no-op). */
  fun track(context: Context) {
    if (tracking) return
    val app = context.applicationContext as? Application ?: return
    tracking = true
    lastScale = app.resources.configuration.fontScale
    app.registerComponentCallbacks(
        object : ComponentCallbacks2 {
          override fun onConfigurationChanged(newConfig: Configuration) {
            val previous = lastScale
            val scale = newConfig.fontScale
            lastScale = scale
            if (previous <= 0f || previous == scale) return
            Handler(Looper.getMainLooper()).post { refreshFront(previous, scale) }
          }

          override fun onLowMemory() {}

          override fun onTrimMemory(level: Int) {}
        })
  }

  // Whether each activity class handles font-scale changes itself: read from PackageManager once per class (the answer
  // is the manifest's, fixed for the process), not at every configuration change on the main thread.
  private val handlesByClass = ConcurrentHashMap<Class<*>, Boolean>()

  /** Whether `activity` handles font-scale changes itself (declares `fontScale` in configChanges). */
  @JvmStatic
  fun handlesFontScale(activity: Activity): Boolean =
      handlesByClass.getOrPut(activity.javaClass) {
        runCatching {
              val info =
                  if (Build.VERSION.SDK_INT >= 33) activity.packageManager.getActivityInfo(activity.componentName, PackageManager.ComponentInfoFlags.of(0))
                  else @Suppress("DEPRECATION") activity.packageManager.getActivityInfo(activity.componentName, 0)
              info.configChanges and ActivityInfo.CONFIG_FONT_SCALE != 0
            }
            .getOrDefault(false)
      }

  private fun refreshFront(previous: Float, scale: Float) {
    val activity = AstryxActivities.front() ?: return
    if (!handlesFontScale(activity)) return
    val host = (activity.application as? ReactApplication)?.reactHost
    apply(host, activity.window.decorView, previous, scale)
  }

  /** Finishes a font-scale change on `root`'s window: tells JavaScript, rescales the tab bar's labels. Main thread. */
  @JvmStatic
  fun apply(reactHost: ReactHost?, root: View, previousScale: Float, scale: Float) {
    if (previousScale <= 0f || previousScale == scale) return
    // DeviceInfoModule (internal to React Native, reached by its module name) compares the configuration's font scale
    // with its cached one in onHostResume and, when it differs, updates it and emits `didUpdateDimensions`: the only
    // path to that event for a font-scale change.
    (reactHost?.currentReactContext?.getNativeModule(DEVICE_INFO) as? LifecycleEventListener)?.onHostResume()
    rescaleTabBars(root, scale / previousScale)
  }

  private fun View.isA(className: String): Boolean {
    var type: Class<*>? = javaClass
    while (type != null) {
      if (type.name == className) return true
      type = type.superclass
    }
    return false
  }

  /**
   * Whether the hook rescales a navigation bar's labels, from the bar's [SIZES_ITSELF_TAG] tag: not when the bar's owner
   * rebuilds it at the new font size itself (the platform's tabs host: AstryxTabsHostView), which a second rescale would
   * multiply again (labels at scale² — the emulator, 1.0 → 2.0: four times the size).
   */
  @JvmStatic
  fun rescalesBar(sizesItselfTag: Any?): Boolean = sizesItselfTag != true

  private fun rescaleTabBars(view: View, ratio: Float) {
    if (view.isA(NAVIGATION_BAR)) {
      if (rescalesBar(view.getTag(SIZES_ITSELF_TAG))) rescaleTextViews(view, ratio)
      return
    }
    if (view is ViewGroup) for (index in 0 until view.childCount) rescaleTabBars(view.getChildAt(index), ratio)
  }

  private fun rescaleTextViews(view: View, ratio: Float) {
    if (view is TextView) view.setTextSize(TypedValue.COMPLEX_UNIT_PX, view.textSize * ratio)
    if (view is ViewGroup) for (index in 0 until view.childCount) rescaleTextViews(view.getChildAt(index), ratio)
  }
}
