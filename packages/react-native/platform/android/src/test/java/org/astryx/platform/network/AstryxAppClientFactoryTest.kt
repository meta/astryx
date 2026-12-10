// Copyright (c) Meta Platforms, Inc. and affiliates.

// The one composite factory for the app's clients keeps both platform rules: the plain-http interceptor and, when the
// app declares it, the app identity's socket factory (they used to overwrite each other).
package org.astryx.platform.network

import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509TrustManager
import okhttp3.OkHttpClient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxAppClientFactoryTest {
  private fun trust(): X509TrustManager {
    val factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
    factory.init(null as java.security.KeyStore?)
    return factory.trustManagers.filterIsInstance<X509TrustManager>().first()
  }

  @Test
  fun anHttpUrlOkHttpCannotReadIsRefused() {
    // Fail closed (it answered true).
    org.junit.Assert.assertFalse(AstryxCleartextPolicy.allows("http://exa mple.com/"))
    org.junit.Assert.assertFalse(AstryxCleartextPolicy.allows("http://example.com/"))
    assertTrue(AstryxCleartextPolicy.allows("https://example.com/"))
    assertTrue(AstryxCleartextPolicy.allows("http://localhost:8081/"))
  }

  @Test
  fun bothRulesLandAndNeitherIsAddedTwice() {
    val trust = trust()
    val socketFactory = SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }.socketFactory
    val builder = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = true, identity = socketFactory to trust)
    AstryxAppClientFactory.compose(builder, cleartext = true, identity = null)
    assertEquals(1, builder.networkInterceptors().count { it === AstryxCleartextPolicy.interceptor })
    assertSame(socketFactory, builder.build().sslSocketFactory)
  }

  @Test
  fun eachRuleAlone() {
    val onlyCleartext = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = true, identity = null)
    assertTrue(AstryxCleartextPolicy.interceptor in onlyCleartext.networkInterceptors())
    val neither = AstryxAppClientFactory.compose(OkHttpClient.Builder(), cleartext = false, identity = null)
    assertFalse(AstryxCleartextPolicy.interceptor in neither.networkInterceptors())
  }
}
