// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAppearance's work behind its native seam (the generated AstryxAppearanceModule
// interface), with no engine type: the app's light/dark choice. `constants().initialOverride` is the saved choice;
// `setOverride` saves it
// (AstryxAppearanceStore) and applies it at once through AppCompat's default night mode (process-wide), or, with
// `persist: false`, applies it for this run only (AstryxAppearanceRun) without saving or handing it to the system's
// per-app night mode. Only the app's own runtime (its AstryxModuleHost) may change it; another reads `system`. Also here:
// the launch step that applies the saved choice before any activity's first configuration, and its re-apply.
package org.astryx.platform.appearance

import android.content.Context
import androidx.appcompat.app.AppCompatDelegate
import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxAppearanceSeamConstants
import org.astryx.platform.seam.AstryxAppearanceSeamOverrideRequest
import org.astryx.platform.seam.AstryxAppearanceSeamOverrideResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxAppearanceModule as AppearanceSeam

/** AstryxAppearance's work as its native seam: any engine calls it with typed values. */
internal class AstryxAppearanceWork(private val host: AstryxModuleHost) : AppearanceSeam {
  private val store: AstryxAppearanceStore
    get() = storeOf(host.context.applicationContext)

  // The saved choice for the app's runtime; a namespaced runtime reads 'system' (the host's appearance is not its own).
  override fun constants(): AstryxAppearanceSeamConstants =
      AstryxAppearanceSeamConstants(
          version = MODULE_VERSION.toDouble(),
          initialOverride = if (host.isApp) store.read() else AstryxAppearanceRule.SYSTEM,
      )

  override fun setOverride(request: AstryxAppearanceSeamOverrideRequest, promise: AstryxSeamPromise<AstryxAppearanceSeamOverrideResult>) {
    val namespace = host.namespace
    val saved = if (AstryxAppearanceRule.allowed(namespace)) store.read() else AstryxAppearanceRule.SYSTEM
    if (!AstryxAppearanceRule.allowed(namespace)) return promise.resolve(result("error", "not-allowed", AstryxAppearanceRule.NOT_ALLOWED_MESSAGE, saved))
    val override = AstryxAppearanceRule.parse(request.override) ?: return promise.resolve(result("error", "invalid", AstryxAppearanceRule.INVALID_MESSAGE, saved))
    // Version 2: absent (or true) saves, as version 1; false is this run only.
    val persist = request.persist ?: true
    val context = host.context.applicationContext
    val change = AstryxAppearanceChange(store, setDefaultNightMode = AppCompatDelegate::setDefaultNightMode, handToSystem = { AstryxApplicationNightMode.set(context, it) })
    try {
      change.keep(override, persist)
    } catch (error: Exception) {
      return promise.resolve(result("error", "error", "The choice could not be saved: ${error.javaClass.simpleName}", saved))
    }
    // Applied at once, on the main thread: AppCompat recreates or re-themes the activities that need it; then, for a
    // saved change only, the system keeps it as the app's night mode for the next launch's splash (API 31+; its
    // configuration change arrives in the mode AppCompat already applied, so nothing switches twice).
    AstryxMainThread.post {
      change.apply(override, persist)
      promise.resolve(result("ok", "", "", override))
    }
  }

  // This process's run-only override (a `persist: false` change, or the opted-in launch link's), or null when
  // the saved choice is in force ("" on the wire). Synchronous (the first render reads it); a namespaced runtime reads "".
  override fun getRunOverride(): String = (if (host.isApp) AstryxAppearanceRun.override else null) ?: ""

  private fun result(status: String, reason: String, message: String, override: String) =
      AstryxAppearanceSeamOverrideResult(status = status, reason = reason, message = message, override = override)

  internal companion object {
    const val MODULE_VERSION = 1

    /** The store of the app's choice (`<noBackupFilesDir>/AstryxAppearance/override`). */
    fun storeOf(context: Context): AstryxAppearanceStore = AstryxAppearanceStore(context.noBackupFilesDir)

    /**
     * The launch step (AstryxPlatformInitializer.Step.APPEARANCE, before Application.onCreate): the saved choice becomes
     * AppCompat's default night mode before any activity's first configuration, so the window and the system bar glyphs
     * start in the saved style. With no saved choice the mode is left as it is (the app or React Native may set one). A
     * few bytes read from noBackupFilesDir, before any UI exists. On API 31+, when the system's copy of the choice (the app's
     * night mode, which the splash follows) may differ, it is handed over once the app is in the background
     * (AstryxApplicationNightMode), never during the launch.
     */
    fun applySavedAtLaunch(context: Context) {
      val saved = runCatching { storeOf(context.applicationContext).read() }.getOrDefault(AstryxAppearanceRule.SYSTEM)
      if (saved != AstryxAppearanceRule.SYSTEM) AppCompatDelegate.setDefaultNightMode(AstryxAppearanceRule.nightMode(saved))
      AstryxApplicationNightMode.reconcileAtLaunch(context, saved)
    }

    /**
     * The saved choice again, where something set another default night mode after the launch step (a host library
     * may apply an app config's interface style in every activity's onCreate, which would replace the saved choice:
     * AstryxAppLifecycleHost calls this right after). True when it changed the mode; nothing saved → nothing set.
     */
    fun reapplySaved(context: Context): Boolean {
      val saved = runCatching { storeOf(context.applicationContext).read() }.getOrDefault(AstryxAppearanceRule.SYSTEM)
      val mode = AstryxAppearanceRule.reapplyMode(saved, AstryxAppearanceRun.override, AppCompatDelegate.getDefaultNightMode()) ?: return false
      AppCompatDelegate.setDefaultNightMode(mode)
      return true
    }
  }
}
