// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.network

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxRequestOriginTest {
  private fun request(url: String, vararg headers: Pair<String, String>) =
      Request.Builder().url(url).apply { for ((n, v) in headers) header(n, v) }.build()

  @Test
  fun selfIsTheUrlsOwnOriginAndAHandSetOneIsDropped() {
    val mode = AstryxRequestOrigin.MODE_HEADER to "self"
    val out = AstryxRequestOrigin.withOrigin(request("https://app.example.com/x", mode, "Origin" to "https://evil.example"), "http://127.0.0.1:8081")
    assertEquals("https://app.example.com", out.header("Origin"))
    assertEquals(listOf("https://app.example.com"), out.headers("Origin"))
    assertEquals("http://h:8080", AstryxRequestOrigin.withOrigin(request("http://h:8080/", mode), null).header("Origin"))
    // A handshake defaults to self.
    assertEquals("http://h:8080", AstryxRequestOrigin.withOrigin(request("http://h:8080/"), null, defaultMode = "self").header("Origin"))
    assertEquals("https://h", AstryxRequestOrigin.originOf("wss", "h", 443))
    assertEquals("http://[::1]:9", AstryxRequestOrigin.originOf("ws", "::1", 9))
  }

  @Test
  fun fetchSendsNoOriginUnlessAsked() {
    // React Native's fetch sends none; a hand-set one is still dropped.
    val out = AstryxRequestOrigin.withOrigin(request("https://app.example.com/x", "Origin" to "https://evil.example"), "http://127.0.0.1:8081")
    assertNull(out.header("Origin"))
    val bogus = AstryxRequestOrigin.withOrigin(request("https://app.example.com/x", AstryxRequestOrigin.MODE_HEADER to "other"), "http://127.0.0.1:8081")
    assertNull(bogus.header("Origin"))
    assertNull(bogus.header(AstryxRequestOrigin.MODE_HEADER))
  }

  @Test
  fun projectIsTheRecordedOriginOrNone() {
    val asked = request("https://app.example.com/x", AstryxRequestOrigin.MODE_HEADER to "project", "Origin" to "https://evil.example")
    val withRecord = AstryxRequestOrigin.withOrigin(asked, "http://127.0.0.1:8081")
    assertEquals("http://127.0.0.1:8081", withRecord.header("Origin"))
    assertNull(withRecord.header(AstryxRequestOrigin.MODE_HEADER))
    val none = AstryxRequestOrigin.withOrigin(asked, null)
    assertNull(none.header("Origin"))
    AstryxRequestOrigin.record("preview-test", "http://127.0.0.1:8082/index.bundle?platform=android")
    assertEquals("http://127.0.0.1:8082", AstryxRequestOrigin.recorded("preview-test"))
  }

  @Test
  fun setCookieNeverReachesJavaScriptIncludingAManual302() {
    val response =
        Response.Builder()
            .request(request("https://app.example.com/login"))
            .protocol(Protocol.HTTP_1_1)
            .code(302)
            .message("Found")
            .header("Location", "/home")
            .addHeader("Set-Cookie", "s=1; HttpOnly")
            .addHeader("set-cookie2", "t=2")
            .build()
    val out = AstryxRequestOrigin.withoutSetCookie(response)
    assertNull(out.header("Set-Cookie"))
    assertNull(out.header("Set-Cookie2"))
    assertEquals("/home", out.header("Location"))
    assertEquals(302, out.code)
  }

  @Test
  fun theOriginModeRidesACrossOriginHop() {
    val first = request("https://app.example.com/a", AstryxRequestOrigin.MODE_HEADER to "project", "Origin" to "https://evil.example")
    val next = AstryxRedirectPolicy.nextRequest(first, 302, "https://other.example.com/b".toHttpUrl(), 0)
    assertEquals("project", next.header(AstryxRequestOrigin.MODE_HEADER))
    assertNull(next.header("Origin"))
    assertTrue(AstryxRequestOrigin.withOrigin(next, "http://127.0.0.1:8081").header("Origin") == "http://127.0.0.1:8081")
  }
}
