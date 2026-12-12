// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The TLS client side of a Preview project's identities on Android: an
// X509ExtendedKeyManager that answers a server's certificate request with the project's identity bound to that server's
// host
// (AstryxIdentityStore.aliasForHost), backed by the Keystore key (it never leaves the Keystore; Conscrypt signs through
// it) and the stored certificate chain; nothing for any other host. The SSL context pairs it with the platform's default
// trust manager, so the server's chain is validated as usual (the app's network security config included).
// One context per namespace, so TLS sessions are never resumed across projects.
package org.astryx.platform.identity

import android.content.Context
import java.net.Socket
import java.security.KeyStore
import java.security.Principal
import java.security.PrivateKey
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager

internal class AstryxIdentityKeyManager(context: Context, private val namespace: String) : X509ExtendedKeyManager() {
  private val app = context.applicationContext
  private val prefix = AstryxIdentityStore.aliasPrefix(namespace)

  private fun hostOf(socket: Socket?): String? {
    val ssl = socket as? SSLSocket ?: return null
    return runCatching { ssl.handshakeSession?.peerHost }.getOrNull() ?: socket.inetAddress?.hostName
  }

  private fun choose(keyTypes: Array<out String>?, host: String?): String? =
      // The first identity bound to the host whose key type the server accepts: Keystore identities are EC; a system
      // identity is whatever its administrator installed (often RSA).
      AstryxIdentityStore.aliasesForHost(app, namespace, host).firstOrNull { alias ->
        val algorithm = AstryxIdentityStore.keyAndChain(app, namespace, alias)?.first?.algorithm ?: return@firstOrNull false
        keyTypes == null || keyTypes.any { type -> keyTypeAccepts(type, algorithm) }
      }


  override fun chooseClientAlias(keyTypes: Array<out String>?, issuers: Array<out Principal>?, socket: Socket?): String? = choose(keyTypes, hostOf(socket))

  override fun chooseEngineClientAlias(keyTypes: Array<out String>?, issuers: Array<out Principal>?, engine: SSLEngine?): String? = choose(keyTypes, engine?.peerHost)

  override fun getCertificateChain(alias: String?): Array<X509Certificate>? = alias?.takeIf { it.startsWith(prefix) }?.let { AstryxIdentityStore.keyAndChain(app, namespace, it)?.second }

  override fun getPrivateKey(alias: String?): PrivateKey? = alias?.takeIf { it.startsWith(prefix) }?.let { AstryxIdentityStore.keyAndChain(app, namespace, it)?.first }

  // A client only.
  override fun getClientAliases(keyType: String?, issuers: Array<out Principal>?): Array<String>? = null

  override fun getServerAliases(keyType: String?, issuers: Array<out Principal>?): Array<String>? = null

  override fun chooseServerAlias(keyType: String?, issuers: Array<out Principal>?, socket: Socket?): String? = null

