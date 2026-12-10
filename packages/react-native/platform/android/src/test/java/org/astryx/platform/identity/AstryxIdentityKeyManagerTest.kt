// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the identity socket factory's context replacement (AstryxIdentityKeyManager): a client built once
// keeps working across identity changes, and every connection after a change goes through a NEW SSLContext (an empty
// session cache), so no session resumed from before the change — which would keep the old client certificate, or none
// (TLS 1.3 tickets are not in the session context's ids) — can be used. The handshake itself is emulator evidence
// (README "SSO in Preview (generic)": client.badssl.com 400 → bind → 200 → remove → 400 in one process).
package org.astryx.platform.identity

import javax.net.ssl.SSLContext
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxIdentityKeyManagerTest {
  private fun newContext(): Pair<SSLContext, javax.net.ssl.X509TrustManager> {
    val trust = AstryxIdentityKeyManager.defaultTrustManager()
    val ssl = SSLContext.getInstance("TLS")
    ssl.init(null, arrayOf(trust), null)
    return ssl to trust
  }

  @Test
  fun aChangeReplacesTheContextBehindAnAlreadyBuiltFactory() {
    val ns = "test-replace-${System.nanoTime()}"
    val made = ArrayList<SSLContext>()
    val make = { newContext().also { made.add(it.first) } }
    val (factory, _) = AstryxIdentityKeyManager.socketFactoryFor(ns, make)
    factory.defaultCipherSuites // uses the current context
    assertEquals(1, made.size)
    assertTrue(AstryxIdentityKeyManager.hasContext(ns))
    // An identity or binding change (AstryxIdentityStore's listener):
    AstryxIdentityKeyManager.invalidateSessions(ns)
    assertFalse(AstryxIdentityKeyManager.hasContext(ns))
    // The same factory (held by an OkHttp client built before the change) now goes to a new context.
    factory.supportedCipherSuites
    assertEquals(2, made.size)
    assertNotSame(made[0], made[1])
    AstryxIdentityKeyManager.invalidateSessions(ns)
  }

  @Test
  fun withoutAChangeTheContextIsReused() {
    val ns = "test-reuse-${System.nanoTime()}"
    val made = ArrayList<SSLContext>()
    val (a, _) = AstryxIdentityKeyManager.socketFactoryFor(ns) { newContext().also { made.add(it.first) } }
    val (b, _) = AstryxIdentityKeyManager.socketFactoryFor(ns) { newContext().also { made.add(it.first) } }
    a.defaultCipherSuites
    b.defaultCipherSuites
    assertEquals(1, made.size)
    AstryxIdentityKeyManager.invalidateSessions(ns)
  }

  @Test
  fun invalidatingANamespaceWithoutAContextDoesNothing() {
    AstryxIdentityKeyManager.invalidateSessions("never-used-${System.nanoTime()}")
  }

  @Test
  fun aChangeClosesEverySocketMadeBeforeIt() {
    val ns = "test-close-${System.nanoTime()}"
    val (factory, _) = AstryxIdentityKeyManager.socketFactoryFor(ns) { newContext() }
    val before = factory.createSocket()
    val alsoBefore = factory.createSocket()
    assertFalse(before.isClosed)
    AstryxIdentityKeyManager.invalidateSessions(ns)
    // Idle, busy or mid-handshake alike: a socket that could present the old answer is closed.
    assertTrue(before.isClosed)
    assertTrue(alsoBefore.isClosed)
    val after = factory.createSocket()
    assertFalse(after.isClosed)
    after.close()
    AstryxIdentityKeyManager.invalidateSessions(ns)
  }

  @Test
  fun aSocketWhoseGenerationWasReplacedWhileBeingMadeIsClosedAndRefused() {
    val generation = AstryxIdentityKeyManager.Companion.Generation(newContext().first, AstryxIdentityKeyManager.defaultTrustManager())
    val factory = NamespaceSocketFactory({ generation }, { false })
    try {
      factory.createSocket()
      org.junit.Assert.fail("expected an IOException")
    } catch (expected: java.io.IOException) {
      assertTrue(generation.sockets.all { it.isClosed })
    }
  }

  @Test
  fun theForwardingFactoryUsesTheCurrentGenerationOnEveryCall() {
    var current = AstryxIdentityKeyManager.Companion.Generation(newContext().first, AstryxIdentityKeyManager.defaultTrustManager())
    val first = current
    val factory = NamespaceSocketFactory({ current }, { it === current })
    val a = factory.createSocket()
    current = AstryxIdentityKeyManager.Companion.Generation(newContext().first, AstryxIdentityKeyManager.defaultTrustManager())
    val b = factory.createSocket()
    assertTrue(a in first.sockets)
    assertTrue(b in current.sockets)
    assertFalse(b in first.sockets)
    a.close()
    b.close()
  }
}
