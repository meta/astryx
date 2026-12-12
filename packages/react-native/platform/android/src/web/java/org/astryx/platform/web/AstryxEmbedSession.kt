// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The embedded-session rules of AstryxWebView on Android (the counterparts of
// AstryxWebView.mm's): which paths a pin admits, how session cookies are written (checked by the platform's one cookie
// rule, network/AstryxCookieRules.checkSessionCookie), and the throwaway profiles of ephemeral views. Pure logic is
// JVM-tested
// (AstryxEmbedSessionTest; the cookie vectors are AstryxCookieRulesTest's).
package org.astryx.platform.web

import android.net.Uri
import android.util.Log
import androidx.webkit.ProfileStore
import androidx.webkit.WebViewFeature
import java.util.UUID
import org.astryx.platform.network.AstryxCookieRules

/** A cookie for exactly `domain` (lower case), set HttpOnly, Secure, session. Its value is never logged. */
internal data class SessionCookie(val name: String, val value: String, val domain: String, val path: String) {
  override fun toString(): String = "SessionCookie(name=…, domain=$domain, path=$path)"
}

internal object AstryxEmbedSession {
  /** Whether `path` (raw, percent-encoded) is under `prefix` as whole segments (`/docs` admits `/docs` and `/docs/a`, not `/docsx`). */
  fun pathUnderPrefix(path: String, prefix: String): Boolean {
    val p = path.ifEmpty { "/" }
    if (prefix == "/") return true
    if (prefix.endsWith("/")) return p.startsWith(prefix) || "$p/" == prefix
    return p == prefix || p.startsWith("$prefix/")
  }

  /** The pin as one comparable value (origin and prefix), or null without one. */
  fun pinKey(origin: String?, pathPrefix: String?): String? = origin?.let { "$it|${pathPrefix ?: "/"}" }

  /**
   * Whether the back/forward history must be cleared when the pin goes from `previous` to `next`: whenever a pin is set
   * or changed (entries from before it are outside its rules, and a back/forward served from the page cache can skip
   * both navigation hooks); not when a pin is removed.
   */
  fun shouldClearHistory(previous: String?, next: String?): Boolean = next != null && next != previous

  /** A user agent or its appended name: printable ASCII (space included), no CR or LF. Empty is allowed (none). */
  fun userAgentText(text: String): Boolean = text.all { it.code in 0x20..0x7E }

  /**
   * The error a live view reports when its `ephemeral` setting changes (the README's embedded-sessions paragraph on
   * `isEphemeral`: Android refuses the change and keeps its profile — WebView allows one setProfile per view — while iOS
   * rebuilds the view): `(reason, message)`, or null when the setting is unchanged.
   */
  fun ephemeralChange(built: Boolean, next: Boolean): Pair<String, String>? =
      if (built == next) null
      else "invalid-config" to "Changing isEphemeral on a live web view is refused on Android: the view keeps its store (iOS rebuilds the view); mount a new view instead."

  /** The user agent to use: `custom` if set, else `base` plus a space and `appName` if set, else `base`. */
  fun userAgent(base: String, appName: String?, custom: String?): String =
      custom?.takeIf { it.isNotEmpty() } ?: appName?.takeIf { it.isNotEmpty() }?.let { "$base $it" } ?: base

  /**
   * The first of `cookies` the platform's cookie rule refuses for `page` (null: none), as (reason, message): the page
   * must be https and each cookie for exactly its host, with a plain name, value and path (AstryxCookieRules.checkSessionCookie).
   */
  fun sessionCookieFailure(page: Uri?, cookies: List<SessionCookie>): Pair<String, String>? {
    if (page == null || page.host.isNullOrEmpty()) return "invalid-config" to "Session cookies need an https page"
    val scheme = page.scheme
    val host = page.host
    return cookies.firstNotNullOfOrNull { AstryxCookieRules.checkSessionCookie(scheme, host, it.name, it.value, it.domain, it.path) }
  }

