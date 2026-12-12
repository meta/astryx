// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebData's work behind its native seam (the generated AstryxWebDataModule
// interface), with no engine type: the web views' data of the runtime's namespace (its AstryxModuleHost) — `clear`
// empties the namespace's web store (and, in the app's runtime, the runtime's network caches through the host),
// `setPolicy` turns on the lifetime rule (clear when the last shared-store web view closes). The lifetime rule, the
// store with its mark files and start sweep, and the app runtime's page profile are here too.
package org.astryx.platform.web

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewDatabase
import androidx.webkit.ProfileStore
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.File
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxWebDataModule as WebDataSeam
import org.astryx.platform.seam.AstryxWebDataSeamClearRequest
import org.astryx.platform.seam.AstryxWebDataSeamConstants
import org.astryx.platform.seam.AstryxWebDataSeamPolicyRequest
import org.astryx.platform.seam.AstryxWebDataSeamResult
import org.astryx.platform.storage.StorageSpace

private const val TAG = "AstryxWebData"

/**
 * The lifetime rule, pure (JVM: AstryxWebDataLifetimeTest; the iOS twin is AstryxWebDataLifetime in AstryxWebData.mm):
 * per namespace, how many shared-store web views are up and whether the policy is on. The first view up under the
 * policy writes the pending mark; the last one to go schedules a clear, which runs only if no view came up in the
 * meantime (a view replaced in the same frame clears nothing); a clear that finishes with no view up removes the mark.
 * The three effects are injected, so the rule is tested without WebView or the file system. Main thread.
 */
internal class AstryxWebDataLifetime(
    /** Runs `block` later (the real one: the next main-thread turn). */
    private val schedule: (() -> Unit) -> Unit,
    /** Clears the namespace's shared store; calls `done` with null or a message. */
    private val clear: (namespace: String, done: (String?) -> Unit) -> Unit,
    /** Writes (`true`) or removes (`false`) the namespace's pending mark. */
    private val mark: (namespace: String, pending: Boolean) -> Unit,
) {
  private val live = HashMap<String, Int>()
  private val policyOn = HashSet<String>()
  private val marked = HashSet<String>()
  private val generation = HashMap<String, Int>()

  fun setPolicy(clearsWhenLastViewCloses: Boolean, namespace: String) {
    if (clearsWhenLastViewCloses) {
      policyOn.add(namespace)
      // A view already up: the mark goes down now, as it would have at its opening.
      if (liveViews(namespace) > 0) setMark(namespace, true)
    } else {
      policyOn.remove(namespace)
      // Policy off: no start sweep either (a view still up is the app's choice to keep), so the mark comes up.
      setMark(namespace, false)
    }
  }

  fun policy(namespace: String): Boolean = namespace in policyOn

  fun liveViews(namespace: String): Int = live[namespace] ?: 0

  private fun setMark(namespace: String, pending: Boolean) {
    if (pending == (namespace in marked)) return
    if (pending) marked.add(namespace) else marked.remove(namespace)
    mark(namespace, pending)
  }

  fun viewOpened(namespace: String) {
    live[namespace] = liveViews(namespace) + 1
    // A reopening before a scheduled clear ran cancels it (the generation moved on).
    generation[namespace] = (generation[namespace] ?: 0) + 1
    if (policy(namespace)) setMark(namespace, true)
  }

  fun viewClosed(namespace: String) {
    val count = liveViews(namespace)
    if (count == 0) return
    if (count == 1) live.remove(namespace) else live[namespace] = count - 1
    if (count > 1 || !policy(namespace)) return
    val expected = (generation[namespace] ?: 0) + 1
    generation[namespace] = expected
    schedule {
      if (generation[namespace] != expected || liveViews(namespace) > 0) return@schedule
      clearNamespace(namespace) { error -> if (error != null) Log.w(TAG, "web data of $namespace not cleared after its last view: ${LogRedaction.text(error)}") }
    }
  }

  /** `clear()` now (the caller's word: sign-out), whatever the count; the mark goes when no view is up afterwards. */
  fun clearNamespace(namespace: String, completion: (String?) -> Unit) {
    clear(namespace) { error ->
      // Emptied with no view up: nothing of a page is left for the next start to sweep.
      if (error == null && liveViews(namespace) == 0) setMark(namespace, false)
      completion(error)
    }
  }

  /** The start sweep: every `pending` namespace with no view up is cleared and its mark removed (the others keep theirs). */
  fun sweepPending(pending: List<String>) {
    for (namespace in pending) {
      if (liveViews(namespace) > 0) continue
      marked.add(namespace)
      clearNamespace(namespace) { error -> if (error != null) Log.w(TAG, "web data of $namespace not cleared at start: ${LogRedaction.text(error)}") }
    }
  }

  companion object {
    /** A namespace is `app` or `preview-<16 hex>`: a safe file name; anything else is refused (JVM-tested). */
    fun isFileName(namespace: String): Boolean = namespace.isNotEmpty() && namespace.length <= 64 && namespace.all { it in 'a'..'z' || it in '0'..'9' || it == '-' }
  }
}

