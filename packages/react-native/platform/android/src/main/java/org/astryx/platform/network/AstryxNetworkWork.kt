// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxNetwork's work behind its native seam (the generated AstryxNetworkModule
// interface), with no engine type: the default network's state and its changes (ConnectivityManager's default network
// callback, registered on first use and unregistered by `stop` when the engine's runtime goes away; changes go to the
// engine's event sink), the runtime's cookie store (the app's default CookieManager, or a Preview project's own web
// profile's; checks and wire forms in AstryxCookieRules.kt), and the app runtime's identity-less HTTPS fetch
// (AstryxUntrustedFetch). The runtime and its namespace are its AstryxModuleHost's.
package org.astryx.platform.network

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.webkit.CookieManager
import androidx.webkit.CookieManagerCompat
import androidx.webkit.WebViewFeature
import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxNetworkModule as NetworkSeam
import org.astryx.platform.seam.AstryxNetworkModuleEvents
import org.astryx.platform.seam.AstryxNetworkSeamConstants
import org.astryx.platform.seam.AstryxNetworkSeamCookieListResult
import org.astryx.platform.seam.AstryxNetworkSeamCookieRow
import org.astryx.platform.seam.AstryxNetworkSeamCookieWriteResult
import org.astryx.platform.seam.AstryxNetworkSeamCookiesRequest
import org.astryx.platform.seam.AstryxNetworkSeamCookiesResult
import org.astryx.platform.seam.AstryxNetworkSeamDomainInfoRequest
import org.astryx.platform.seam.AstryxNetworkSeamDomainInfoResult
import org.astryx.platform.seam.AstryxNetworkSeamRemoveCookieRequest
import org.astryx.platform.seam.AstryxNetworkSeamSetCookieRequest
import org.astryx.platform.seam.AstryxNetworkSeamStateRequest
import org.astryx.platform.seam.AstryxNetworkSeamStateResult
import org.astryx.platform.seam.AstryxNetworkSeamUntrustedFetchHeader
import org.astryx.platform.seam.AstryxNetworkSeamUntrustedFetchRequest
import org.astryx.platform.seam.AstryxNetworkSeamUntrustedFetchResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.storage.StorageSpace

/** AstryxNetwork's work as its native seam: any engine calls it with typed values and takes changes through `eventSink`. */
internal class AstryxNetworkWork(private val host: AstryxModuleHost) : NetworkSeam {
  private val context: Context
    get() = host.context

  override var eventSink: AstryxNetworkModuleEvents? = null

  private val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
  private val lock = Any()
  private var last: State? = null
  private var callback: ConnectivityManager.NetworkCallback? = null
  private var registering = false

  /** The calling runtime's namespace (its AstryxModuleHost). */
  private val namespace: String
    get() = host.namespace

  override fun constants(): AstryxNetworkSeamConstants = AstryxNetworkSeamConstants(version = MODULE_VERSION.toDouble())