  /**
   * The (URL, Set-Cookie line) pairs for `cookies` on `page` — HttpOnly, Secure, session, no Domain attribute
   * (host-only) — once sessionCookieFailure found nothing to refuse.
   */
  fun cookieLines(page: Uri, cookies: List<SessionCookie>): List<Pair<String, String>> {
    val host = page.host.orEmpty().lowercase()
    return cookies.map { cookie -> "https://$host${cookie.path}" to "${cookie.name}=${cookie.value}; Path=${cookie.path}; Secure; HttpOnly" }
  }
}

/**
 * Throwaway profiles (`astryx-ephemeral-<uuid>`) of ephemeral web views. Main thread.
 *
 * What a page leaves on disk (measured on Android 16 / WebView 133):
 * Chromium writes the profile's HTTP cache, cookies (session cookies too, flushed within ~30 s), Local Storage,
 * IndexedDB and the Cache API to `app_webview/Profile N` and `cache/WebView/Profile N` while the view lives, and WebView
 * refuses to delete a profile it has loaded until the process ends. So, in order:
 *  1. scrub(): when the view goes, its profile's cookies, web storage (Local Storage, IndexedDB) and HTTP cache are
 *     deleted through WebView's own APIs (the cookie store is flushed), while the view still exists; WebView kept the
 *     Cache API's files after deleteAllData, so ephemeral views also hide the Cache API and service workers
 *     (AstryxWebHardening.EPHEMERAL_SOURCE) — best effort (a Web Worker still has `caches`), which 2 and 3 bound;
 *  2. delete(): the profile itself, which succeeds only once nothing in this process holds it — usually not before the
 *     process ends; it is then left for 3 (logged with the reason, no retry loop);
 *  3. sweep(): every `astryx-ephemeral-*` profile not in use is deleted at the next process's start, once the app is idle
 *     (sweepAtStartIfNeeded: only when the pending mark says one may exist, so an app that never used an ephemeral view
 *     never starts WebView for it; at most MAX_START_SWEEPS that leave one behind), and before every ephemeral view.
 * A view whose pending mark cannot be written is refused (fail closed: a crash would leave a profile nobody sweeps).
 */
internal object AstryxEphemeralProfiles {
  private const val TAG = "AstryxWebView"
  const val PREFIX = "astryx-ephemeral-"
  /**
   * The pending mark: "an ephemeral profile may exist". In filesDir, NOT no_backup: Auto Backup restores app_webview
   * (the profiles) together with filesDir, so a restored leftover profile comes back with its mark and is swept. Its
   * content is the number of start sweeps that left a profile behind (give-up counter).
   */
  private const val PENDING_MARK = "AstryxWeb/ephemeral-profiles-pending"
  /** Start sweeps that may each restart WebView for a profile that cannot be deleted: after this many, stop trying. */
  const val MAX_START_SWEEPS = 5
  private var startScheduled = false
  private val live = HashSet<String>()
  private var appContext: android.content.Context? = null

  private fun mark(context: android.content.Context?): java.io.File? = context?.let { java.io.File(it.filesDir, PENDING_MARK) }

  /** Writes the mark with `attempts`; false when it cannot be written (the caller fails closed). */
  private fun writeMark(attempts: Int): Boolean {
    val file = mark(appContext) ?: return false
    return runCatching {
      file.parentFile?.mkdirs()
      file.writeText(attempts.toString())
      true
    }.getOrDefault(false)
  }

  private fun markAttempts(): Int? = mark(appContext)?.takeIf { it.exists() }?.let { runCatching { it.readText().trim().toInt() }.getOrDefault(0) }