/**
 * The app runtime's page profile on this device (AstryxWebStoreRule.PAGE_PROFILE): whether WebView can keep it apart
 * (MULTI_PROFILE; reading the feature loads WebView, so it is read when a view or a clear needs it and for
 * AstryxWebViewInfo's `pageProfile` constant, as `channelIsolation` is), and the one fallback log per process.
 */
internal object AstryxWebPageProfile {
  @Volatile private var fallbackLogged = false

  fun isSupported(): Boolean = runCatching { WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE) }.getOrDefault(false)

  fun logFallbackOnce() {
    if (fallbackLogged) return
    fallbackLogged = true
    Log.w(TAG, AstryxWebStoreRule.FALLBACK_MESSAGE)
  }
}

/** The process's rule with the real effects installed (every call carries its namespace), the mark files and the start sweep. Main thread. */
internal object AstryxWebDataStore {
  private const val PENDING_DIRECTORY = "AstryxWeb/web-data-pending"
  @Volatile private var appContext: Context? = null
  private var startScheduled = false

  /** The rule (per-namespace state inside: counts, policy and marks keyed by the runtime's namespace; main thread). */
  val lifetime: AstryxWebDataLifetime by lazy {
    AstryxWebDataLifetime(
        schedule = { block -> Handler(Looper.getMainLooper()).post(block) },
        clear = { namespace, done -> clearStore(namespace, done) },
        mark = { namespace, pending -> writeMark(namespace, pending) },
    )
  }

  fun attach(context: Context) {
    appContext = context.applicationContext
  }

  private fun pendingDirectory(): File? = appContext?.let { File(it.filesDir, PENDING_DIRECTORY) }

  /** The namespaces whose pending mark says a process ended with a shared-store view open under the policy. */
  fun pendingNamespaces(): List<String> = pendingDirectory()?.listFiles()?.map { it.name }?.filter { AstryxWebDataLifetime.isFileName(it) }.orEmpty()

  private fun writeMark(namespace: String, pending: Boolean) {
    if (!AstryxWebDataLifetime.isFileName(namespace)) return
    val directory = pendingDirectory() ?: return
    val file = File(directory, namespace)
    runCatching {
      if (pending) {
        directory.mkdirs()
        file.writeBytes(ByteArray(0))
      } else {
        file.delete()
      }
    }.onFailure { Log.w(TAG, "web data mark: ${it.javaClass.simpleName}") }
  }

  /**
   * The namespace's page store emptied (AstryxWebStoreRule.clearPlan): the app's page profile plus the default profile's
   * web storage, cache and HTTP-auth entries (never its cookies), or the project's profile; `done` on the main thread
   * with null, or a message when this device has no WebView or a step failed (`unavailable`).
   */
  private fun clearStore(namespace: String, done: (String?) -> Unit) {
    val context = appContext ?: return done("No application context")
    val plan = AstryxWebStoreRule.clearPlan(namespace, AstryxWebPageProfile.isSupported())
    // Every step runs whatever the others did (a sign-out clear removes all it can even when one WebView call
    // misbehaves), each failure is logged (class and redacted message) and named in the result, and `done` runs once,
    // after the asynchronous cookie step when there is one.
    val failed = ArrayList<String>()
    fun step(name: String, block: () -> Unit) {
      runCatching(block).onFailure { error ->
        // The class and the redacted message (LogRedaction: a URL in it keeps scheme and host only), never the raw Throwable.
        Log.w(TAG, "web data of $namespace, $name: ${error.javaClass.simpleName} ${LogRedaction.text(error.message)}")
        failed.add("$name (${error.javaClass.simpleName})")
      }
    }
    fun finish() = done(if (failed.isEmpty()) null else "The web data could not be cleared fully: ${failed.joinToString(", ")}")
    if (plan.defaultData) {
      // WebView's default profile: what pages left there before revision 9, and what the fallback's pages leave (web
      // storage, the HTTP cache, HTTP-auth entries). Its cookies are React Native's jar: never touched.
      step("default web storage") { WebStorage.getInstance().deleteAllData() }
      step("default HTTP cache") {
        WebView(context).apply {
          clearCache(true)
          destroy()
        }
      }
      step("default HTTP auth") { WebViewDatabase.getInstance(context).clearHttpAuthUsernamePassword() }
    }
    val profile = plan.profile
    if (profile == null) {
      if (plan.fallback) AstryxWebPageProfile.logFallbackOnce()
      return finish()
    }
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
      failed.add("profile (this device's WebView keeps no profile apart)")
      return finish()
    }
    // A profile never made holds nothing: checked by name first (the store's list is on disk and spans processes —
    // the start sweep of ephemeral profiles relies on the same list) — `getProfile` of an unknown name can answer a
    // record whose storage is unbound (WebView 124: its webStorage getter throws), not null.
    val record = runCatching { ProfileStore.getInstance().let { store -> if (store.allProfileNames.contains(profile)) store.getProfile(profile) else null } }
        .onFailure { error ->
          Log.w(TAG, "web data of $namespace, profile lookup: ${error.javaClass.simpleName} ${LogRedaction.text(error.message)}")
          failed.add("profile lookup (${error.javaClass.simpleName})")
        }
        .getOrNull() ?: return finish()
    step("page web storage") { record.webStorage.deleteAllData() }
    step("page HTTP cache") {
      WebView(context).apply {
        WebViewCompat.setProfile(this, profile)
        clearCache(true)
        destroy()
      }
    }
    // The profile's HTTP-auth entries live with it (WebView offers no per-profile clear): stated in the design doc.
    val cookies = runCatching { record.cookieManager }.getOrNull()
    if (cookies == null) {
      failed.add("page cookies (no cookie manager)")
      return finish()
    }
    var finished = false
    step("page cookies") {
      cookies.removeAllCookies {
        runCatching { cookies.flush() }.onFailure { failed.add("page cookie flush (${it.javaClass.simpleName})") }
        if (!finished) {
          finished = true
          finish()
        }
      }
    }
    if (failed.lastOrNull()?.startsWith("page cookies") == true && !finished) {
      // removeAllCookies itself threw: its callback never comes.
      finished = true
      finish()
    }
  }

  /** The start sweep (AstryxWebStartup): the pending namespaces, once the main thread is idle, before any page could show. */
  fun sweepAtStartIfNeeded(context: Context) {
    if (startScheduled) return
    startScheduled = true
    attach(context)
    val pending = pendingNamespaces()
    if (pending.isEmpty()) return
    Handler(Looper.getMainLooper()).post {
      Looper.myQueue().addIdleHandler {
        Log.i(TAG, "web data start sweep: ${pending.size} runtime(s) ended with a shared-store web view open")
        runCatching { lifetime.sweepPending(pending) }.onFailure { Log.w(TAG, "web data start sweep: ${it.javaClass.simpleName}") }
        false
      }
    }
  }
}

