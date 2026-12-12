// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Redirects for a Preview project's requests (AstryxNetwork version 3; the rule is
// src/network/fetch.ts): the project's OkHttp client does not follow redirects itself (AstryxProjectNetworking.client);
// this application interceptor does, hop by hop, so every hop is decided here.
//
// - `X-Astryx-Redirect: error|manual` (set by the platform's fetch wrapper) is removed before the request is sent.
// - follow: at most 20 hops; 303, and 301/302 after a POST, become a GET without a body. A hop to another origin (scheme,
//   host or port) keeps only the safe headers (Accept, Accept-Language, Accept-Encoding, User-Agent, Range,
//   If-None-Match, If-Modified-Since, Content-Type with a body); the client's cookie jar then adds the new URL's cookies
//   when the request is credentialed (React Native gives an uncredentialed request a client without the jar). A
//   same-origin hop keeps every header.
// - manual: the 3xx response is the result. error: the first 3xx fails the request. https → http fails in every mode.
package org.astryx.platform.network

import java.io.IOException
import java.util.Locale
import okhttp3.HttpUrl
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import org.astryx.platform.identity.AstryxIdentityHopRule
import okhttp3.Request
import okhttp3.Response

internal object AstryxRedirectPolicy {
  const val MODE_HEADER = "X-Astryx-Redirect"
  /** Ask 21: a request whose URL content chose (the platform wrapper `untrustedRequestHeaders()` sets it): no client identity at any host; stripped before the wire. */
  const val NO_IDENTITY_HEADER = "X-Astryx-No-Identity"
  const val MAX_REDIRECTS = 20

  /**
   * Whether `request` carries the content-chosen marker: by presence, under any spelling of the name (OkHttp header names
   * are case-insensitive) and with any value, so a duplicate such as `x-astryx-no-identity: 0` can only add the
   * marker, never cancel it.
   */
  fun isContentChosen(request: Request): Boolean = request.headers.names().any { it.equals(NO_IDENTITY_HEADER, ignoreCase = true) }

  /** `request` without the platform's own headers (every spelling of the mode and the marker): they never go on the wire. */
  fun withoutPlatformHeaders(request: Request): Request = request.newBuilder().removeHeader(MODE_HEADER).removeHeader(NO_IDENTITY_HEADER).build()

  /** The hops already taken when a chain is handed to the identity-less client (a request tag), so one budget spans the whole chain. */
  class HopBudget(val used: Int)

