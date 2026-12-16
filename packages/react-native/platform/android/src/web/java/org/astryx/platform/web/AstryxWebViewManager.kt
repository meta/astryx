// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Astryx web view on Android (src/specs/AstryxWebViewNativeComponent.ts has the
// contract): android.webkit.WebView with safe settings — no file or content access, no file-URL cross access, no
// geolocation, no multiple windows, mixed content blocked, JavaScript on for the documented channel only.
//
// - The channel (AndroidX WebKit where the installed WebView supports it): the bootstrap runs at document start
//   (WebViewCompat.addDocumentStartJavaScript) and `AstryxBridge` is a web message listener whose messages count only
//   from the main frame. On an older WebView: a @JavascriptInterface named AstryxBridge (frames cannot be told apart,
//   so the page's URL must be allowed) and the bootstrap evaluated at page start and finish.
// - External links (version 3): `externalNavigation` `report` or `block` keeps every link the view would open outside
//   itself in the app (`report` sends onWebNavigationBlocked with `external`, `block` nothing). Android opens
//   target=_blank in the same view (no multiple windows), so it reports `external`, never `newWindow`. Errors raised
//   while props are applied are posted to the view's queue, so the event emitter Fabric attaches after the first props
//   is there to receive them.
// - User agent (version 3; AstryxWebViewInfoModule reports the revision): `userAgent` replaces WebView's user agent,
//   else `applicationNameForUserAgent` is appended to the default one (with a space); printable ASCII only, else the
//   default stays and onWebError says so. A change reloads the page.
// - Embedded session (version 2, AstryxEmbedSession.kt): `ephemeral` gives the view a throwaway AndroidX WebKit profile
//   of its own (ProfileStore, MULTI_PROFILE; refused without it), deleted when the view is dropped, and any left by a
//   crash at the next one; Chromium writes it to disk while the view lives (iOS keeps nothing on disk). A change of
//   `ephemeral` on a live view is refused with `invalid-config` (the README's embedded-sessions paragraph on
//   `isEphemeral`; iOS rebuilds its view).
//   `sessionCookies` go into the view's profile's CookieManager before the page loads (HttpOnly, Secure, session,
//   host-only; never logged; checked by the platform's one cookie rule, network/AstryxCookieRules.checkSessionCookie). `pinnedOrigin`/`pinnedPathPrefix`: main-frame navigations outside them are cancelled
//   (shouldOverrideUrlLoading, redirects included) and reported as onWebNavigationBlocked; a main-frame request that
//   path does not see (a form POST) gets an empty 204 from shouldInterceptRequest and never reaches the network. Setting
//   or changing a pin clears the back/forward history (now, and once the first page under it is current), since a
//   page-cache back/forward can skip both hooks. The
//   WebView is set up on the first props update, since the profile must be its first call.
// - Hardening (AstryxWebHardening.kt, src/web/hardening.ts): a document-start script in every frame removes
//   RTCPeerConnection and its family and turns DNS prefetching off; every permission request (camera, microphone,
//   protected media) is denied. Android's WebView has no setting that turns WebRTC off, so the script is the layer. A
//   Preview project's web view on a WebView without document-start scripts runs with JavaScript off (the page loads;
//   onError and the log say why).
// - Navigation: a main-frame navigation with a user gesture to an origin that is not allowed, and any non-web scheme,
//   open outside the view (onWebOpenExternal). In the app's runtime: ACTION_VIEW. In a Preview project's runtime: the
//   project's Linking gate (preview/AstryxProjectModules.kt `openLink`) — http(s) in a browser, mailto:, tel:, sms:,
//   each after the person confirms; any other scheme (another app's, this app's own deep links) is dropped, and
//   onWebOpenExternal fires only for a link that opened.
// - Drawing: `layerTypeAndroid` (syncLayer), software by default: WebView's GL functor crashed inside transition
//   layers on the emulator; `hardware` is an opt-in for WebGL and video.
// - Appearance: the bootstrap's CSS color-scheme (Android has no per-view prefers-color-scheme switch; the media query
//   follows the app's theme), algorithmic darkening off; textZoom = textScale × 100.
// - Bundled origin (revision 8; docs/architecture/web-bundled-origin.md §7, steps C and A): a bundle view
//   (`bundleName`) is ephemeral by construction, fixed at set-up, and serves its runtime's registered folder from
//   `https://<name>.astryx-bundle.invalid/` through shouldInterceptRequest (AstryxWebBundleServer) under the fail-closed
//   network block (AstryxWebBundleGuard: every other request 403, main frame pinned, blockNetworkLoads, WebSocket
//   removed); events report the iOS-shaped `astryx-bundle://<name>/…`; the byte route (AstryxWebBundleRequests) on the
//   request's I/O thread. `bundledOrigin` is claimed on Android by AstryxWebBundles' version (2+; src/web/features.ts).
// - Layout params pinned to MATCH_PARENT (init, setLayoutParams): a React Native parent's default WRAP_CONTENT height
//   makes Chromium force a 0-tall layout viewport (100vh / 100dvh / a root 100% = 0 while innerHeight is the view's).
// - The first load waits for the view's first size (AstryxWebLoadRule, onSizeChanged → apply()): Fabric applies the props
//   during preallocateView, before layout, and a page loaded at 0×0 keeps a 0 viewport-unit basis (100vh / 100dvh = 0).
// - Revision 7 (docs/architecture/web-storage-policy.md): `allowsPageStorage` false turns WebView's DOM storage off
//   (no localStorage/sessionStorage), reads nothing from the HTTP cache (LOAD_NO_CACHE) and adds the page-storage-off
//   script (AstryxWebHardening.PAGE_STORAGE_OFF_SOURCE: no indexedDB, caches or service worker) at document start in
//   every frame (a WebView without document-start scripts gets it at page start); a change reloads the page. Every
//   shared-store (non-ephemeral) view reports itself to AstryxWebData while it exists, so `setPolicy({clearsWhenLastViewCloses})`
//   can empty the runtime's store after the last one.
// - Data (cookies, local storage, IndexedDB, cache): since revision 9 (AstryxWebStoreRule.kt) the app's runtime's
//   shared-store views use the page profile `astryx-app-pages`, apart from WebView's default profile, whose
//   CookieManager is React Native's cookie jar (fetch, AstryxCookies): AstryxWebData's clear and policy reach the page
//   profile and never that jar. A Preview project's web view (its runtime's namespace, storage/StorageNamespace.kt)
//   gets the project's own AndroidX WebKit profile `astryx-<namespace>` (WebViewCompat.setProfile, set before anything
//   else touches the view) — the same cookie store as the project's fetch (network/AstryxProjectNetworking.kt), by
//   design. WebView's data directory itself is process-wide (setDataDirectorySuffix applies to the whole process before
//   the first WebView), so profiles are the unit of separation. Without MULTI_PROFILE the app's view falls back to the
//   default profile with no page storage (logged once; `AstryxWebViewInfo.pageProfile` is false) and a project's web
//   view loads nothing and reports an error (the project host does not start a project on such a device anyway).
//   A shared-store view with no page storage drops its profile's HTTP cache when it goes (scrubPageCache).
// - Revision 13 (content process end): the view React Native mounts (AstryxWebView) is a frame holding the page's engine
//   view (AstryxWebEngine, the android.webkit.WebView), so a WebView whose renderer is gone can be dropped and a fresh one
//   put in its place: WebViewClient.onRenderProcessGone (API 26+) answers true (the app never ends), the dead engine is
//   detached and destroyed (WebView cannot be reused), onWebContentProcessEnded reports `crashed` (didCrash()),
//   `killed-for-memory` (killed while not important, rendererPriorityAtExit) or `terminated` (killed while important)
//   with `willReload`, and with `reloadsOnContentProcessEnd` (default) a fresh engine gets the same props and loads the
//   page; without it the frame stays empty until the `reload` command (a fresh engine) or a remount. Every prop the
//   manager sets is kept by the frame and applied to each engine it makes (AstryxWebView.prop).
package org.astryx.platform.web

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.webkit.JavascriptInterface
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.ClientCertRequest
import org.astryx.platform.AstryxSecureWindow
import org.astryx.platform.AstryxPlatformRegistry
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.AstryxWebViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxWebViewManagerInterface
import org.astryx.platform.AstryxClientCertificates
import org.astryx.platform.network.AstryxCleartextPolicy
import org.astryx.platform.seam.AstryxWebViewEvents
import org.astryx.platform.seam.AstryxWebViewHost
import org.astryx.platform.seam.AstryxWebViewSeamWebSessionCookie
import org.astryx.platform.storage.StorageNamespace
import org.json.JSONArray
import org.json.JSONObject

private const val TAG = "AstryxWebView"

/** The Linking module a Preview project's runtime registers (preview/AstryxProjectPackage.kt). */

/** Non-web schemes a link may open by default (revision 4: allowedExternalSchemes absent). */
private val DEFAULT_EXTERNAL_SCHEMES = setOf("mailto", "tel", "sms")

private fun originOf(uri: Uri?): String? {
  val scheme = uri?.scheme?.lowercase() ?: return null
  val host = uri.host?.lowercase() ?: return null
  val port = uri.port
  val defaultPort = (scheme == "https" && port == 443) || (scheme == "http" && port == 80)
  return if (port == -1 || defaultPort) "$scheme://$host" else "$scheme://$host:$port"
}

/**
 * Public: the view `AstryxWebViewManager` creates; its type is in that manager's public signature (React Native's
 * component contract). Revision 13: a frame holding the page's engine view (AstryxWebEngine), so a WebView whose
 * renderer is gone is replaced by a fresh one with the same props (see the header).
 *
 * Another engine creates it with its own Context and drives it through [seamHost]: such a view belongs to the app's
 * runtime (a Preview project's runtime is React Native's), sends its events only to the sink the engine sets, and ends
 * with [drop].
 */
@SuppressLint("ViewConstructor")
public class AstryxWebView(context: Context) : FrameLayout(context) {
  /** React Native's context when React Native made this view; null for another engine's. */
  private val reactContext: ThemedReactContext? = context as? ThemedReactContext

  /** The runtime this view belongs to (StorageNamespace): a React Native runtime's, else the app's. */
  internal val namespace: String
    get() = reactContext?.let { StorageNamespace.of(it.reactApplicationContext) } ?: StorageNamespace.APP

