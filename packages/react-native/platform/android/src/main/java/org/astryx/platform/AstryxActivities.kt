// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app's live activities, tracked from process start (AstryxPlatformInitializer, a
// content provider in core's manifest): a namespaced runtime has no current activity, so a view finds the window
// it is shown in (the web view's preventsCapture) and a system dialog finds the activity in front (useSystemIdentity's
// picker) here, and the safe-area module's live window metrics follow the activity in front
// (safeArea/SafeAreaSnapshot.kt), and every activity's window keeps keyboard focus in sight
// (focus/AstryxFocusReveal.kt). Platform-internal (public for the capability source sets).
package org.astryx.platform


/**
 * The app's live activities (weakly held), so a view can find the window it is shown in: a namespaced runtime
 * has no current activity, and its views' contexts are the application's.
 */
internal object AstryxActivities {
  private val activities = java.util.Collections.newSetFromMap(java.util.WeakHashMap<android.app.Activity, Boolean>())
  @Volatile private var resumed: java.lang.ref.WeakReference<android.app.Activity>? = null
  @Volatile private var tracking = false
  private val resumeListeners = java.util.concurrent.CopyOnWriteArrayList<(android.app.Activity) -> Unit>()

  /** Runs `listener` on the main thread each time an activity resumes (after `front()` points at it); never removed (process-wide objects only). */
  fun onResumed(listener: (android.app.Activity) -> Unit) {
    resumeListeners.addIfAbsent(listener)
  }

  fun track(context: android.content.Context) {
    if (tracking) return
    val app = context.applicationContext as? android.app.Application ?: return
    tracking = true
    app.registerActivityLifecycleCallbacks(
        object : android.app.Application.ActivityLifecycleCallbacks {
          override fun onActivityCreated(activity: android.app.Activity, state: android.os.Bundle?) {
            activities.add(activity)
            // Keyboard focus stays in sight in the activity's window (focus/AstryxFocusReveal.kt).
            org.astryx.platform.focus.AstryxFocusReveal.install(activity)
          }
          override fun onActivityDestroyed(activity: android.app.Activity) {
            activities.remove(activity)
            org.astryx.platform.safeArea.SafeAreaSnapshot.forget(activity)
            if (resumed?.get() === activity) resumed = null
          }
          override fun onActivityStarted(activity: android.app.Activity) {
            // An activity whose onCreate made no window content yet gets the focus watch once it has (idempotent).
            org.astryx.platform.focus.AstryxFocusReveal.install(activity)
          }
          override fun onActivityResumed(activity: android.app.Activity) {
            resumed = java.lang.ref.WeakReference(activity)
            // The safe-area module's live window metrics follow the activity in front.
            org.astryx.platform.safeArea.SafeAreaSnapshot.watch(activity)
            // Process-wide state that follows the activity in front (the screen-capture holds re-apply their flag).
            resumeListeners.forEach { it(activity) }
          }
          override fun onActivityPaused(activity: android.app.Activity) {
            if (resumed?.get() === activity) resumed = null
          }
          override fun onActivityStopped(activity: android.app.Activity) {}
          override fun onActivitySaveInstanceState(activity: android.app.Activity, state: android.os.Bundle) {}
        })
  }

  /**
   * The activity in front (resumed now), or null — the app is in the background or between activities: where a system
   * dialog such as a picker may go (none from the background: the caller answers no-activity).
   */
  fun front(): android.app.Activity? = resumed?.get()?.takeUnless { it.isFinishing || it.isDestroyed }

  /** The activity whose window shows `view` (its root view is that window's decor view), or null. */
  fun of(view: android.view.View): android.app.Activity? {
    val root = view.rootView
    return activities.firstOrNull { runCatching { it.window?.decorView === root }.getOrDefault(false) }
  }
}
