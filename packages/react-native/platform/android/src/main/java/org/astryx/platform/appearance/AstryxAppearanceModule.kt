// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. `AstryxAppearance` (src/specs/NativeAstryxAppearance.ts, version 2):
// `getConstants().initialOverride` is the saved choice when the constants are read (so the first render agrees with the
// first frame the activity set); `setOverride` saves the choice (AstryxAppearanceStore) and applies it at once through
// AppCompat's default night mode — process-wide, the same lever React Native's Appearance.setColorScheme pulls, so an
// activity recreation or a React Native reload keeps it (an app that calls both: the last call wins at runtime; the
// saved override is applied again at the next launch regardless). The launch apply is AstryxPlatformInitializer's
// APPEARANCE step — before Application.onCreate and before any activity's attachBaseContext builds its first
// configuration from the default night mode (an apply in an activity's onCreate would come after that: a first-frame
// flash or an extra configuration pass), so every activity, a second one on top included, starts in the saved style. On API
// 31+ both steps also hand the choice to the system as the app's own night mode (AstryxApplicationNightMode.kt), so the
// system's launch window — the splash screen — and every activity start in it too (a launch that finds the system's
// copy differs hands it over once the app is in the background).
//
// The named feature `persist-false`: the request's optional `persist`. `false` (a choice for this run only) applies the override through
// AppCompat's default night mode exactly as a saved change (the activities, their system bars and the Modal windows'
// bars follow the configuration change as usual) but writes nothing to the store and never hands it to the system's
// per-app night mode (UiModeManager.setApplicationNightMode persists across launches on API 31+). AppCompat's default
// lives in the process: a new process (a cold start, or the system ending the app in the background) starts in the
// saved choice. The run's own override is kept in memory (AstryxAppearanceRun) so reapplySaved (the app-lifecycle host's per-activity
// step) keeps it instead of the saved one; a later saved change forgets it.
//
// Also at version 2: `getRunOverride()`, synchronous: the run-only override in force, or null; and the opt-in launch link
// (AstryxLaunchLinkAppearance.kt): a link the app opens with its named query parameter set to light / dark / system is
// applied as a run-only override before the activity's first configuration.
package org.astryx.platform.appearance

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxAppearanceSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxAppearanceSeamOverrideRequest
import org.astryx.platform.seam.AstryxAppearanceSeamOverrideResult
import org.astryx.platform.seam.AstryxAppearanceModule as AppearanceSeam
import org.astryx.platform.storage.string

/**
 * Public: the React Native module `AstryxAppearance`, created by name through the package; its contract is the
 * JavaScript spec. The work is `seam` (AstryxAppearanceWork, the generated `AstryxAppearanceModule` interface); each
 * method below decodes the request map into its record and encodes the record it settles into the result map (same keys, order and types).
 */
public class AstryxAppearanceModule(reactContext: ReactApplicationContext) : NativeAstryxAppearanceSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxAppearanceWork): the app's appearance choice, over this module's runtime. */
  internal val seam: AppearanceSeam = AstryxAppearanceWork(AstryxReactModuleHost(reactContext))

  // The Modal Dialog windows of this context follow live light/dark switches (a namespaced runtime's own host included;
  // the app's host is also watched from the shell hooks, whether or not it loads this module).
  override fun initialize() {
    super.initialize()
    UiThreadUtil.runOnUiThread { AstryxModalWindowBars.watch(reactApplicationContext) }
  }

  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    return mapOf("version" to constants.version.toInt(), "initialOverride" to (constants.initialOverride ?: AstryxAppearanceRule.SYSTEM))
  }

  // `override` absent or not a string is invalid; `persist` absent or null saves, any other value must be a boolean.
  override fun setOverride(request: ReadableMap, promise: Promise): Unit =
      seam.setOverride(
          AstryxAppearanceSeamOverrideRequest(
              override = request.string("override") ?: "",
              persist = if (!request.hasKey("persist") || request.isNull("persist")) null else request.getBoolean("persist"),
          ),
          SeamGlue.promise(promise) { encode(it) })

  override fun getRunOverride(): String = seam.getRunOverride()

  private fun encode(r: AstryxAppearanceSeamOverrideResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("reason", r.reason)
        putString("message", r.message)
        putString("override", r.override)
      }

  internal companion object {
    const val NAME = "AstryxAppearance"
    const val MODULE_VERSION = AstryxAppearanceWork.MODULE_VERSION
  }
}
