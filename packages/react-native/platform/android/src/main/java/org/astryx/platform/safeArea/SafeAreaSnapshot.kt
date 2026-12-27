// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The live window metrics AstryxSafeAreaModule answers with: the resumed activity's
// window safe area (`systemBars | displayCutout`, the keyboard excluded) and size, in dp. Kept current on the UI thread
// — by a global-layout listener on the resumed activity's decor view (rotation, navigation-mode and inset changes all
// lay the window out again; AstryxActivities attaches it from process start) and by every AstryxSafeAreaProviderView
// when it measures — so a provider mounted after a rotation, in a dialog or in a namespaced runtime starts from today's
// numbers. Read from any thread without blocking.
package org.astryx.platform.safeArea

import android.app.Activity
import android.view.View
import android.view.ViewTreeObserver
import com.facebook.react.uimanager.DisplayMetricsHolder
import java.lang.ref.WeakReference

internal object SafeAreaSnapshot {
  /** `{insets, frame}` in dp, or null before any window was measured. */
  @Volatile var metrics: Map<String, Any>? = null
    private set

  // UI thread only: the raw numbers last recorded and a scratch array, so an unchanged layout allocates nothing.
  private val lastRaw = IntArray(6) { Int.MIN_VALUE }
  private val raw = IntArray(6)
  private var watched: WeakReference<View>? = null
  private var listener: ViewTreeObserver.OnGlobalLayoutListener? = null

  /** UI thread: follow `activity`'s window (the resumed one); the previous activity's listener is removed. */
  fun watch(activity: Activity) {
    val decor = runCatching { activity.window?.decorView }.getOrNull() ?: return
    if (watched?.get() === decor) return
    unwatch()
    // The listener holds the decor view weakly: a destroyed activity's window is never kept alive through it.
    val weakDecor = WeakReference(decor)
    val next = ViewTreeObserver.OnGlobalLayoutListener { weakDecor.get()?.let { record(it) } }
    decor.viewTreeObserver.addOnGlobalLayoutListener(next)
    watched = WeakReference(decor)
    listener = next
    record(decor)
  }

  /** UI thread: stop following `activity`'s window (it is being destroyed). */
  fun forget(activity: Activity) {
    val decor = runCatching { activity.window?.peekDecorView() }.getOrNull()
    if (decor != null && watched?.get() === decor) unwatch()
  }

  private fun unwatch() {
    val decor = watched?.get()
    val previous = listener
    if (decor != null && previous != null) runCatching { decor.viewTreeObserver.removeOnGlobalLayoutListener(previous) }
    watched = null
    listener = null
  }

  /** UI thread: record the window `view` is in (its root view's size and root insets). */
  fun record(view: View) {
    val root = view.rootView ?: return
    // The activity's window only: a provider in a dialog (its own window) does not redefine "the window".
    val decor = watched?.get()
    if (decor != null && root !== decor) return
    if (root.width == 0 || root.height == 0) return
    val insets = SafeAreaWindow.insets(root) ?: return
    raw[0] = root.width; raw[1] = root.height; raw[2] = insets.top.toInt(); raw[3] = insets.right.toInt(); raw[4] = insets.bottom.toInt(); raw[5] = insets.left.toInt()
    if (raw.contentEquals(lastRaw) && metrics != null) return
    raw.copyInto(lastRaw)
    // The dp conversion reads React Native's display metrics, which React Native fills when its first surface starts. In
    // an activity that loads React Native after its first layout this listener can run before that: fill
    // them the way React Native does (a no-op once filled), instead of failing on its "must be initialized" check.
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(root.context)
    val dp = insets.toDp()
    val frame = SafeAreaFrame(0f, 0f, root.width.toFloat(), root.height.toFloat()).toDp()
    metrics =
        mapOf(
            "insets" to mapOf("top" to dp.top.toDouble(), "right" to dp.right.toDouble(), "bottom" to dp.bottom.toDouble(), "left" to dp.left.toDouble()),
            "frame" to mapOf("x" to frame.x.toDouble(), "y" to frame.y.toDouble(), "width" to frame.width.toDouble(), "height" to frame.height.toDouble()),
        )
  }
}
