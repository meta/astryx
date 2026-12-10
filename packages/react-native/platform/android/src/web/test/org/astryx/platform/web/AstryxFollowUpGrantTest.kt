// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM vectors for AstryxAuthSession version 5's follow-up grant on Android (AstryxFollowUpGrants.kt), as iOS's
// AstryxFollowUpGrants: one consent covers a sign-in and the one stateless follow-up it declares, bound to the namespace,
// its recorded origin, the follow-up's callback host and destination prefix; armed by the first sign-in's success, 20 s
// on the monotonic clock, single-use. The sheet and the Auth Tab are checked on the emulator.
package org.astryx.platform.web

import org.astryx.platform.ConsentRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxFollowUpGrantTest {
  private val ns = "preview-0123456789abcdef"
  private val origin = "https://preview.example.com"
  private val t0 = 1_000_000L

  private fun location(text: String = "https://enroll.example/cert") = AstryxFollowUpGrants.parseLocation(text)!!

  /** A declaring flight allowed and succeeded at [t0]: its grant held and armed. */
  private fun armed(prefix: String = "https://enroll.example/cert") {
    assertTrue(AstryxFollowUpGrants.hold(ns, origin, "CERT", location(prefix)))
    AstryxFollowUpGrants.settled(ns, succeeded = true, now = t0)
  }

  @After
  fun tearDown() {
    AstryxFollowUpGrants.clear(ns)
    AstryxFollowUpGrants.clear("preview-other")
  }

  @Test
  fun aMatchingFollowUpIsConsumedOnce() {
    armed()
    assertTrue(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert/sign?csr=1", origin, t0 + 1_000))
    // Single-use: the same follow-up again asks.
    assertFalse(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert/sign?csr=1", origin, t0 + 2_000))
    assertNull(AstryxFollowUpGrants.peek(ns))
  }

  @Test
  fun theExactPrefixAndADefaultPortSpellingMatch() {
    armed()
    assertTrue(AstryxFollowUpGrants.consume(ns, "cert", "https://ENROLL.example:443/cert", origin, t0 + 1))
    armed("https://enroll.example:8443/cert/")
    assertTrue(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example:8443/cert/x", origin, t0 + 1))
  }

  @Test
  fun aMismatchUsesTheGrantUpToo() {
    armed()
    // Any start of the namespace takes an armed grant, matched or not: a wrong host spends it.
    assertFalse(AstryxFollowUpGrants.consume(ns, "other", "https://enroll.example/cert", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert", origin, t0 + 2))
  }

  @Test
  fun anotherHostOriginPortOrPathIsRefused() {
    val grant = run {
      armed()
      AstryxFollowUpGrants.take(ns)!!
    }
    val ok = "https://enroll.example/cert/sign"
    assertTrue(AstryxFollowUpGrants.matches(grant, "cert", ok, origin, t0 + 1))
    // The policy stays final: a sign-in blocked now is not opened by the armed grant.
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", ok, origin, t0 + 1, blocked = true))
    // Another callback host, or none.
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert2", ok, origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, null, ok, origin, t0 + 1))
    // Another recorded origin, or none (the project reloaded from elsewhere).
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", ok, "https://evil.example", t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", ok, "https://preview.example.com:8443", t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", ok, null, t0 + 1))
    // Another port, host or scheme.
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://enroll.example:8443/cert/sign", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://other.example/cert/sign", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "http://enroll.example/cert/sign", origin, t0 + 1))
    // Off the prefix: not at a segment boundary, above it, or read ambiguously.
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://enroll.example/cert-other", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://enroll.example/certificate", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://enroll.example/", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://enroll.example/cert/../admin", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://enroll.example/cert%2fx", origin, t0 + 1))
    assertFalse(AstryxFollowUpGrants.matches(grant, "cert", "https://user@enroll.example/cert", origin, t0 + 1))
  }

  @Test
  fun anotherNamespaceHasNoGrant() {
    armed()
    assertFalse(AstryxFollowUpGrants.consume("preview-other", "cert", "https://enroll.example/cert", origin, t0 + 1))
    assertNotNull(AstryxFollowUpGrants.peek(ns))
  }

  @Test
  fun anExpiredGrantIsRefused() {
    armed()
    assertFalse(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert", origin, t0 + AstryxFollowUpGrants.LIFETIME_MS))
    armed()
    assertTrue(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert", origin, t0 + AstryxFollowUpGrants.LIFETIME_MS - 1))
  }

  @Test
  fun aFailedFirstSignInLeavesNoGrant() {
    assertTrue(AstryxFollowUpGrants.hold(ns, origin, "cert", location()))
    AstryxFollowUpGrants.settled(ns, succeeded = false, now = t0)
    assertNull(AstryxFollowUpGrants.peek(ns))
    assertFalse(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert", origin, t0 + 1))
  }

  @Test
  fun anUnarmedGrantNeitherMatchesNorIsTaken() {
    // The first sign-in is still in flight: its grant is held, never usable, and a start does not take it.
    assertTrue(AstryxFollowUpGrants.hold(ns, origin, "cert", location()))
    assertNull(AstryxFollowUpGrants.take(ns))
    assertFalse(AstryxFollowUpGrants.matches(AstryxFollowUpGrants.peek(ns)!!, "cert", "https://enroll.example/cert", origin, t0))
    assertNotNull(AstryxFollowUpGrants.peek(ns))
  }

  @Test
  fun noRecordedOriginHoldsNoGrant() {
    assertFalse(AstryxFollowUpGrants.hold(ns, null, "cert", location()))
    assertFalse(AstryxFollowUpGrants.hold(ns, "", "cert", location()))
    AstryxFollowUpGrants.settled(ns, succeeded = true, now = t0)
    assertNull(AstryxFollowUpGrants.peek(ns))
  }

  @Test
  fun theNamespaceClearerDropsAnArmedGrant() {
    armed()
    AstryxFollowUpGrants.clear(ns)
    assertFalse(AstryxFollowUpGrants.consume(ns, "cert", "https://enroll.example/cert", origin, t0 + 1))
  }

  @Test
  fun theDestinationIsReadStrictlyAsHttpsWithANamedHost() {
    assertEquals(FollowUpLocation("enroll.example", 443, "/cert/", "https://enroll.example/cert/"), AstryxFollowUpGrants.parseLocation("https://Enroll.example:443/cert/?q=1#f"))
    assertEquals("enroll.example:8443", AstryxFollowUpGrants.parseLocation("https://enroll.example:8443/cert")!!.shown)
    assertEquals("enroll.example", location().shown)
    for (bad in listOf("http://enroll.example/cert", "https://127.0.0.1/cert", "https://a.1/cert", "https://0x7f000001/cert", "https://user@enroll.example/cert", "https://enroll.example/a/../cert", "https://enroll.example:0443/cert", "https://enroll.example./cert", "https://enroll.example\\cert", "", "cert")) {
      assertNull(bad, AstryxFollowUpGrants.parseLocation(bad))
    }
  }

  @Test
  fun aDeclaringFlightRecordsNoSignInGrant() {
    val url = "https://sso.example/authorize?client_id=7&state=0123456789abcdef"
    val client = AstryxAuthSessionModule.canonicalClient(null, url)
    val declaring = AstryxAuthSessionModule.consentRequest("detail", stateless = false, url = url, client = client, declaresFollowUp = true)
    // No consent grant key or client, asked like a plain sign-in (a trusted origin skips it).
    assertNull(declaring.grantKey)
    assertNull(declaring.grantClient)
    assertTrue(declaring.declaresFollowUp)
    assertFalse(declaring.alwaysAsk)
    assertNull(declaring.rememberKey)
    // A plain stateful sign-in still records one for its destination origin and client; a stateless one always asks.
    val plain = AstryxAuthSessionModule.consentRequest("detail", stateless = false, url = url, client = client, declaresFollowUp = false)
    assertEquals(ConsentRequest(detail = "detail", alwaysAsk = false, grantKey = "https://sso.example", grantClient = "7"), plain)
    assertTrue(AstryxAuthSessionModule.consentRequest("detail", stateless = true, url = url, client = client, declaresFollowUp = false).alwaysAsk)
  }

  @Test
  fun theSheetNamesBothSteps() {
    assertEquals(
        "Opens sso.example for client “7” and returns to astryx://__sso__, then opens enroll.example:8443 to enroll a certificate and returns to astryx://cert.",
        AstryxAuthSessionModule.followUpDetail("sso.example", "7", "astryx://__sso__", AstryxFollowUpGrants.parseLocation("https://enroll.example:8443/cert")!!, "astryx://cert"))
    assertEquals(
        "Opens sso.example:8443 and returns to astryx://__sso__, then opens enroll.example to enroll a certificate and returns to astryx://cert.",
        AstryxAuthSessionModule.followUpDetail("sso.example:8443", null, "astryx://__sso__", location(), "astryx://cert"))
  }
}