  /** Registers the default network callback on first use (W2 H10: nothing at module creation); the first getState. */
  private fun ensureCallback() {
    synchronized(lock) { if (callback != null || registering) return else registering = true }
    val manager = manager ?: return
    val next =
        object : ConnectivityManager.NetworkCallback() {
          override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) = update(state(capabilities))

          override fun onLost(network: Network) = update(state(null))
        }
    try {
      manager.registerDefaultNetworkCallback(next)
      callback = next
    } catch (error: SecurityException) {
      // Without ACCESS_NETWORK_STATE (an app that removed it from the merged manifest): getState answers `unavailable`.
    }
  }

  /** Unregisters the callback (the runtime went away; the engine calls it). */
  fun stop() {
    callback?.let { runCatching { manager?.unregisterNetworkCallback(it) } }
    callback = null
  }

  private fun state(capabilities: NetworkCapabilities?): State {
    if (capabilities == null) return State(false, "none", false, constrained())
    val connected = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    val type =
        when {
          capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
          capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
          capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "ethernet"
          else -> "other"
        }
    val expensive = !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
    return State(connected, type, expensive, constrained())
  }

  private fun constrained(): Boolean = manager?.restrictBackgroundStatus == ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED

  private fun current(): State? {
    val manager = manager ?: return null
    return try {
      state(manager.activeNetwork?.let { manager.getNetworkCapabilities(it) })
    } catch (error: SecurityException) {
      null
    }
  }

  /** On the connectivity callback's thread. The first report only records the state (getState answers it). */
  private fun update(next: State) {
    val changed =
        synchronized(lock) {
          val previous = last
          last = next
          previous != null && previous != next
        }
    if (changed) eventSink?.onNetworkChange(next.connected, next.type, next.expensive, next.constrained)
  }

  override fun getState(request: AstryxNetworkSeamStateRequest, promise: AstryxSeamPromise<AstryxNetworkSeamStateResult>) {
    ensureCallback()
    val state = synchronized(lock) { last } ?: current()
    if (state == null) {
      promise.resolve(
          AstryxNetworkSeamStateResult(
              status = "error",
              connected = false,
              type = "unknown",
              expensive = false,
              constrained = false,
              reason = "unavailable",
              message = "No ConnectivityManager, or no permission to read it (the app declares android.permission.ACCESS_NETWORK_STATE)",
          ))
      return
    }
    promise.resolve(AstryxNetworkSeamStateResult(status = "ok", connected = state.connected, type = state.type, expensive = state.expensive, constrained = state.constrained, reason = "", message = ""))
  }

  private fun cookiesResult(status: String, names: List<String>, removed: Int, reason: String = "", message: String = "") =
      AstryxNetworkSeamCookiesResult(status = status, names = names, removed = removed.toDouble(), namespaceField = namespace, reason = reason, message = message)

  override fun getCookies(request: AstryxNetworkSeamCookiesRequest, promise: AstryxSeamPromise<AstryxNetworkSeamCookiesResult>) {
    val url = request.url
    if (url.isNullOrEmpty()) return promise.resolve(cookiesResult("error", emptyList(), 0, "invalid-url", "An http(s) URL"))
    val store = AstryxProjectNetworking.cookieManager(namespace) ?: return promise.resolve(cookiesResult("error", emptyList(), 0, "unavailable", "This runtime has no cookie store"))
    val header = runCatching { store.getCookie(url) }.getOrNull() ?: ""
    val names = header.split(';').mapNotNull { part -> part.substringBefore('=').trim().takeIf { it.isNotEmpty() } }
    promise.resolve(cookiesResult("ok", names, 0))
  }

  override fun clearCookies(request: AstryxNetworkSeamCookiesRequest, promise: AstryxSeamPromise<AstryxNetworkSeamCookiesResult>) {
    // The callback needs a Looper thread.
    AstryxMainThread.post {
      try {
        val store = AstryxProjectNetworking.cookieManager(namespace) ?: return@post promise.resolve(cookiesResult("error", emptyList(), 0, "unavailable", "This runtime has no cookie store"))
        store.removeAllCookies { promise.resolve(cookiesResult("ok", emptyList(), -1)) }
      } catch (error: Exception) {
        promise.resolve(cookiesResult("error", emptyList(), 0, "unavailable", LogRedaction.result(error.message ?: error.javaClass.simpleName)))
      }
    }
  }

  override fun getDomainInfo(request: AstryxNetworkSeamDomainInfoRequest, promise: AstryxSeamPromise<AstryxNetworkSeamDomainInfoResult>) {
    promise.resolve(domainInfo(request.host, AstryxPublicSuffix.table()))
  }

  private fun writeResult(status: String, removed: Int, reason: String = "", message: String = "") =
      AstryxNetworkSeamCookieWriteResult(status = status, removed = removed.toDouble(), namespaceField = namespace, reason = reason, message = message)

  private fun hasCookieInfo(): Boolean = runCatching { WebViewFeature.isFeatureSupported(WebViewFeature.GET_COOKIE_INFO) }.getOrDefault(false)

  /** The cookies `store` would send to `url`, with flags where the WebView reports them. */
  private fun rows(store: CookieManager, url: String): List<AstryxCookieRules.Row> =
      if (hasCookieInfo()) CookieManagerCompat.getCookieInfo(store, url).mapNotNull { AstryxCookieRules.parseInfo(it) }
      else AstryxCookieRules.parseHeader(runCatching { store.getCookie(url) }.getOrNull() ?: "")

  // An empty path is "/" and an empty sameSite is "lax".
  override fun setCookie(request: AstryxNetworkSeamSetCookieRequest, promise: AstryxSeamPromise<AstryxNetworkSeamCookieWriteResult>) {
    val r =
        AstryxCookieRules.Request(
            request.url,
            request.name,
            request.value,
            request.path.ifEmpty { "/" },
            request.domain,
            request.secure,
            request.httpOnly,
            request.sameSite.ifEmpty { "lax" },
            request.expires,
        )
    AstryxCookieRules.check(r)?.let { (reason, message) -> return promise.resolve(writeResult("error", 0, reason, message)) }
    AstryxMainThread.post {
      try {
        val store = AstryxProjectNetworking.cookieManager(namespace) ?: return@post promise.resolve(writeResult("error", 0, "unavailable", "This runtime has no cookie store"))
        store.setCookie(r.url, AstryxCookieRules.setCookieLine(r)) { stored ->
          store.flush()
          promise.resolve(if (stored) writeResult("ok", 0) else writeResult("error", 0, "invalid-cookie", "The cookie store refused it"))
        }
      } catch (error: Exception) {
        promise.resolve(writeResult("error", 0, "error", error.message ?: error.javaClass.simpleName))
      }
    }
  }

  /** Fetch redirect modes need the project's client (AstryxRedirectPolicy); the app's runtime keeps React Native's. */
  override fun redirectModes(): Boolean = namespace != StorageSpace.APP

  private fun listResult(status: String, cookies: List<AstryxNetworkSeamCookieRow>, reason: String, message: String) =
      AstryxNetworkSeamCookieListResult(status = status, cookies = cookies, namespaceField = namespace, reason = reason, message = message)

  override fun listCookies(request: AstryxNetworkSeamCookiesRequest, promise: AstryxSeamPromise<AstryxNetworkSeamCookieListResult>) {
    val url = request.url.orEmpty()
    if (AstryxCookieRules.host(url) == null) return promise.resolve(listResult("error", emptyList(), "invalid-url", "An http(s) URL"))
    AstryxMainThread.post {
      val result =
          try {
            val store = AstryxProjectNetworking.cookieManager(namespace)
            if (store == null) {
              listResult("error", emptyList(), "unavailable", "This runtime has no cookie store")
            } else {
              val cookies =
                  rows(store, url).map { row ->
                    AstryxNetworkSeamCookieRow(
                        name = row.name,
                        value = if (row.httpOnly) "" else row.value,
                        domain = row.domain,
                        path = row.path,
                        secure = row.secure,
                        httpOnly = row.httpOnly,
                        sameSite = row.sameSite,
                        expires = row.expires,
                    )
                  }
              listResult("ok", cookies, "", "")
            }
          } catch (error: Exception) {
            listResult("error", emptyList(), "error", error.message ?: error.javaClass.simpleName)
          }
      promise.resolve(result)
    }
  }

  override fun removeCookie(request: AstryxNetworkSeamRemoveCookieRequest, promise: AstryxSeamPromise<AstryxNetworkSeamCookieWriteResult>) {
    val url = request.url
    val name = request.name
    val host = AstryxCookieRules.host(url) ?: return promise.resolve(writeResult("error", 0, "invalid-url", "An http(s) URL"))
    AstryxMainThread.post {
      try {
        val store = AstryxProjectNetworking.cookieManager(namespace) ?: return@post promise.resolve(writeResult("error", 0, "unavailable", "This runtime has no cookie store"))
        val matching = rows(store, url).filter { it.name == name }
        if (matching.isEmpty()) return@post promise.resolve(writeResult("ok", 0))
        val lines =
            if (hasCookieInfo()) matching.map { AstryxCookieRules.removalLine(name, it.path, it.domain.removePrefix(".")) }
            else {
              // Flags and scope unknown: the host-only form and each parent domain, at / and at the URL's path.
              val paths = listOf("/", java.net.URI(url).path.orEmpty().ifEmpty { "/" }).distinct()
              val labels = host.split('.')
              val domains = listOf("") + (0 until labels.size - 1).map { labels.drop(it).joinToString(".") }.filter { it.contains('.') }
              paths.flatMap { path -> domains.map { domain -> AstryxCookieRules.removalLine(name, path, domain) } }
            }
        for (line in lines) store.setCookie(url, line)
        store.flush()
        val left = rows(store, url).count { it.name == name }
        promise.resolve(writeResult("ok", (matching.size - left).coerceAtLeast(0)))
      } catch (error: Exception) {
        promise.resolve(writeResult("error", 0, "error", error.message ?: error.javaClass.simpleName))
      }
    }
  }

  // Version 5: one identity-less HTTPS request (AstryxUntrustedFetch; the header there). Off the main thread: a plain
  // worker, since the call blocks for the request's duration (bounded by its timeouts).
  override fun fetchUntrusted(request: AstryxNetworkSeamUntrustedFetchRequest, promise: AstryxSeamPromise<AstryxNetworkSeamUntrustedFetchResult>) {
    val url = request.url
    // The app's runtime only: a Preview project's fetch goes through its own network policy (AstryxProjectNetworking —
    // per-namespace scope, origin recording, trust); this path would be a second door around it.
    if (!AstryxUntrustedFetchRule.allowsNamespace(host.namespace)) {
      promise.resolve(untrustedResult(AstryxUntrustedFetch.Outcome("error", "not-allowed", "A Preview project's requests go through its own network policy (fetch); fetchUntrusted is the app's.", 0, "", emptyList(), url, "", 0)))
      return
    }
    val headers = (request.headers ?: emptyList()).map { AstryxUntrustedFetch.Header(it.name, it.value) }
    val connect = request.connectTimeoutMs?.toLong() ?: 10_000L
    val total = request.totalTimeoutMs?.toLong() ?: 30_000L
    val maxBytes = request.maxBytes?.toLong() ?: 0L
    untrustedExecutor.execute { promise.resolve(untrustedResult(AstryxUntrustedFetch.run(url, request.method, headers, connect, total, maxBytes))) }
  }

  private fun untrustedResult(outcome: AstryxUntrustedFetch.Outcome) =
      AstryxNetworkSeamUntrustedFetchResult(
          status = outcome.status,
          reason = outcome.reason,
          message = outcome.message,
          httpStatus = outcome.httpStatus.toDouble(),
          statusText = outcome.statusText,
          headers = outcome.headers.map { AstryxNetworkSeamUntrustedFetchHeader(name = it.name, value = it.value) },
          url = outcome.url,
          bodyBase64 = outcome.bodyBase64,
          bytes = outcome.bytes.toDouble(),
      )

  private val untrustedExecutor: java.util.concurrent.ExecutorService by lazy { java.util.concurrent.Executors.newCachedThreadPool { r -> Thread(r, "astryx-untrusted-fetch").apply { isDaemon = true } } }

  private data class State(val connected: Boolean, val type: String, val expensive: Boolean, val constrained: Boolean)

  internal companion object {
    const val MODULE_VERSION = 1

    /** `getDomainInfo`'s answer for `host` under `table` (without a table: its own public suffix, nothing registrable, no version). */
    fun domainInfo(host: String, table: AstryxPublicSuffix.Table): AstryxNetworkSeamDomainInfoResult {
      val suffix = AstryxPublicSuffix.publicSuffix(host, table)
      val registrable = if (suffix == null) null else AstryxPublicSuffix.registrableDomain(host, table)
      return AstryxNetworkSeamDomainInfoResult(
          status = if (suffix == null) "error" else "ok",
          publicSuffix = suffix.orEmpty(),
          registrableDomain = registrable.orEmpty(),
          isPublicSuffix = suffix != null && registrable == null,
          listVersion = table.version,
          reason = if (suffix == null) "invalid-host" else "",
          message = if (suffix == null) "A host name with no empty label" else "",
      )
    }
  }
}
