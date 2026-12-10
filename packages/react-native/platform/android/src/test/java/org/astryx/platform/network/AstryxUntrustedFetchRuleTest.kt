// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test of the identity-less request's rules (AstryxNetwork version 5, fetchUntrusted): https only, GET/HEAD only,
// the headers that never go on the wire, the caller's opt-in body cap — and the client's shape (no redirects, no cookie
// jar, no cache, the platform's default TLS socket factory: never the identity key manager).
package org.astryx.platform.network

import okhttp3.CookieJar
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxUntrustedFetchRuleTest {
  @Test
  fun onlyAnHttpsUrlWithAHostAndNoCredentialsIsAccepted() {
    assertEquals("https://example.com/a?b#c", AstryxUntrustedFetchRule.accept("https://example.com/a?b#c").first.toString())
    for (bad in listOf("http://example.com", "ftp://x", "/relative", "https://user:pw@example.com/", "not a url", "javascript:alert(1)", null)) {
      val (url, refusal) = AstryxUntrustedFetchRule.accept(bad)
      assertNull("$bad accepted", url)
      assertEquals("$bad", "invalid-url", refusal!!.reason)
    }
  }

  @Test
  fun onlyGetAndHeadAreSent() {
    assertEquals("GET", AstryxUntrustedFetchRule.method(null).first)
    assertEquals("HEAD", AstryxUntrustedFetchRule.method("head").first)
    assertEquals("invalid-request", AstryxUntrustedFetchRule.method("POST").second!!.reason)
  }

  @Test
  fun cookieProxyAndHopByHopHeadersNeverGoOnTheWire() {
    assertTrue(AstryxUntrustedFetchRule.sendsHeader("Accept", "text/html"))
    assertTrue("Authorization is the caller's choice", AstryxUntrustedFetchRule.sendsHeader("Authorization", "Bearer t"))
    for (name in listOf("Cookie", "cookie2", "Host", "Content-Length", "Connection", "Origin", "Referer", "Proxy-Authorization", "proxy-anything", "Transfer-Encoding", "")) {
      assertFalse(name, AstryxUntrustedFetchRule.sendsHeader(name, "x"))
    }
    assertFalse("a line break in a value", AstryxUntrustedFetchRule.sendsHeader("X-A", "a\r\nb"))
  }

  @Test
  fun theBodyCapIsTheCallersOnly() {
    assertFalse("no cap by default", AstryxUntrustedFetchRule.exceeds(Long.MAX_VALUE / 2, 0))
    assertFalse(AstryxUntrustedFetchRule.exceeds(1024, 1024))
    assertTrue(AstryxUntrustedFetchRule.exceeds(1025, 1024))
  }

  @Test
  fun theClientFollowsNoRedirectKeepsNoCookiesAndCachesNothing() {
    val method = AstryxUntrustedFetch::class.java.getDeclaredMethod("base").apply { isAccessible = true }
    val client = method.invoke(AstryxUntrustedFetch) as okhttp3.OkHttpClient
    assertFalse(client.followRedirects)
    assertFalse(client.followSslRedirects)
    assertEquals(CookieJar.NO_COOKIES, client.cookieJar)
    assertNull(client.cache)
    // The platform's default TLS, never AstryxIdentityKeyManager's factory (AstryxAppClientFactory installs that one on RN's clients only).
    assertFalse(client.sslSocketFactory.javaClass.name.startsWith("org.astryx."))
  }
}
