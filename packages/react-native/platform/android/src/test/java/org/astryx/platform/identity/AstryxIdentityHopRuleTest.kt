// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test of the identity redirect rule: a namespace's TLS identity is presented only to the host
// the app's code asked for; the identity-less client variant keeps everything but the TLS identity; the app client
// factory turns a client with an identity into one the policy follows hop by hop with the guard.
package org.astryx.platform.identity

import java.security.KeyStore
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509TrustManager
import okhttp3.CookieJar
import okhttp3.Headers
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import org.astryx.platform.network.AstryxAppClientFactory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxIdentityHopRuleTest {
  private fun trust(): X509TrustManager {
    val factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
    factory.init(null as KeyStore?)
    return factory.trustManagers.filterIsInstance<X509TrustManager>().first()
  }

  @Test
  fun anIdentityIsPresentedOnlyToTheHostTheAppAskedFor() {
    val original = "https://api.example.com/v1/thing?x=1".toHttpUrl()
    assertTrue(AstryxIdentityHopRule.presentsAt(original, "https://api.example.com/other".toHttpUrl()))
    assertTrue("case-insensitive host", AstryxIdentityHopRule.presentsAt(original, "https://API.Example.com/".toHttpUrl()))
    assertFalse("a redirect to another host", AstryxIdentityHopRule.presentsAt(original, "https://login.other.example/".toHttpUrl()))
    assertFalse("a subdomain is another host", AstryxIdentityHopRule.presentsAt(original, "https://docs.api.example.com/".toHttpUrl()))
    assertFalse("another port is another origin", AstryxIdentityHopRule.presentsAt(original, "https://api.example.com:8443/".toHttpUrl()))
    assertTrue(AstryxIdentityHopRule.presentsAt("https://api.example.com:8443/".toHttpUrl(), "https://api.example.com:8443/x".toHttpUrl()))
  }

  @Test
  fun aWebSocketUpgradeIsRecognised() {
    assertTrue(AstryxIdentityHopRule.isUpgrade(Headers.headersOf("Upgrade", "websocket", "Connection", "Upgrade")))
    assertTrue(AstryxIdentityHopRule.isUpgrade(Headers.headersOf("Upgrade", "WebSocket")))
    assertFalse(AstryxIdentityHopRule.isUpgrade(Headers.headersOf("Accept", "*/*")))
  }

  @Test
  fun theIdentityLessVariantKeepsEverythingButTheTlsIdentity() {
    val trust = trust()
    val identityFactory = SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }.socketFactory
    val jar = CookieJar.NO_COOKIES
    val withIdentity = OkHttpClient.Builder().sslSocketFactory(identityFactory, trust).cookieJar(jar).followRedirects(false).build()
    val plain = AstryxIdentityHopRule.withoutIdentity(withIdentity, trust)
    assertNotSame("another TLS socket factory", identityFactory, plain.sslSocketFactory)
    assertSame("the same trust manager: the server's chain validated as before", trust, plain.x509TrustManager)
    assertSame("the same jar", jar, plain.cookieJar)
    assertSame("the same connection pool", withIdentity.connectionPool, plain.connectionPool)
    assertFalse(plain.followRedirects)
  }

  @Test
  fun theAppClientWithAnIdentityFollowsRedirectsThroughTheGuardOnly() {
    val trust = trust()
    val identityFactory = SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }.socketFactory
    val guarded = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = identityFactory to trust).build()
    assertTrue(AstryxAppClientFactory.hasIdentityGuard(guarded))
    assertFalse("OkHttp itself follows nothing: every hop is the policy's", guarded.followRedirects)
    assertFalse(guarded.followSslRedirects)
    // Composing twice adds the guard once.
    val builder = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = identityFactory to trust)
    AstryxAppClientFactory.compose(builder, cleartext = false, identity = identityFactory to trust)
    assertEquals(1, builder.interceptors().count { it is org.astryx.platform.network.AstryxRedirectPolicy.IdentityGuard })
    // The identity-less variant of a guarded client carries the PLAIN policy, never the guard: it cannot hand off again.
    val variant = AstryxIdentityHopRule.withoutIdentity(guarded, trust)
    assertFalse(variant.interceptors.any { it is org.astryx.platform.network.AstryxRedirectPolicy.IdentityGuard })
    assertTrue(variant.interceptors.any { it === org.astryx.platform.network.AstryxRedirectPolicy.interceptor })
    assertFalse(variant.followRedirects)
    // Without an identity the client keeps React Native's own redirect following (nothing to protect).
    val plain = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = null).build()
    assertFalse(AstryxAppClientFactory.hasIdentityGuard(plain))
    assertTrue(plain.followRedirects)
  }
}