  companion object {
    /** Whether a server's key type `type` (Conscrypt's names) accepts a key of `algorithm` (JVM-tested). */
    internal fun keyTypeAccepts(type: String, algorithm: String): Boolean =
        if (algorithm.equals("EC", true)) type.equals("EC", true) || type.equals("ECDSA", true) || type.startsWith("EC_", true)
        else type.equals(algorithm, true) || type.startsWith("${algorithm}_", true)

    /** One SSLContext of a namespace and every socket made from it (weakly), so a change can close them all. */
    internal class Generation(val ssl: SSLContext, val trust: X509TrustManager) {
      val sockets: MutableSet<Socket> = java.util.Collections.newSetFromMap(java.util.WeakHashMap<Socket, Boolean>())
    }

    private val contexts = HashMap<String, Generation>()

    /** The platform's default trust manager (what OkHttp uses without a custom one). */
    fun defaultTrustManager(): X509TrustManager {
      val factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
      factory.init(null as KeyStore?)
      return factory.trustManagers.filterIsInstance<X509TrustManager>().first()
    }

    /**
     * The namespace's socket factory and the default trust manager. The factory makes each socket from the namespace's
     * CURRENT context (its key manager, the default trust manager) and records it in that context's generation, so a
     * client built once picks up a new context after the namespace's identities or bindings change (invalidateSessions),
     * and the sockets of the old one are closed.
     */
    fun socketFactory(context: Context, namespace: String): Pair<SSLSocketFactory, X509TrustManager> =
        socketFactoryFor(namespace) {
          val trust = defaultTrustManager()
          val ssl = SSLContext.getInstance("TLS")
          ssl.init(arrayOf(AstryxIdentityKeyManager(context, namespace)), arrayOf(trust), null)
          ssl to trust
        }

    /** socketFactory's logic over a context maker (JVM tests make contexts without an Android Context). */
    internal fun socketFactoryFor(namespace: String, make: () -> Pair<SSLContext, X509TrustManager>): Pair<SSLSocketFactory, X509TrustManager> {
      val current = { synchronized(contexts) { contexts.getOrPut(namespace) { make().let { Generation(it.first, it.second) } } } }
      val stillCurrent = { generation: Generation -> synchronized(contexts) { contexts[namespace] === generation } }
      return NamespaceSocketFactory(current, stillCurrent) to current().trust
    }

    /**
     * After the namespace's identities or bindings change: the context is replaced (its session cache with it) and every
     * socket made from the old one is closed — pooled idle ones, an HTTP/2 connection carrying streams, a handshake in
     * progress — so no request goes out on a connection that presents the old answer. Invalidating sessions alone was not
     * enough: TLS 1.3 tickets are not in the session context's ids, and a resumed session keeps the old client
     * certificate (or none); measured: after remove(), a host already used kept receiving the identity.
     */
    fun invalidateSessions(namespace: String) {
      val old = synchronized(contexts) { contexts.remove(namespace) } ?: return
      val sessions = old.ssl.clientSessionContext
      for (id in sessions.ids.toList()) runCatching { sessions.getSession(id)?.invalidate() }
      val sockets = synchronized(old.sockets) { old.sockets.toList() }
      for (socket in sockets) runCatching { socket.close() }
    }

    /** Whether `namespace` has a live context (tests). */
    internal fun hasContext(namespace: String): Boolean = synchronized(contexts) { contexts.containsKey(namespace) }
  }
}

/**
 * An SSLSocketFactory that makes every socket from the namespace's current generation and records it there; a socket
 * whose generation was replaced while it was being made is closed at once (the caller retries on the new one).
 */
internal class NamespaceSocketFactory(
    private val current: () -> AstryxIdentityKeyManager.Companion.Generation,
    private val stillCurrent: (AstryxIdentityKeyManager.Companion.Generation) -> Boolean,
) : SSLSocketFactory() {
  private fun make(create: (SSLSocketFactory) -> Socket): Socket {
    val generation = current()
    val socket = create(generation.ssl.socketFactory)
    synchronized(generation.sockets) { generation.sockets.add(socket) }
    if (!stillCurrent(generation)) {
      runCatching { socket.close() }
      throw java.io.IOException("The client identity changed while this connection was being made")
    }
    return socket
  }

  override fun getDefaultCipherSuites(): Array<String> = current().ssl.socketFactory.defaultCipherSuites

  override fun getSupportedCipherSuites(): Array<String> = current().ssl.socketFactory.supportedCipherSuites

  override fun createSocket(): Socket = make { it.createSocket() }

  override fun createSocket(s: Socket?, host: String?, port: Int, autoClose: Boolean): Socket = make { it.createSocket(s, host, port, autoClose) }

  override fun createSocket(host: String?, port: Int): Socket = make { it.createSocket(host, port) }

  override fun createSocket(host: String?, port: Int, localHost: java.net.InetAddress?, localPort: Int): Socket = make { it.createSocket(host, port, localHost, localPort) }

  override fun createSocket(host: java.net.InetAddress?, port: Int): Socket = make { it.createSocket(host, port) }

  override fun createSocket(address: java.net.InetAddress?, port: Int, localAddress: java.net.InetAddress?, localPort: Int): Socket = make { it.createSocket(address, port, localAddress, localPort) }
}

