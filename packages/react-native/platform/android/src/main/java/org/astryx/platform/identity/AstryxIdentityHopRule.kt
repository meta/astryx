// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The redirect rule for every identity sink (React Native's clients through
// AstryxAppClientFactory, a project's client through AstryxProjectNetworking, AstryxFiles' downloads): a namespace's
// TLS client identity is presented only to the host the app's code asked for — the ORIGINAL request's host — never to a
// host a redirect led to. A URL the app did not choose (a page a person pasted, a link in content) could otherwise sign
// an authenticated request in to an internal identity host through a redirect. Pure (JVM-tested); the iOS twin is
// AstryxIdentityPresentsAtHost (AstryxClientIdentityStore.mm). The identity-less hop runs on a client whose TLS is the
// platform's default — the key manager picks by socket host, so swapping the socket factory is the one way to keep a
// connection from presenting.
package org.astryx.platform.identity

import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.X509TrustManager
import okhttp3.HttpUrl
import okhttp3.OkHttpClient

internal object AstryxIdentityHopRule {
  /** Whether a hop to `next` may still present the identity: the same host and port as `original` (scheme-insensitive: https → http is refused elsewhere). */
  @JvmStatic
  fun presentsAt(original: HttpUrl, next: HttpUrl): Boolean = original.host.equals(next.host, ignoreCase = true) && original.port == next.port

  /** Whether a request is a WebSocket upgrade (a redirect on it is never followed by the policy: the socket would not upgrade). */
  @JvmStatic
  fun isUpgrade(headers: okhttp3.Headers): Boolean = headers["Upgrade"]?.equals("websocket", ignoreCase = true) == true

  /**
   * `client` without its identity: the platform's default TLS context over the same trust manager (so the server's chain
   * is validated as usual), everything else shared — pool, dispatcher, jar, cache. Sharing the pool is safe:
   * OkHttp keys pooled connections on the Address, which includes the SSLSocketFactory, so this client can never reuse a
   * connection the identity client authenticated with the certificate. Its redirect policy is the PLAIN one (the
   * identity guard, if the client carried it, is swapped out): with no identity to protect it never hands off, so an
   * A ↔ B redirect loop ends in the policy's hop limit, not in a recursion. Memoised per client by the callers.
   */
  @JvmStatic
  fun withoutIdentity(client: OkHttpClient, trust: X509TrustManager = AstryxIdentityKeyManager.defaultTrustManager()): OkHttpClient {
    val ssl = SSLContext.getInstance("TLS")
    ssl.init(null, arrayOf(trust), null)
    val builder = client.newBuilder().sslSocketFactory(ssl.socketFactory as SSLSocketFactory, trust)
    val interceptors = builder.interceptors()
    if (interceptors.any { it is org.astryx.platform.network.AstryxRedirectPolicy.IdentityGuard }) {
      interceptors.removeAll { it is org.astryx.platform.network.AstryxRedirectPolicy.IdentityGuard }
      if (org.astryx.platform.network.AstryxRedirectPolicy.interceptor !in interceptors) interceptors.add(org.astryx.platform.network.AstryxRedirectPolicy.interceptor)
    }
    return builder.build()
  }
}
