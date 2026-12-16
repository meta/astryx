// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Plain-http policy on Android, the counterpart of iOS App Transport Security with
// NSAllowsLocalNetworking (the doc site's Info.plist): `http` only to this device and the local network, `https`
// anywhere. Android's network security config cannot name address ranges (a Metro on the Mac's LAN address is
// `http://192.168.x.y:8081`), so the app's config permits cleartext (its network_security_config.xml)
// and this rule narrows it again in code, for every OkHttp client React Native makes:
//
// - `install` (the app's Application.onCreate) turns the rule on in OkHttpClientProvider's one composite factory
//   (AstryxAppClientFactory: React Native's own client configuration plus `interceptor`, and the app identity when
//   declared), so the app's fetch and XMLHttpRequest, WebSocket handshakes and the app's Fresco
//   image pipeline refuse a plain-http request to an internet host.
// - A Preview project's client and the host's bundle download add `interceptor` themselves
//   (AstryxProjectNetworking.kt, preview/AstryxPreviewHostView.kt). Web views check a page's URL with `allows`
//   (web/AstryxWebViewManager.kt).
//
// Local, as the doc site's Preview link policy (its `networkOf`): `localhost`, IPv4
// loopback, 10/8, 172.16/12, 192.168/16 and 169.254/16, IPv6 loopback, link-local and unique-local, and `.local`
// names. Redirects are checked too: it is a network interceptor, which sees each hop OkHttp follows (an application
// interceptor sees only the first request, so a local URL redirecting to an internet `http` one would pass).
package org.astryx.platform.network

import android.content.Context
import java.io.IOException
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Interceptor

/** Public: the host install hook (README "Install hooks"); an app may call [install], [allows] and [interceptor] itself. */
public object AstryxCleartextPolicy {
  /** Whether `host` is this device or the local network. */
  @JvmStatic
  public fun isLocal(rawHost: String): Boolean {
    val host = rawHost.lowercase().removePrefix("[").removeSuffix("]")
    if (host == "localhost" || host == "::1") return true
    val v4 = host.split('.').takeIf { parts -> parts.size == 4 && parts.all { it.toIntOrNull()?.let { n -> n in 0..255 } == true } }?.map { it.toInt() }
    if (v4 != null) {
      val (a, b) = v4
      return a == 127 || a == 10 || (a == 172 && b in 16..31) || (a == 192 && b == 168) || (a == 169 && b == 254)
    }
    if (host.contains(':')) return Regex("^fe[89ab][0-9a-f]:").containsMatchIn(host) || Regex("^f[cd][0-9a-f]{2}:").containsMatchIn(host)
    return host.endsWith(".local") && host.length > ".local".length
  }

  /** Whether a URL may load: https anywhere, http only to a local host. Other schemes are not this rule's. */
  @JvmStatic
  public fun allows(url: HttpUrl): Boolean = url.isHttps || isLocal(url.host)

  @JvmStatic
  public fun allows(url: String): Boolean {
    // An http(s) URL OkHttp cannot read is refused (fail closed); callers ask only about http(s) URLs.
    val parsed = url.toHttpUrlOrNull() ?: return false
    return allows(parsed)
  }

  /** Refuses a plain-http request to an internet host (an IOException: the request fails as a network error). */
  @JvmField
  public val interceptor: Interceptor = Interceptor { chain ->
    val url = chain.request().url
    if (!allows(url)) throw IOException("Plain http to ${url.host} is not allowed; use https (only this device and the local network may use http)")
    chain.proceed(chain.request())
  }

  /**
   * The app's Application.onCreate: every React Native client gets the rule (see the header). Through the one composite
   * factory (AstryxAppClientFactory), so the app runtime's client certificate, when declared, is kept.
   */
  @JvmStatic
  public fun install(context: Context) {
    AstryxAppClientFactory.enableCleartextRule(context)
  }
}
