// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The saved light/dark choice handed to the system as the app's own night mode (API 31+,
// UiModeManager.setApplicationNightMode), so the system starts the app in it.
//
// AppCompat's default night mode (what AstryxAppearanceModule sets at process start and on every change) lives in the
// app's process: it re-themes the app's activities, but the system draws the launch window — the splash screen on API
// 31+, a splash library's included — before that process runs, in the mode it knows for the app. Without this the
// system knows only its own mode: with Dark saved under a light system, the first app frames were dark but the splash
// was light and stayed over them until it faded (Light under dark: a dark splash over light frames). Handed over, the
// system persists the mode for the package (it outlives the process and a reboot; uninstalling the app clears it), the
// splash and every activity start in it, and a library that sets AppCompat's mode to follow the system in an activity's
// onCreate (a host library applying an app config's "automatic" interface style) resolves to the saved mode instead of
// switching away from it.
//
// When: at every change (AstryxAppearanceWork.setOverride; `system` hands back `auto`), and, when a launch finds that
// the record of what was handed over (AstryxAppearanceStore.readApplied) disagrees with the saved choice or the process
// did not start in it (AstryxAppearanceRule.applicationNightModeAtLaunch; a choice saved by an earlier version), the
// first time the app goes to the background: handed over during a launch, the system's configuration change would reach
// the activity while it starts; in the background it changes nothing visible, and the next launch starts in it. An
// app that never saved a choice never calls it. Below API 31 there is no such mode: the system's launch window follows
// the system there, and the app's activities start in the saved mode through AppCompat as usual. A failure is logged
// and changes nothing else.
package org.astryx.platform.appearance

import android.app.Activity
import android.app.Application
import android.app.UiModeManager
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.util.Log
import androidx.annotation.RequiresApi

internal object AstryxApplicationNightMode {
  private const val TAG = "AstryxPlatform"
  const val MIN_SDK = 31

  /** Whether this Android has a per-app night mode for the system's launch window. Pure. */
  fun supported(sdk: Int): Boolean = sdk >= MIN_SDK

  /** Hands [override] to the system and records it (API 31+; below: nothing). Main thread or not; true when handed over. */
  fun set(context: Context, override: String, sdk: Int = Build.VERSION.SDK_INT): Boolean {
    if (!supported(sdk)) return false
    val store = AstryxAppearanceWork.storeOf(context.applicationContext)
    return handOver(context, AstryxAppearanceRule.applicationNightMode(override), override, store)
  }

  /**
   * The launch step (after the saved choice was read): when the system's copy may differ, hands it over the first time the
   * app goes to the background (never during the launch). True when a hand-over is pending.
   */
  fun reconcileAtLaunch(context: Context, saved: String, sdk: Int = Build.VERSION.SDK_INT): Boolean {
    if (!supported(sdk)) return false
    val app = context.applicationContext
    val store = AstryxAppearanceWork.storeOf(app)
    val processNight = runCatching { app.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK }.getOrNull()
    AstryxAppearanceRule.applicationNightModeAtLaunch(saved, store.readApplied(), processNight) ?: return false
    val application = app as? Application ?: return false
    Log.i(TAG, "appearance: the system's copy of the app's night mode differs (saved $saved, process started night=${processNight == Configuration.UI_MODE_NIGHT_YES}): handed over once the app is in the background")
    val gate = BackgroundGate()
    application.registerActivityLifecycleCallbacks(
        object : Application.ActivityLifecycleCallbacks {
          override fun onActivityStarted(activity: Activity) = gate.started()

          override fun onActivityStopped(activity: Activity) {
            if (!gate.stopped(activity.isChangingConfigurations)) return
            application.unregisterActivityLifecycleCallbacks(this)
            // The choice as saved now: a setOverride since the launch already handed its own over and recorded it.
            val now = runCatching { store.read() }.getOrDefault(saved)
            val pending = AstryxAppearanceRule.applicationNightModeAtLaunch(now, store.readApplied(), null) ?: return
            if (handOver(application, pending, now, store)) Log.i(TAG, "appearance: the app's night mode for the system is now $now")
          }

          override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit

          override fun onActivityResumed(activity: Activity) = Unit

          override fun onActivityPaused(activity: Activity) = Unit

          override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit

          override fun onActivityDestroyed(activity: Activity) = Unit
        })
    return true
  }

  /** When the app goes to the background: its last started activity stops, not for a configuration change. Pure. */
  internal class BackgroundGate {
    private var started = 0
    private var everStarted = false
    private var fired = false

    fun started() {
      started++
      everStarted = true
    }

    /** True once: the stop that leaves no activity started (a configuration change's stop never counts). */
    fun stopped(changingConfigurations: Boolean): Boolean {
      if (started > 0) started--
      if (fired || !everStarted || changingConfigurations || started > 0) return false
      fired = true
      return true
    }
  }

  private fun handOver(context: Context, mode: Int, override: String, store: AstryxAppearanceStore): Boolean {
    val handed = runCatching { if (Build.VERSION.SDK_INT >= MIN_SDK) Api31.set(context, mode) else false }
        .onFailure { Log.w(TAG, "appearance: the app's night mode could not be handed to the system", it) }
        .getOrDefault(false)
    if (handed) runCatching { store.writeApplied(override) }.onFailure { Log.w(TAG, "appearance: the night mode record could not be saved", it) }
    return handed
  }

  @RequiresApi(31)
  private object Api31 {
    fun set(context: Context, mode: Int): Boolean {
      val manager = context.getSystemService(UiModeManager::class.java) ?: return false
      manager.setApplicationNightMode(mode)
      return true
    }
  }
}
