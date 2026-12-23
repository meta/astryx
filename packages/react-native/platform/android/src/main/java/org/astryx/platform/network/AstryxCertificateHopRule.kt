// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The redirect rule for every client certificate sink (React Native's clients through
// AstryxAppClientFactory, a project's client through AstryxProjectNetworking, AstryxFiles' downloads): a namespace's
// TLS client certificate is presented only to the host the app's code asked for — the ORIGINAL request's host — never
// to a host a redirect led to. A URL the app did not choose (a page a person pasted, a link in content) could otherwise
// sign an authenticated request in to an internal host through a redirect. Pure (JVM-tested); iOS applies the same rule.
// The certificate-less hop runs on a client whose TLS is the platform's default — the key manager picks by socket host,
// so swapping the socket factory is the one way to keep a connection from presenting.
package org.astryx.platform.network

import java.security.KeyStore
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509TrustManager
import okhttp3.HttpUrl
import okhttp3.OkHttpClient

internal object AstryxCertificateHopRule {
  /** Whether a hop to `next` may still present the certificate: the same host and port as `original` (scheme-insensitive: https → http is refused elsewhere). */
  @JvmStatic
  fun presentsAt(original: HttpUrl, next: HttpUrl): Boolean = original.host.equals(next.host, ignoreCase = true) && original.port == next.port

  /** Whether a request is a WebSocket upgrade (a redirect on it is never followed by the policy: the socket would not upgrade). */
  @JvmStatic
  fun isUpgrade(headers: okhttp3.Headers): Boolean = headers["Upgrade"]?.equals("websocket", ignoreCase = true) == true

  /** The platform's default trust manager (what OkHttp uses without a custom one). */
  @JvmStatic
  fun defaultTrustManager(): X509TrustManager {
    val factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
    factory.init(null as KeyStore?)
    return factory.trustManagers.filterIsInstance<X509TrustManager>().first()
  }

  /**
   * `client` without its client certificate: the platform's default TLS context over the same trust manager (so the
   * server's chain is validated as usual), everything else shared — pool, dispatcher, jar, cache. Sharing the pool is
   * safe: OkHttp keys pooled connections on the Address, which includes the SSLSocketFactory, so this client can never
   * reuse a connection the certificate client authenticated with the certificate. Its redirect policy is the PLAIN one
   * (the certificate guard, if the client carried it, is swapped out): with no certificate to protect it never hands
   * off, so an A ↔ B redirect loop ends in the policy's hop limit, not in a recursion. Memoised per client by the callers.
   */
  @JvmStatic
  fun withoutCertificate(client: OkHttpClient, trust: X509TrustManager = defaultTrustManager()): OkHttpClient {
    val ssl = SSLContext.getInstance("TLS")
    ssl.init(null, arrayOf(trust), null)
    val builder = client.newBuilder().sslSocketFactory(ssl.socketFactory as SSLSocketFactory, trust)
    val interceptors = builder.interceptors()
    if (interceptors.any { it is AstryxRedirectPolicy.CertificateGuard }) {
      interceptors.removeAll { it is AstryxRedirectPolicy.CertificateGuard }
      if (AstryxRedirectPolicy.interceptor !in interceptors) interceptors.add(AstryxRedirectPolicy.interceptor)
    }
    return builder.build()
  }
}
