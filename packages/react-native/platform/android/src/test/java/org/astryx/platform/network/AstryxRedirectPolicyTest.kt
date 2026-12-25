// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.network

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxRedirectPolicyTest {
  private fun request(url: String = "https://app.example.com/a", method: String = "GET") =
      Request.Builder()
          .url(url)
          .header("Authorization", "Bearer t")
          .header("Cookie", "own=1")
          .header("X-Custom", "c")
          .header("Accept", "application/json")
          .header("User-Agent", "ua")
          .header("Content-Type", "application/json")
          .header(AstryxRedirectPolicy.MODE_HEADER, "follow")
          .method(method, if (method == "POST" || method == "PUT") "{}".toRequestBody() else null)
          .build()

  @Test
  fun sameOriginKeepsEveryHeaderButTheModeHeader() {
    val next = AstryxRedirectPolicy.nextRequest(request(), 307, "https://app.example.com/b".toHttpUrl(), 0)
    assertEquals("Bearer t", next.header("Authorization"))
    assertEquals("own=1", next.header("Cookie"))
    assertEquals("c", next.header("X-Custom"))
    assertNull(next.header(AstryxRedirectPolicy.MODE_HEADER))
  }

  @Test
  fun crossOriginKeepsOnlySafeHeaders() {
    for (target in listOf("https://other.example.com/b", "https://app.example.com:8443/b")) {
      val next = AstryxRedirectPolicy.nextRequest(request(), 302, target.toHttpUrl(), 0)
      assertNull(next.header("Authorization"))
      assertNull(next.header("Cookie"))
      assertNull(next.header("X-Custom"))
      assertEquals("application/json", next.header("Accept"))
      assertEquals("ua", next.header("User-Agent"))
      // A GET has no body to describe.
      assertNull(next.header("Content-Type"))
    }
    val put = AstryxRedirectPolicy.nextRequest(request(method = "PUT"), 307, "https://other.example.com/b".toHttpUrl(), 0)
    assertEquals("application/json", put.header("Content-Type"))
    assertEquals("PUT", put.method)
  }

  @Test
  fun postBecomesGetOn303And302() {
    for (code in listOf(301, 302, 303)) {
      val next = AstryxRedirectPolicy.nextRequest(request(method = "POST"), code, "https://app.example.com/b".toHttpUrl(), 0)
      assertEquals("GET", next.method)
      assertNull(next.body)
      assertNull(next.header("Content-Type"))
    }
    assertEquals("POST", AstryxRedirectPolicy.nextRequest(request(method = "POST"), 307, "https://app.example.com/b".toHttpUrl(), 0).method)
  }

  @Test
  fun refusesHttpsToHttpAndTooManyHops() {
    val downgrade = runCatching { AstryxRedirectPolicy.nextRequest(request(), 302, "http://app.example.com/b".toHttpUrl(), 0) }
    assertTrue(downgrade.exceptionOrNull() is AstryxRedirectPolicy.RedirectRefused)
    val loop = runCatching { AstryxRedirectPolicy.nextRequest(request(), 302, "https://app.example.com/b".toHttpUrl(), AstryxRedirectPolicy.MAX_REDIRECTS) }
    assertTrue(loop.exceptionOrNull() is AstryxRedirectPolicy.RedirectRefused)
    // http to https is fine.
    AstryxRedirectPolicy.nextRequest(request("http://app.example.com/a"), 301, "https://app.example.com/a".toHttpUrl(), 0)
  }

  @Test
  fun contentChosenMarkerIsReadByPresenceUnderAnySpelling() {
    val base = Request.Builder().url("https://app.example.com/a").build()
    assertFalse(AstryxRedirectPolicy.isContentChosen(base))
    for (name in listOf("x-astryx-no-identity", "X-ASTRYX-NO-IDENTITY", "x-Astryx-No-identity", AstryxRedirectPolicy.NO_IDENTITY_HEADER)) {
      for (value in listOf("0", "1")) {
        val marked = base.newBuilder().addHeader(name, value).build()
        assertTrue("$name: $value", AstryxRedirectPolicy.isContentChosen(marked))
        val stripped = AstryxRedirectPolicy.withoutPlatformHeaders(marked)
        assertFalse(AstryxRedirectPolicy.isContentChosen(stripped))
        assertEquals(0, stripped.headers.size)
      }
    }
    // A caller "0" beside the platform's "1": still content-chosen, and both are stripped.
    val both = base.newBuilder().addHeader("x-astryx-no-identity", "0").addHeader(AstryxRedirectPolicy.NO_IDENTITY_HEADER, "1").addHeader("Accept", "image/*").build()
    assertTrue(AstryxRedirectPolicy.isContentChosen(both))
    val clean = AstryxRedirectPolicy.withoutPlatformHeaders(both)
    assertEquals(listOf("Accept"), clean.headers.names().toList())
  }
}
