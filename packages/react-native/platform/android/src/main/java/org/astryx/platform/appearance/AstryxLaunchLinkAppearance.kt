// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The launch link's appearance (AstryxAppearance; src/specs/NativeAstryxAppearance.ts):
// an app that opts in names a query parameter (the config plugin's `appearance.launchLinkParameter`, written as the
// `<application>` meta-data `org.astryx.platform.appearance.launchLinkParameter`), and a link the app opens with that
// parameter set to `light`, `dark` or `system` is in force for this run from the first frame, exactly as
// `AstryxAppearance.setOverride(value, {persist: false})` would apply it once the JavaScript read the URL.
//
// Why native: the JavaScript learns a cold link only after Linking.getInitialURL, so a link such as
// `myapp://storybook?mode=dark` drew its first frames (the window background, the bar glyphs) in the saved choice and
// switched once the JavaScript applied the link's mode. AstryxReactActivity calls [apply] before super.onCreate of a fresh
// activity (AppCompat then builds the activity's configuration in the link's mode, before anything is drawn; never for a
// recreated or restored one, whose intent is the same link and would undo a later setOverride) and in onNewIntent (a
// warm link).
//
// What it does: AppCompat's default night mode and this process's run-only override (AstryxAppearanceRun, which
// `getRunOverride()` reads and the app-lifecycle host's reapply keeps). What it never does: write the saved store, or hand the mode
// to the system's per-app night mode (UiModeManager.setApplicationNightMode, which outlives the process). A new process
// without the link starts in the saved choice.
//
// Which links: ACTION_VIEW only, with data the app itself declares (an intent filter of this package matches the URL:
// its own link schemes, never another app's), and the parameter's value exactly `light`, `dark` or `system`. Anything else
// (no opt-in, another action, a foreign or undeclared scheme, a missing or other value) changes nothing. The checks run
// cheapest first; the package lookup, one PackageManager query, runs only for a link that carries a known value.
//
// Known limit: on Android 12+ the system's starting window (the splash) is drawn before the app process runs, from the
// app's theme and the per-app night mode the system persisted; a run-only mode cannot reach it (README "Appearance
// override").
package org.astryx.platform.appearance

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.appcompat.app.AppCompatDelegate
import java.net.URLDecoder
import org.astryx.platform.AstryxPlatformInitializer

internal object AstryxLaunchLinkAppearance {
  private const val TAG = "AstryxPlatform"

  /** The `<application>` meta-data naming the query parameter (absent: the app has not opted in). */
  const val META = "org.astryx.platform.appearance.launchLinkParameter"

  /** `Intent.ACTION_VIEW`, as a constant the JVM tests can read without the Android runtime. */
  const val ACTION_VIEW = "android.intent.action.VIEW"

  /**
   * The override a link asks for, or null. [parameter] is the app's opt-in (null or blank: none); [ownsUrl] answers
   * whether the app declares the URL (asked last, only for a link that carries a known value). Pure but for [ownsUrl].
   */
  fun requested(action: String?, url: String?, parameter: String?, ownsUrl: (String) -> Boolean): String? {
    val name = parameter?.trim()
    if (name.isNullOrEmpty() || action != ACTION_VIEW || url == null) return null
    if (schemeOf(url) == null) return null
    val value = AstryxAppearanceRule.parse(queryValue(url, name)) ?: return null
    return if (ownsUrl(url)) value else null
  }

  /** The URL's scheme, lower-cased, when it is a well-formed one (RFC 3986: a letter, then letters, digits, `+ . -`). Pure. */
  fun schemeOf(url: String): String? {
    val colon = url.indexOf(':')
    if (colon <= 0) return null
    val scheme = url.substring(0, colon)
    if (!scheme[0].isLetter() || scheme.any { !(it.isLetterOrDigit() || it == '+' || it == '.' || it == '-') }) return null
    if (scheme.any { it.code > 127 }) return null
    return scheme.lowercase()
  }

  /** The first value of query parameter [name] in [url] (percent-decoded; `+` is a space), or null. Pure. */
  fun queryValue(url: String, name: String): String? {
    val question = url.indexOf('?')
    if (question < 0) return null
    val hash = url.indexOf('#', question)
    val query = if (hash < 0) url.substring(question + 1) else url.substring(question + 1, hash)
    for (pair in query.split('&')) {
      if (pair.isEmpty()) continue
      val equals = pair.indexOf('=')
      val key = decode(if (equals < 0) pair else pair.substring(0, equals)) ?: continue
      if (key != name) continue
      return if (equals < 0) "" else decode(pair.substring(equals + 1))
    }
    return null
  }

  private fun decode(text: String): String? = runCatching { URLDecoder.decode(text, "UTF-8") }.getOrNull()

  /**
   * The activity's step, before super.onCreate (the launch intent) and in onNewIntent (a warm link): applies the link's
   * override for this run when the app opted in and the link qualifies. True when it applied one. Main thread.
   */
  fun apply(activity: Activity, intent: Intent?): Boolean {
    if (intent == null || intent.action != Intent.ACTION_VIEW) return false
    val url = intent.dataString ?: return false
    val parameter = AstryxPlatformInitializer.appMetaData(activity, META) ?: return false
    val override = requested(intent.action, url, parameter) { ownsUrl(activity, it) } ?: return false
    val context = activity.applicationContext
    applyRunOnly(override, AstryxAppearanceWork.storeOf(context), AppCompatDelegate::setDefaultNightMode) { AstryxApplicationNightMode.set(context, it) }
    Log.i(TAG, "appearance: the launch link's $override is in force for this run (nothing saved)")
    return true
  }

  /**
   * The change a qualifying link makes: `setOverride(override, {persist: false})`'s own (AstryxAppearanceChange with
   * persist false), so the saved [store] and [handToSystem] (the system's per-app night mode) are never touched; JVM-tested
   * with recording levers.
   */
  internal fun applyRunOnly(override: String, store: AstryxAppearanceStore, setDefaultNightMode: (Int) -> Unit, handToSystem: (String) -> Unit) {
    val change = AstryxAppearanceChange(store, setDefaultNightMode, handToSystem)
    change.keep(override, persist = false)
    change.apply(override, persist = false)
  }

  /** Whether an intent filter of this package opens [url] (its own declared link schemes). */
  private fun ownsUrl(activity: Activity, url: String): Boolean =
      runCatching {
            val probe = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(activity.packageName)
            @Suppress("DEPRECATION") activity.packageManager.queryIntentActivities(probe, 0).isNotEmpty()
          }
          .getOrDefault(false)
}
