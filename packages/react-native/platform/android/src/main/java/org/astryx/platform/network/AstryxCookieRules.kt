// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The one cookie rule on Android and its wire forms, kept free of Android types so JVM
// tests cover them: `check` (AstryxCookies.set, AstryxNetworkModule version 4; as src/network/cookies.ts, which checks
// first), `checkSessionCookie` (the web view's session cookies: AstryxWebSessions.create and AstryxWebView's flat
// `sessionCookies`, the same rule for a cookie written Secure, HttpOnly, session and host-only), the Set-Cookie line
// CookieManager.setCookie takes, and the parse of CookieManagerCompat.getCookieInfo's lines.
package org.astryx.platform.network

import java.net.URI
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

internal object AstryxCookieRules {
  private val TOKEN = Regex("^[!#$%&'*+\\-.^_`|~0-9A-Za-z]+$")
  private val VALUE = Regex("^[\\x21\\x23-\\x2B\\x2D-\\x3A\\x3C-\\x5B\\x5D-\\x7E]*$")
  private val PATH = Regex("^/[\\x20-\\x3A\\x3C-\\x7E]*$")

  data class Request(
      val url: String,
      val name: String,
      val value: String,
      val path: String,
      val domain: String,
      val secure: Boolean,
      val httpOnly: Boolean,
      val sameSite: String,
      val expires: Double,
  )

  data class Row(
      val name: String,
      val value: String,
      val domain: String,
      val path: String,
      val secure: Boolean,
      val httpOnly: Boolean,
      val sameSite: String,
      val expires: Double,
  )

  /** The http(s) URL's lower-cased host, or null. */
  fun host(url: String?): String? {
    val uri = runCatching { URI(url ?: return null) }.getOrNull() ?: return null
    val scheme = uri.scheme?.lowercase(Locale.ROOT)
    if (scheme != "http" && scheme != "https") return null
    return uri.host?.lowercase(Locale.ROOT)?.takeIf { it.isNotEmpty() }
  }

  private val IPV4 = Regex("^[0-9]{1,3}(\\.[0-9]{1,3}){3}$")

  fun isIpHost(host: String): Boolean = host.contains(':') || IPV4.matches(host)

  /** A loopback host (RFC 6265bis "potentially trustworthy" without TLS). */
  fun isLoopback(host: String): Boolean = host == "localhost" || host == "::1" || host == "[::1]" || Regex("^127\\.[0-9]+\\.[0-9]+\\.[0-9]+$").matches(host)

  /**
   * `domain` (no leading dot) is the host, or a parent of it that is not a public suffix (the platform's one table). An
   * IP host takes no other domain.
   */
  fun domainAllowed(domain: String, host: String): Boolean {
    if (domain.isEmpty()) return true
    val d = domain.lowercase(Locale.ROOT)
    if (d == host) return true
    if (isIpHost(host) || isIpHost(d)) return false
    if (d.startsWith(".") || !d.contains('.') || !host.endsWith(".$d")) return false
    // Fails closed: without the package's table (no VERSION line read) no parent domain is allowed, only host-only cookies.
    if (AstryxPublicSuffix.table().version.isEmpty()) return false
    return !AstryxPublicSuffix.isPublicSuffix(d)
  }

  /** null when the request is acceptable; else (reason, message). */
  fun check(r: Request): Pair<String, String>? {
    val host = host(r.url) ?: return "invalid-cookie" to "url: an http(s) URL with a host"
    if (!TOKEN.matches(r.name)) return "invalid-cookie" to "name: a cookie token"
    if (!VALUE.matches(r.value)) return "invalid-cookie" to "value: cookie-octets only"
    if (!PATH.matches(r.path)) return "invalid-cookie" to "path: starts with /"
    if (!domainAllowed(r.domain, host)) return "invalid-cookie" to "domain: the URL's host or a parent of it"
    if (r.sameSite !in setOf("lax", "strict", "none")) return "invalid-cookie" to "sameSite: lax, strict or none"
    if (r.sameSite == "none" && !r.secure) return "invalid-cookie" to "sameSite none needs secure"
    // As Chromium's store enforces (and iOS and the engine now check): Secure needs https or a loopback host; the name
    // prefixes, matched case-insensitively.
    val https = runCatching { URI(r.url).scheme?.lowercase(Locale.ROOT) == "https" }.getOrDefault(false)
    if (r.secure && !https && !isLoopback(host)) return "invalid-cookie" to "secure: the URL must be https (or a loopback host)"
    val lower = r.name.lowercase(Locale.ROOT)
    if ((lower.startsWith("__secure-") || lower.startsWith("__host-")) && !r.secure) return "invalid-cookie" to "name: a __Secure- / __Host- cookie needs secure"
    if (lower.startsWith("__host-") && (r.domain.isNotEmpty() || r.path != "/")) return "invalid-cookie" to "name: a __Host- cookie takes no domain and path /"
    return null
  }

