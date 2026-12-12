// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Per-project HTTP state on Android: the cookie store, HTTP cache and request client a
// Preview project's runtime uses (fetch, XMLHttpRequest, WebSocket handshakes, remote images), and what local files it
// may upload or draw. The Android side of ios/network/AstryxProjectNetworking.mm.
//
// Cookies: a project's namespace gets its own AndroidX WebKit profile (`astryx-<namespace>`, ProfileStore; needs the
// installed WebView's MULTI_PROFILE feature). The profile's CookieManager is the project's one cookie store — the
// project's fetch and XMLHttpRequest, WebSocket handshakes, remote images and web views all read and write it, as the
// app's runtime uses the default CookieManager for all of them (React Native's ForwardingCookieHandler). The app's jar is
// never reached: the project's NetworkingModule gets a client whose CookieJar is the profile's, and its own
// ForwardingCookieHandler (used only by `Networking.clearCookies`) is pointed at the profile's CookieManager (a private
// field set by reflection, lab-only, as the iOS host reaches RCTDevSettings' packager connection by KVC). Where
// the WebView has no MULTI_PROFILE, or the field is not found, the project host does not start (fails closed).
//
// TLS client identities (as iOS): a project's clients (fetch, XMLHttpRequest, images) and its WebSocket connections
// present the project's identity bound to the server's host (identity/AstryxIdentityKeyManager.kt), else none.
//
// Local files (as AstryxProjectFileRequestHandler on iOS): a project may upload (`fetch` body `{uri}`, FormData parts)
// and draw (Image) only `file://` paths inside its own AstryxFiles cache, the camera view's captures
// (`<cacheDir>/astryx-camera-<uuid>.jpg`, as iOS allows its temporary directory) and the app's packaged assets
// (`file:///android_asset/…`); and `content://` URIs only when the system handed them to this project this session (the
// photo and document pickers' results, a document it saved: `recordGrant`) or when they are AstryxFiles' own
// FileProvider URIs for one of those files — never another app's provider by URI (MediaStore, contacts: the app's own
// permissions would apply), the app's own data directories or other projects' caches.
package org.astryx.platform.network

import org.astryx.platform.LogRedaction
import android.content.Context
import android.net.Uri
import android.util.Log
import android.webkit.CookieManager
import androidx.webkit.ProfileStore
import androidx.webkit.WebViewFeature
import com.facebook.react.modules.network.ForwardingCookieHandler
import com.facebook.react.modules.network.NetworkingModule
import com.facebook.react.modules.network.OkHttpClientProvider
import java.io.File
import java.io.IOException
import java.net.CookieHandler
import java.net.URI
import okhttp3.Cache
import okhttp3.CookieJar
import okhttp3.JavaNetCookieJar
import okhttp3.OkHttpClient
import org.astryx.platform.identity.AstryxIdentityKeyManager
import org.astryx.platform.identity.AstryxIdentityStore
import org.astryx.platform.storage.StorageNamespace
import com.facebook.react.bridge.ReactContext
import com.facebook.react.modules.websocket.WebSocketModule
import java.lang.ref.WeakReference
import java.util.WeakHashMap

private const val TAG = "AstryxProjectNet"

/** java.net.CookieHandler over one WebKit CookieManager (the shape React Native's ForwardingCookieHandler has). */
internal class AstryxCookieHandler(private val cookies: CookieManager) : CookieHandler() {
  override fun get(uri: URI, headers: Map<String, List<String>>): Map<String, List<String>> {
    val header = cookies.getCookie(uri.toString())
    return if (header.isNullOrEmpty()) emptyMap() else mapOf("Cookie" to listOf(header))
  }

  override fun put(uri: URI, headers: Map<String, List<String>>) {
    val url = uri.toString()
    var changed = false
    for ((key, values) in headers) {
      if (key.equals("Set-Cookie", ignoreCase = true) || key.equals("Set-Cookie2", ignoreCase = true)) {
        for (value in values) cookies.setCookie(url, value, null)
        changed = true
      }
    }
    if (changed) cookies.flush()
  }
}

internal object AstryxProjectNetworking {
  private val cookieManagers = HashMap<String, CookieManager>()

