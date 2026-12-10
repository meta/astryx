// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. The one installer of React Native's OkHttp client factory (OkHttpClientProvider, process-wide) for
// the app's own clients. Two platform rules shape that client and each used to install a factory of its own, so the
// last one silently dropped the other:
//
// - the plain-http rule (AstryxCleartextPolicy.install from the app's Application.onCreate: `interceptor`), and
// - the app runtime's client identity (AstryxAppRuntimeIdentity, the manifest flag: the `app` namespace's TLS identities,
//   tracked so a binding change drops pooled connections).
//
// Each now turns its part on here and the factory composes both: React Native's own builder, plus the interceptor when
// the rule is on, plus the identity socket factory when the flag is on. A third part is always there: the app's HTTP
// cache (AstryxAppCaches) — React Native's builder makes a new OkHttp cache over `<cacheDir>/http-cache` for every
// client (the networking module's, the image pipeline's), and two caches over one directory is OkHttp's documented
// misuse, so every client gets the ONE shared cache instead, the one AstryxWebData's clear evicts; under the memory
// policy (`enableHttpCachePolicy`, from process start) none. A Preview project's clients are built by
// AstryxProjectNetworking.client and never come from this factory; a project WebSocket on a thread not recorded as the
// project's gets no identity (AstryxProjectNetworking.registerRuntimeThreads resets the socket factory).
package org.astryx.platform.network

import android.content.Context
import com.facebook.react.modules.network.OkHttpClientProvider
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.X509TrustManager
import okhttp3.Cache
import okhttp3.OkHttpClient
import org.astryx.platform.identity.AstryxIdentityKeyManager
import org.astryx.platform.storage.StorageNamespace

internal object AstryxAppClientFactory {
  @Volatile private var cleartextRule = false
  @Volatile private var appIdentity = false
  @Volatile private var installed = false

  /** AstryxCleartextPolicy.install: the app's clients refuse plain http to an internet host. */
  @JvmStatic
  fun enableCleartextRule(context: Context) {
    cleartextRule = true
    install(context)
  }

  /** AstryxAppRuntimeIdentity (the manifest flag): the app's clients present the `app` identities by host binding. */
  @JvmStatic
  fun enableAppIdentity(context: Context) {
    appIdentity = true
    install(context)
  }

  /**
   * AstryxAppCaches' memory policy (process start): the factory is installed even with neither rule above on, so React
   * Native's own client — whose builder always adds a disk cache — never comes into being.
   */
  @JvmStatic
  fun enableHttpCachePolicy(context: Context) {
    install(context)
  }

  /** Whether the app's clients present the `app` identities (the flag is on). */
  val presentsAppIdentity: Boolean
    get() = appIdentity

  private fun install(context: Context) {
    if (installed) return
    synchronized(this) {
      if (installed) return
      installed = true
      val app = context.applicationContext
      OkHttpClientProvider.setOkHttpClientFactory {
        val identity = if (appIdentity) AstryxIdentityKeyManager.socketFactory(app, StorageNamespace.APP) else null
        val client = withCache(compose(OkHttpClientProvider.createClientBuilder(app), cleartextRule, identity), AstryxAppCaches.sharedCache(app)).build()
        if (identity != null) AstryxProjectNetworking.trackClient(StorageNamespace.APP, client)
        client
      }
    }
  }

  /**
   * The builder with `cache` in place of the one React Native's builder made (null: no HTTP cache) and, with a cache, the
   * write gate over it (AstryxAppCaches.writeGate: nothing in flight at a clear lands in it). Pure (JVM-tested).
   */
  @JvmStatic
  fun withCache(builder: OkHttpClient.Builder, cache: Cache?): OkHttpClient.Builder {
    builder.cache(cache)
    if (cache != null && builder.networkInterceptors().none { it.javaClass.name.endsWith("\$WriteGate") }) builder.addNetworkInterceptor(AstryxAppCaches.writeGate(cache))
    return builder
  }

  /**
   * React Native's builder with the rules that are on (pure: the JVM test checks both parts land). With an identity the
   * client follows redirects itself no more: the policy's identity guard follows them hop by hop and runs a hop to another
   * host on the identity-less variant of the very client being built (the device identity is presented
   * only to the host the app's code asked for — fetch, XHR, images and WebSockets alike, every client of the provider).
   */
  @JvmStatic
  fun compose(builder: OkHttpClient.Builder, cleartext: Boolean, identity: Pair<SSLSocketFactory, X509TrustManager>?): OkHttpClient.Builder {
    if (cleartext && AstryxCleartextPolicy.interceptor !in builder.networkInterceptors()) builder.addNetworkInterceptor(AstryxCleartextPolicy.interceptor)
    if (identity != null) {
      builder.sslSocketFactory(identity.first, identity.second)
      var built: OkHttpClient? = null
      var plain: OkHttpClient? = null
      val trust = identity.second
      builder.followRedirects(false).followSslRedirects(false)
      if (builder.interceptors().none { it is AstryxRedirectPolicy.IdentityGuard }) {
        // The guard needs a finished client: the identity-less variant is made the first time a hop needs it, from this
        // builder (a second build of the same configuration, without the identity and with the plain policy).
        builder.addInterceptor(
            AstryxRedirectPolicy.identityGuard {
              synchronized(builder) {
                plain ?: run {
                  val base = built ?: builder.build().also { built = it }
                  org.astryx.platform.identity.AstryxIdentityHopRule.withoutIdentity(base, trust).also { plain = it }
                }
              }
            })
      }
    }
    return builder
  }

  /** Whether `client` carries the identity guard and follows nothing itself (tests). */
  @JvmStatic
  fun hasIdentityGuard(client: OkHttpClient): Boolean = client.interceptors.any { it is AstryxRedirectPolicy.IdentityGuard } && !client.followRedirects
}
