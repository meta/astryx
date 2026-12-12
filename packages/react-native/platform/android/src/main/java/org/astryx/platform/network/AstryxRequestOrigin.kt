// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. What a Preview project's requests say and see about origins and cookies
// (src/network/origin.ts), kept free of Android types so JVM tests cover it:
// - `Origin` is the platform's: `X-Astryx-Origin: project` picks the project's recorded trust origin (its bundle URL's
//   origin, recorded by the project host; no Origin when there is none), `self` the request URL's own http(s) origin,
//   and no mode no Origin for fetch/XMLHttpRequest (React Native's own behaviour) while a WebSocket
//   handshake defaults to `self`. A hand-set `Origin` and the internal header are removed first. Applied per hop.
// - `Set-Cookie` / `Set-Cookie2` never reach the project's JavaScript: the client's jar has stored them already (OkHttp's
//   bridge saves cookies below the application interceptors), so they are removed from every response, a 3xx handed
//   over in `manual` mode included. The app's own runtime uses neither.
package org.astryx.platform.network

import java.net.URI
import java.util.Locale
import okhttp3.HttpUrl
import okhttp3.Interceptor
import okhttp3.Request
import okhttp3.Response

internal object AstryxRequestOrigin {
  const val MODE_HEADER = "X-Astryx-Origin"
  private val recordedOrigins = HashMap<String, String>()

  /** `scheme://host[:port]` (the port only when not the scheme's default), or null for anything but http(s). */
  fun originOf(scheme: String?, host: String?, port: Int): String? {
    val s = when (scheme?.lowercase(Locale.ROOT)) {
      "http", "ws" -> "http"
      "https", "wss" -> "https"
      else -> return null
    }
    val h = host?.lowercase(Locale.ROOT)?.takeIf { it.isNotEmpty() } ?: return null
    val shown = if (h.contains(':') && !h.startsWith("[")) "[$h]" else h
    val defaultPort = (s == "https" && (port == 443 || port == -1)) || (s == "http" && (port == 80 || port == -1))
    return if (defaultPort) "$s://$shown" else "$s://$shown:$port"
  }

  /** The project host records the project's trust origin with its namespace (before the project runs). */
  fun record(namespace: String, bundleUrl: String) {
    val uri = runCatching { URI(bundleUrl) }.getOrNull() ?: return
    val origin = originOf(uri.scheme, uri.host, uri.port) ?: return
    synchronized(recordedOrigins) { recordedOrigins[namespace] = origin }
  }

  fun recorded(namespace: String): String? = synchronized(recordedOrigins) { recordedOrigins[namespace] }

  /** The Origin a request to `url` carries for `mode` (`project`, `self`; else `defaultMode`); null: none. */
  fun originFor(url: HttpUrl, mode: String?, recorded: String?, defaultMode: String? = null): String? =
      when (mode?.lowercase(Locale.ROOT)?.takeIf { it == "project" || it == "self" } ?: defaultMode) {
        "project" -> recorded
        "self" -> originOf(url.scheme, url.host, url.port)
        else -> null
      }

  /** `request` with the platform's Origin (the hand-set one and the mode header removed); `defaultMode` when none asked. */
  fun withOrigin(request: Request, recorded: String?, defaultMode: String? = null): Request {
    val mode = request.header(MODE_HEADER)
    val builder = request.newBuilder().removeHeader(MODE_HEADER).removeHeader("Origin")
    originFor(request.url, mode, recorded, defaultMode)?.let { builder.header("Origin", it) }
    return builder.build()
  }

  /** `response` without Set-Cookie / Set-Cookie2. */
  fun withoutSetCookie(response: Response): Response {
    if (response.header("Set-Cookie") == null && response.header("Set-Cookie2") == null) return response
    return response.newBuilder().removeHeader("Set-Cookie").removeHeader("Set-Cookie2").build()
  }

  /** The project client's per-hop interceptor (inside the redirect policy): Origin out, Set-Cookie never back. */
  fun interceptor(namespace: String) = Interceptor { chain -> withoutSetCookie(chain.proceed(withOrigin(chain.request(), recorded(namespace)))) }
}
