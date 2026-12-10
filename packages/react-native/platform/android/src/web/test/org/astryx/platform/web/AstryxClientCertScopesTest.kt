// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the serialised client-certificate answers (AstryxClientCertScopes): WebView remembers one answer per
// host and port for the whole process, so no scope may read another scope's answer (measured on an emulator: project B
// was served project A's certificate).
package org.astryx.platform.web

import org.astryx.platform.web.AstryxClientCertScopes.Gate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxClientCertScopesTest {
  private var clock = 1_000L
  private fun scopes() = AstryxClientCertScopes { clock }
  private val x = "client.badssl.com:443"

  /** A full request in [scope]: the gate, a clear when asked for, then the handshake's answer; whether it proceeded. */
  private fun AstryxClientCertScopes.load(scope: String, presents: Boolean): Pair<Gate, Boolean?> {
    val gate = beforeRequest(x, scope, waitMs = 0)
    if (gate == Gate.REFUSE) return gate to null
    if (gate == Gate.CLEAR) cleared(x, scope)
    var proceeded: Boolean? = null
    answer(x, scope, presents) { proceeded = it }
    return gate to proceeded
  }

  @Test
  fun aProceedIsNeverReadByAnotherScope() {
    val s = scopes()
    assertEquals(Gate.GO to true, s.load("preview-a", presents = true))
    // B (another namespace) must not be served A's remembered proceed: the table is cleared first, then B is asked.
    assertEquals(Gate.CLEAR to false, s.load("preview-b", presents = false))
  }

  @Test
  fun aCancelNeverBlocksAnotherScopesCertificate() {
    val s = scopes()
    assertEquals(Gate.GO to false, s.load("preview-b", presents = false))
    // A, later: B's remembered cancel is cleared first, so A is asked and presents.
    assertEquals(Gate.CLEAR to true, s.load("preview-a", presents = true))
  }

  @Test
  fun theAppsPinnedAndUnpinnedViewsAreTwoScopes() {
    val s = scopes()
    assertEquals(Gate.GO to true, s.load("app", presents = true))
    assertEquals(Gate.CLEAR to false, s.load("app:none", presents = false))
    assertEquals(Gate.CLEAR to true, s.load("app", presents = true))
  }

  @Test
  fun theSameScopeReusesItsAnswerWithoutAClear() {
    val s = scopes()
    s.load("preview-a", presents = true)
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-a", waitMs = 0))
  }

  @Test
  fun aSecondScopeWaitsWhileTheFirstIsUnansweredAndIsRefusedWhenItDoesNotSettle() {
    val s = scopes()
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-a", waitMs = 0)) // A in flight, not yet asked
    assertEquals(Gate.REFUSE, s.beforeRequest(x, "preview-b", waitMs = 0)) // fail closed, never sent unanswered
  }

  @Test
  fun aSecondScopeGoesAfterTheFirstIsAnsweredWithAClear() {
    val s = AstryxClientCertScopes() // real clock: the wait is real
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-a", waitMs = 0))
    var gate: Gate? = null
    val b = Thread { gate = s.beforeRequest(x, "preview-b", waitMs = 2_000) }
    b.start()
    Thread.sleep(100)
    assertTrue(b.isAlive) // waiting: A's answer is not recorded yet
    var proceeded = false
    s.answer(x, "preview-a", presents = true) { proceeded = it }
    b.join(2_000)
    assertTrue(proceeded) // no other scope in flight: A proceeds
    assertEquals(Gate.CLEAR, gate) // then B clears before its request goes out
  }

  @Test
  fun aHandshakeThatAsksWhileAnotherScopeIsInFlightIsNeverAProceed() {
    val s = scopes()
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-b", waitMs = 0)) // B in flight
    var proceeded: Boolean? = null
    s.answer(x, "preview-a", presents = true) { proceeded = it } // A's handshake asks (a retry or preconnect)
    assertEquals(false, proceeded) // cancel: B cannot read A's certificate from the table
    // B's request now goes without a certificate (it is not asked) and no longer blocks others; A's next request clears.
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-a", waitMs = 0))
    assertEquals(Gate.CLEAR, s.beforeRequest(x, "preview-b", waitMs = 0))
  }

  @Test
  fun aRequestThatNeverHandshakesStopsCountingAsInFlight() {
    val s = scopes()
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-a", waitMs = 0)) // e.g. served from the HTTP cache: never asked
    clock += 5_001
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-b", waitMs = 0))
  }

  @Test
  fun aHostNoNamespaceBoundIsNeverSerialised() {
    // No identity bound to the host: every answer there is `cancel`, so two scopes never wait, clear or get refused.
    val s = scopes().apply { presentable = { it != "cdn.example.com:443" } }
    val cdn = "cdn.example.com:443"
    assertEquals(Gate.GO, s.beforeRequest(cdn, "preview-a", waitMs = 0))
    assertEquals(Gate.GO, s.beforeRequest(cdn, "preview-b", waitMs = 0))
    s.answer(cdn, "preview-a", presents = false) {}
    assertEquals(Gate.GO, s.beforeRequest(cdn, "preview-b", waitMs = 0))
    // A bound host behaves exactly as before.
    assertEquals(Gate.GO, s.beforeRequest(x, "preview-a", waitMs = 0))
    assertEquals(Gate.REFUSE, s.beforeRequest(x, "preview-b", waitMs = 0))
  }

  @Test
  fun whileAProjectViewExistsNothingProceedsAndTheAppsAnswerIsClearedFirst() {
    val s = scopes()
    var clears = 0
    assertEquals(Gate.GO to true, s.load("app", presents = true)) // the app's pinned view presents
    s.projectViewOpened { done -> clears += 1; done() } // a project's view: the app's remembered proceed is cleared before it loads
    assertEquals(1, clears)
    assertEquals(Gate.GO to false, s.load("app", presents = true)) // the app's view now presents nothing
    s.projectViewOpened { done -> clears += 1; done() } // a second project view: nothing proceeded since, no clear
    assertEquals(1, clears)
    s.projectViewClosed { clears += 1 }
    assertEquals(1, clears) // one project view left: still nothing presented
    assertEquals(Gate.GO to false, s.load("app", presents = true))
    s.projectViewClosed { clears += 1 } // the last one went: answers cleared so the app is asked afresh
    assertEquals(2, clears)
    assertEquals(Gate.GO to true, s.load("app", presents = true))
  }

  @Test
  fun anAppAnswerDecidedAfterAProjectViewOpenedIsNeverAProceed() {
    val s = scopes()
    assertEquals(Gate.GO, s.beforeRequest(x, "app", waitMs = 0)) // the app's handshake asked; its lookup is running
    s.projectViewOpened { it() } // a project's view opens meanwhile (nothing proceeded yet: no clear)
    var proceeded: Boolean? = null
    s.answer(x, "app", presents = true) { proceeded = it }
    assertEquals(false, proceeded)
  }

  @Test
  fun aProjectViewWaitsForTheClearAndIsRefusedWhenItNeverReportsDone() {
    val s = scopes()
    s.load("app", presents = true)
    var done: (() -> Unit)? = null
    s.projectViewOpened { done = it } // WebView's clear runs; its callback has not come yet
    assertEquals(false, s.awaitClear(0)) // the project view's requests wait (and are refused at the bound)
    var ran = false
    s.whenCleared({ it.run() }) { ran = true }
    done!!()
    Thread.sleep(100)
    assertEquals(true, s.awaitClear(0))
    assertTrue(ran) // its deferred first load runs once the clear is done
  }

  @Test
  fun keysAreHttpsHostAndPort() {
    assertEquals("client.badssl.com:443", AstryxWebNavigation.answerKey("https", "Client.BadSSL.com", -1))
    assertEquals("client.badssl.com:8443", AstryxWebNavigation.answerKey("https", "client.badssl.com", 8443))
    assertEquals(null, AstryxWebNavigation.answerKey("http", "client.badssl.com", -1))
    assertEquals("preview-a:none", AstryxWebNavigation.presentationScope("preview-a", "app", false, null, "https://x.example.com"))
    assertEquals("app", AstryxWebNavigation.presentationScope("app", "app", true, "https://x.example.com", "https://x.example.com"))
    assertEquals("app:none", AstryxWebNavigation.presentationScope("app", "app", true, "https://x.example.com", "https://y.example.com"))
  }
}
