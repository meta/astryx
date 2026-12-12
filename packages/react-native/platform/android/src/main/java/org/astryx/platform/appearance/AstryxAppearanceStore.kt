// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The persisted appearance override on Android (src/specs/NativeAstryxAppearance.ts):
// the app's own light / dark choice, saved natively so the generated shell applies it before the first frame of every
// launch
// (AstryxPlatformInitializer's APPEARANCE step reads it before Application.onCreate and sets AppCompat's default night
// mode), and applied at once
// when it changes (AstryxAppearanceWork.setOverride).
//
// - The rule (pure, JVM-tested in AstryxAppearanceRuleTest): the three values on the wire (`light`, `dark`, `system`;
//   anything else `invalid`, never a crash), their AppCompat night modes, the saved text, and who may set it (the app's
//   runtime only: a Preview project's runtime gets `not-allowed` and reads 'system').
// - The store: one short file, `<noBackupFilesDir>/AstryxAppearance/override`, holding `light` or `dark`; `system`
//   deletes it. Platform-private and never carried by Auto Backup or device transfer (the storage rule: the app's
//   choice is this device's). Read at process start (a few bytes, before any UI exists). A second file beside it,
//   `application-night-mode`, records the choice last handed to the system as the app's own night mode (API 31+,
//   AstryxApplicationNightMode.kt), so a launch hands it over again only when it differs.
package org.astryx.platform.appearance

import android.app.UiModeManager
import android.content.res.Configuration
import androidx.appcompat.app.AppCompatDelegate
import java.io.File
import org.astryx.platform.storage.StorageSpace

internal object AstryxAppearanceRule {
  const val LIGHT = "light"
  const val DARK = "dark"
  const val SYSTEM = "system"

  /** The saved value for a request, or null when the value is not one this binary knows (`invalid`). */
  fun parse(value: String?): String? = when (value) { LIGHT, DARK, SYSTEM -> value; else -> null }

  /** AppCompat's night mode for an override (`system` and anything unknown follow the system). */
  fun nightMode(override: String?): Int = when (override) {
    LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
    DARK -> AppCompatDelegate.MODE_NIGHT_YES
    else -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
  }

  /**
   * The mode to set again when the current default differs (null: nothing to set, or already set): this run's own
   * override when there is one ([run], a `persist: false` change; `system` too), else the saved light/dark.
   */
  fun reapplyMode(saved: String, run: String?, currentDefault: Int): Int? {
    if (run != null) {
      val mode = nightMode(run)
      return if (mode == currentDefault) null else mode
    }
    return reapplyMode(saved, currentDefault)
  }

  /** The mode to set again for a saved override when the current default differs (null: nothing saved, or already set). */
  fun reapplyMode(saved: String, currentDefault: Int): Int? {
    if (saved != LIGHT && saved != DARK) return null
    val mode = nightMode(saved)
    return if (mode == currentDefault) null else mode
  }

  /** The system's per-app night mode for an override (UiModeManager.setApplicationNightMode, API 31+): `system` → auto. */
  fun applicationNightMode(override: String?): Int = when (override) {
    LIGHT -> UiModeManager.MODE_NIGHT_NO
    DARK -> UiModeManager.MODE_NIGHT_YES
    else -> UiModeManager.MODE_NIGHT_AUTO
  }

  /**
   * The per-app night mode a launch hands the system for the [saved] override, or null for none. [applied] is the
   * override recorded as handed over before (null: none, or the app's own night mode follows the system); [processNight]
   * the night bits of the process's configuration at start (Configuration.UI_MODE_NIGHT_*; null: unknown), which carry
   * the per-app mode the system applied. Light/dark: handed over when it was never recorded, the record differs, or the
   * process did not start in that mode (the system forgot it). System: auto, only when a light/dark was handed over
   * before (an app that never saved a choice is never touched).
   */
  fun applicationNightModeAtLaunch(saved: String, applied: String?, processNight: Int?): Int? {
    if (saved == LIGHT || saved == DARK) {
      val expectedNight = if (saved == DARK) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO
      val startedInIt = processNight == null || processNight == expectedNight
      return if (applied == saved && startedInIt) null else applicationNightMode(saved)
    }
    return if (applied == LIGHT || applied == DARK) UiModeManager.MODE_NIGHT_AUTO else null
  }

