// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. The platform's process-start initializer (install hooks): what an app
// shell the platform did not write (a hand-made project, one a framework generates, no native code of the app's own)
// cannot hold, run before Application.onCreate by the system (a ContentProvider, the androidx.startup pattern, as
// AstryxAppRuntimeIdentityInitializer).
//
// - The app's live activities (AstryxActivities.kt: a view's window, a dialog's activity), tracked from process start
//   (one core provider; this was AstryxActivitiesInitializer).
// - The plain-http rule (network/AstryxCleartextPolicy.kt) for every React Native OkHttp client: on by default when this
//   package is linked; the app's manifest meta-data `org.astryx.platform.cleartextPolicy` = `disabled` opts
//   out. Installing it again from the app (the explicit `AstryxCleartextPolicy.install`) is harmless.
// - The font-scale finish (app/AstryxFontScale.kt) for an activity that handles `fontScale` in place: tells JavaScript
//   and rescales the tab bar's labels after React Native's own handling; the meta-data
//   `org.astryx.platform.fontScale` = `disabled` opts out.
// - The saved appearance override (appearance/AstryxAppearanceStore.kt): the app's light/dark choice becomes AppCompat's
//   default night mode before any activity's attachBaseContext, so every activity's first frame is in the saved style.
// - The app's HTTP cache policy (network/AstryxAppCaches.kt): the meta-data `org.astryx.platform.httpCache` = `memory`
//   (the shell generator writes it from the manifest's `httpCache`) gives the app's clients no disk cache and deletes what
//   an earlier launch left, before React Native or Fresco starts; absent (`disk`), nothing runs.
// - The app-lifecycle callbacks (app/AstryxAppLifecycle.kt): the app-shell hooks for every React Native activity the
//   platform did not write, with no edit to the app's own activity or application; the meta-data
//   `org.astryx.platform.appLifecycle` = `disabled` opts out.
//
// The Preview capability's own initializer (AstryxPreviewInitializer, its source set's manifest fragment, a lower
// initOrder so it runs after this one) sets up the app's image pipeline; core names no capability.
package org.astryx.platform

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.util.Log
import org.astryx.platform.app.AstryxAppLifecycle
import org.astryx.platform.app.AstryxFontScale
import org.astryx.platform.appearance.AstryxAppearanceWork
import org.astryx.platform.network.AstryxAppCaches
import org.astryx.platform.network.AstryxCleartextPolicy

/** Public: a manifest component (a ContentProvider the system instantiates by name before Application.onCreate). */
public class AstryxPlatformInitializer : ContentProvider() {
  /** What runs at process start, in order. */
  internal enum class Step { ACTIVITIES, APPEARANCE, HTTP_CACHE, CLEARTEXT_POLICY, FONT_SCALE, APP_LIFECYCLE }

