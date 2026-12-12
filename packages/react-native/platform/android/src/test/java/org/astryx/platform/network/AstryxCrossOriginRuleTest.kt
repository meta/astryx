// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the redirect rule (AstryxCrossOriginRule; the XCTest target runs the same vectors on iOS).
package org.astryx.platform.network

import java.net.URI
import org.astryx.platform.network.AstryxCrossOriginRule.Hop
import org.astryx.platform.network.AstryxCrossOriginRule.Mode
import org.astryx.platform.network.AstryxCrossOriginRule.Outcome
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxCrossOriginRuleTest {
  private val headers =
      listOf(
          "Authorization" to "Bearer t",
          "Proxy-Authorization" to "Basic p",
          "Cookie" to "sid=1",
          "Accept" to "application/pdf",
          "Accept-Language" to "en",
          "User-Agent" to "Astryx",
          "Range" to "bytes=0-",
          "If-None-Match" to "\"e\"",
          "X-Api-Key" to "k",
      )
  private val get = Hop(URI("https://files.example.com/a"), "GET", headers, hasBody = false)

  private fun next(from: Hop, status: Int, location: String, mode: Mode = Mode.FOLLOW, hops: Int = 0) =
      AstryxCrossOriginRule.next(from, status, URI(location), mode, hops)

  @Test
  fun aDownloadNeverSendsAHandSetOrigin() {
    org.junit.Assert.assertFalse(AstryxCrossOriginRule.downloadHeaderAllowed("Origin"))
    org.junit.Assert.assertFalse(AstryxCrossOriginRule.downloadHeaderAllowed(" ORIGIN "))
    org.junit.Assert.assertFalse(AstryxCrossOriginRule.downloadHeaderAllowed("origin"))
    org.junit.Assert.assertFalse(AstryxCrossOriginRule.downloadHeaderAllowed(""))
    org.junit.Assert.assertTrue(AstryxCrossOriginRule.downloadHeaderAllowed("Accept"))
    org.junit.Assert.assertTrue(AstryxCrossOriginRule.downloadHeaderAllowed("Origin-Agent"))
    org.junit.Assert.assertFalse(AstryxCrossOriginRule.downloadHeaderAllowed("x-astryx-origin"))
  }

  @Test
  fun originsCompareSchemeHostAndPort() {
    assertTrue(AstryxCrossOriginRule.sameOrigin(URI("https://a.example.com/x"), URI("https://A.example.com:443/y")))
    assertFalse(AstryxCrossOriginRule.sameOrigin(URI("https://a.example.com"), URI("https://b.example.com")))
    assertFalse(AstryxCrossOriginRule.sameOrigin(URI("https://a.example.com"), URI("https://a.example.com:8443")))
    assertFalse(AstryxCrossOriginRule.sameOrigin(URI("http://a.example.com"), URI("https://a.example.com")))
  }

  @Test
  fun sameOriginHopKeepsEveryHeader() {
    val outcome = next(get, 302, "https://files.example.com/b") as Outcome.Next
    assertEquals(headers, outcome.hop.headers)
    assertEquals("GET", outcome.hop.method)
  }

  @Test
  fun crossOriginHopDropsCredentialsAndUnsafeHeaders() {
    val outcome = next(get, 302, "https://cdn.example.net/b") as Outcome.Next
    assertEquals(listOf("Accept", "Accept-Language", "User-Agent", "Range", "If-None-Match"), outcome.hop.headers.map { it.first })
  }

  @Test
  fun httpsToHttpIsRefusedInEveryMode() {
    for (mode in Mode.values()) assertTrue(next(get, 302, "http://files.example.com/b", mode) is Outcome.Refused)
  }

  @Test
  fun modesSameOriginAndError() {
    assertTrue(next(get, 302, "https://cdn.example.net/b", Mode.SAME_ORIGIN) is Outcome.Refused)
    assertTrue(next(get, 302, "https://files.example.com/b", Mode.SAME_ORIGIN) is Outcome.Next)
    assertTrue(next(get, 302, "https://files.example.com/b", Mode.ERROR) is Outcome.Refused)
    assertEquals(Mode.FOLLOW, AstryxCrossOriginRule.mode(null))
    assertEquals(Mode.SAME_ORIGIN, AstryxCrossOriginRule.mode("same-origin"))
    assertNull(AstryxCrossOriginRule.mode("manual"))
  }

  @Test
  fun atMostTwentyHops() {
    assertTrue(next(get, 302, "https://files.example.com/b", hops = 19) is Outcome.Next)
    assertTrue(next(get, 302, "https://files.example.com/b", hops = 20) is Outcome.Refused)
  }

  @Test
  fun postBecomesGetOn303AndOn301Or302() {
    val post = Hop(URI("https://files.example.com/a"), "POST", listOf("Content-Type" to "application/json", "Accept" to "*/*"), hasBody = true)
    for (status in listOf(301, 302, 303)) {
      val outcome = next(post, status, "https://files.example.com/b") as Outcome.Next
      assertEquals("GET", outcome.hop.method)
      assertFalse(outcome.hop.hasBody)
      assertEquals(listOf("Accept"), outcome.hop.headers.map { it.first })
    }
    val kept = next(post, 307, "https://cdn.example.net/b") as Outcome.Next
    assertEquals("POST", kept.hop.method)
    assertEquals(listOf("Content-Type", "Accept"), kept.hop.headers.map { it.first })
  }

  @Test
  fun aLocationWithoutHttpIsRefused() {
    assertTrue(AstryxCrossOriginRule.next(get, 302, null, Mode.FOLLOW, 0) is Outcome.Refused)
    assertTrue(next(get, 302, "ftp://files.example.com/b") is Outcome.Refused)
  }
}
