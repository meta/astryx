// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the client certificate seam: with no provider registered every lookup answers as an app with no
// certificates (no certificate, no socket factory, nothing to clear); with one, each lookup is the provider's answer.
package org.astryx.platform

import android.content.Context
import android.content.ContextWrapper
import java.security.KeyStore
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509TrustManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxClientCertificatesTest {
  private val context: Context =
      object : ContextWrapper(null) {
        override fun getApplicationContext(): Context = this
      }

  @Test
  fun withNoProviderNothingIsPresentedAndNothingCleared() {
    val seam = ClientCertificateSeam { null }
    assertNull(seam.certificateFor(context, "project-0123456789abcdef", "api.example.com"))
    assertFalse(seam.mayPresentAt(context, "api.example.com"))
    assertFalse(seam.servesNamespace(context, "project-0123456789abcdef"))
    assertFalse(seam.servesNamespace(context, "app"))
    assertNull(seam.socketFactory(context, "project-0123456789abcdef"))
    // No-ops: nothing to invalidate, remove or listen to.
    seam.invalidateSessions("project-0123456789abcdef")
    seam.removeAll(context, "project-0123456789abcdef")
    var heard = false
    seam.addChangeListener { heard = true }
    assertFalse(heard)
  }

  @Test
  fun aProviderWithOnlyCertificateForKeepsTheOtherDefaults() {
    val seam = ClientCertificateSeam { ClientCertificateProvider { _, _, _ -> null } }
    assertTrue("the interface default: a web view still serialises there", seam.mayPresentAt(context, "api.example.com"))
    assertFalse(seam.servesNamespace(context, "project-0123456789abcdef"))
    assertNull(seam.socketFactory(context, "project-0123456789abcdef"))
  }

  @Test
  fun eachLookupIsTheRegisteredProvidersAnswer() {
    val factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()).apply { init(null as KeyStore?) }
    val trust = factory.trustManagers.filterIsInstance<X509TrustManager>().first()
    val sockets = SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }.socketFactory
    val calls = mutableListOf<String>()
    var listener: ((String) -> Unit)? = null
    val provider =
        object : ClientCertificateProvider {
          override fun certificateFor(context: Context, namespace: String, host: String): ClientCertificate? = null.also { calls += "certificateFor $namespace $host" }

          override fun mayPresentAt(context: Context, host: String) = (host == "bound.example").also { calls += "mayPresentAt $host" }

          override fun servesNamespace(context: Context, namespace: String) = namespace != "app"

          override fun socketFactory(context: Context, namespace: String): Pair<SSLSocketFactory, X509TrustManager> = sockets to trust

          override fun invalidateSessions(namespace: String) {
            calls += "invalidate $namespace"
          }

          override fun addChangeListener(listener: (namespace: String) -> Unit) {
            listener("registered").also { calls += "listen" }
          }

          override fun removeAll(context: Context, namespace: String) {
            calls += "removeAll $namespace"
          }
        }
    val seam = ClientCertificateSeam { provider }
    assertNull(seam.certificateFor(context, "p", "h"))
    assertTrue(seam.mayPresentAt(context, "bound.example"))
    assertFalse(seam.mayPresentAt(context, "other.example"))
    assertTrue(seam.servesNamespace(context, "p"))
    assertFalse(seam.servesNamespace(context, "app"))
    assertSame(sockets, seam.socketFactory(context, "p")?.first)
    assertSame(trust, seam.socketFactory(context, "p")?.second)
    seam.invalidateSessions("p")
    seam.removeAll(context, "p")
    var heard: String? = null
    seam.addChangeListener { heard = it }
    assertEquals("registered", heard)
    assertEquals(listOf("certificateFor p h", "mayPresentAt bound.example", "mayPresentAt other.example", "invalidate p", "removeAll p", "listen"), calls)
  }
}