  /** The props the manager set, by name, each applied to every engine this frame makes (the latest value wins). */
  private val props = LinkedHashMap<String, (AstryxWebEngine) -> Unit>()
  /** The engine showing the page; null after its renderer went and before a fresh one (or after the view was dropped). */
  internal var engine: AstryxWebEngine? = null
    private set
  /** Revision 13: whether a fresh engine loads the page by itself when the renderer goes (default true). */
  internal var reloadsOnContentProcessEnd = true
  private var dropped = false
  private var layoutPosted = false
  /** Test-only: every content process end this view reported (reason, willReload), and the loads its engines finished. */
  internal val processEndsForTesting = ArrayList<Pair<String, Boolean>>()
  @Volatile internal var loadsForTesting = 0

  /**
   * The component's seam host (platform/seam): its props and commands, each applied as this view always applied them. An
   * engine sets only changed props, then calls didUpdateProps once. A nested object, so this public class gains no
   * public supertype.
   */
  internal val host: AstryxWebViewHost = Host()

  /** The view's engine-neutral seam host ([AstryxWebViewHost]): another engine sets its event sink, props and commands here. */
  public val seamHost: AstryxWebViewHost
    get() = host

  private inner class Host : AstryxWebViewHost {
    override var eventSink: AstryxWebViewEvents? = reactContext?.let { AstryxWebViewReactEvents(this@AstryxWebView, it) }

    override var html: String? = null
      set(value) {
        field = value
        val next = value ?: ""
        prop("sourceHtml") { it.sourceHtml = next }
      }

    override var baseUrl: String? = null
      set(value) {
        field = value
        val next = value ?: ""
        prop("sourceBaseUrl") { it.sourceBaseUrl = next }
      }

    override var url: String? = null
      set(value) {
        field = value
        val next = value ?: ""
        prop("sourceUrl") { it.sourceUrl = next }
      }

    override var allowedOrigins: List<String> = emptyList()
      set(value) {
        field = value
        val next = mutableSetOf<String>()
        for (origin in value) originOf(Uri.parse(origin))?.let(next::add)
        prop("allowedOrigins") { it.allowedOrigins = next }
      }

    override var colorScheme: String? = null
      set(value) {
        field = value
        val next = value ?: "system"
        prop("colorScheme") { it.colorScheme = next }
      }

    override var textScale: Double = 1.0
      set(value) {
        field = value
        val next = if (value > 0) value else 1.0
        prop("textScale") { it.textScale = next }
      }

    override var scrollEnabled: Boolean = true
      set(value) {
        field = value
        prop("scrollEnabled") { it.scrollEnabled = value }
      }

    override var layerTypeAndroid: String? = null
      set(value) {
        field = value
        val next = value ?: "software"
        prop("layerTypeAndroid") { it.layerTypeAndroid = next }
      }

    override var sessionCookies: List<AstryxWebViewSeamWebSessionCookie> = emptyList()
      set(value) {
        field = value
        val next = value.map { SessionCookie(it.name, it.value, it.domain.lowercase(), (it.path ?: "").ifEmpty { "/" }) }
        prop("flatSessionCookies") { it.flatSessionCookies = next }
      }

    override var ephemeral: Boolean = false
      set(value) {
        field = value
        prop("flatEphemeral") { it.flatEphemeral = value }
      }

    override var sessionId: String? = null
      set(value) {
        field = value
        val next = value?.takeIf { it.isNotEmpty() }
        prop("sessionId") { it.sessionId = next }
      }

    override var grantsOrigin: Boolean = false
      set(value) {
        field = value
        prop("grantsOrigin") { it.grantsOrigin = value }
      }

    override var allowedExternalSchemes: List<String> = emptyList()
      set(value) {
        field = value
        val next = if (value.isEmpty()) DEFAULT_EXTERNAL_SCHEMES else value.map { it.lowercase() }.toSet()
        prop("listedExternalSchemes") { it.listedExternalSchemes = next }
      }

    // The caller's empty list: no external scheme at all (codegen cannot tell [] from absent).
    override var noExternalSchemes: Boolean = false
      set(value) {
        field = value
        prop("noExternalSchemes") { it.noExternalSchemes = value }
      }

    override var preventsCapture: Boolean = false
      set(value) {
        field = value
        prop("preventsCapture") { it.preventsCapture = value }
      }

    override var allowsPageStorage: Boolean = true
      set(value) {
        field = value
        prop("flatAllowsPageStorage") { it.flatAllowsPageStorage = value }
      }

    override var pinnedOrigin: String? = null
      set(value) {
        field = value
        // https only, as AstryxWebSessions' pin; an http pin matches nothing, so every page is outside it.
        val next = value?.takeIf { it.isNotEmpty() }?.let { Uri.parse(it) }?.let { if (it.scheme?.lowercase() == "https") originOf(it) else "invalid:" }
        prop("flatPinnedOrigin") { it.flatPinnedOrigin = next }
      }

    override var pinnedPathPrefix: String? = null
      set(value) {
        field = value
        val next = value?.takeIf { it.startsWith("/") }
        prop("flatPinnedPathPrefix") { it.flatPinnedPathPrefix = next }
      }

    override var bundleName: String? = null
      set(value) {
        field = value
        val next = value?.takeIf { it.isNotEmpty() }
        prop("bundleName") { it.bundleName = next }
      }

    override var bundlePath: String? = null
      set(value) {
        field = value
        val next = value?.takeIf { it.isNotEmpty() }
        prop("bundlePath") { it.bundlePath = next }
      }

    /** Revision 12: warm pages are iOS-only for now; the value is kept and the view loads its page as usual. */
    override var warm: Boolean = false

    override var applicationNameForUserAgent: String? = null
      set(value) {
        field = value
        val next = value?.takeIf { it.isNotEmpty() }
        prop("applicationNameForUserAgent") { it.applicationNameForUserAgent = next }
      }

    override var userAgent: String? = null
      set(value) {
        field = value
        val next = value?.takeIf { it.isNotEmpty() }
        prop("customUserAgent") { it.customUserAgent = next }
      }

    override var externalNavigation: String? = null
      set(value) {
        field = value
        val next = if (value == "report" || value == "block") value else "allow"
        prop("externalNavigation") { it.externalNavigation = next }
      }

    /** Revision 10: the link long-press menu is iOS-only for now; the value is kept and a long press does what it did. */
    override var linkMenu: String? = null

    /** Revision 13: kept by the frame, not the engine (engineGone reads it). */
    override var reloadsOnContentProcessEnd: Boolean
      get() = this@AstryxWebView.reloadsOnContentProcessEnd
      set(value) {
        this@AstryxWebView.reloadsOnContentProcessEnd = value
      }

    override fun postMessage(data: String) = postMessageToPage(data)

    override fun reload() = this@AstryxWebView.reload()

    override fun didUpdateProps() = this@AstryxWebView.apply()
  }

  /** Whether this is a Preview project's web view (fixed at creation: its runtime's namespace). */
  internal val isProjectView: Boolean
    get() = namespace != StorageNamespace.APP

  init {
    // Serialise client-certificate answers only where some namespace bound an identity (AstryxClientCertScopes).
    val app = context.applicationContext
    AstryxClientCertScopes.SHARED.presentable = { key ->
      AstryxClientCertificates.mayPresentAt(app, key.substringBeforeLast(':'))
    }
    // A project's view presents nothing, and while one exists the app's views present nothing either (WebView's answer
    // table is process-wide): clear any remembered app answer before this view's first load. Once per mounted view,
    // whatever engines it goes through (closed in drop()).
    if (isProjectView) AstryxClientCertScopes.SHARED.projectViewOpened { done -> WebView.clearClientCertPreferences { done() } }
    setBackgroundColor(Color.TRANSPARENT)
    engine = makeEngine()
  }

  private fun makeEngine(): AstryxWebEngine {
    val made = AstryxWebEngine(context, this)
    props.values.forEach { it(made) }
    addView(made, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    // A React Native parent never lays a child out on request: a fresh engine gets the frame's size here.
    if (width > 0 && height > 0) layOutEngine(made)
    return made
  }

  private fun layOutEngine(view: View) {
    view.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY))
    view.layout(0, 0, width, height)
  }

  // Every layout of the frame (Fabric's bounds changes: rotation, keyboard, a sheet resize) lays the engine out at the
  // frame's new size itself, whatever the engine last measured (the engine's onSizeChanged then runs the first load).
  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val current = engine
    if (current != null && width > 0 && height > 0) layOutEngine(current) else super.onLayout(changed, left, top, right, bottom)
  }

  // Fabric measures and lays this frame out at its Yoga frame; a request from inside (a new engine, the WebView itself)
  // reaches no React Native parent that would honour it, so the frame lays its engine out again on its own, once per frame.
  override fun requestLayout() {
    super.requestLayout()
    if (layoutPosted) return
    layoutPosted = true
    post {
      layoutPosted = false
      engine?.let { if (width > 0 && height > 0) layOutEngine(it) }
    }
  }

  /** A prop the manager set: applied to the current engine and kept for every fresh one. */
  internal fun prop(name: String, set: (AstryxWebEngine) -> Unit) {
    props[name] = set
    engine?.let(set)
  }

  internal fun apply() {
    engine?.apply()
  }

  internal fun postMessageToPage(data: String) {
    engine?.postMessageToPage(data)
  }

  /** The `reload` command: the page again, or — after the renderer went and the view did not reload — a fresh engine that loads it. */
  internal fun reload() {
    val current = engine
    if (current != null) return current.reload()
    if (dropped) return
    replaceEngine()
  }

  private fun replaceEngine() {
    val fresh = makeEngine()
    engine = fresh
    fresh.apply()
  }

  /**
   * Revision 13: the engine's renderer is gone (Client.onRenderProcessGone): the dead WebView is detached and destroyed
   * (it can never be used again), the end is reported, and with `reloadsOnContentProcessEnd` a fresh engine loads the page
   * on the next turn of the main loop (never inside the dying view's callback).
   */
  internal fun engineGone(gone: AstryxWebEngine, reason: String, url: String) {
    if (gone !== engine) return
    engine = null
    val reloads = reloadsOnContentProcessEnd && !dropped
    removeView(gone)
    tearDown(gone, renderer = false)
    processEndsForTesting.add(reason to reloads)
    host.eventSink?.onWebContentProcessEnded(url, reason, reloads)
    if (reloads) post { if (engine == null && !dropped) replaceEngine() }
  }

  /**
   * The view's end (React Native's manager calls it from onDropViewInstance; another engine when it removes the view for
   * good): its engine goes — the page, its profile and its store count — and nothing makes another.
   */
  public fun drop() {
    dropped = true
    if (isProjectView) AstryxClientCertScopes.SHARED.projectViewClosed { WebView.clearClientCertPreferences(null) }
    engine?.let { tearDown(it, renderer = true) }
    engine = null
  }

  /** An engine's last steps, in the order the view always took; for one whose renderer is gone each step is guarded (never an app crash). */
  private fun tearDown(view: AstryxWebEngine, renderer: Boolean) {
    val steps: List<() -> Unit> = listOf(view::recycle, view::scrubEphemeralProfile, view::scrubPageCache, { view.setSecureCapture(false) }, view::destroy, view::releaseEphemeralProfile, view::releaseSharedStoreCount)
    if (renderer) return steps.forEach { it() }
    for (step in steps) runCatching(step).onFailure { Log.w(TAG, "dead web engine: ${it.javaClass.simpleName}") }
  }

  /** Test-only: receives the events this view and its engines send instead of React Native's dispatcher (an instrumented test has no React instance). */
  internal var eventsForTesting: ((Event<*>) -> Unit)? = null

  /** Every event of this view and its engines goes to JavaScript from here. */
  internal fun dispatchEvent(event: Event<*>) {
    eventsForTesting?.let { return it(event) }
    reactContext?.let { UIManagerHelper.getEventDispatcher(it) }?.dispatchEvent(event)
  }

  /** Test-only: the engine showing the page now (null after its renderer went, before a fresh one). */
  internal fun engineForTesting(): AstryxWebEngine? = engine
}