  /** The policy with the identity guard (a named type, so AstryxIdentityHopRule.withoutIdentity can replace it by the plain policy). */
  class IdentityGuard(private val plain: () -> OkHttpClient) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response = follow(chain, plain)
  }
  private val SAFE = setOf("accept", "accept-language", "accept-encoding", "user-agent", "range", "if-none-match", "if-modified-since")

  /** A redirect the policy refused: OkHttp reports it as the call's failure (fetch: a network error). */
  class RedirectRefused(message: String) : IOException(message)

  fun isRedirect(code: Int): Boolean = code in setOf(301, 302, 303, 307, 308)

  fun sameOrigin(a: HttpUrl, b: HttpUrl): Boolean = a.scheme == b.scheme && a.host == b.host && a.port == b.port

  /** Whether `name` survives a hop to another origin (Content-Type only when a body is sent again). */
  fun safeAcrossOrigins(name: String, hasBody: Boolean): Boolean {
    val lower = name.lowercase(Locale.ROOT)
    return if (lower == "content-type") hasBody else lower in SAFE
  }

  /** The next hop's request for a `code` redirect from `request` to `target` (follow mode), or throws RedirectRefused. */
  fun nextRequest(request: Request, code: Int, target: HttpUrl, hops: Int): Request {
    if (request.url.isHttps && !target.isHttps) throw RedirectRefused("Redirect from https to http refused")
    if (hops + 1 > MAX_REDIRECTS) throw RedirectRefused("Too many redirects")
    val toGet = code == 303 || ((code == 301 || code == 302) && request.method == "POST")
    val method = if (toGet && request.method != "HEAD") "GET" else request.method
    val body = if (toGet) null else request.body
    val keepAll = sameOrigin(request.url, target)
    val headers = okhttp3.Headers.Builder()
    for ((name, value) in request.headers) {
      if (name.equals(MODE_HEADER, ignoreCase = true)) continue
      // The Origin mode rides every hop (AstryxRequestOrigin sets each hop's Origin from it).
      if (name.equals(AstryxRequestOrigin.MODE_HEADER, ignoreCase = true)) {
        headers.add(name, value)
        continue
      }
      if (toGet && (name.equals("Content-Type", ignoreCase = true) || name.equals("Content-Length", ignoreCase = true))) continue
      if (keepAll || safeAcrossOrigins(name, body != null)) headers.add(name, value)
    }
    // newBuilder keeps the request's tags (React Native cancels by tag) and cache settings.
    return request.newBuilder().url(target).headers(headers.build()).method(method, body).build()
  }

  private fun follow(chain: Interceptor.Chain, plain: (() -> OkHttpClient)? = null): Response {
    val first = chain.request()
    val mode = first.header(MODE_HEADER)?.lowercase(Locale.ROOT)?.takeIf { it == "error" || it == "manual" } ?: "follow"
    var request = withoutPlatformHeaders(first)
    // The hop budget carries across a hand-off to the identity-less client (the tag), so one budget spans the chain.
    var hops = first.tag(HopBudget::class.java)?.used ?: 0
    // A content-chosen URL (the marker): no identity at any host — the whole request goes to the identity-less client.
    if (plain != null && isContentChosen(first)) return plain().newCall(handOff(request, mode, hops)).execute()
    while (true) {
      val response = chain.proceed(request)
      if (!isRedirect(response.code) || mode == "manual") return response
      // A WebSocket upgrade is never redirected by the policy: the socket would not upgrade through a plain call.
      if (AstryxIdentityHopRule.isUpgrade(first.headers)) return response
      val location = response.header("Location") ?: return response
      // A Location that is not http(s) (a custom scheme, or unparsable) is never followed, and not handed over either.
      val target = request.url.resolve(location)
      response.close()
      if (target == null) throw RedirectRefused("Redirect to a non-http(s) location refused")
      if (mode == "error") throw RedirectRefused("Redirect refused (redirect: 'error')")
      request = nextRequest(request, response.code, target, hops)
      hops++
      // The identity guard: a hop that leaves the host the app's code asked for — and everything after
      // it — runs on the identity-less client (the chain's client would present the namespace's identity by socket host).
      // That client carries the PLAIN policy (AstryxIdentityHopRule.withoutIdentity swaps the guard out), so it follows
      // the rest itself in the same mode and never hands off again; the hop budget travels with the request (HopBudget).
      if (plain != null && !AstryxIdentityHopRule.presentsAt(first.url, target)) return plain().newCall(handOff(request, mode, hops)).execute()
    }
  }

  /** The request the identity-less client gets: the mode re-attached (its policy reads it), the hops so far as a tag. */
  private fun handOff(request: Request, mode: String, hops: Int): Request =
      request.newBuilder().apply { if (mode != "follow") header(MODE_HEADER, mode) }.tag(HopBudget::class.java, HopBudget(hops)).build()

  val interceptor = Interceptor { chain -> follow(chain) }

  /**
   * The policy with the identity guard: a hop to a host other than the ORIGINAL request's runs on `plain()` — the same
   * client without its identity (AstryxIdentityHopRule.withoutIdentity) — so a namespace's TLS identity is presented only
   * to the host the app's code asked for. For the app's clients (AstryxAppClientFactory, when the app identity is on)
   * and a project's client (AstryxProjectNetworking).
   */
  fun identityGuard(plain: () -> OkHttpClient): Interceptor = IdentityGuard(plain)
}
