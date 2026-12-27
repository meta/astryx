// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The per-window FLAG_SECURE hold counter: a web view's `preventsCapture`
// (AstryxWebViewManager) and a JavaScript hold (AstryxScreenCaptureModule) take holds on the window they protect; the
// flag is set with the first hold on a window and cleared with the last — unless the app had set it itself before the
// first hold, which the last release leaves alone. Main thread. Moved here from the web source set so core's module
// shares it.
package org.astryx.platform

/** Counts FLAG_SECURE holds per window: the flag is set with the first and cleared with the last. Main thread. */
internal object AstryxSecureWindow {
  /** One view's hold: the root view it was taken on, and the activity window when the root is that window's decor. */
  class Hold(val root: android.view.View, val window: android.view.Window?)

  private val counts = java.util.WeakHashMap<android.view.View, Int>()
  /** Roots whose window had FLAG_SECURE before the first hold (the app's own): the last release leaves it set. */
  private val alreadySecure = java.util.Collections.newSetFromMap(java.util.WeakHashMap<android.view.View, Boolean>())

  private fun isSecure(root: android.view.View, window: android.view.Window?): Boolean {
    val flags = window?.attributes?.flags ?: (root.layoutParams as? android.view.WindowManager.LayoutParams)?.flags ?: 0
    return flags and android.view.WindowManager.LayoutParams.FLAG_SECURE != 0
  }

  /** Whether the last release clears FLAG_SECURE: only when the holds set it (JVM-tested). */
  internal fun clearsOnLastRelease(wasSecureBeforeFirstHold: Boolean): Boolean = !wasSecureBeforeFirstHold

  /** A hold on the window showing `view`, or null (not attached, or a root that is no window's). */
  fun acquire(view: android.view.View): Hold? {
    if (!view.isAttachedToWindow) return null
    val root = view.rootView
    val window = org.astryx.platform.AstryxActivities.of(view)?.window?.takeIf { it.decorView === root }
    if (window == null && root.layoutParams !is android.view.WindowManager.LayoutParams) return null
    val n = (counts[root] ?: 0) + 1
    if (n == 1) {
      if (isSecure(root, window)) alreadySecure.add(root) else alreadySecure.remove(root)
      if (!alreadySecure.contains(root) && !apply(root, window, true)) {
        alreadySecure.remove(root)
        return null
      }
    }
    counts[root] = n
    return Hold(root, window)
  }

  /**
   * A hold on `activity`'s own window (its decor view as the root; the activity need not be attached yet — the flag goes
   * through Window.addFlags, which applies at attach), or null for a finishing or destroyed activity.
   */
  fun acquire(activity: android.app.Activity): Hold? {
    if (activity.isFinishing || activity.isDestroyed) return null
    val window = activity.window ?: return null
    val root = window.decorView
    val n = (counts[root] ?: 0) + 1
    if (n == 1) {
      if (isSecure(root, window)) alreadySecure.add(root) else alreadySecure.remove(root)
      if (!alreadySecure.contains(root) && !apply(root, window, true)) {
        alreadySecure.remove(root)
        return null
      }
    }
    counts[root] = n
    return Hold(root, window)
  }

  /** Whether `window` has FLAG_SECURE now (tests and the module's `applied`). */
  fun isSecure(window: android.view.Window): Boolean = window.attributes.flags and android.view.WindowManager.LayoutParams.FLAG_SECURE != 0

  /** Releases exactly `hold` (the same root and window it was taken on). */
  fun release(hold: Hold) {
    val n = (counts[hold.root] ?: return) - 1
    if (n <= 0) {
      counts.remove(hold.root)
      val wasSecure = alreadySecure.remove(hold.root)
      if (clearsOnLastRelease(wasSecure)) apply(hold.root, hold.window, false)
    } else {
      counts[hold.root] = n
    }
  }

  /** Whether `root` currently holds a capture block (tests and logs). */
  fun held(root: android.view.View): Boolean = (counts[root] ?: 0) > 0

  private fun apply(root: android.view.View, window: android.view.Window?, on: Boolean): Boolean {
    val flag = android.view.WindowManager.LayoutParams.FLAG_SECURE
    if (window != null) {
      if (on) window.addFlags(flag) else window.clearFlags(flag)
      return true
    }
    val params = root.layoutParams as? android.view.WindowManager.LayoutParams ?: return false
    params.flags = if (on) params.flags or flag else params.flags and flag.inv()
    if (!root.isAttachedToWindow) return !on
    val manager = root.context.getSystemService(android.content.Context.WINDOW_SERVICE) as? android.view.WindowManager ?: return false
    return runCatching { manager.updateViewLayout(root, params) }.isSuccess
  }
}