  /** What the store holds for an override: the value for light/dark, nothing (null: the file goes) for system. */
  fun savedText(override: String): String? = if (override == LIGHT || override == DARK) override else null

  /** The override a saved text means (a missing, empty or unknown file reads as `system`). */
  fun fromSavedText(text: String?): String = when (text?.trim()) { LIGHT -> LIGHT; DARK -> DARK; else -> SYSTEM }

  /** Only the app's own runtime sets the app's appearance; a Preview project's gets `not-allowed`. */
  fun allowed(namespace: String): Boolean = namespace == StorageSpace.APP

  const val NOT_ALLOWED_MESSAGE = "The app's appearance is the app's own to set: a project's runtime cannot change it."
  const val INVALID_MESSAGE = "override is 'light', 'dark' or 'system'."
}

/** This process's run-only override (a `persist: false` change), or null: the saved choice is in force. Never saved; gone with the process. */
internal object AstryxAppearanceRun {
  @Volatile var override: String? = null
}

/**
 * One `setOverride` change, its two halves (the module calls [keep] on its own thread, then [apply] on the main thread;
 * JVM-tested with a folder store and recording levers). Saved (`persist`): the store keeps it, AppCompat's default night
 * mode takes it, the system gets it as the app's night mode, and any run-only override is forgotten. This run only: the
 * store, and the system's per-app night mode (which outlives the process), are never touched; AppCompat's default night
 * mode takes it and it becomes the process's run override (AstryxAppearanceRun).
 */
internal class AstryxAppearanceChange(
    private val store: AstryxAppearanceStore,
    private val setDefaultNightMode: (Int) -> Unit,
    private val handToSystem: (String) -> Unit,
) {
  /** Throws on an I/O failure of a saved change; a run-only change writes nothing. */
  fun keep(override: String, persist: Boolean) {
    if (persist) store.write(override)
  }

  fun apply(override: String, persist: Boolean) {
    setDefaultNightMode(AstryxAppearanceRule.nightMode(override))
    if (persist) {
      AstryxAppearanceRun.override = null
      handToSystem(override)
    } else {
      AstryxAppearanceRun.override = override
    }
  }
}

/** The one-file store under a folder (`noBackupFilesDir` in the app; a temporary folder in tests). */
internal class AstryxAppearanceStore(private val folder: File) {
  private val file: File get() = File(File(folder, "AstryxAppearance"), "override")
  private val appliedFile: File get() = File(File(folder, "AstryxAppearance"), "application-night-mode")

  /** The override last handed to the system as the app's night mode (`light` / `dark`), or null (none, or auto). Never throws. */
  fun readApplied(): String? =
      runCatching { if (appliedFile.isFile) appliedFile.readText(Charsets.UTF_8) else null }.getOrNull()?.trim()?.takeIf { it == AstryxAppearanceRule.LIGHT || it == AstryxAppearanceRule.DARK }

  /** Records what was handed to the system (`system`: the record goes). Throws on an I/O failure. */
  fun writeApplied(override: String) {
    val text = AstryxAppearanceRule.savedText(override)
    if (text == null) {
      if (appliedFile.exists() && !appliedFile.delete()) throw java.io.IOException("The night mode record could not be removed.")
      return
    }
    appliedFile.parentFile?.mkdirs()
    appliedFile.writeText(text, Charsets.UTF_8)
  }

  /** The saved override (`system` when none; a read failure reads as `system`, never a crash on the launch path). */
  fun read(): String = AstryxAppearanceRule.fromSavedText(runCatching { if (file.isFile) file.readText(Charsets.UTF_8) else null }.getOrNull())

  /** Saves `override` (`system`: the file is deleted). Throws on an I/O failure (the module answers `error`). */
  fun write(override: String) {
    val text = AstryxAppearanceRule.savedText(override)
    if (text == null) {
      if (file.exists() && !file.delete()) throw java.io.IOException("The saved override could not be removed.")
      return
    }
    file.parentFile?.mkdirs()
    val temporary = File(file.parentFile, "override.tmp")
    temporary.writeText(text, Charsets.UTF_8)
    if (!temporary.renameTo(file)) {
      file.writeText(text, Charsets.UTF_8)
      temporary.delete()
    }
  }
}