/** Revision 13: the page's content process ended (`onWebContentProcessEnded`). */
private class ContentProcessEndedEvent(surfaceId: Int, viewId: Int, private val url: String, private val reason: String, private val willReload: Boolean) : Event<ContentProcessEndedEvent>(surfaceId, viewId) {
  override fun canCoalesce(): Boolean = false
  override fun getEventName(): String = "topWebContentProcessEnded"
  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("url", url)
        putString("reason", reason)
        putBoolean("willReload", willReload)
      }
}

/** The page's engine view: android.webkit.WebView with the platform's settings, channel and rules (see the header); held by AstryxWebView. */
@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
internal class AstryxWebEngine(context: Context, private val host: AstryxWebView) : WebView(context) {
  /** React Native's context when React Native made the frame; null for another engine's (the app's runtime). */
  private val reactContext: ThemedReactContext? = context as? ThemedReactContext

  /** The frame's runtime (StorageNamespace). */
  private val namespace: String
    get() = host.namespace

  /** Whether this is a Preview project's web view (fixed at creation: its runtime's namespace). */
  internal val isProjectView: Boolean
    get() = namespace != StorageNamespace.APP

  internal var sourceHtml: String = ""
  internal var sourceBaseUrl: String = ""
  internal var sourceUrl: String = ""
  internal var allowedOrigins: Set<String> = emptySet()
  internal var colorScheme: String = "system"
  internal var textScale: Double = 1.0
  internal var scrollEnabled: Boolean = true
  private var loadedKey: String? = null
  /** Revision 13: the page last started (getUrl() may not answer once the renderer is gone). */
  private var currentUrl: String? = null
  private var homeOrigin: String? = null
  private var reportedHeight = -1.0
  /** The per-frame channel (document-start script + WebMessageListener); else the `@JavascriptInterface` bridge, which AstryxWebViewInfo does not claim as `channelIsolation`. */
  private val modernChannel: Boolean = AstryxWebHardening.channelIsolationHere()

  /** The profile could not be set (a project's, or the view's own ephemeral one): the view then loads nothing. */
  private var profileRefused = false

  // Embedded session (version 2): the flat props, set by the view manager before the first apply(); apply() resolves the
  // effective values below from them or (revision 4) from the registered session `sessionId` names.
  internal var flatEphemeral = false
  /** Revision 7: the flat prop; the session record's value wins (resolveSession). */
  internal var flatAllowsPageStorage = true
  /** Revision 8 (bundled origin): the bundle this view shows — served from the private origin once its runtime registered it; the JavaScript seam refuses the source before it crosses on a binary that does not claim `bundledOrigin`. */
  internal var bundleName: String? = null
  internal var bundlePath: String? = null
  internal var flatSessionCookies: List<SessionCookie> = emptyList()
  internal var flatPinnedOrigin: String? = null
  internal var flatPinnedPathPrefix: String? = null
  internal var sessionId: String? = null
  private var unknownSession = false
  private var ephemeral = false
  private var allowsPageStorage = true
  /** What the settings and the document-start script are set up for; a change re-applies them and reloads. */
  private var appliedAllowsPageStorage = true
  /** The page-storage-off document-start script while it is installed (removable: WebViewCompat's ScriptHandler). */
  private var storageOffScript: androidx.webkit.ScriptHandler? = null
  /** The namespace this view is counted in as a shared-store view (AstryxWebData), or null while it is not counted. */
  private var countedNamespace: String? = null
  private var sessionCookies: List<SessionCookie> = emptyList()
  // Read by shouldInterceptRequest on WebView's network thread too.
  @Volatile internal var pinnedOrigin: String? = null
  @Volatile internal var pinnedPathPrefix: String? = null
  // Revision 4.
  internal var grantsOrigin = false
  internal var listedExternalSchemes: Set<String> = DEFAULT_EXTERNAL_SCHEMES
  internal var noExternalSchemes = false
  internal val allowedExternalSchemes: Set<String>
    get() = if (noExternalSchemes) emptySet() else listedExternalSchemes
  /** `allow` (default), `report` or `block` (see openExternal). */
  internal var externalNavigation: String = "allow"
  // User agent (version 3).
  internal var applicationNameForUserAgent: String? = null
  internal var customUserAgent: String? = null
  /** The pin the history was last cleared for, and whether the first page under a new pin still has to clear it. */
  private var historyPin: String? = null
  private var clearHistoryAfterLoad = false
  /**
   * Step C (docs/architecture/web-bundled-origin.md §7): whether this view was set up as a bundle view (fixed at setUp,
   * as `ephemeral` is: a change is refused) and whether its network block is installed (AstryxWebBundleGuard); a bundle
   * view without the block loads nothing (fail closed).
   */
  private var builtBundle = false
  private var bundleBlockInstalled = false
  /** Step A: the bundle this view serves (its runtime's record) and its origin host; null until a bundle page loads. Read by shouldInterceptRequest on WebView's network thread too. */
  @Volatile private var servedBundle: WebBundleRecord? = null
  @Volatile private var servedHost: String? = null
  /** The throwaway profile of an ephemeral view (deleted when the view is dropped). */
  private var ephemeralProfile: String? = null
  private var builtEphemeral = false
  private var setUpDone = false
  private var loadGeneration = 0
  /**
   * A load that waits for the view's first non-zero size: Fabric applies the props (and this view loaded) during
   * preallocateView, before any layout, and a page loaded in a 0×0 WebView keeps a 0 viewport-unit basis (100vh/100dvh =
   * 0) after the view grows (found with Excalidraw canvases, SVG and HTML frames sized by 100dvh at 0 px), so the
   * first load of every source kind — bundle, url, html — happens on the first onSizeChanged with a size, and a view
   * that starts hidden (0×0) loads when it is first shown, never on a timer. Props changes before that re-run apply()
   * and keep waiting (the key is not recorded until the load runs).
   */
  private var loadWaitsForSize = false

  /** A Preview project's web view on a WebView without document-start scripts runs with JavaScript off (AstryxWebHardening). */
  private val scriptsOff: Boolean =
      !AstryxWebHardening.scriptsAllowed(
          namespace != StorageNamespace.APP,
          WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
  private var scriptsOffReported = false

  /**
   * Revision 9: the app's shared-store views run in WebView's default profile because this device's WebView has no
   * profiles (AstryxWebStoreRule's fallback): no page storage, and AstryxWebData never clears that profile's cookies.
   */
  private var pageProfileFallback = false

  /** What `allowsPageStorage` is read as (false in the fallback, whatever the caller said). */
  private val effectiveAllowsPageStorage: Boolean
    get() = AstryxWebStoreRule.pageStorageAllowed(allowsPageStorage, pageProfileFallback)

  /**
   * First, before any other WebView call: an ephemeral view gets a throwaway profile of its own; otherwise a shared-store
   * view uses its runtime's profile — the app's page profile `astryx-app-pages` (revision 9, AstryxWebStoreRule: apart
   * from the default profile, whose cookies are React Native's jar) or a Preview project's `astryx-<namespace>`.
   * Without MULTI_PROFILE the app's view falls back to the default profile with no page storage (logged once); a
   * project's loads nothing.
   */
  private fun applyProfile(): Boolean {
    if (ephemeral) {
      if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) return false
      val name = AstryxEphemeralProfiles.create(context) ?: return false
      ephemeralProfile = name
      return try {
        WebViewCompat.setProfile(this, name)
        true
      } catch (error: Exception) {
        Log.w(TAG, "ephemeral web profile: ${error.message}")
        false
      }
    }
    val namespace = this.namespace
    val multiProfile = AstryxWebPageProfile.isSupported()
    val profile = AstryxWebStoreRule.profileFor(namespace, multiProfile)
    if (profile == null) {
      if (AstryxWebStoreRule.refusesWithoutProfiles(namespace)) return false
      pageProfileFallback = true
      AstryxWebPageProfile.logFallbackOnce()
      return true
    }
    return try {
      if (profile == AstryxWebStoreRule.PAGE_PROFILE) androidx.webkit.ProfileStore.getInstance().getOrCreateProfile(profile)
      WebViewCompat.setProfile(this, profile)
      true
    } catch (error: Exception) {
      Log.w(TAG, "web profile $profile: ${error.message}")
      if (profile != AstryxWebStoreRule.PAGE_PROFILE) return false
      // The app's page profile could not be set: the fallback (never silently the default profile with storage on).
      pageProfileFallback = true
      AstryxWebPageProfile.logFallbackOnce()
      true
    }
  }

