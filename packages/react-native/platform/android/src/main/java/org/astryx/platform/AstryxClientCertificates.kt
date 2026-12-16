// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import android.content.Context
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.X509TrustManager

/**
 * Every client certificate lookup of the platform (networking, file downloads, web views, a Preview project's data clear)
 * goes through here: the registered client certificate provider ([AstryxPlatformRegistry.clientCertificateProvider]), or,
 * with none, the answers of an app with no certificates — no certificate, no socket factory (the platform's default TLS),
 * nothing to remove or invalidate. [provider] is read on every call, so a provider registered later is seen.
 */
internal open class ClientCertificateSeam(private val provider: () -> ClientCertificateProvider?) {
  fun certificateFor(context: Context, namespace: String, host: String): ClientCertificate? = provider()?.certificateFor(context, namespace, host)

  fun mayPresentAt(context: Context, host: String): Boolean = provider()?.mayPresentAt(context, host) ?: false

  fun servesNamespace(context: Context, namespace: String): Boolean = provider()?.servesNamespace(context, namespace) ?: false


  fun socketFactory(context: Context, namespace: String): Pair<SSLSocketFactory, X509TrustManager>? = provider()?.socketFactory(context, namespace)

  fun invalidateSessions(namespace: String) {
    provider()?.invalidateSessions(namespace)
  }

  fun addChangeListener(listener: (namespace: String) -> Unit) {
    provider()?.addChangeListener(listener)
  }

  fun removeAll(context: Context, namespace: String) {
    provider()?.removeAll(context, namespace)
  }
}

/** The platform's seam over the registered provider; core's own registrations are made before the first read. */
internal object AstryxClientCertificates :
    ClientCertificateSeam({
      AstryxCoreRegistrations.ensure()
      AstryxPlatformRegistry.clientCertificateProvider()
    })