  /**
   * A new profile, after deleting any a crash or an earlier view left behind (every time: one this process could not
   * delete while the view lived goes before the next view). Null without MULTI_PROFILE, or when the pending mark cannot
   * be written: a profile nobody would sweep after a crash is refused (the view then loads nothing and says why).
   */
  fun create(context: android.content.Context): String? {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) return null
    appContext = context.applicationContext
    sweep()
    // Mark first: a crash from here on leaves a profile the next process's start sweeps.
    if (!writeMark(markAttempts() ?: 0)) {
      Log.w(TAG, "ephemeral web view refused: the pending mark could not be written")
      return null
    }
    val name = PREFIX + UUID.randomUUID()
    ProfileStore.getInstance().getOrCreateProfile(name)
    live.add(name)
    return name
  }

  /**
   * Deletes a profile's data through WebView (before the view is destroyed): its cookies (then a flush, so the on-disk
   * store loses them too), its web storage and the view's HTTP cache. Errors are logged by class only.
   */
  fun scrub(view: android.webkit.WebView, name: String) {
    runCatching { view.stopLoading() }
    runCatching { view.clearCache(true) }
    runCatching { view.clearFormData() }
    runCatching { view.clearHistory() }
    runCatching {
      val profile = ProfileStore.getInstance().getProfile(name) ?: return@runCatching
      profile.cookieManager.removeAllCookies { profile.cookieManager.flush() }
      profile.webStorage.deleteAllData()
    }.onFailure { Log.w(TAG, "ephemeral profile scrub: ${it.javaClass.simpleName}") }
  }

  /** Deletes the profile (after destroy()); WebView refuses while this process holds it, and sweep() takes it later. */
  fun delete(name: String) {
    live.remove(name)
    val failure = runCatching { ProfileStore.getInstance().deleteProfile(name) }.exceptionOrNull()
    if (failure == null) {
      if (live.isEmpty()) clearMarkIfNoneLeft()
    } else {
      Log.i(TAG, "ephemeral profile kept until the next start or the next ephemeral view (${failure.javaClass.simpleName}: ${failure.message?.take(120)}); its data was scrubbed")
    }
  }

  /** Deletes every ephemeral profile not in use by this process; true when none is left (live ones aside). */
  fun sweep(): Boolean {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) return true
    val store = ProfileStore.getInstance()
    for (name in store.allProfileNames) {
      if (!name.startsWith(PREFIX) || name in live) continue
      runCatching { store.deleteProfile(name) }.onFailure { Log.w(TAG, "ephemeral profile sweep: ${it.javaClass.simpleName}") }
    }
    val left = runCatching { store.allProfileNames.count { it.startsWith(PREFIX) && it !in live } }.getOrDefault(1)
    if (live.isEmpty()) clearMarkIfNoneLeft()
    return left == 0
  }

  private fun clearMarkIfNoneLeft() {
    val remaining = runCatching { ProfileStore.getInstance().allProfileNames.count { it.startsWith(PREFIX) } }.getOrDefault(1)
    if (remaining == 0) mark(appContext)?.delete()
  }

  /** Whether a start sweep should run for a mark that has seen `attempts` failed start sweeps (JVM-tested). */
  internal fun shouldStartSweep(attempts: Int?): Boolean = attempts != null && attempts < MAX_START_SWEEPS

  /**
   * At process start (AstryxWebStartup): when the pending mark says an earlier process may have left ephemeral
   * profiles, sweep them as soon as the main thread is idle, before any page could be shown. A sweep that leaves a
   * profile counts against MAX_START_SWEEPS, after which start sweeps stop (each would start WebView for nothing);
   * the next ephemeral view still sweeps.
   */
  fun sweepAtStartIfNeeded(context: android.content.Context) {
    if (startScheduled) return
    startScheduled = true
    appContext = context.applicationContext
    val attempts = markAttempts()
    if (!shouldStartSweep(attempts)) {
      if (attempts != null) Log.w(TAG, "ephemeral profile start sweeps stopped after $attempts that left a profile")
      return
    }
    android.os.Handler(android.os.Looper.getMainLooper()).post {
      android.os.Looper.myQueue().addIdleHandler {
        val clean = runCatching { sweep() }.onFailure { Log.w(TAG, "ephemeral profile start sweep: ${it.javaClass.simpleName}") }.getOrDefault(false)
        if (!clean) writeMark((attempts ?: 0) + 1)
        false
      }
    }
  }
}