  /**
   * Set up on the first props update, not in the constructor: the profile must be the WebView's first call, and an
   * ephemeral view's profile depends on its props. `ephemeral` is fixed from then on.
   */
  private fun setUp() {
    setUpDone = true
    builtEphemeral = ephemeral
    profileRefused = !applyProfile()
    // Revision 7: a shared-store view counts for AstryxWebData's policy from here until it is dropped.
    if (!builtEphemeral && !profileRefused) {
      val namespace = this.namespace
      countedNamespace = namespace
      AstryxWebDataStore.attach(context.applicationContext)
      AstryxWebDataStore.lifetime.viewOpened(namespace)
    }
    setBackgroundColor(Color.TRANSPARENT)
    settings.apply {
      javaScriptEnabled = !scriptsOff
      domStorageEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      @Suppress("DEPRECATION")
      allowFileAccessFromFileURLs = false
      @Suppress("DEPRECATION")
      allowUniversalAccessFromFileURLs = false
      setGeolocationEnabled(false)
      setSupportMultipleWindows(false)
      javaScriptCanOpenWindowsAutomatically = false
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      mediaPlaybackRequiresUserGesture = true
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) isAlgorithmicDarkeningAllowed = false
    }
    // Step C: a bundle view's network block, before any load — nothing from any frame reaches a network (the guard's
    // verdicts in Client.shouldInterceptRequest and shouldOverrideUrlLoading; blockNetworkLoads underneath; the
    // network-off script in every frame). A block that cannot be installed leaves the view loading nothing.
    builtBundle = !bundleName.isNullOrEmpty()
    if (builtBundle) bundleBlockInstalled = installBundleBlock()
    // First, in every frame (iframes and sandboxed ones too), before any page script: WebRTC removed, no DNS
    // prefetching (AstryxWebHardening.kt). A WebView without document-start scripts gets it at page start instead
    // (Client.onPageStarted), which a page's own script can outrun.
    if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
      WebViewCompat.addDocumentStartJavaScript(this, AstryxWebHardening.SOURCE, setOf("*"))
      // An ephemeral view: no Cache API, no service workers (AstryxWebHardening.EPHEMERAL_SOURCE).
      if (builtEphemeral) WebViewCompat.addDocumentStartJavaScript(this, AstryxWebHardening.EPHEMERAL_SOURCE, setOf("*"))
    }
    applyPageStorage()
    if (modernChannel) {
      WebViewCompat.addDocumentStartJavaScript(this, AstryxWebBootstrap.SOURCE, setOf("*"))
      WebViewCompat.addWebMessageListener(this, "AstryxBridge", setOf("*")) { _, message, sourceOrigin, isMainFrame, _ ->
        // Main frame only, and only the page the app loaded (or an allowed origin): not one reached by a redirect.
        // Revision 11: the sender travels with the message — the engine's word (sourceOrigin, isMainFrame), never the page's.
        if (isMainFrame && channelOpen(sourceOrigin.toString())) receive(message.data ?: "", AstryxWebMessageSender.serialize(sourceOrigin.toString()), isMainFrame = true)
      }
    } else {
      addJavascriptInterface(LegacyBridge(), "AstryxBridge")
    }
    webViewClient = Client()
    webChromeClient =
        object : WebChromeClient() {
          override fun onProgressChanged(view: WebView, newProgress: Int) {
            events?.onWebProgress(newProgress / 100.0)
          }

          // No page gets the camera, microphone or any other protected resource (WebRTC is off: nothing to use them for).
          override fun onPermissionRequest(request: android.webkit.PermissionRequest) {
            request.deny()
          }
        }
  }

  private inner class LegacyBridge {
    @JavascriptInterface
    fun postMessage(message: String) {
      post {
        // Frames cannot be told apart here: answer only while the page itself is allowed.
        // The legacy bridge cannot tell frames apart (the interface is in every frame): the sender is reported as unknown —
        // origin "null", isMainFrame false — never as the page, so a strict host drops these rather than trust a guess.
        if (isAllowed(Uri.parse(getUrl() ?: "")) || getUrl()?.startsWith("about:") == true || getUrl()?.startsWith("data:") == true) receive(message, AstryxWebMessageSender.UNKNOWN, isMainFrame = false)
      }
    }
  }

  /** Where this engine's events go: the frame's seam event sink (React Native's direct events unless an engine set another). */
  private val events: AstryxWebViewEvents?
    get() = host.host.eventSink

  /** Step A: the URL an event reports — a bundle view's own origin in its iOS shape (`astryx-bundle://<name>/…`), else as is. */
  private fun eventUrl(url: String?): String {
    val name = if (builtBundle) bundleName else null
    return if (name != null) AstryxWebBundleRules.eventUrl(url, name) else (url ?: "")
  }

  /**
   * For events raised while props are applied (a refused load): sent from the view's message queue, after the mount item
   * that creates the view has also attached its event emitter (Fabric attaches it after the first props; an event
   * dispatched before then has no emitter and is dropped).
   */
  private fun dispatchSoon(send: () -> Unit) {
    // Revision 4 (W-1): until the view is mounted in a window its event emitter may not be attached yet, and a posted
    // dispatch could still run first and be dropped; such events wait for onAttachedToWindow.
    if (!isAttachedToWindow) {
      pendingEvents.add(send)
      return
    }
    post { send() }
  }

  private val pendingEvents = ArrayList<() -> Unit>()

  /** The registered session this view applied, kept for as long as `sessionId` names it (a later `remove` leaves it). */
  private var appliedSessionId: String? = null
  private var appliedSession: WebSessionRecord? = null

  /**
   * Resolves the session: the registered one `sessionId` names (this runtime's only), else the flat props. Resolved once
   * per `sessionId` value: a view that loaded with a session keeps it after AstryxWebSessions.remove (the spec's
   * lifecycle), so a later prop change does not blank its page.
   */
  /**
   * Step C: installs a bundle view's network block — `WebSettings.blockNetworkLoads` (Chromium's own refusal of
   * http/https/ftp loads, under the guard's 403s) and AstryxWebBundleGuard.NETWORK_OFF_SOURCE at document start in
   * every frame (WebSocket and friends, which interception never sees). False when either cannot be set (no
   * document-start scripts — such a WebView is refused by the channel rule already — or a settings failure): the view
   * then loads nothing and says why (AstryxWebBundleGuard.BLOCK_NOT_INSTALLED_MESSAGE).
   */
  private fun installBundleBlock(): Boolean =
      runCatching {
        settings.blockNetworkLoads = true
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return false
        WebViewCompat.addDocumentStartJavaScript(this, AstryxWebBundleGuard.NETWORK_OFF_SOURCE, setOf("*"))
        true
      }.onFailure { Log.w(TAG, "bundle network block: ${it.javaClass.simpleName}") }.getOrDefault(false)

  /**
   * Revision 7: WebView's DOM storage setting and the HTTP cache mode follow `allowsPageStorage`, and with it false the
   * page-storage-off script runs at document start in every frame (removed again when it goes back to true; a WebView
   * without document-start scripts gets it at page start from Client.onPageStarted instead).
   */
  private fun applyPageStorage() {
    val allows = effectiveAllowsPageStorage
    appliedAllowsPageStorage = allows
    settings.domStorageEnabled = allows
    // LOAD_NO_CACHE: nothing is read from the HTTP cache; Chromium still writes what it loads (its bypass-cache flag),
    // which the view's close deletes (scrubPageCache) and AstryxWebData's clear bounds.
    settings.cacheMode = if (allows) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_NO_CACHE
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
    if (!allows && storageOffScript == null) {
      storageOffScript = WebViewCompat.addDocumentStartJavaScript(this, AstryxWebHardening.PAGE_STORAGE_OFF_SOURCE, setOf("*"))
    } else if (allows) {
      storageOffScript?.remove()
      storageOffScript = null
    }
  }

  private fun resolveSession() {
    val id = sessionId
    val record = AstryxWebSessionRegistry.resolve(id, appliedSessionId, appliedSession) { AstryxWebSessionRegistry.lookup(it, namespace) }
    appliedSessionId = id
    appliedSession = record
    unknownSession = !id.isNullOrEmpty() && record == null
    // Step C: a bundle view is ephemeral by construction (as iOS: a store that keeps nothing — never the app's page
    // profile or the default profile); a device without profiles refuses it (applyProfile), never falls back.
    ephemeral = if (!bundleName.isNullOrEmpty()) true else (record?.ephemeral ?: flatEphemeral)
    allowsPageStorage = record?.allowsPageStorage ?: flatAllowsPageStorage
    sessionCookies = record?.cookies ?: flatSessionCookies
    pinnedOrigin = if (record != null) record.pinnedOrigin else flatPinnedOrigin
    pinnedPathPrefix = if (record != null) record.pinnedPathPrefix else flatPinnedPathPrefix
  }

  private fun receive(raw: String, origin: String, isMainFrame: Boolean) {
    val json = runCatching { JSONObject(raw) }.getOrNull() ?: return
    val data = json.optString("data", "")
    when (json.optString("kind")) {
      "message" -> events?.onWebMessage(data, origin, isMainFrame)
      "height" -> {
        val height = data.toDoubleOrNull() ?: return
        if (height > 0 && height != reportedHeight) {
          reportedHeight = height
          events?.onWebContentHeight(height)
        }
      }
    }
  }

  // Drawing: `layerTypeAndroid`, software by default. WebView's GL draw functor crashed the render thread on the API 36
  // emulator (SkSurface::getCanvas on a null surface) when drawn into an offscreen layer during screen transitions, and
  // that layer cannot be found from the view tree (a switch on ancestors' layer types never fired), so software is the
  // safe default; `hardware` is the caller's opt-in for WebGL, hardware video and smooth scrolling (README, gap G65).
  // Re-applied after every props update, since React Native's base view manager sets the layer type.
  internal var layerTypeAndroid: String = "software"

  internal fun syncLayer() {
    // `hardware` is the default GPU drawing (no layer of its own: a hardware layer is an offscreen layer too).
    val wanted = if (layerTypeAndroid == "hardware") LAYER_TYPE_NONE else LAYER_TYPE_SOFTWARE
    if (layerType != wanted) setLayerType(wanted, null)
  }

  init {
    // The layout params a React Native parent (a plain ViewGroup) hands a child by default are WRAP_CONTENT, and
    // Chromium reads the WebView's params height on every size change (AwLayoutSizer.updateLayoutSettings →
    // setForceZeroLayoutHeight(height == WRAP_CONTENT)): with WRAP_CONTENT the page lays out against a 0-tall initial
    // containing block — `100vh`, `100dvh` and a root `height: 100%` resolve to 0 while `innerHeight` reads the view's
    // height (blank HTML, SVG and Excalidraw pages). Yoga sizes the view by `layout()`, never by its
    // params, so they are pinned to MATCH_PARENT here and kept so (setLayoutParams below) — what react-native-webview does.
    layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
  }

  override fun setLayoutParams(params: ViewGroup.LayoutParams?) {
    super.setLayoutParams(AstryxWebLoadRule.layoutParams(params))
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    // The first size (or the first after a reset to 0×0): the load that waited for it runs now, on the main thread.
    if (loadWaitsForSize && AstryxWebLoadRule.sizeArrived(w, h)) apply()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    syncLayer()
    if (pendingEvents.isNotEmpty()) {
      val queued = ArrayList(pendingEvents)
      pendingEvents.clear()
      post { queued.forEach { it() } }
    }
    if (preventsCapture) setSecureCapture(true)
  }

  override fun onDetachedFromWindow() {
    setSecureCapture(false)
    super.onDetachedFromWindow()
  }

  /** `preventsCapture`: while the view is in a window, that window is FLAG_SECURE (no screenshots, recordings, recents image). */
  internal var preventsCapture = false
    set(value) {
      field = value
      setSecureCapture(value && isAttachedToWindow)
    }
  /** The window hold this view took (released exactly; never re-resolved), or null. */
  private var secureHold: AstryxSecureWindow.Hold? = null

  /**
   * Takes or releases this view's hold on the window it is shown in: the activity's window (Window.addFlags), or another
   * window's root (an RN Modal's dialog: its root view's WindowManager.LayoutParams, updated in place). With no window
   * found the page is not protected: an error event and the log say so (never silent).
   */
  internal fun setSecureCapture(on: Boolean) {
    if (on == (secureHold != null)) return
    if (!on) {
      secureHold?.let(AstryxSecureWindow::release)
      secureHold = null
      return
    }
    val hold = AstryxSecureWindow.acquire(this)
    if (hold == null) {
      Log.w(TAG, "preventsCapture: no window to protect")
      dispatchSoon { events?.onWebError(sourceUrl, "error", "preventsCapture: this view's window could not be protected from capture.") }
      return
    }
    secureHold = hold
  }

  /** Whether a page of this origin may use the channel ("null": an opaque origin, HTML loaded without a web base). */
  private fun channelOpen(origin: String?): Boolean {
    if (homeOrigin == null && loadedKey?.startsWith("html:") == true) return origin == null || origin == "null" || origin.isEmpty()
    val normalized = origin?.let { originOf(Uri.parse(it)) } ?: return false
    return normalized == homeOrigin || allowedOrigins.contains(normalized)
  }

  private fun currentPageOrigin(): String? {
    val url = getUrl() ?: return null
    return if (url.startsWith("about:") || url.startsWith("data:")) null else url
  }

  internal fun isAllowed(uri: Uri): Boolean {
    val origin = originOf(uri) ?: return false
    return origin == homeOrigin || allowedOrigins.contains(origin)
  }

  /** Whether `uri` is under the pin (always, without one): the pinned origin, and the path prefix as whole segments. */
  internal fun isPinned(uri: Uri): Boolean {
    val pin = pinnedOrigin ?: return true
    if (originOf(uri) != pin) return false
    return AstryxEmbedSession.pathUnderPrefix(uri.encodedPath ?: "/", pinnedPathPrefix ?: "/")
  }

  private fun reportBlocked(url: String) {
    dispatchSoon { events?.onWebNavigationBlocked(url, "pin") }
  }

  internal fun apply() {
    // A project's view loads nothing until a clear of the app's remembered client-certificate answer is done
    // (AstryxClientCertScopes.projectViewOpened); a clear that never reports done leaves it unloaded (fail closed).
    if (isProjectView && !AstryxClientCertScopes.SHARED.awaitClear(0)) {
      AstryxClientCertScopes.SHARED.whenCleared({ post(it) }) { apply() }
      return
    }
    val previousSession = if (setUpDone) appliedSessionId.orEmpty() else null
    resolveSession()
    if (!setUpDone) setUp()
    AstryxEmbedSession.ephemeralChange(builtEphemeral, ephemeral)?.let { (reason, message) ->
      // The profile is chosen once (WebView allows one setProfile): the change is refused and this props update is not
      // applied — the README's embedded-sessions paragraph on `isEphemeral` (iOS rebuilds its view instead).
      dispatchSoon { events?.onWebError(sourceUrl, reason, message) }
      return
    }
    if (builtBundle != !bundleName.isNullOrEmpty()) {
      // Step C: the block and the store are chosen once (as `ephemeral`); a view does not change between a bundled folder
      // and a web page — mount a new view (iOS rebuilds its WKWebView instead).
      dispatchSoon { events?.onWebError(sourceUrl, "invalid-config", "Changing a live web view between a bundled folder and a web page is refused on Android (iOS rebuilds the view); mount a new view instead.") }
      return
    }
    if (previousSession != null && previousSession != appliedSessionId.orEmpty() && builtEphemeral) {
      // Another session in a live ephemeral view (A to B, or A to none): ephemeral views share nothing, so the view's own
      // throwaway profile is emptied (cookies, storage, cache, history) and the page loads again under the new session.
      ephemeralProfile?.let { name ->
        runCatching {
          val profile = androidx.webkit.ProfileStore.getInstance().getProfile(name)
          profile?.cookieManager?.removeAllCookies(null)
          profile?.webStorage?.deleteAllData()
        }
      }
      stopLoading()
      clearCache(true)
      clearHistory()
      loadedKey = null
    }
    // Revision 7: a changed `allowsPageStorage` re-applies the settings and script; the page loads again (the key below).
    if (appliedAllowsPageStorage != effectiveAllowsPageStorage) applyPageStorage()
    syncLayer()
    isVerticalScrollBarEnabled = scrollEnabled
    overScrollMode = if (scrollEnabled) OVER_SCROLL_IF_CONTENT_SCROLLS else OVER_SCROLL_NEVER
    settings.textZoom = Math.round(textScale * 100).toInt().coerceIn(50, 400)
    val badAgent = listOf(applicationNameForUserAgent, customUserAgent).any { it != null && !AstryxEmbedSession.userAgentText(it) }
    val agent =
        AstryxEmbedSession.userAgent(
            WebSettings.getDefaultUserAgent(context),
            applicationNameForUserAgent?.takeIf { AstryxEmbedSession.userAgentText(it) },
            customUserAgent?.takeIf { AstryxEmbedSession.userAgentText(it) })
    if (settings.userAgentString != agent) settings.userAgentString = agent
    // A new or changed pin: back/forward entries from before it are dropped now (they are outside its rules, and a
    // page-cache back/forward can skip both navigation hooks), and again once the first page under it is current
    // (clearHistory keeps the current entry, so the pre-pin page it replaces would otherwise stay one step back).
    val pin = AstryxEmbedSession.pinKey(pinnedOrigin, pinnedPathPrefix)
    if (AstryxEmbedSession.shouldClearHistory(historyPin, pin)) {
      clearHistory()
      clearHistoryAfterLoad = true
    }
    historyPin = pin
    val source = if (sourceHtml.isNotEmpty()) "html:$sourceBaseUrl:$sourceHtml" else "url:$sourceUrl"
    val key = "$source#u:${agent.hashCode()}#c:${sessionCookies.joinToString("|") { it.hashCode().toString() }}#p:${pinnedOrigin ?: ""}${pinnedPathPrefix ?: ""}#s:${sessionId ?: ""}#g:$grantsOrigin#ps:$allowsPageStorage#b:${bundleName ?: ""}${bundlePath ?: ""}"
    if (key != loadedKey) {
      // Refusals decided before any load (a bundle view's channel rule, block, store and registration; an unknown
      // session; a refused profile) report at once, size or no size — a misconfigured hidden view still says so.
      val check = preLoadCheck()
      if (check is PreLoadCheck.Refused) {
        loadWaitsForSize = false
        loadedKey = key
        reportedHeight = -1.0
        if (check.loadsBlank) loadDataWithBaseURL(null, "", "text/html", "utf-8", null)
        dispatchSoon { events?.onWebError(check.url, check.reason, check.message) }
        applySettings()
        return
      }
      if (AstryxWebLoadRule.waitsForSize(width, height)) {
        // Not yet: the first size comes through onSizeChanged, which applies again (settings still apply below).
        loadWaitsForSize = true
        applySettings()
        return
      }
      loadWaitsForSize = false
      loadedKey = key
      reportedHeight = -1.0
      if (check is PreLoadCheck.Bundle) {
        // Revision 8 / step A: the bundle (the record the check read — one registry read, so a remove on the modules
        // thread in between cannot turn into a crash here) from the private origin; every request of it comes back
        // through shouldInterceptRequest.
        val name = check.record.name
        val record = check.record
        servedBundle = record
        servedHost = AstryxWebBundleRules.host(name)
        homeOrigin = "https://${servedHost}"
        loadGeneration++
        loadUrl(AstryxWebBundleRules.pageUrl(name, bundlePath))
        return
      }
      if (badAgent) dispatchSoon { events?.onWebError(sourceUrl, "invalid-config", "A user agent must be printable ASCII (no line breaks); the default is kept.") }
      if (scriptsOff && !scriptsOffReported) {
        // The page still loads, without script; once per view.
        scriptsOffReported = true
        Log.w(TAG, AstryxWebHardening.SCRIPTS_OFF_MESSAGE)
        dispatchSoon { events?.onWebError(sourceUrl, "error", AstryxWebHardening.SCRIPTS_OFF_MESSAGE) }
      }
      load()
    }
    applySettings()
  }

  /**
   * The checks before any load — what refuses this view's source, or what it serves. Bundle views
   * (revision 8, steps D/C/A): the channel rule (AstryxWebHardening.bundleViewRefusal), the network block and the store
   * (step C), the registration by this view's runtime (step A). Web pages: an unknown session (nothing loads rather than
   * the page without its session), a refused profile. Pure over the view's state, so it runs before the size wait.
   */
  /** The outcome of the checks before a load: refused (what to report), a bundle to serve (its record, read once), or a web page. */
  private sealed class PreLoadCheck {
    class Refused(val url: String, val reason: String, val message: String, val loadsBlank: Boolean) : PreLoadCheck()
    class Bundle(val record: WebBundleRecord) : PreLoadCheck()
    object Page : PreLoadCheck()
  }

  private fun preLoadCheck(): PreLoadCheck {
    if (!bundleName.isNullOrEmpty()) {
      val name = bundleName!!
      val bundleUrl = "astryx-bundle://$name${bundlePath ?: "/index.html"}"
      AstryxWebHardening.bundleViewRefusal(channelIsolation = modernChannel, servesBundles = true)?.let { (reason, message) -> return PreLoadCheck.Refused(bundleUrl, reason, message, loadsBlank = true) }
      if (!bundleBlockInstalled) return PreLoadCheck.Refused(bundleUrl, "error", AstryxWebBundleGuard.BLOCK_NOT_INSTALLED_MESSAGE, loadsBlank = true)
      if (profileRefused) return PreLoadCheck.Refused(bundleUrl, "error", "This device's WebView cannot give the bundled page a data store of its own.", loadsBlank = true)
      // One registry read: the record travels to the serving branch (a remove on the modules thread in between is then a
      // view that serves a folder no longer registered until its next load, never a crash).
      val record = AstryxWebBundleRegistry.lookup(namespace, name)
          ?: return PreLoadCheck.Refused(bundleUrl, "invalid-config", "The bundle is not registered by this runtime (AstryxWebBundles.register, then source={{bundle}}).", loadsBlank = true)
      return PreLoadCheck.Bundle(record)
    }
    if (unknownSession) return PreLoadCheck.Refused(sourceUrl.ifEmpty { sourceBaseUrl }, "invalid-config", "The session is unknown to this runtime (AstryxWebSessions.create, then pass its id).", loadsBlank = true)
    if (profileRefused) return PreLoadCheck.Refused(sourceUrl, "error", if (ephemeral) "This device's WebView cannot give this view a data store of its own." else "This device's WebView cannot keep this project's web data apart from the app's.", loadsBlank = false)
    return PreLoadCheck.Page
  }

  /** Checks the page against the pin, puts the session cookies in the view's store, then loads (see the header). */
  private fun load() {
    val generation = ++loadGeneration
    val page: Uri?
    val loader: () -> Unit
    if (sourceHtml.isNotEmpty()) {
      val base = Uri.parse(sourceBaseUrl)
      // Revision 4: a web base (origin and relative links) only with grantsOrigin; else an opaque origin.
      val web = grantsOrigin && base.scheme?.lowercase() in setOf("http", "https")
      homeOrigin = if (web) originOf(base) else null
      page = if (web) base else null
      val html = sourceHtml
      val baseUrl = if (web) sourceBaseUrl else null
      loader = { loadDataWithBaseURL(baseUrl, html, "text/html", "utf-8", null) }
    } else if (sourceUrl.isNotEmpty()) {
      val target = Uri.parse(sourceUrl)
      if (target.scheme?.lowercase() in setOf("http", "https") && !AstryxCleartextPolicy.allows(sourceUrl)) {
        homeOrigin = null
        return dispatchSoon { events?.onWebError(sourceUrl, "invalid-url", "Plain http loads only from this device or the local network; use https.") }
      }
      if (target.scheme?.lowercase() !in setOf("http", "https")) {
        homeOrigin = null
        return dispatchSoon { events?.onWebError(sourceUrl, "invalid-url", "Only http and https URLs load in the web view.") }
      }
      homeOrigin = originOf(target)
      page = target
      val url = sourceUrl
      loader = { loadUrl(url) }
    } else {
      return
    }
    val shown = sourceUrl.ifEmpty { sourceBaseUrl }
    if (pinnedOrigin != null && (page == null || !isPinned(page))) {
      return dispatchSoon { events?.onWebError(shown, "invalid-config", "The page is outside the pinned origin and path.") }
    }
    if (sessionCookies.isEmpty()) return loader()
    // In a shared store (the runtime's profile) the cookie would reach that host from every other web view of the
    // runtime and outlive this one: session cookies go only into a profile of the view's own.
    if (!ephemeral) {
      return dispatchSoon { events?.onWebError(shown, "invalid-config", "Session cookies need an ephemeral web view (session.isEphemeral).") }
    }
    // The platform's one cookie rule (network/AstryxCookieRules): the page is https, each cookie for exactly its host, a
    // plain name, value and path, the `__Host-` prefix rule — refused as the jar would refuse it.
    AstryxEmbedSession.sessionCookieFailure(page, sessionCookies)?.let { (reason, message) -> return dispatchSoon { events?.onWebError(shown, reason, message) } }
    val lines = AstryxEmbedSession.cookieLines(page!!, sessionCookies)
    val store = if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) runCatching { WebViewCompat.getProfile(this).cookieManager }.getOrNull() else null
    // Fails closed: without the view's own profile store the cookies never go into the shared
    // default store, where every other web view and the app's networking would see them; the page does not load.
    val cookies = store ?: return dispatchSoon { events?.onWebError(shown, "invalid-config", "This device's WebView cannot keep session cookies in a store of the view's own.") }
    var remaining = lines.size
    for ((url, line) in lines) {
      cookies.setCookie(url, line) {
        remaining -= 1
        if (remaining == 0 && generation == loadGeneration) {
          cookies.flush()
          loader()
        }
      }
    }
  }

  private fun applySettings() {
    val scheme = if (colorScheme == "dark" || colorScheme == "light") colorScheme else "system"
    evaluateJavascript("window.__astryxApply && window.__astryxApply({colorScheme: '$scheme'});", null)
  }

  private fun injectLegacyBootstrap() {
    if (!modernChannel) evaluateJavascript(AstryxWebBootstrap.SOURCE, null)
  }

  internal fun postMessageToPage(data: String) {
    // Only the page the app loaded (or an allowed origin) receives the app's messages.
    if (!channelOpen(currentPageOrigin())) return
    val literal = JSONArray().put(data).toString().removePrefix("[").removeSuffix("]")
    evaluateJavascript("window.__astryxDeliver && window.__astryxDeliver($literal);", null)
  }

  private fun openExternal(uri: Uri) {
    // externalNavigation: `report` keeps the link in the app and says so; `block` drops it silently.
    when (externalNavigation) {
      "report" -> return dispatchSoon { events?.onWebNavigationBlocked(uri.toString(), "external") }
      "block" -> return
    }
    if (namespace != StorageNamespace.APP) {
      // A Preview project's page: the project's Linking gate (scheme allow-list, then the person confirms); anything
      // else is dropped. No project Linking module (should not happen) fails closed.
      val linking = AstryxPlatformRegistry.externalLinkHandler()
      val runtime = reactContext?.reactApplicationContext
      if (linking == null || runtime == null) {
        Log.w(TAG, "project link dropped: no project link handler")
        return
      }
      linking.openLink(runtime, uri.toString()) { code, _ ->
        if (code != null) Log.i(TAG, "project link not opened ($code): ${uri.scheme}")
        else events?.onWebOpenExternal(uri.toString())
      }
      return
    }
    runCatching {
      context.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }.onFailure { Log.i(TAG, "no app opens ${uri.scheme} links") }
    events?.onWebOpenExternal(uri.toString())
  }

  private inner class Client : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
      val uri = request.url
      val scheme = uri.scheme?.lowercase() ?: ""
      if (builtBundle) {
        // Step C: a bundle view's main frame stays on its origin (none is served yet: every navigation is cancelled);
        // reported `pin`, as iOS. Nothing opens outside the view either.
        if (AstryxWebBundleGuard.verdict(scheme, uri.host, mainFrame = true, bundleHost = servedHost) == AstryxWebBundleGuard.Verdict.SERVE) return false
        reportBlocked(eventUrl(uri.toString()))
        return true
      }
      val web = scheme == "http" || scheme == "https"
      // iOS's order (AstryxWebNavigation.decide): a non-web scheme → the pin → a person's link to an origin the view does
      // not allow, handed outside → the cleartext rule (network/AstryxCleartextPolicy.kt, as iOS ATS) for what stays.
      val step =
          AstryxWebNavigation.decide(
              scheme = scheme,
              mainFrame = request.isForMainFrame,
              gesture = request.hasGesture(),
              pinned = pinnedOrigin != null,
              underPin = web && isPinned(uri),
              allowed = web && isAllowed(uri),
              schemeAllowed = scheme in allowedExternalSchemes,
              localHost = AstryxCleartextPolicy.isLocal(uri.host ?: ""),
          )
      when (step) {
        AstryxWebNavigation.Step.ALLOW -> return false
        AstryxWebNavigation.Step.CANCEL -> {}
        AstryxWebNavigation.Step.BLOCK_SCHEME -> dispatchSoon { events?.onWebNavigationBlocked(uri.toString(), "scheme") }
        AstryxWebNavigation.Step.BLOCK_PIN -> reportBlocked(uri.toString())
        AstryxWebNavigation.Step.OPEN_EXTERNAL -> openExternal(uri)
        AstryxWebNavigation.Step.CLEARTEXT_REFUSED ->
            dispatchSoon { events?.onWebError(uri.toString(), "invalid-url", "Plain http loads only from this device or the local network; use https.") }
      }
      return true
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): android.webkit.WebResourceResponse? {
      // Before an https request (any frame, any resource) reaches the network: one presentation scope at a time per host
      // and port uses WebView's remembered client-certificate answers (AstryxClientCertScopes); a wait or a clear that
      // does not finish in time refuses the request.
      val uri = request.url
      if (builtBundle) {
        // Step C: every request of a bundle view from any frame — a document, a subresource, fetch, a worker's import,
        // media — is answered here and never reaches a network: an empty 403 unless the guard allows it (a page-made
        // `about:`/`blob:`/`data:` subframe document, which Chromium serves itself) or serves it (the bundle origin,
        // step A; none yet).
        return when (AstryxWebBundleGuard.verdict(uri.scheme, uri.host, request.isForMainFrame, bundleHost = servedHost)) {
          AstryxWebBundleGuard.Verdict.ALLOW -> null
          AstryxWebBundleGuard.Verdict.SERVE -> serveBundle(request)
          AstryxWebBundleGuard.Verdict.BLOCK -> {
            // Another bundle's host is named as such (iOS: 403 `cross-origin`); everything else is the network block.
            val code = if (AstryxWebBundleRules.nameForHost(uri.host) != null && uri.scheme?.lowercase() == "https") "cross-origin" else "network"
            android.webkit.WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", mapOf(AstryxWebBundleRules.ERROR_HEADER to code), java.io.ByteArrayInputStream(ByteArray(0)))
          }
        }
      }
      if (isProjectView && !AstryxClientCertScopes.SHARED.awaitClear(2_000)) {
        Log.w(TAG, "a request was refused: the app's client-certificate answers were not cleared in time")
        return android.webkit.WebResourceResponse("text/plain", "utf-8", 409, "Conflict", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
      }
      AstryxWebNavigation.answerKey(uri.scheme, uri.host, uri.port)?.let { key ->
        val scope = presentationScope(uri.host, uri.port)
        val gate = AstryxClientCertScopes.SHARED.beforeRequest(key, scope, waitMs = 2_000)
        val sent =
            when (gate) {
              AstryxClientCertScopes.Gate.GO -> true
              AstryxClientCertScopes.Gate.REFUSE -> false
              AstryxClientCertScopes.Gate.CLEAR -> clearRememberedClientCertAnswers().also { if (it) AstryxClientCertScopes.SHARED.cleared(key, scope) }
            }
        if (!sent) {
          Log.w(TAG, "a request was refused: another web view's client-certificate answer for that host did not settle in time")
          return android.webkit.WebResourceResponse("text/plain", "utf-8", 409, "Conflict", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
        }
      }
      return pinSafetyNet(request)
    }

    /**
     * Step A: a request of the view's own bundle origin, answered from the registered assets folder
     * (AstryxWebBundleServer: the path rules, the closed media-type table, one Range, nosniff/no-store, the CSP on HTML);
     * never null, so nothing of this origin reaches a network. WebView's network thread; the asset source is the app's.
     */
    private fun serveBundle(request: WebResourceRequest): android.webkit.WebResourceResponse {
      val record = servedBundle
      val assets = context.applicationContext.assets
      val source =
          AssetSource { path ->
            if (record == null) return@AssetSource null
            runCatching {
                  val stream = assets.open("${record.resource}/$path")
                  stream to stream.available().toLong()
                }
                .getOrNull()
          }
      val rangeHeader = request.requestHeaders?.get("Range") ?: request.requestHeaders?.get("range")
      // Step B: `/_app/<path>` is the byte route — the bundle's runtime answers (AstryxWebBundleRouter waits on this thread).
      val route: ((String) -> AstryxWebBundleServer.Answer)? =
          record?.let { bundle -> { path -> AstryxWebBundleServer.fromRoute(AstryxWebBundleRouter.serve(bundle, request.method, path, request.url.encodedQuery ?: "", rangeHeader)) } }
      val answer = AstryxWebBundleServer.answer(request.method, request.url.encodedPath, rangeHeader, source, route)
      return android.webkit.WebResourceResponse(answer.mimeType, answer.encoding, answer.status, answer.reason, answer.headers, answer.body ?: java.io.ByteArrayInputStream(ByteArray(0)))
    }

    /** `presentationScope` for a request to [host]:[port] in this view. */
    private fun presentationScope(host: String?, port: Int): String {
      val namespace = this@AstryxWebEngine.namespace
      // The open package's app runtime presents no certificate; the internal flavour's when the app opted in.
      var appPresents = false
      return AstryxWebNavigation.presentationScope(
          namespace = namespace,
          appNamespace = StorageNamespace.APP,
          appPresents = appPresents,
          pinnedOrigin = pinnedOrigin,
          requestOrigin = AstryxWebNavigation.requestOrigin(host, port),
      )
    }

    /**
     * Clears WebView's remembered client-certificate answers and waits (on this request's thread, never the main
     * thread, at most 2 s) until it is done; false when it did not finish. It also resets the process's web view
     * connections in flight at that moment (WebView's own behaviour): this runs only when two scopes reach the same
     * client-certificate host.
     */
    private fun clearRememberedClientCertAnswers(): Boolean {
      val done = java.util.concurrent.CountDownLatch(1)
      val ok = java.util.concurrent.atomic.AtomicBoolean(false)
      android.os.Handler(android.os.Looper.getMainLooper()).post {
        // Only WebView's callback says the table is clear; a throw leaves it as it was (refused, never sent).
        runCatching { WebView.clearClientCertPreferences { ok.set(true); done.countDown() } }.onFailure { done.countDown() }
      }
      return done.await(2, java.util.concurrent.TimeUnit.SECONDS) && ok.get()
    }

    /**
     * The pin's safety net: a main-frame request outside it that shouldOverrideUrlLoading does not see (a form POST)
     * never reaches the network; it gets an empty 204, which leaves the current page in place.
     */
    private fun pinSafetyNet(request: WebResourceRequest): android.webkit.WebResourceResponse? {
      if (pinnedOrigin == null || !request.isForMainFrame) return null
      val uri = request.url
      val web = uri.scheme?.lowercase() in setOf("http", "https")
      if (web && isPinned(uri)) return null
      reportBlocked(uri.toString())
      return android.webkit.WebResourceResponse("text/plain", "utf-8", 204, "No Content", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
      currentUrl = url
      if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
        view.evaluateJavascript(AstryxWebHardening.SOURCE, null)
        if (!effectiveAllowsPageStorage) view.evaluateJavascript(AstryxWebHardening.PAGE_STORAGE_OFF_SOURCE, null)
      }
      injectLegacyBootstrap()
      events?.onWebLoadStart(eventUrl(url))
    }

    override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
      if (clearHistoryAfterLoad && url != null && isPinned(Uri.parse(url))) {
        clearHistoryAfterLoad = false
        view.clearHistory()
      }
    }

    override fun onPageFinished(view: WebView, url: String?) {
      injectLegacyBootstrap()
      applySettings()
      host.loadsForTesting += 1
      events?.onWebLoad(eventUrl(url), view.title ?: "")
    }

    /**
     * Revision 13 (API 26+): the renderer is gone. Answering true keeps the app alive (false would end it); the frame
     * drops this WebView, reports the end and, by default, loads the page in a fresh one (AstryxWebView.engineGone).
     */
    @android.annotation.TargetApi(Build.VERSION_CODES.O)
    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
      val reason = AstryxWebProcessEnd.reason(detail.didCrash(), detail.rendererPriorityAtExit())
      Log.w(TAG, "web renderer gone ($reason)")
      host.engineGone(this@AstryxWebEngine, reason, eventUrl(currentUrl ?: sourceUrl))
      return true
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
      if (!request.isForMainFrame) return
      val reason =
          when (error.errorCode) {
            ERROR_HOST_LOOKUP, ERROR_CONNECT -> "offline"
            ERROR_TIMEOUT -> "timeout"
            ERROR_FAILED_SSL_HANDSHAKE -> "ssl"
            else -> "error"
          }
      events?.onWebError(eventUrl(request.url.toString()), reason, error.description?.toString() ?: "")
    }

    /**
     * A server's client-certificate request (AstryxWebNavigation.identityNamespace, as iOS): a Preview project's web view
     * answers with the project's certificate bound to that host (the registered client certificate provider's; the same
     * key and chain its OkHttp clients present); the app's own web view with the `app` certificate only when the app
     * opted in to its runtime's certificates and only for the view's pinned origin; otherwise (or with no provider
     * registered) no certificate.
     * Looked up off the main thread (Keystore, KeyChain).
     */
    override fun onReceivedClientCertRequest(view: WebView, request: ClientCertRequest) {
      val namespace = this@AstryxWebEngine.namespace
      val app = context.applicationContext
      // The open package's app runtime presents no certificate; the internal flavour's when the app opted in.
      var appPresents = false
      val presents =
          AstryxWebNavigation.identityNamespace(
              namespace = namespace,
              appNamespace = StorageNamespace.APP,
              appPresents = appPresents,
              pinnedOrigin = pinnedOrigin,
              requestOrigin = AstryxWebNavigation.requestOrigin(request.host, request.port),
          )
      val key = AstryxWebNavigation.answerKey("https", request.host, request.port) ?: return request.cancel()
      val scope = presentationScope(request.host, request.port)
      if (presents == null) {
        AstryxClientCertScopes.SHARED.answer(key, scope, presents = false) { request.cancel() }
        return
      }
      Thread {
            val identity = AstryxClientCertificates.certificateFor(app, presents, request.host)
            // proceed only when no other scope has a request in flight for this host (AstryxClientCertScopes.answer).
            AstryxClientCertScopes.SHARED.answer(key, scope, presents = identity != null) { proceed ->
              if (proceed && identity != null) request.proceed(identity.privateKey, identity.chain) else request.cancel()
            }
          }
          .apply { name = "astryx-web-client-cert" }
          .start()
    }

    @SuppressLint("WebViewClientOnReceivedSslError")
    override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
      handler.cancel()
      events?.onWebError(error.url ?: "", "ssl", "The page's certificate is not trusted.")
    }
  }

  internal fun recycle() {
    stopLoading()
    loadWaitsForSize = false
    servedBundle = null
    servedHost = null
    historyPin = null
    clearHistoryAfterLoad = false
    loadedKey = null
    homeOrigin = null
    loadGeneration++
  }

  /** Revision 7: the view is dropped; a shared-store view no longer counts for AstryxWebData's policy. */
  internal fun releaseSharedStoreCount() {
    countedNamespace?.let { AstryxWebDataStore.lifetime.viewClosed(it) }
    countedNamespace = null
  }

  /** Before destroy(): the ephemeral view's profile loses its cookies, web storage and HTTP cache (AstryxEphemeralProfiles). */
  internal fun scrubEphemeralProfile() {
    ephemeralProfile?.let { AstryxEphemeralProfiles.scrub(this, it) }
  }

  /**
   * Revision 9, before destroy(): a shared-store view that ran with no page storage drops its profile's HTTP cache
   * (AstryxWebStoreRule.clearsCacheOnClose) — Chromium's LOAD_NO_CACHE skips cache reads but still writes every
   * cacheable response to the profile's disk cache (the lane's item-1 measurement), so nothing of the page outlives its
   * screen. The page profile's (or, in the fallback, the default profile's) cache holds no cookies.
   */
  internal fun scrubPageCache() {
    if (!setUpDone || profileRefused) return
    if (!AstryxWebStoreRule.clearsCacheOnClose(builtEphemeral, appliedAllowsPageStorage)) return
    runCatching {
      stopLoading()
      clearCache(true)
    }.onFailure { Log.w(TAG, "page cache scrub: ${it.javaClass.simpleName}") }
  }

  /** After destroy(): the ephemeral view's throwaway profile is deleted (or, if WebView still holds it, at the next start). */
  internal fun releaseEphemeralProfile() {
    ephemeralProfile?.let { AstryxEphemeralProfiles.delete(it) }
    ephemeralProfile = null
  }
}