  /** Whether this device's WebView gives each project its own profile (the host's precondition). */
  fun isSupported(): Boolean = WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)

  /**
   * Main thread (ProfileStore's rule). Creates the namespace's profile if needed and keeps its CookieManager; false when
   * the WebView cannot (the host then refuses the project).
   */
  fun prepare(namespace: String): Boolean {
    if (namespace == StorageNamespace.APP) return true
    val name = StorageNamespace.webProfileName(namespace) ?: return false
    if (!isSupported()) return false
    return try {
      val manager = ProfileStore.getInstance().getOrCreateProfile(name).cookieManager
      synchronized(cookieManagers) { cookieManagers[namespace] = manager }
      true
    } catch (error: Exception) {
      Log.w(TAG, "no web profile for $namespace: ${error.message}")
      false
    }
  }

  /** The namespace's cookie store: the default CookieManager for `app`, the project's profile's, or null (not prepared). */
  fun cookieManager(namespace: String): CookieManager? =
      if (namespace == StorageNamespace.APP) runCatching { CookieManager.getInstance() }.getOrNull() else synchronized(cookieManagers) { cookieManagers[namespace] }

  /** The OkHttp jar over the namespace's store; NO_COOKIES (never the app's) when a project's store is missing. */
  fun cookieJar(namespace: String): CookieJar = cookieManager(namespace)?.let { JavaNetCookieJar(AstryxCookieHandler(it)) } ?: CookieJar.NO_COOKIES

  /**
   * React Native's client configuration with the namespace's jar and HTTP cache (`<cacheDir>/AstryxPreview/<ns>/http`),
   * and for a project its TLS client identities (AstryxIdentityKeyManager: presented only to hosts bound with
   * AstryxClientIdentity.bindToHosts; the server's chain validated by the default trust manager as usual).
   */
  fun client(context: Context, namespace: String): OkHttpClient {
    val builder =
        OkHttpClientProvider.createClientBuilder()
            .addNetworkInterceptor(AstryxCleartextPolicy.interceptor)
            .cookieJar(cookieJar(namespace))
            .cache(Cache(File(StorageNamespace.previewCacheDir(context, namespace), "http"), 10L * 1024 * 1024))
    if (namespace != StorageNamespace.APP) {
      val (factory, trust) = AstryxIdentityKeyManager.socketFactory(context, namespace)
      builder.sslSocketFactory(factory, trust)
      builder.addInterceptor(boundaryInterceptor(namespace))
      // Redirects are followed hop by hop by the project's policy (fetch's `redirect`, the cross-origin header rule), and a
      // hop to another host runs without the project's identity (AstryxIdentityHopRule).
      var plain: OkHttpClient? = null
      builder.followRedirects(false).followSslRedirects(false).addInterceptor(AstryxRedirectPolicy.identityGuard { synchronized(builder) { plain ?: org.astryx.platform.identity.AstryxIdentityHopRule.withoutIdentity(builder.build(), trust).also { plain = it } } })
      // Each hop: the platform's Origin out, Set-Cookie never back to JavaScript (AstryxRequestOrigin).
      builder.addInterceptor(AstryxRequestOrigin.interceptor(namespace))
    }
    val client = builder.build()
    if (namespace != StorageNamespace.APP) track(namespace, client)
    return client
  }

  /**
   * A client for AstryxFiles' downloads (Files 3): the namespace's jar, cleartext policy and (for a project) TLS client
   * identities as `client`, but no HTTP cache (a download goes to the AstryxFiles cache) and no automatic redirects (the
   * download follows them itself under AstryxCrossOriginRule). Callers derive per-download clients (timeouts, a jar-less
   * one for `credentials: omit`) with newBuilder(), which shares this client's connection pool.
   */
  fun downloadClient(context: Context, namespace: String): OkHttpClient =
      synchronized(downloadClients) {
        downloadClients.getOrPut(namespace) {
          val builder =
              OkHttpClientProvider.createClientBuilder()
                  .addNetworkInterceptor(AstryxCleartextPolicy.interceptor)
                  .cookieJar(cookieJar(namespace))
                  .cache(null)
                  .followRedirects(false)
                  .followSslRedirects(false)
          // The Preview boundary: a project's downloads are network requests too.
          if (namespace != StorageNamespace.APP) builder.addInterceptor(boundaryInterceptor(namespace))
          // A namespace's bound identity for a bound host; the app's only when the app declared it (AstryxAppRuntimeIdentity).
          val presents = org.astryx.platform.identity.AstryxAppRuntimeIdentity.servesNamespace(context, namespace)
          if (presents) {
            val (factory, trust) = AstryxIdentityKeyManager.socketFactory(context, namespace)
            builder.sslSocketFactory(factory, trust)
          }
          builder.build().also { if (presents) track(namespace, it) }
        }
      }

  private val downloadClients = HashMap<String, OkHttpClient>()

  /**
   * The Preview boundary on a project's own requests (W2b, core AstryxCapabilityGate.kt): with `network` blocked
   * for the project, every request and socket handshake fails at once (`not-allowed: …`, which React Native reports as
   * a failed request or socket) and the host fires onPreviewCapabilityDenied. The network modules stay present (React
   * Native requires them at startup), so a refusal never leaves the project without its fetch.
   */
  private fun boundaryInterceptor(namespace: String) = okhttp3.Interceptor { chain ->
    val capability = org.astryx.platform.PreviewCapability.NETWORK
    val boundary = org.astryx.platform.AstryxCapabilityGate
    if (!boundary.permitsWithoutAsking(namespace, capability)) {
      boundary.reportDenied(namespace, capability, org.astryx.platform.PreviewDenial.BLOCKED)
      throw java.io.IOException("not-allowed: This Preview project may not use the network.")
    }
    chain.proceed(chain.request())
  }

  /**
   * A project NetworkingModule's URI-handler list: each handler added is wrapped (a dynamic proxy of React Native's
   * internal UriHandler interface) so that `supports` is false for a URI the project may not read, and the request goes
   * on to the network path (which refuses non-http schemes) instead of a handler reading the file.
   */
  private class GuardedUriHandlers(private val context: Context, private val namespace: String) : ArrayList<Any>() {
    override fun add(element: Any): Boolean = super.add(wrap(element))

    override fun add(index: Int, element: Any) = super.add(index, wrap(element))

    private fun wrap(handler: Any): Any {
      val type = handler.javaClass.interfaces.firstOrNull { it.name.endsWith("NetworkingModule\$UriHandler") } ?: return handler
      return java.lang.reflect.Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { _, method, args ->
        if (method.name == "supports") {
          val uri = args?.firstOrNull() as? Uri
          if (uri == null || !isAllowedLocalUri(context, namespace, uri.toString())) {
            Log.i(TAG, "a project's local URI request was refused")
            return@newProxyInstance false
          }
        }
        try {
          method.invoke(handler, *(args ?: emptyArray()))
        } catch (error: java.lang.reflect.InvocationTargetException) {
          throw error.targetException
        }
      }
    }
  }

  private val clients = HashMap<String, MutableList<WeakReference<OkHttpClient>>>()

  /** Tracks a client of `namespace` made elsewhere (the app runtime's, AstryxAppRuntimeIdentity) like a project's. */
  fun trackClient(namespace: String, client: OkHttpClient) = track(namespace, client)

  private fun track(namespace: String, client: OkHttpClient) {
    ensureIdentityListener()
    synchronized(clients) { clients.getOrPut(namespace) { ArrayList() }.apply { removeAll { it.get() == null } }.add(WeakReference(client)) }
  }

  @Volatile private var identityListening = false

  /**
   * When a project's identities or bindings change, its clients drop pooled connections and its TLS sessions are
   * invalidated (both carry the old client certificate, or none), and web views forget their client-certificate answers.
   */
  private fun ensureIdentityListener() {
    if (identityListening) return
    synchronized(this) {
      if (identityListening) return
      identityListening = true
      AstryxIdentityStore.addListener { namespace ->
        AstryxIdentityKeyManager.invalidateSessions(namespace)
        val live = synchronized(clients) { clients[namespace]?.mapNotNull { it.get() } ?: emptyList() }
        for (client in live) runCatching { client.connectionPool.evictAll() }
        android.os.Handler(android.os.Looper.getMainLooper()).post { runCatching { android.webkit.WebView.clearClientCertPreferences(null) } }
      }
    }
  }

  // WebSocket: React Native's WebSocketModule builds a new client per connection from the app's client and one
  // process-wide CustomClientBuilder, on the calling runtime's own threads. The project's threads are recorded when its
  // WebSocketModule is created; the builder gives a connection made on one of them the project's TLS identities, and
  // leaves every other connection (the app's) as it was.
  private val runtimeThreads = WeakHashMap<Thread, String>()
  @Volatile private var webSocketBuilderInstalled = false

  /**
   * A project's WebSocket handshake keeps only headers a caller may set (src/network/websocket.ts): OkHttp itself
   * re-sets Upgrade, Connection and Sec-WebSocket-Key/Version/Extensions, so this pins Host to the URL's authority,
   * drops Content-Length and Transfer-Encoding a project passed through React Native's `headers` option, and sets the
   * platform's Origin (AstryxRequestOrigin: the URL's own, or the project's recorded one; a hand-set Origin dropped).
   */
  internal fun handshakeHeaderPolicy(namespace: String) = okhttp3.Interceptor { chain ->
    val request = AstryxRequestOrigin.withOrigin(chain.request(), AstryxRequestOrigin.recorded(namespace), defaultMode = "self")
    val url = request.url
    val defaultPort = if (url.isHttps) 443 else 80
    val host = if (url.host.contains(':')) "[${url.host}]" else url.host
    val authority = if (url.port == defaultPort) host else "$host:${url.port}"
    chain.proceed(request.newBuilder().header("Host", authority).removeHeader("Content-Length").removeHeader("Transfer-Encoding").build())
  }

  /** Records the project runtime's JavaScript and native-modules threads (call when its WebSocketModule is created). */
  fun registerRuntimeThreads(context: Context, reactContext: ReactContext, namespace: String) {
    if (namespace == StorageNamespace.APP) return
    val app = context.applicationContext
    val record = Runnable { synchronized(runtimeThreads) { runtimeThreads[Thread.currentThread()] = namespace } }
    runCatching { reactContext.runOnNativeModulesQueueThread(record) }
    runCatching { reactContext.runOnJSQueueThread(record) }
    if (webSocketBuilderInstalled) return
    synchronized(this) {
      if (webSocketBuilderInstalled) return
      webSocketBuilderInstalled = true
      WebSocketModule.setCustomClientBuilder { builder ->
        val ns = synchronized(runtimeThreads) { runtimeThreads[Thread.currentThread()] }
        if (ns == null || ns == StorageNamespace.APP) {
          // Not a recorded project thread: with the app identity on, the base client carries the `app` socket factory,
          // and a project connection made here must not present it (the app's own WebSockets present none either).
          if (AstryxAppClientFactory.presentsAppIdentity) {
            val trust = AstryxIdentityKeyManager.defaultTrustManager()
            val plain = javax.net.ssl.SSLContext.getInstance("TLS").apply { init(null, arrayOf(trust), null) }
            builder.sslSocketFactory(plain.socketFactory, trust)
          }
          return@setCustomClientBuilder
        }
        val (factory, trust) = AstryxIdentityKeyManager.socketFactory(app, ns)
        builder.sslSocketFactory(factory, trust)
        builder.addInterceptor(boundaryInterceptor(ns))
        builder.addNetworkInterceptor(handshakeHeaderPolicy(ns))
      }
    }
  }

  /**
   * Scopes a project's NetworkingModule (created with `client`): `clearCookies` clears the project's store, and request
   * bodies naming a local file it may not read fail. False when React Native's private fields are not where expected.
   */
  fun scope(module: NetworkingModule, context: Context, namespace: String): Boolean {
    val manager = cookieManager(namespace) ?: return false
    return try {
      val handlerField = NetworkingModule::class.java.getDeclaredField("cookieHandler").apply { isAccessible = true }
      val handler = handlerField.get(module) as ForwardingCookieHandler
      val managerField = ForwardingCookieHandler::class.java.getDeclaredField("cookieManager").apply { isAccessible = true }
      managerField.set(handler, manager)
      val bodiesField = NetworkingModule::class.java.getDeclaredField("requestBodyHandlers").apply { isAccessible = true }
      @Suppress("UNCHECKED_CAST") val bodies = bodiesField.get(module) as MutableList<Any>
      bodies.add(0, AstryxUploadGuard(context.applicationContext, namespace))
      // Response URI handlers (React Native's BlobModule adds one at startup that reads any non-http URI with
      // ContentResolver.openInputStream: `fetch('file:///data/data/<app>/…')` returned the app's files to a project).
      // The project's list wraps every handler: it answers only for a local URI the project may read
      // (isAllowedLocalUri: its own files, granted content URIs, the app's packaged assets).
      val handlersField = NetworkingModule::class.java.getDeclaredField("uriHandlers").apply { isAccessible = true }
      handlersField.set(module, GuardedUriHandlers(context.applicationContext, namespace))
      true
    } catch (error: Exception) {
      Log.e(TAG, "could not scope the project's networking: ${LogRedaction.text(error.toString())}")
      false
    }
  }

  /** Points a project's WebSocketModule's handshake cookies at the namespace's store (React Native's private field). */
  fun scopeWebSocket(module: com.facebook.react.modules.websocket.WebSocketModule, namespace: String): Boolean {
    val manager = cookieManager(namespace) ?: return false
    return try {
      val handlerField = com.facebook.react.modules.websocket.WebSocketModule::class.java.getDeclaredField("cookieHandler").apply { isAccessible = true }
      val handler = handlerField.get(module) as ForwardingCookieHandler
      ForwardingCookieHandler::class.java.getDeclaredField("cookieManager").apply { isAccessible = true }.set(handler, manager)
      true
    } catch (error: Exception) {
      Log.e(TAG, "could not scope the project's WebSocket module: ${LogRedaction.text(error.toString())}")
      false
    }
  }

  /** Whether React Native's private fields the scoping sets exist (checked before a project starts). */
  fun canScope(): Boolean =
      try {
        NetworkingModule::class.java.getDeclaredField("cookieHandler")
        NetworkingModule::class.java.getDeclaredField("requestBodyHandlers")
        // scope() replaces it with the guarded list (the project's local-URI file-read guard).
        NetworkingModule::class.java.getDeclaredField("uriHandlers")
        com.facebook.react.modules.websocket.WebSocketModule::class.java.getDeclaredField("cookieHandler")
        ForwardingCookieHandler::class.java.getDeclaredField("cookieManager")
        true
      } catch (error: NoSuchFieldException) {
        Log.e(TAG, "React Native's networking fields moved: ${LogRedaction.text(error.toString())}")
        false
      }

  fun clearCookies(namespace: String, done: () -> Unit) {
    val manager = cookieManager(namespace)
    if (manager == null) return done()
    manager.removeAllCookies { done() }
  }

  /** Drops the cached CookieManager of a deleted profile (the next `prepare` creates the profile again). */
  fun forget(namespace: String) {
    synchronized(cookieManagers) { cookieManagers.remove(namespace) }
    synchronized(downloadClients) { downloadClients.remove(namespace) }
  }

  /** AstryxProjectFiles.canonicalPathAllowed (the pure rule over canonical paths). */
  internal fun canonicalPathAllowed(canonical: String, projectCache: String?, appCache: String?): Boolean = AstryxProjectFiles.canonicalPathAllowed(canonical, projectCache, appCache)

  /** AstryxProjectFiles.assetPathAllowed. */
  internal fun assetPathAllowed(path: String): Boolean = AstryxProjectFiles.assetPathAllowed(path)

  /** Whether a project in `namespace` may read `uri` from this device (AstryxProjectFiles, React-free). */
  fun isAllowedLocalUri(context: Context, namespace: String, uriString: String): Boolean = AstryxProjectFiles.isAllowedLocalUri(context, namespace, uriString)

  /** Records a `content://` URI the system handed a project's runtime this session (AstryxProjectFiles). */
  fun recordGrant(namespace: String, uri: Uri) = AstryxProjectFiles.recordGrant(namespace, uri)
}