/** AstryxWebData's work as its native seam: any engine calls it with typed values. */
internal class AstryxWebDataWork(private val host: AstryxModuleHost) : WebDataSeam {
  private val context: Context
    get() = host.context

  override fun constants(): AstryxWebDataSeamConstants = AstryxWebDataSeamConstants(version = MODULE_VERSION.toDouble())

  override fun clear(request: AstryxWebDataSeamClearRequest, promise: AstryxSeamPromise<AstryxWebDataSeamResult>) {
    val namespace = host.namespace
    AstryxWebDataStore.attach(context)
    // Version 3: in the app's runtime the explicit clear (sign-out) also empties the runtime's network caches — React
    // Native's OkHttp cache (fetch, XMLHttpRequest, image downloads) and Fresco's memory and disk caches
    // (network/AstryxAppCaches.kt, bounded, off the main thread) — beside the store, and says what it emptied. The policy's
    // automatic clear (the lifetime rule) stays the store's alone; a Preview project's caches go with its data.
    val app = namespace == StorageSpace.APP
    val outcome = ClearOutcome(if (app) 2 else 1)
    val settle = {
      if (outcome.remaining.decrementAndGet() == 0) {
        val error = outcome.storeError
        promise.resolve(
            AstryxWebDataSeamResult(
                status = if (error == null) "ok" else "error",
                reason = if (error == null) "" else "unavailable",
                message = error ?: "",
                isHttpCacheCleared = if (app) outcome.httpCleared else null,
                isImageCacheCleared = if (app) outcome.imagesCleared else null,
            ))
      }
    }
    if (app) {
      host.clearNetworkCaches { http, images ->
        outcome.httpCleared = http
        outcome.imagesCleared = images
        settle()
      }
    }
    // The lifetime rule is main-thread state (AstryxWebView reports from the main thread).
    Handler(Looper.getMainLooper()).post {
      AstryxWebDataStore.lifetime.clearNamespace(namespace) { error ->
        outcome.storeError = error
        settle()
      }
    }
  }

  override fun setPolicy(request: AstryxWebDataSeamPolicyRequest, promise: AstryxSeamPromise<AstryxWebDataSeamResult>) {
    val namespace = host.namespace
    val on = request.clearsWhenLastViewCloses
    AstryxWebDataStore.attach(context)
    Handler(Looper.getMainLooper()).post {
      AstryxWebDataStore.lifetime.setPolicy(on, namespace)
      // A process whose start hook did not run for this namespace's mark: the sweep runs here.
      if (on && namespace in AstryxWebDataStore.pendingNamespaces()) AstryxWebDataStore.lifetime.sweepPending(listOf(namespace))
      promise.resolve(AstryxWebDataSeamResult(status = "ok", reason = "", message = ""))
    }
  }

  /** One `clear` call's parts as they report (the store on the main thread, the caches on a background one). */
  private class ClearOutcome(parts: Int) {
    val remaining = java.util.concurrent.atomic.AtomicInteger(parts)
    @Volatile var storeError: String? = null
    @Volatile var httpCleared = false
    @Volatile var imagesCleared = false
  }

  internal companion object {
    const val MODULE_VERSION = 1
  }
}