// Discrete events are delivered one by one: React Native's Event coalesces by default (events of one type dispatched
// within a frame keep only the last), which dropped page messages — and blocked-navigation and error reports — posted
// in a burst (found by the bundled-viewer proofs: 30 channel messages, 10 delivered). Only progress and height coalesce.
private class UrlEvent(surfaceId: Int, viewId: Int, private val name: String, private val url: String) : Event<UrlEvent>(surfaceId, viewId) {
  override fun canCoalesce(): Boolean = false
  override fun getEventName(): String = name
  override fun getEventData(): WritableMap = Arguments.createMap().apply { putString("url", url) }
}

private class LoadEvent(surfaceId: Int, viewId: Int, private val url: String, private val title: String) : Event<LoadEvent>(surfaceId, viewId) {
  override fun canCoalesce(): Boolean = false
  override fun getEventName(): String = "topWebLoad"
  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("url", url)
        putString("title", title)
      }
}

private class BlockedEvent(surfaceId: Int, viewId: Int, private val url: String, private val reason: String) : Event<BlockedEvent>(surfaceId, viewId) {
  override fun canCoalesce(): Boolean = false
  override fun getEventName(): String = "topWebNavigationBlocked"
  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("url", url)
        putString("reason", reason)
      }
}

private class ErrorEvent(surfaceId: Int, viewId: Int, private val url: String, private val reason: String, private val message: String) : Event<ErrorEvent>(surfaceId, viewId) {
  override fun canCoalesce(): Boolean = false
  override fun getEventName(): String = "topWebError"
  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("url", url)
        putString("reason", reason)
        putString("message", message)
      }
}

