// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.network

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxCookieRulesTest {
  private fun req(
      url: String = "https://app.example.com/a",
      name: String = "session",
      value: String = "abc",
      path: String = "/",
      domain: String = "",
      secure: Boolean = true,
      httpOnly: Boolean = true,
      sameSite: String = "lax",
      expires: Double = -1.0,
  ) = AstryxCookieRules.Request(url, name, value, path, domain, secure, httpOnly, sameSite, expires)

  @Test
  fun acceptsTheDefaults() = assertNull(AstryxCookieRules.check(req()))

  @Test
  fun refusesBadParts() {
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(url = "ftp://x.com/"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(name = "a b"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(value = "a;b"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(path = "x"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(sameSite = "none", secure = false))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(domain = "other.com"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(domain = "com"))?.first)
    // A parent that is not a public suffix is allowed by the platform's table; without the table (a JVM test without the
    // resource) it fails closed: host-only cookies only.
    val table = AstryxPublicSuffix.table().version.isNotEmpty()
    assertEquals(table && !AstryxPublicSuffix.isPublicSuffix("example.com"), AstryxCookieRules.check(req(domain = "example.com")) == null)
  }

  @Test
  fun setCookieLineCarriesEveryAttribute() {
    val line = AstryxCookieRules.setCookieLine(req(domain = "example.com", expires = 0.0))
    assertTrue(line.startsWith("session=abc; Path=/; Domain=example.com; Secure; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT"))
    assertFalse(AstryxCookieRules.setCookieLine(req(httpOnly = false, secure = false)).contains("HttpOnly"))
  }

  @Test
  fun parsesCookieInfoAndWithholdsHttpOnlyValues() {
    val row = AstryxCookieRules.parseInfo("session=abc; domain=.example.com; path=/api; secure; httponly; samesite=strict")!!
    assertEquals("session", row.name)
    assertEquals("", row.value)
    assertEquals(".example.com", row.domain)
    assertEquals("/api", row.path)
    assertTrue(row.secure && row.httpOnly)
    assertEquals("strict", row.sameSite)
    assertEquals("v", AstryxCookieRules.parseInfo("theme=v; path=/")!!.value)
    assertNull(AstryxCookieRules.parseInfo("=v"))
  }

  @Test
  fun headerRowsAreTreatedAsHttpOnly() {
    val rows = AstryxCookieRules.parseHeader("a=1; b=2")
    assertEquals(listOf("a", "b"), rows.map { it.name })
    assertTrue(rows.all { it.httpOnly && it.value.isEmpty() })
  }

  @Test
  fun prefixesAndSecureFollowRfc6265bis() {
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(name = "__Host-s", path = "/sub"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(name = "__Host-s", secure = false))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(name = "__Secure-s", secure = false))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(url = "http://localhost/", name = "__Host-s", path = "/a"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(url = "http://app.example.com/", secure = true))?.first)
    assertNull(AstryxCookieRules.check(req(url = "http://127.0.0.1:9/", secure = true)))
    assertNull(AstryxCookieRules.check(req(name = "__host-s")))
  }

  @Test
  fun ipHostsTakeNoParentDomainAndTheHostItselfIsHostOnly() {
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(url = "https://1.2.3.4/", domain = "2.3.4"))?.first)
    assertEquals("invalid-cookie", AstryxCookieRules.check(req(url = "https://[::1]/", domain = "1]"))?.first)
    val own = req(url = "https://app.example.com/", domain = "app.example.com")
    assertNull(AstryxCookieRules.check(own))
    assertEquals("", AstryxCookieRules.storedDomain(own))
    assertFalse(AstryxCookieRules.setCookieLine(own).contains("Domain="))
  }

  // The web view's session cookies (AstryxWebSessions.create before the page is known; AstryxWebView's flat
  // `sessionCookies` for the page, whose scheme and host the view parsed) go through the same rule, answered in the web
  // view's vocabulary. The XCTest twin (AstryxPlatformSecurityTests, the one cookie rule) holds the same vectors as URLs.
  private fun session(scheme: String? = "https", host: String? = "a.example", name: String = "sid", value: String = "v", domain: String = "a.example", path: String = "/") =
      AstryxCookieRules.checkSessionCookie(scheme, host, name, value, domain, path)

  @Test
  fun sessionCookiesFollowTheOneCookieRule() {
    assertNull(session())
    assertNull(session(scheme = null, host = null)) // AstryxWebSessions.create: the cookie's own host stands in for the page
    assertNull(session(value = "")) // cookie-octets may be empty, as in the jar
    assertNull(session(value = "a".repeat(5000))) // no size cap of the platform's own
    assertNull(session(path = "/app/a b")) // a path may hold a space (RFC 6265 path-value)
    // The jar's rules the view's old flat rule lacked: the `__Host-` prefix and the cookie-octet set.
    assertEquals("invalid-config", session(name = "__Host-s", path = "/sub")?.first)
    assertNull(session(name = "__Host-s"))
    assertNull(session(name = "__Secure-s", path = "/sub"))
    assertEquals("invalid-config", session(value = "a\"b")?.first)
    assertEquals("invalid-config", session(value = "a\\b")?.first)
    assertEquals("invalid-config", session(value = "a;b")?.first)
    assertEquals("invalid-config", session(value = "a,b")?.first)
    assertEquals("invalid-config", session(value = "a b")?.first)
    assertEquals("invalid-config", session(value = "a\nb")?.first)
    assertEquals("invalid-config", session(name = "")?.first)
    assertEquals("invalid-config", session(name = "a=b")?.first)
    assertEquals("invalid-config", session(name = "a b")?.first)
    assertEquals("invalid-config", session(name = "a(b)")?.first)
    assertEquals("invalid-config", session(path = "app")?.first)
    assertEquals("invalid-config", session(path = "")?.first)
    assertEquals("invalid-config", session(path = "/a;b")?.first)
  }

  @Test
  fun sessionCookiesAreHostOnlyForExactlyTheHttpsPage() {
    assertEquals("invalid-config", session(domain = "")?.first)
    assertEquals("invalid-config", session(domain = ".a.example")?.first)
    assertEquals("invalid-config", session(domain = "a example")?.first)
    assertEquals("invalid-config", session(domain = "b.example")?.first) // another host
    assertEquals("invalid-config", session(domain = "example")?.first) // a parent: the jar would allow a registrable parent, a session cookie never
    assertNull(session(domain = "A.Example")) // compared lower-cased
    assertEquals("invalid-config", session(scheme = "http")?.first)
    assertEquals("invalid-config", session(scheme = "http", host = "localhost", domain = "localhost")?.first) // https only, no loopback exception for a page
    assertEquals("invalid-config", session(scheme = "ftp")?.first)
    assertEquals("invalid-config", session(scheme = "https", host = "")?.first) // a page without a host
    assertEquals("invalid-config", session(scheme = null, host = "a.example")?.first) // a page without a scheme
    assertNull(session(host = "A.EXAMPLE")) // the page's host compared lower-cased too (a port is not part of the host)
    assertEquals("Session cookies need an https page", session(scheme = "http")?.second)
    assertEquals("domain: exactly the page's host", session(domain = "b.example")?.second)
  }
}
