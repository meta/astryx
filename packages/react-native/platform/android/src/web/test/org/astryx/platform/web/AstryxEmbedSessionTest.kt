// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the embedded-session rules (AstryxEmbedSession): the pin's path prefix, the history rule, user
// agents and the refused ephemeral change. The session cookies' rule is the platform's one cookie rule
// (network/AstryxCookieRules.checkSessionCookie; its vectors are AstryxCookieRulesTest's). Cookie stores, profiles and
// navigation are emulator evidence.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxEmbedSessionTest {
  @Test
  fun pathPrefixesMatchWholeSegments() {
    assertTrue(AstryxEmbedSession.pathUnderPrefix("/anything", "/"))
    assertTrue(AstryxEmbedSession.pathUnderPrefix("/docs", "/docs"))
    assertTrue(AstryxEmbedSession.pathUnderPrefix("/docs/a/b", "/docs"))
    assertFalse(AstryxEmbedSession.pathUnderPrefix("/docsx", "/docs"))
    assertTrue(AstryxEmbedSession.pathUnderPrefix("/docs/", "/docs/"))
    assertTrue(AstryxEmbedSession.pathUnderPrefix("/docs", "/docs/"))
    assertFalse(AstryxEmbedSession.pathUnderPrefix("/docs%2F..%2Fadmin", "/docs/"))
    assertFalse(AstryxEmbedSession.pathUnderPrefix("/other", "/docs"))
    assertTrue(AstryxEmbedSession.pathUnderPrefix("", "/"))
  }

  @Test
  fun settingOrChangingAPinClearsTheHistoryButRemovingOneDoesNot() {
    val docs = AstryxEmbedSession.pinKey("https://a.example", "/docs")
    val root = AstryxEmbedSession.pinKey("https://a.example", null)
    assertEquals("https://a.example|/docs", docs)
    assertEquals("https://a.example|/", root)
    assertEquals(null, AstryxEmbedSession.pinKey(null, "/docs"))
    assertTrue(AstryxEmbedSession.shouldClearHistory(null, docs))
    assertTrue(AstryxEmbedSession.shouldClearHistory(root, docs))
    assertTrue(AstryxEmbedSession.shouldClearHistory(docs, AstryxEmbedSession.pinKey("https://b.example", "/docs")))
    assertFalse(AstryxEmbedSession.shouldClearHistory(docs, docs))
    assertFalse(AstryxEmbedSession.shouldClearHistory(docs, null))
    assertFalse(AstryxEmbedSession.shouldClearHistory(null, null))
  }

  @Test
  fun changingEphemeralOnALiveViewIsRefusedAsInvalidConfig() {
    assertNull(AstryxEmbedSession.ephemeralChange(built = true, next = true))
    assertNull(AstryxEmbedSession.ephemeralChange(built = false, next = false))
    assertEquals("invalid-config", AstryxEmbedSession.ephemeralChange(built = true, next = false)?.first)
    assertEquals("invalid-config", AstryxEmbedSession.ephemeralChange(built = false, next = true)?.first)
    assertTrue(AstryxEmbedSession.ephemeralChange(built = false, next = true)!!.second.contains("mount a new view"))
  }

  @Test
  fun sessionCookieValuesNeverAppearInToString() {
    val cookie = SessionCookie("sid", "secret-value", "example.com", "/")
    assertFalse(cookie.toString().contains("secret-value"))
    assertFalse(cookie.toString().contains("sid"))
  }

  @Test
  fun userAgentsArePrintableAsciiAndTheCustomOneWins() {
    assertTrue(AstryxEmbedSession.userAgentText("MyApp/1.2 (test)"))
    assertTrue(AstryxEmbedSession.userAgentText(""))
    assertFalse(AstryxEmbedSession.userAgentText("MyApp/1.2\r\nX-Injected: 1"))
    assertFalse(AstryxEmbedSession.userAgentText("App\u00e9"))
    assertFalse(AstryxEmbedSession.userAgentText("tab\there"))
    assertEquals("Base/1", AstryxEmbedSession.userAgent("Base/1", null, null))
    assertEquals("Base/1 MyApp/2", AstryxEmbedSession.userAgent("Base/1", "MyApp/2", null))
    assertEquals("Custom/3", AstryxEmbedSession.userAgent("Base/1", "MyApp/2", "Custom/3"))
    assertEquals("Base/1", AstryxEmbedSession.userAgent("Base/1", "", ""))
  }
}