private class ProgressEvent(surfaceId: Int, viewId: Int, private val progress: Double) : Event<ProgressEvent>(surfaceId, viewId) {
  override fun getEventName(): String = "topWebProgress"
  override fun canCoalesce(): Boolean = true
  override fun getEventData(): WritableMap = Arguments.createMap().apply { putDouble("progress", progress) }
}

private class HeightEvent(surfaceId: Int, viewId: Int, private val height: Double) : Event<HeightEvent>(surfaceId, viewId) {
  override fun getEventName(): String = "topWebContentHeight"
  override fun getEventData(): WritableMap = Arguments.createMap().apply { putDouble("height", height) }
}

private class MessageEvent(surfaceId: Int, viewId: Int, private val data: String, private val origin: String, private val isMainFrame: Boolean) : Event<MessageEvent>(surfaceId, viewId) {
  override fun canCoalesce(): Boolean = false
  override fun getEventName(): String = "topWebMessage"
  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("data", data)
        // Revision 11: who sent it, from the engine.
        putString("origin", origin)
        putBoolean("isMainFrame", isMainFrame)
      }
}

/**
 * React Native's side of the web view's events: each seam event becomes the component's direct event, with the same name
 * and payload as always. It is every AstryxWebView's sink unless another engine sets its own.
 */
