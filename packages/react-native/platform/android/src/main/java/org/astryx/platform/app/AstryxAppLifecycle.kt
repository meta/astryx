// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform's app-lifecycle entry on Android, for any app shell: the generated shell, a hand-made native project, or a
// project a framework generates. Core attaches it itself: its process-start initializer (AstryxPlatformInitializer, a
// manifest ContentProvider merged into every app that links the package) calls `attach` before Application.onCreate, and
// it registers one Application.ActivityLifecycleCallbacks that runs the app-shell hooks (AstryxAppLifecycleHost) for
// every React Native activity (a `ReactActivity`) the platform did not write. No MainActivity or MainApplication edit is
// needed; a project that removes core's initializer from its merged manifest calls `attach` from its
// Application.onCreate instead (idempotent). The generated shell's AstryxReactActivity / AstryxReactApplication run the
// same hooks from their own lifecycle methods and are skipped here, so nothing runs twice.
//
// The `<application>` meta-data `org.astryx.platform.appLifecycle` = `disabled` turns the callbacks off (the app then
// runs none of these hooks unless it uses the generated shell's classes).
//
// What runs, per activity and per process: AstryxAppLifecycleHost.kt's file comment.
package org.astryx.platform.app

import android.app.Activity
import android.app.Application
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.util.Log
import com.facebook.react.ReactActivity
import org.astryx.platform.AstryxPlatformInitializer

/** The app-lifecycle entry (see the file comment). Main thread. */
public object AstryxAppLifecycle {
  private const val TAG = "AstryxPlatform"

  /** The `<application>` meta-data that turns the callbacks off (`disabled`); absent means on. */
  public const val META_DATA: String = "org.astryx.platform.appLifecycle"

  @Volatile private var attachedTo: Application? = null

  /** Whether the callbacks are on for the app's meta-data value (null when absent). */
  @JvmStatic
  public fun attachesFor(metaData: String?): Boolean = metaData?.trim()?.lowercase() != "disabled"

  /**
   * Registers the app-lifecycle callbacks on [context]'s application, once per process (a second call does nothing).
   * Core's initializer calls it at process start; call it from Application.onCreate only when the app removed that
   * initializer. Returns whether the callbacks are registered.
   */
  @JvmStatic
  public fun attach(context: Context): Boolean {
    val application = context.applicationContext as? Application ?: return false
    if (attachedTo != null) return true
    if (!attachesFor(AstryxPlatformInitializer.appMetaData(application, META_DATA))) {
      Log.i(TAG, "app lifecycle: off (meta-data $META_DATA=disabled)")
      return false
    }
    attachedTo = application
    application.registerActivityLifecycleCallbacks(Callbacks)
    return true
  }

  /** Whether `attach` registered the callbacks in this process. */
  @JvmStatic
  public fun isAttached(): Boolean = attachedTo != null

  /** One host per React Native activity the platform did not write, from its creation to its destruction. */
  private val hosts = java.util.WeakHashMap<Activity, AstryxAppLifecycleHost>()

  /** Tests: the host attached to [activity], if any. */
  internal fun hostFor(activity: Activity): AstryxAppLifecycleHost? = hosts[activity]

  /** The callbacks, internal for the JVM tests (they drive an activity through them). */
  internal object Callbacks : Application.ActivityLifecycleCallbacks {
    /** API 29+: the activity has its intent and has not run onCreate (React Native has not loaded). */
    override fun onActivityPreCreated(activity: Activity, savedInstanceState: Bundle?) {
      if (!AstryxAppLifecycleHost.attaches(activity)) return
      AstryxAppLifecycleHost.applicationCreated(activity.application)
      AstryxAppLifecycleHost.selectLaunchModule(activity as ReactActivity)
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {
      if (!AstryxAppLifecycleHost.attaches(activity)) return
      // Below API 29 there is no pre-create callback: the per-process step runs here (a no-op once React Native's own
      // image pipeline is set up).
      if (Build.VERSION.SDK_INT < 29) AstryxAppLifecycleHost.applicationCreated(activity.application)
      val host = AstryxAppLifecycleHost(activity)
      hosts[activity] = host
      // Saved state: the activity is restored or re-created, so it holds no launch window.
      host.onCreate(restored = savedInstanceState != null)
    }

    override fun onActivityPostCreated(activity: Activity, savedInstanceState: Bundle?) {
      hosts[activity]?.onPostCreate()
    }

    override fun onActivityStarted(activity: Activity) {
      hosts[activity]?.checkContent()
    }

    override fun onActivityResumed(activity: Activity) {
      hosts[activity]?.onResume()
    }

    override fun onActivityPaused(activity: Activity) {
      hosts[activity]?.onPause()
    }

    override fun onActivityStopped(activity: Activity) = Unit

    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit

    override fun onActivityDestroyed(activity: Activity) {
      hosts.remove(activity)?.onDestroy()
    }
  }
}