  /**
   * A web view session cookie under the same rule, as the view writes it — Secure, HttpOnly, a session cookie, host-only
   * (no Domain attribute) for exactly `domain`, the page's https host. `pageScheme` and `pageHost` are the page's parts
   * as the view already parsed them (android.net.Uri; no second URL reader here), both null before the page is known
   * (AstryxWebSessions.create: the cookie's own host stands in). null when acceptable; else (`invalid-config`, message) —
   * the web view's reason vocabulary over the rule's messages (so a `__Host-` name with a path other than `/`, or a
   * value with a `"`, is refused here as the jar refuses it).
   */
  fun checkSessionCookie(pageScheme: String?, pageHost: String?, name: String, value: String, domain: String, path: String): Pair<String, String>? {
    val cookieHost = domain.lowercase(Locale.ROOT)
    if (cookieHost.isEmpty() || cookieHost.startsWith(".") || host("https://$cookieHost/") != cookieHost) return "invalid-config" to "domain: the page's host (no leading dot)"
    if (pageScheme != null || pageHost != null) {
      if (pageScheme?.lowercase(Locale.ROOT) != "https" || pageHost.isNullOrEmpty()) return "invalid-config" to "Session cookies need an https page"
      if (pageHost.lowercase(Locale.ROOT) != cookieHost) return "invalid-config" to "domain: exactly the page's host"
    }
    // The jar's rule over the attributes a session cookie is written with; its URL is the cookie's own https host.
    val failure = check(Request(url = "https://$cookieHost/", name = name, value = value, path = path, domain = "", secure = true, httpOnly = true, sameSite = "lax", expires = -1.0)) ?: return null
    return "invalid-config" to failure.second
  }

  /** The domain to store: '' (host-only) when it names the host itself (RFC 6265bis 5.6, as JavaScript does). */
  fun storedDomain(r: Request): String = if (r.domain.lowercase(Locale.ROOT) == host(r.url)) "" else r.domain

  private fun httpDate(ms: Double): String =
      SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss 'GMT'", Locale.US).apply { timeZone = TimeZone.getTimeZone("GMT") }.format(Date(ms.toLong()))

  /** The Set-Cookie line for CookieManager.setCookie (a past `expires` removes the cookie, as in a browser). */
  fun setCookieLine(r: Request): String = buildString {
    append(r.name).append('=').append(r.value)
    append("; Path=").append(r.path)
    val domain = storedDomain(r)
    if (domain.isNotEmpty()) append("; Domain=").append(domain)
    if (r.secure) append("; Secure")
    if (r.httpOnly) append("; HttpOnly")
    append("; SameSite=").append(r.sameSite.replaceFirstChar { it.uppercase() })
    if (r.expires >= 0) append("; Expires=").append(httpDate(r.expires))
  }

  /** A line that removes cookie `name` at `path` / `domain` ('' for host-only). */
  fun removalLine(name: String, path: String, domain: String): String =
      "$name=; Path=$path" + (if (domain.isNotEmpty()) "; Domain=$domain" else "") + "; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT"

  /** One CookieManagerCompat.getCookieInfo line (`name=value; Domain=…; Path=…; Secure; HttpOnly; SameSite=…; Expires=…`). */
  fun parseInfo(line: String): Row? {
    val parts = line.split(';').map { it.trim() }
    val first = parts.firstOrNull() ?: return null
    val eq = first.indexOf('=')
    if (eq <= 0) return null
    var domain = ""
    var path = "/"
    var secure = false
    var httpOnly = false
    var sameSite = ""
    var expires = -1.0
    for (attribute in parts.drop(1)) {
      val key = attribute.substringBefore('=').trim().lowercase(Locale.ROOT)
      val value = attribute.substringAfter('=', "").trim()
      when (key) {
        "domain" -> domain = value
        "path" -> path = value.ifEmpty { "/" }
        "secure" -> secure = true
        "httponly" -> httpOnly = true
        "samesite" -> sameSite = value.lowercase(Locale.ROOT).takeIf { it in setOf("lax", "strict", "none") } ?: ""
        "expires" ->
            expires =
                runCatching { SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz", Locale.US).parse(value)?.time?.toDouble() }.getOrNull() ?: -1.0
      }
    }
    val value = first.substring(eq + 1)
    return Row(first.substring(0, eq).trim(), if (httpOnly) "" else value, domain, path, secure, httpOnly, sameSite, expires)
  }

  /**
   * The `name=value; name2=value2` header CookieManager.getCookie gives, where flags are unknown: every row reports
   * httpOnly (its value withheld), as cookies.ts asks of a platform that cannot tell.
   */
  fun parseHeader(header: String): List<Row> =
      header.split(';').mapNotNull { part ->
        val name = part.substringBefore('=').trim()
        if (name.isEmpty()) null else Row(name, "", "", "/", false, true, "", -1.0)
      }
}