private class AstryxWebViewReactEvents(private val view: AstryxWebView, private val reactContext: ThemedReactContext) : AstryxWebViewEvents {
  private fun surface(): Int = UIManagerHelper.getSurfaceId(reactContext)

  override fun onWebLoadStart(url: String) = view.dispatchEvent(UrlEvent(surface(), view.id, "topWebLoadStart", url))

  override fun onWebLoad(url: String, title: String) = view.dispatchEvent(LoadEvent(surface(), view.id, url, title))

  override fun onWebError(url: String, reason: String, message: String) = view.dispatchEvent(ErrorEvent(surface(), view.id, url, reason, message))

  override fun onWebProgress(progress: Double) = view.dispatchEvent(ProgressEvent(surface(), view.id, progress))

  override fun onWebContentHeight(height: Double) = view.dispatchEvent(HeightEvent(surface(), view.id, height))

  override fun onWebMessage(data: String, origin: String, isMainFrame: Boolean) = view.dispatchEvent(MessageEvent(surface(), view.id, data, origin, isMainFrame))

  override fun onWebOpenExternal(url: String) = view.dispatchEvent(UrlEvent(surface(), view.id, "topWebOpenExternal", url))

  override fun onWebNavigationBlocked(url: String, reason: String) = view.dispatchEvent(BlockedEvent(surface(), view.id, url, reason))

