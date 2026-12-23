// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test of the client certificate redirect rule: a namespace's TLS client certificate is presented only to the host
// the app's code asked for; the certificate-less client variant keeps everything but the certificate; the app client
// factory turns a client with a certificate into one the policy follows hop by hop with the guard.
package org.astryx.platform.network

import java.security.KeyStore
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509TrustManager
import okhttp3.CookieJar
import okhttp3.Headers
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxCertificateHopRuleTest {
  private fun trust(): X509TrustManager {
    val factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
    factory.init(null as KeyStore?)
    return factory.trustManagers.filterIsInstance<X509TrustManager>().first()
  }

  @Test
  fun aCertificateIsPresentedOnlyToTheHostTheAppAskedFor() {
    val original = "https://api.example.com/v1/thing?x=1".toHttpUrl()
    assertTrue(AstryxCertificateHopRule.presentsAt(original, "https://api.example.com/other".toHttpUrl()))
    assertTrue("case-insensitive host", AstryxCertificateHopRule.presentsAt(original, "https://API.Example.com/".toHttpUrl()))
    assertFalse("a redirect to another host", AstryxCertificateHopRule.presentsAt(original, "https://login.other.example/".toHttpUrl()))
    assertFalse("a subdomain is another host", AstryxCertificateHopRule.presentsAt(original, "https://docs.api.example.com/".toHttpUrl()))
    assertFalse("another port is another origin", AstryxCertificateHopRule.presentsAt(original, "https://api.example.com:8443/".toHttpUrl()))
    assertTrue(AstryxCertificateHopRule.presentsAt("https://api.example.com:8443/".toHttpUrl(), "https://api.example.com:8443/x".toHttpUrl()))
  }

  @Test
  fun aWebSocketUpgradeIsRecognised() {
    assertTrue(AstryxCertificateHopRule.isUpgrade(Headers.headersOf("Upgrade", "websocket", "Connection", "Upgrade")))
    assertTrue(AstryxCertificateHopRule.isUpgrade(Headers.headersOf("Upgrade", "WebSocket")))
    assertFalse(AstryxCertificateHopRule.isUpgrade(Headers.headersOf("Accept", "*/*")))
  }

  @Test
  fun theCertificateLessVariantKeepsEverythingButTheCertificate() {
    val trust = trust()
    val certificateFactory = SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }.socketFactory
    val jar = CookieJar.NO_COOKIES
    val withCertificate = OkHttpClient.Builder().sslSocketFactory(certificateFactory, trust).cookieJar(jar).followRedirects(false).build()
    val plain = AstryxCertificateHopRule.withoutCertificate(withCertificate, trust)
    assertNotSame("another TLS socket factory", certificateFactory, plain.sslSocketFactory)
    assertSame("the same trust manager: the server's chain validated as usual", trust, plain.x509TrustManager)
    assertSame("the same jar", jar, plain.cookieJar)
    assertSame("the same connection pool", withCertificate.connectionPool, plain.connectionPool)
    assertFalse(plain.followRedirects)
  }

  @Test
  fun theAppClientWithACertificateFollowsRedirectsThroughTheGuardOnly() {
    val trust = trust()
    val certificateFactory = SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }.socketFactory
    val guarded = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = certificateFactory to trust).build()
    assertTrue(AstryxAppClientFactory.hasCertificateGuard(guarded))
    assertFalse("OkHttp itself follows nothing: every hop is the policy's", guarded.followRedirects)
    assertFalse(guarded.followSslRedirects)
    // Composing twice adds the guard once.
    val builder = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = certificateFactory to trust)
    AstryxAppClientFactory.compose(builder, cleartext = false, identity = certificateFactory to trust)
    assertEquals(1, builder.interceptors().count { it is AstryxRedirectPolicy.CertificateGuard })
    // The certificate-less variant of a guarded client carries the PLAIN policy, never the guard: it cannot hand off again.
    val variant = AstryxCertificateHopRule.withoutCertificate(guarded, trust)
    assertFalse(variant.interceptors.any { it is AstryxRedirectPolicy.CertificateGuard })
    assertTrue(variant.interceptors.any { it === AstryxRedirectPolicy.interceptor })
    assertFalse(variant.followRedirects)
    // Without a certificate the client keeps React Native's own redirect following (nothing to protect).
    val plain = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = null).build()
    assertFalse(AstryxAppClientFactory.hasCertificateGuard(plain))
    assertTrue(plain.followRedirects)
  }

  @Test
  fun theDefaultTrustManagerIsThePlatformsDefault() {
    assertEquals(trust().javaClass, AstryxCertificateHopRule.defaultTrustManager().javaClass)
    assertEquals(trust().acceptedIssuers.size, AstryxCertificateHopRule.defaultTrustManager().acceptedIssuers.size)
  }
}
