// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The platform's redirect rule for a request it follows itself (AstryxFiles' downloads,
// Files 3), as pure functions so the JVM tests cover it (the iOS twin is ios/network/AstryxCrossOriginRule.mm, same
// vectors in XCTest). The consolidated API review's rule (§8), which a project's `fetch` follows too:
//
// - A hop is cross-origin when the scheme, host or port differs (default ports filled in).
// - https → http is refused in every mode.
// - `follow` (default): at most 20 hops; a cross-origin hop drops `Authorization`, `Proxy-Authorization`, an explicit
//   `Cookie` and every caller header outside the safe list (`Accept*`, `User-Agent`, `Range`, `If-*`, and
//   `Content-Type` only when a body is re-sent); the cookie jar re-adds the new URL's cookies only when credentials are
//   included (the caller's client does that). A same-origin hop keeps every header.
// - `same-origin`: a cross-origin hop fails; `error`: any redirect fails.
// - 303, and 301/302 after a POST, become a GET without a body (and without its Content-Type).
package org.astryx.platform.network

import java.net.URI

internal object AstryxCrossOriginRule {
  const val MAX_HOPS = 20

  enum class Mode { FOLLOW, SAME_ORIGIN, ERROR }

  /** The caller's `redirect` option; null for an unknown value (the module answers `invalid-option`). */
  fun mode(value: String?): Mode? =
      when (value) {
        null, "", "follow" -> Mode.FOLLOW
        "same-origin" -> Mode.SAME_ORIGIN
        "error" -> Mode.ERROR
        else -> null
      }

  /** One request as the rule sees it. */
  data class Hop(val url: URI, val method: String, val headers: List<Pair<String, String>>, val hasBody: Boolean)

  /** The next request, or why the redirect is refused (`message` names no URL path or query). */
  sealed class Outcome {
    data class Next(val hop: Hop) : Outcome()

    data class Refused(val message: String) : Outcome()
  }

  private fun port(url: URI): Int = if (url.port >= 0) url.port else if (url.scheme.equals("https", true)) 443 else if (url.scheme.equals("http", true)) 80 else -1

  fun sameOrigin(a: URI, b: URI): Boolean =
      a.scheme.equals(b.scheme, ignoreCase = true) && a.host.orEmpty().equals(b.host.orEmpty(), ignoreCase = true) && port(a) == port(b)

  /**
   * Whether a caller's header may go on a download at all: never `Origin` (any case; the browser's rule, as fetch and
   * WebSocket): a page's script must not claim another origin to a server that trusts it. Dropped, not refused.
   */
  fun downloadHeaderAllowed(name: String): Boolean =
      name.trim().let { it.isNotEmpty() && !it.equals("Origin", ignoreCase = true) && !it.equals("X-Astryx-Origin", ignoreCase = true) }

  /** A header a cross-origin hop keeps (`hasBody`: the redirected request still carries its body). */
  fun isSafeHeader(name: String, hasBody: Boolean): Boolean {
    val lower = name.lowercase()
    return lower.startsWith("accept") || lower == "user-agent" || lower == "range" || lower.startsWith("if-") || (lower == "content-type" && hasBody)
  }

  /**
   * Applies the rule to a redirect: `from` is the request that got `status` with `location` (already resolved against
   * `from.url`), `hops` the redirects followed so far.
   */
  fun next(from: Hop, status: Int, location: URI?, mode: Mode, hops: Int): Outcome {
    if (location == null || location.host.isNullOrEmpty() || !(location.scheme.equals("https", true) || location.scheme.equals("http", true))) {
      return Outcome.Refused("The redirect has no usable http(s) Location")
    }
    if (from.url.scheme.equals("https", true) && location.scheme.equals("http", true)) return Outcome.Refused("A redirect from https to http is refused")
    if (mode == Mode.ERROR) return Outcome.Refused("The server redirected (redirect: 'error')")
    val crossOrigin = !sameOrigin(from.url, location)
    if (crossOrigin && mode == Mode.SAME_ORIGIN) return Outcome.Refused("The server redirected to another origin (redirect: 'same-origin')")
    if (hops >= MAX_HOPS) return Outcome.Refused("More than $MAX_HOPS redirects")
    val toGet = status == 303 || ((status == 301 || status == 302) && from.method.equals("POST", ignoreCase = true))
    val method = if (toGet && !from.method.equals("HEAD", ignoreCase = true)) "GET" else from.method
    val hasBody = from.hasBody && !toGet
    val headers =
        from.headers.filter { (name, _) ->
          val lower = name.lowercase()
          if (!hasBody && lower == "content-type" && toGet) return@filter false
          if (!crossOrigin) return@filter true
          lower != "authorization" && lower != "proxy-authorization" && lower != "cookie" && isSafeHeader(name, hasBody)
        }
    return Outcome.Next(Hop(location, method, headers, hasBody))
  }
}