  internal companion object {
    private const val TAG = "AstryxPlatform"
    const val CLEARTEXT_POLICY_KEY = "org.astryx.platform.cleartextPolicy"
    const val FONT_SCALE_KEY = AstryxFontScale.META
    const val HTTP_CACHE_KEY = AstryxAppCaches.META_DATA
    const val APP_LIFECYCLE_KEY = AstryxAppLifecycle.META_DATA

    /** The steps for the app's manifest meta-data (`metaData(key)` reads one value as text, null when absent). */
    @JvmStatic
    fun steps(metaData: (String) -> String?): List<Step> = buildList {
      add(Step.ACTIVITIES)
      // The saved appearance override (appearance/AstryxAppearanceStore.kt) as AppCompat's default night mode, before any
      // activity's attachBaseContext builds its first configuration: every activity's first frame — system bar glyphs
      // included — is in the saved style, with no configuration pass after it. Always on; nothing saved → nothing set.
      add(Step.APPEARANCE)
      if (AstryxAppCaches.policyFrom(metaData(HTTP_CACHE_KEY)) == AstryxAppCaches.Policy.MEMORY) add(Step.HTTP_CACHE)
      if (metaData(CLEARTEXT_POLICY_KEY)?.trim()?.lowercase() != "disabled") add(Step.CLEARTEXT_POLICY)
      if (metaData(FONT_SCALE_KEY)?.trim()?.lowercase() != "disabled") add(Step.FONT_SCALE)
      if (AstryxAppLifecycle.attachesFor(metaData(APP_LIFECYCLE_KEY))) add(Step.APP_LIFECYCLE)
    }

    /** The app's `<application>` meta-data value for `key` as text, or null. */
    @JvmStatic
    fun appMetaData(context: Context, key: String): String? {
      val info =
          runCatching {
                if (Build.VERSION.SDK_INT >= 33) context.packageManager.getApplicationInfo(context.packageName, PackageManager.ApplicationInfoFlags.of(PackageManager.GET_META_DATA.toLong()))
                else @Suppress("DEPRECATION") context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
              }
              .getOrNull()
      @Suppress("DEPRECATION") val value = info?.metaData?.get(key)?.toString()
      if (value != null) return value
      // The keys before the package rename (0.1.0: `org.astryx.exploration.platform.*`), read for one minor with a warning
      // once per key — an app that wrote them by hand renames them; the config plugin and the shell generator write the
      // new names already.
      val legacy = legacyMetaDataKey(key) ?: return null
      @Suppress("DEPRECATION") val legacyValue = info?.metaData?.get(legacy)?.toString() ?: return null
      if (warnedLegacyKeys.add(legacy)) Log.w(TAG, "meta-data $legacy is the name before the package rename: rename it to $key (read for one minor)")
      return legacyValue
    }

    /**
     * The pre-rename name of a platform meta-data key: `org.astryx.exploration.platform.<rest>` for a key under the
     * package, and the three host declarations that never carried `.platform.` in their historical names (the identity
     * allow-list, the project host's trusted origins); null for another key.
     */
    @JvmStatic
    fun legacyMetaDataKey(key: String): String? =
        LEGACY_NAMES[key] ?: if (key.startsWith("$PACKAGE.")) "org.astryx.exploration.platform.${key.removePrefix("$PACKAGE.")}" else null

    private const val PACKAGE = "org.astryx.platform"

    /** Historical names that were not under the package (0.1.0 betas). */
    private val LEGACY_NAMES: Map<String, String> =
        mapOf(
            "$PACKAGE.identity.systemIdentityProjects" to "org.astryx.exploration.identity.systemIdentityProjects",
            "$PACKAGE.preview.trustedOrigins" to "org.astryx.exploration.preview.trustedOrigins",
            "$PACKAGE.preview.requireTrustedOrigin" to "org.astryx.exploration.preview.requireTrustedOrigin",
        )

    /** The legacy keys warned about (once per key per process). */
    private val warnedLegacyKeys: MutableSet<String> = java.util.Collections.synchronizedSet(HashSet())
  }

  override fun onCreate(): Boolean {
    val context = context?.applicationContext ?: return true
    for (step in steps { key -> appMetaData(context, key) }) {
      when (step) {
        Step.ACTIVITIES -> AstryxActivities.track(context)
        Step.APPEARANCE -> runCatching { AstryxAppearanceWork.applySavedAtLaunch(context) }.onFailure { Log.w(TAG, "saved appearance not applied", it) }
        Step.HTTP_CACHE -> runCatching { AstryxAppCaches.applyAtStart(context, appMetaData(context, HTTP_CACHE_KEY)) }.onFailure { Log.w(TAG, "HTTP cache policy not applied", it) }
        Step.CLEARTEXT_POLICY -> runCatching { AstryxCleartextPolicy.install(context) }.onFailure { Log.w(TAG, "plain-http rule not installed", it) }
        Step.FONT_SCALE -> runCatching { AstryxFontScale.track(context) }.onFailure { Log.w(TAG, "font-scale finish not installed", it) }
        Step.APP_LIFECYCLE -> runCatching { AstryxAppLifecycle.attach(context) }.onFailure { Log.w(TAG, "app-lifecycle callbacks not registered", it) }
      }
    }
    return true
  }

  override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null

  override fun getType(uri: Uri): String? = null

  override fun insert(uri: Uri, values: ContentValues?): Uri? = null

  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0

  override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0
}