  // The link long-press menu is iOS-only for now (`linkMenu` is accepted and ignored here), so Android never reports an action.
  override fun onWebLinkMenuAction(idValue: String, href: String) = Unit

  override fun onWebContentProcessEnded(url: String, reason: String, willReload: Boolean) =
      view.dispatchEvent(ContentProcessEndedEvent(surface(), view.id, url, reason, willReload))
}

/** Public: the view manager of the native component `AstryxWebView`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxWebViewManager.NAME)
public class AstryxWebViewManager : SimpleViewManager<AstryxWebView>(), AstryxWebViewManagerInterface<AstryxWebView> {
  private val delegate: ViewManagerDelegate<AstryxWebView> = AstryxWebViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxWebView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxWebView = AstryxWebView(reactContext)

  override fun onAfterUpdateTransaction(view: AstryxWebView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  override fun onDropViewInstance(view: AstryxWebView) {
    super.onDropViewInstance(view)
    // The engine's last steps (AstryxWebView.drop): project scope closed, recycle, scrubs, capture hold, destroy, profile, count.
    view.drop()
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      mutableMapOf(
          "topWebLoadStart" to mapOf("registrationName" to "onWebLoadStart"),
          "topWebLoad" to mapOf("registrationName" to "onWebLoad"),
          "topWebError" to mapOf("registrationName" to "onWebError"),
          "topWebProgress" to mapOf("registrationName" to "onWebProgress"),
          "topWebContentHeight" to mapOf("registrationName" to "onWebContentHeight"),
          "topWebMessage" to mapOf("registrationName" to "onWebMessage"),
          "topWebOpenExternal" to mapOf("registrationName" to "onWebOpenExternal"),
          "topWebNavigationBlocked" to mapOf("registrationName" to "onWebNavigationBlocked"),
          "topWebContentProcessEnded" to mapOf("registrationName" to "onWebContentProcessEnded"),
      )

  // Each changed prop goes through the view's seam host, which applies it as it always did; didUpdateProps runs the load.
  override fun setHtml(view: AstryxWebView, value: String?) {
    view.host.html = value
  }

  override fun setBaseUrl(view: AstryxWebView, value: String?) {
    view.host.baseUrl = value
  }

  override fun setUrl(view: AstryxWebView, value: String?) {
    view.host.url = value
  }

  override fun setAllowedOrigins(view: AstryxWebView, value: ReadableArray?) {
    view.host.allowedOrigins = value.strings()
  }

  override fun setColorScheme(view: AstryxWebView, value: String?) {
    view.host.colorScheme = value
  }

  override fun setTextScale(view: AstryxWebView, value: Double) {
    view.host.textScale = value
  }

  override fun setLayerTypeAndroid(view: AstryxWebView, value: String?) {
    view.host.layerTypeAndroid = value
  }

  override fun setScrollEnabled(view: AstryxWebView, value: Boolean) {
    view.host.scrollEnabled = value
  }

  override fun setSessionId(view: AstryxWebView, value: String?) {
    view.host.sessionId = value
  }

  override fun setGrantsOrigin(view: AstryxWebView, value: Boolean) {
    view.host.grantsOrigin = value
  }

  override fun setAllowedExternalSchemes(view: AstryxWebView, value: ReadableArray?) {
    view.host.allowedExternalSchemes = value.strings()
  }

  override fun setNoExternalSchemes(view: AstryxWebView, value: Boolean) {
    view.host.noExternalSchemes = value
  }

  override fun setSessionCookies(view: AstryxWebView, value: ReadableArray?) {
    val cookies = ArrayList<AstryxWebViewSeamWebSessionCookie>()
    if (value != null) {
      for (i in 0 until value.size()) {
        val map = value.getMap(i) ?: continue
        fun field(key: String) = if (map.hasKey(key) && !map.isNull(key)) map.getString(key) ?: "" else ""
        cookies.add(AstryxWebViewSeamWebSessionCookie(field("name"), field("value"), field("domain"), field("path")))
      }
    }
    view.host.sessionCookies = cookies
  }

  override fun setApplicationNameForUserAgent(view: AstryxWebView, value: String?) {
    view.host.applicationNameForUserAgent = value
  }

  override fun setUserAgent(view: AstryxWebView, value: String?) {
    view.host.userAgent = value
  }

  override fun setExternalNavigation(view: AstryxWebView, value: String?) {
    view.host.externalNavigation = value
  }

  override fun setEphemeral(view: AstryxWebView, value: Boolean) {
    view.host.ephemeral = value
  }

  override fun setAllowsPageStorage(view: AstryxWebView, value: Boolean) {
    view.host.allowsPageStorage = value
  }

  override fun setPreventsCapture(view: AstryxWebView, value: Boolean) {
    view.host.preventsCapture = value
  }

  override fun setPinnedOrigin(view: AstryxWebView, value: String?) {
    view.host.pinnedOrigin = value
  }

  override fun setPinnedPathPrefix(view: AstryxWebView, value: String?) {
    view.host.pinnedPathPrefix = value
  }

  override fun setBundleName(view: AstryxWebView, value: String?) {
    view.host.bundleName = value
  }

  override fun setBundlePath(view: AstryxWebView, value: String?) {
    view.host.bundlePath = value
  }

  /**
   * Revision 10: the link long-press menu is iOS-only for now. The prop is accepted and ignored (a long press does what it
   * did), and AstryxWebViewInfo does not claim `linkMenu` here (src/web/features.ts); the twin over
   * `WebView.HitTestResult` follows.
   */
  override fun setLinkMenu(view: AstryxWebView, value: String?) {
    view.host.linkMenu = value
  }

  /**
   * Revision 12: warm pages (`warm`, AstryxWebBundles `prewarm`) are iOS-only for now. The prop is accepted and ignored
   * (the view loads its page as usual); Android does not claim `warmBundle` (src/web/features.ts).
   */
  override fun setWarm(view: AstryxWebView, value: Boolean) {
    view.host.warm = value
  }

  /**
   * Revision 13: whether a fresh engine loads the page by itself when the renderer goes (default true); false leaves the
   * frame empty until the `reload` command or a remount (AstryxWebView.engineGone). Kept by the frame, not the engine.
   */
  override fun setReloadsOnContentProcessEnd(view: AstryxWebView, value: Boolean) {
    view.host.reloadsOnContentProcessEnd = value
  }

  override fun postMessage(view: AstryxWebView, data: String): Unit = view.host.postMessage(data)

  override fun reload(view: AstryxWebView): Unit = view.host.reload()

  /** A string array prop as a list (null entries skipped; an absent array is empty). */
  private fun ReadableArray?.strings(): List<String> = if (this == null) emptyList() else (0 until size()).mapNotNull { getString(it) }

  internal companion object {
    const val NAME = "AstryxWebView"
  }
}

// AstryxSecureWindow (the FLAG_SECURE hold counter) lives in core (org.astryx.platform.AstryxSecureWindow): the
// AstryxScreenCapture module holds the same counter, so a web view's hold and a module hold share one flag per window.
