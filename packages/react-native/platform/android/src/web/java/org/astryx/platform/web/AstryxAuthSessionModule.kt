// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. Web sign-in on Android (src/specs/NativeAstryxAuthSession.ts has the contract): the sign-in URL
// opens in a Custom Tab (AndroidX Browser; the default browser's tab, or a plain browser intent without one), and the
// flow's redirect to `callbackScheme://…` arrives at AstryxAuthRedirectActivity, which hands the URL here and brings the
// app's task back, closing the tab. The app declares that activity's intent filter for its scheme (README "Web sign-in");
// without one, start() answers `scheme-not-registered` before opening anything. Closing the tab without a redirect is a
// cancellation: when the app's activity resumes and no redirect arrived shortly after, the session settles `cancelled`.
//
// Version 5 (as iOS): a sign-in may declare its one stateless follow-up (`followUpCallbackHost`, a host the app lists for
// stateless callbacks, else `not-allowed`; `followUpStateless` true and the sign-in itself not stateless, else
// `invalid-url`) with its destination (`followUpURL`, an https origin + path prefix read by readStrict, a named host,
// else `invalid-url`). In a Preview project its one consent (AstryxCapabilityGate, sign-in; never remembered) names both
// steps and the follow-up's host; the Allow, or the policy's allow without a sheet (a trusted origin), holds a follow-up
// grant (AstryxFollowUpGrants.kt) armed when this sign-in succeeds: the matching stateless start (same namespace and
// recorded origin, that callback host, its URL under the destination prefix, once, within 20 seconds) opens without
// asking again. A failed or cancelled first sign-in drops it; any later start of the namespace uses it up. Such a flight
// records no ten-minute consent grant. There is no placeholder sheet between the two tabs.
// Version 3 (as iOS): an empty callbackScheme uses the app's (the redirect activity's meta-data); callbackHost /
// callbackPath name the callback; stateParameter names the state, which is wrapped with a host nonce on the way out
// and restored on the way back; `presenter` is ignored. Where the default browser offers Chrome's Auth Tab
// (androidx.browser 1.9, Chrome 132+) the sign-in opens there and its callback comes back as the activity result, to this
// app only (the redirect activity cannot deliver into it); `stateless` is allowed only then, and only on a host the app
// lists (redirect activity meta-data org.astryx.platform.auth.statelessCallbackHosts). Elsewhere a Custom Tab with
// the redirect activity, state required. In a Preview project's runtime (W2b, preview/AstryxCapabilityGate.kt)
// `start` needs `sign-in`: the person is asked first, naming the project's origin, the page it opens and the callback
// (remembered per project, except a stateless sign-in, which asks every time; the app's trusted-origin meta-data
// applies); refused: `unavailable` with reason `not-allowed`, and the host reports it.
//
// Routing (version 2, as ios/web/AstryxAuthRouting.mm): the sign-in URL's `state` is remembered and a redirect is handed
// over only with the same state (compared in constant time); a `redirect_uri` or redirect naming another runtime's
// namespace (`<scheme>://oauth/<namespace>`) is refused. The namespace is the calling runtime's (`app`, or a Preview
// project's, StorageNamespace.kt). A redirect without the session's state is dropped and the session stays open (the
// exported redirect activity may be sent forged URLs by any app).
//
// Version 4 (W2, as iOS): the sign-in URL is https (plain http only to a loopback host); a Preview project's
// `redirect_uri` on the app's callback scheme must be its own (`redirect-not-owned`); one sign-in in flight across the
// app's runtimes, and the app's own runtime pre-empts a project's (it settles `cancelled`). `prefersEphemeral` stays
// ignored (Custom Tabs share the browser's cookies; AstryxPlatformInfo's features say so).
package org.astryx.platform.web

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import androidx.browser.customtabs.CustomTabsIntent
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContract
import androidx.browser.auth.AuthTabIntent
import androidx.browser.customtabs.CustomTabsClient
import java.security.MessageDigest
import java.security.SecureRandom
import org.astryx.platform.NativeAstryxAuthSessionSpec
import org.astryx.platform.LogRedaction
import org.astryx.platform.storage.StorageNamespace
import org.astryx.platform.AstryxCapabilityGate
import org.astryx.platform.ConsentRequest
import org.astryx.platform.PreviewCapability
import org.astryx.platform.PreviewDenial
import org.astryx.platform.network.AstryxRequestOrigin

/** Public: the React Native module `AstryxAuthSession`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxAuthSessionModule(reactContext: ReactApplicationContext) : NativeAstryxAuthSessionSpec(reactContext), LifecycleEventListener {
  private val main = Handler(Looper.getMainLooper())

  /** The calling runtime's namespace (StorageNamespace.kt). */
  private val namespace: String
    get() = org.astryx.platform.storage.StorageNamespace.of(reactApplicationContext)
  private var pending: Promise? = null
  // The Preview boundary's sign-in sheet is up for a start (main thread): another start is busy.
  private var consenting = false
  private var scheme: String? = null
  /** The host nonce wrapped around the caller's state, the caller's state, and where the state travels. */
  private var nonce: ByteArray? = null
  private var callerState: String? = null
  private var stateParameter = "state"
  private var callbackHost: String? = null
  private var callbackPath: String? = null
  /** A listed namespace-less callback host this project flight may receive on (projectCallbackHosts); else null. */
  private var allowedHost: String? = null
  /** The flight did not ask to be stateless (from the request, never from whether a state was found). */
  private var stateful = false
  private var opened = false
  /** The open session runs in a Chrome Auth Tab: its callback comes back as this launcher's result, never by intent. */
  private var authTabLauncher: ActivityResultLauncher<Intent>? = null
  private var cancelCheck: Runnable? = null
  /** The open flight declared a follow-up (version 5): its settle arms (success) or clears that grant. */
  private var followUpDeclared = false

  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun getName(): String = NAME

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxAuthSession.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to MODULE_VERSION)

  override fun isSupported(): Boolean = true

  private fun result(status: String, url: String = "", reason: String = "", message: String = ""): WritableMap =
      Arguments.createMap().apply {
        putString("status", status)
        putString("url", url)
        putString("reason", reason)
        putString("message", message)
      }

  /**
   * Whether an activity of this app takes `scheme://` sign-in callbacks (the redirect activity's intent filter). The
   * probe is `scheme://oauth/…`, the redirect host (README "Web sign-in"), so a filter limited to the sign-in hosts —
   * as an app does when its callback scheme is also its deep-link scheme — counts, as does a whole-scheme filter.
   */
  private fun handlesScheme(scheme: String): Boolean {
    val probe = Intent(Intent.ACTION_VIEW, Uri.parse("$scheme://oauth/probe")).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(reactApplicationContext.packageName)
    return reactApplicationContext.packageManager.queryIntentActivities(probe, 0).isNotEmpty()
  }

  /**
   * The app's callback scheme: the redirect activity's `org.astryx.platform.auth.callbackScheme` meta-data (the app
   * sets it from the same build setting as the activity's intent filter), or null.
   */
  private fun configuredScheme(): String? = redirectMetaData(SCHEME_META_DATA)?.lowercase()?.takeIf { it.isNotEmpty() }

  /**
   * One string of the redirect activity's meta-data, by its name; the name before the package rename
   * (`org.astryx.exploration.auth.<rest>`) is read for one minor with a warning once per key (an app on the config plugin
   * or the shell generator already writes the new name).
   */
  private fun redirectMetaData(key: String): String? =
      runCatching {
            val component = android.content.ComponentName(reactApplicationContext, AstryxAuthRedirectActivity::class.java)
            val metaData = reactApplicationContext.packageManager.getActivityInfo(component, android.content.pm.PackageManager.GET_META_DATA).metaData
            metaData?.getString(key)
                ?: run {
                  val legacy = "org.astryx.exploration.auth." + key.removePrefix("$AUTH_META_PREFIX.")
                  val value = metaData?.getString(legacy) ?: return@run null
                  if (warnedLegacyMetaData.add(legacy)) Log.w(TAG, "meta-data $legacy is the name before the package rename: rename it to $key (read for one minor)")
                  value
                }
          }
          .getOrNull()

  /** Hosts on the callback scheme where a stateless callback may be awaited: the redirect activity's meta-data (comma list). */
  private fun statelessHosts(): Set<String> =
      redirectMetaData(STATELESS_HOSTS_META_DATA)
          ?.split(',')
          ?.map { it.trim().lowercase() }
          ?.filter { it.isNotEmpty() }
          ?.toSet() ?: emptySet()

  /**
   * The app's AstryxAuthProjectCallbackHosts entries: the redirect activity's meta-data
   * `org.astryx.platform.auth.projectCallbackHosts`, a JSON array of `{host, authorize, clientParameter, ownClientIds}`
   * (native configuration only, written by the config plugin; never reachable from JavaScript).
   */
  private fun projectHosts(): List<ProjectHost> =
      runCatching {
            val text = redirectMetaData(PROJECT_HOSTS_META_DATA) ?: return@runCatching emptyList()
            val array = org.json.JSONArray(text)
            (0 until array.length()).mapNotNull { index ->
              val item = array.optJSONObject(index) ?: return@mapNotNull null
              fun strings(key: String): List<String> =
                  item.optJSONArray(key)?.let { list -> (0 until list.length()).mapNotNull { list.optString(it).takeIf { s -> s.isNotEmpty() } } }
                      ?: item.optString(key).takeIf { it.isNotEmpty() }?.let { listOf(it) }
                      ?: emptyList()
              ProjectHost(item.optString("host").lowercase(), strings("authorize"), item.optString("clientParameter").ifEmpty { "app_id" }, strings("ownClientIds"), item.optString("clientShape").ifEmpty { null })
            }
          }
          .getOrNull() ?: emptyList()

  /** Whether the default browser offers Chrome's Auth Tab (androidx.browser 1.9: the callback returns to this app only). */
  private fun authTabSupported(): Boolean {
    val browser = runCatching { CustomTabsClient.getPackageName(reactApplicationContext, null) }.getOrNull() ?: return false
    return runCatching { CustomTabsClient.isAuthTabSupported(reactApplicationContext, browser) }.getOrDefault(false)
  }

  private fun optionalString(request: ReadableMap, key: String): String? =
      if (request.hasKey(key) && !request.isNull(key)) request.getString(key)?.takeIf { it.isNotEmpty() } else null

  /** `uri` with query parameter `name` set to `value` (other parameters kept in order). */
  private fun withParameter(uri: Uri, name: String, value: String): Uri {
    val builder = uri.buildUpon().clearQuery()
    var replaced = false
    for (key in uri.queryParameterNames) {
      for (existing in uri.getQueryParameters(key)) {
        if (key == name) {
          if (!replaced) builder.appendQueryParameter(name, value)
          replaced = true
        } else {
          builder.appendQueryParameter(key, existing)
        }
      }
    }
    if (!replaced) builder.appendQueryParameter(name, value)
    return builder.build()
  }

  private fun wrap(nonce: ByteArray, state: String): String =
      Base64.encodeToString(wrappedBytes(nonce, state), Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

  private fun unwrap(nonce: ByteArray, wrapped: String): String? {
    val bytes = runCatching { Base64.decode(wrapped, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP) }.getOrNull()
    return stateFrom(nonce, bytes)
  }

  override fun start(request: ReadableMap, promise: Promise) {
    main.post {
      // One sign-in at a time, a consent sheet waiting included (W2b). A busy refusal leaves an armed follow-up grant.
      if (consenting) {
        promise.resolve(result("unavailable", reason = "busy", message = "A sign-in is already open."))
        return@post
      }
      val other = active
      // The app's own runtime pre-empts a Preview project's sign-in, but only once its own request is valid (below, just
      // before it takes the slot): a malformed app request cancels nothing (review N11).
      var preempt: AstryxAuthSessionModule? = null
      if (pending != null || (other != null && other !== this)) {
        if (other != null && other !== this && namespace == StorageNamespace.APP && other.namespace != StorageNamespace.APP && pending == null) {
          preempt = other
        } else {
          promise.resolve(result("unavailable", reason = "busy", message = "A sign-in is already open."))
          return@post
        }
      }
      // Version 5: any start of this namespace that gets past the busy checks uses up an armed follow-up grant, whether
      // it is that follow-up or not (as on iOS, where the busy refusal comes first too).
      val armedFollowUp = AstryxFollowUpGrants.take(namespace)
      val url = request.getString("url") ?: ""
      val callbackScheme = (request.getString("callbackScheme") ?: "").lowercase().ifEmpty { configuredScheme() ?: "" }
      val uri = Uri.parse(url)
      val secure = uri.scheme?.lowercase() == "https"
      val loopback = uri.scheme?.lowercase() == "http" && uri.host?.lowercase() in LOOPBACK_HOSTS
      if (uri.host.isNullOrEmpty() || !(secure || loopback) || callbackScheme.isEmpty()) {
        promise.resolve(result("unavailable", reason = "invalid-url", message = "The sign-in URL must be https (http only to this device) and the callback scheme non-empty."))
        return@post
      }
      if (!handlesScheme(callbackScheme)) {
        promise.resolve(result("unavailable", reason = "scheme-not-registered", message = "No activity in this app handles $callbackScheme:// links."))
        return@post
      }
      val redirectNamespace = uri.getQueryParameter("redirect_uri")?.let { redirectNamespace(Uri.parse(it)) }
      if (redirectNamespace != null && redirectNamespace != namespace) {
        promise.resolve(result("unavailable", reason = "wrong-project", message = "The sign-in URL's redirect_uri names another runtime's namespace."))
        return@post
      }
      val redirect = uri.getQueryParameter("redirect_uri")
      if (namespace != StorageNamespace.APP && redirect != null && redirectNamespace == null) {
        val redirectScheme = Uri.parse(redirect).scheme?.lowercase()
        // Any of the app's callback schemes (every scheme an activity of this app handles), not only the first one.
        if (redirectScheme == callbackScheme || (redirectScheme != null && handlesScheme(redirectScheme))) {
          promise.resolve(result("unavailable", reason = "redirect-not-owned", message = "A Preview project's redirect_uri must be its own (getRedirectUri), not the app's."))
          return@post
        }
      }
      // Version 4: a project's stateful flight receives a callback naming no namespace only on a host
      // the app lists (projectCallbackHosts), when its sign-in URL is one of that host's authorize endpoints with a
      // client of its own; otherwise the callback must name `oauth/<namespace>` (ownershipProblem).
      var listedHost: String? = null
      val declaredHost = optionalString(request, "callbackHost")?.lowercase()
      val isStateless = request.hasKey("stateless") && !request.isNull("stateless") && request.getBoolean("stateless")
      if (namespace != StorageNamespace.APP && !isStateless && declaredHost != null) {
        projectHosts().firstOrNull { it.host == declaredHost }?.let { entry ->
          val condition = projectHostCondition(entry, url)
          if (condition != null) {
            promise.resolve(result("unavailable", reason = "redirect-not-owned", message = condition))
            return@post
          }
          listedHost = declaredHost
        }
      }
      val parameter = optionalString(request, "stateParameter") ?: "state"
      val state = uri.getQueryParameter(parameter)
      val activity0 = reactApplicationContext.currentActivity
      val authTab = activity0 is ComponentActivity && authTabSupported()
      val host = optionalString(request, "callbackHost")?.lowercase()
      if (request.hasKey("stateless") && !request.isNull("stateless") && request.getBoolean("stateless")) {
        // Any app can open the exported redirect activity, and Android does not say reliably who did, so a callback
        // without the session's state is accepted only from a Chrome Auth Tab (its result returns to this app alone),
        // and only on a host the app lists.
        if (!authTab) {
          promise.resolve(result("unavailable", reason = "missing-state", message = "A stateless callback needs the browser's Auth Tab (Chrome 132+)."))
          return@post
        }
        if (host == null || host !in statelessHosts()) {
          promise.resolve(result("unavailable", reason = "not-allowed", message = "The app does not allow stateless callbacks on this host ($STATELESS_HOSTS_META_DATA)."))
          return@post
        }
      }
      // As iOS: a Preview project's stateful sign-in carries a state of at least 16 characters; the
      // app's own without a state only through the Auth Tab (its callback returns to this app alone; the exported redirect
      // activity would take a forged one).
      stateRefusal(isStateless, namespace == StorageNamespace.APP, state, authTab, parameter)?.let { message ->
        promise.resolve(result("unavailable", reason = "missing-state", message = message))
        return@post
      }
      val stateless = request.hasKey("stateless") && !request.isNull("stateless") && request.getBoolean("stateless")
      // Version 5: a declared follow-up is one stateless step after a sign-in that is not stateless, on a host the app
      // lists for stateless callbacks (a Preview project), to an https origin + path prefix (as iOS).
      val followUpHost = optionalString(request, "followUpCallbackHost")?.lowercase()
      var followUp: FollowUpLocation? = null
      if (followUpHost != null) {
        val followUpStateless = request.hasKey("followUpStateless") && !request.isNull("followUpStateless") && request.getBoolean("followUpStateless")
        if (stateless || !followUpStateless) {
          promise.resolve(result("unavailable", reason = "invalid-url", message = "followUp: a stateless step after a sign-in that carries a state."))
          return@post
        }
        if (namespace != StorageNamespace.APP && followUpHost !in statelessHosts()) {
          promise.resolve(result("unavailable", reason = "not-allowed", message = "The app does not allow Preview projects stateless callbacks on the follow-up's host ($STATELESS_HOSTS_META_DATA)."))
          return@post
        }
        followUp = AstryxFollowUpGrants.parseLocation(optionalString(request, "followUpURL") ?: "")
        if (followUp == null) {
          promise.resolve(result("unavailable", reason = "invalid-url", message = "followUp.url: an https origin and path prefix (no userinfo, dot segments, backslashes, IP host or non-canonical port)."))
          return@post
        }
      }
      // A Preview project's sign-in is ephemeral unless it asks otherwise (as on iOS): the Auth Tab opens without the
      // person's browser cookies. The Custom Tab fallback cannot honour it (it shares the browser's).
      val ephemeral =
          if (request.hasKey("prefersEphemeral") && !request.isNull("prefersEphemeral")) request.getBoolean("prefersEphemeral")
          else namespace != StorageNamespace.APP
      val path = optionalString(request, "callbackPath")
      // Policy §5: the destination, the client it names (client_id, else app_id) and where it returns.
      // The client the grant remembers or matches (policy draft 11 §5), read as projectHostCondition reads it.
      val signInClient = canonicalClient(projectHosts().firstOrNull { it.host == declaredHost }, url)
      // The sheet names that same canonical reading, or no client (the first value could differ from the
      // one a server reads), as iOS.
      val client = (signInClient as? SignInClient.Named)?.id?.let { AstryxCapabilityGate.sheetName(it) }?.ifEmpty { null }
      val detail =
          if (followUp != null && followUpHost != null) followUpDetail(destinationShown(url, uri), client, "$callbackScheme://${host ?: ""}${path ?: ""}", followUp, "$callbackScheme://$followUpHost")
          else "Opens ${uri.host ?: url}${client?.let { " for client “$it”" }.orEmpty()} and returns to $callbackScheme://${host ?: ""}."
      val preemptOnOpen = preempt
      val listedOnOpen = listedHost
      val followUpOnOpen = if (followUp != null && followUpHost != null && namespace != StorageNamespace.APP) followUpHost to followUp else null
      // Version 5: the declared follow-up of a sign-in allowed moments ago, to its declared destination, from the same
      // namespace and recorded origin, opens without asking again (the grant was taken above: single-use).
      if (stateless && namespace != StorageNamespace.APP && armedFollowUp != null &&
          AstryxFollowUpGrants.matches(armedFollowUp, host, url, AstryxRequestOrigin.recorded(namespace), SystemClock.elapsedRealtime(),
              blocked = org.astryx.platform.AstryxPlatformRegistry.capabilityPolicy()?.decide(PreviewCapability.SIGN_IN.token, namespace) == org.astryx.platform.CapabilityDecision.DENY)) {
        open(promise, uri, callbackScheme, parameter, state, host, path, authTab, ephemeral, preemptOnOpen, listedOnOpen, false, null)
        return@post
      }
      if (followUp != null) AstryxFollowUpGrants.clear(namespace) // a new declaring sign-in replaces any earlier grant
      consenting = true
      AstryxCapabilityGate.check(
          reactApplicationContext,
          PreviewCapability.SIGN_IN,
          proceed = {
            main.post {
              consenting = false
              open(promise, uri, callbackScheme, parameter, state, host, path, authTab, ephemeral, preemptOnOpen, listedOnOpen, !stateless, followUpOnOpen)
            }
          },
          deny = { denial ->
            main.post {
              consenting = false
              // A require-trusted block answers origin-not-trusted (as iOS and the README); a refusal or override not-allowed.
              val why = if (denial == PreviewDenial.BLOCKED) AstryxCapabilityGate.blockReason(namespace, PreviewCapability.SIGN_IN) else "not-allowed"
              val message = if (why == "origin-not-trusted") "This app lets only projects from origins it trusts sign in." else "The person did not allow this Preview project to sign in."
              promise.resolve(result("unavailable", reason = why, message = message))
            }
          },
          request = consentRequest(detail, stateless, url, signInClient, declaresFollowUp = followUp != null),
      )
    }
  }

  /** After the boundary allowed it: opens the sign-in (main thread). */
  private fun open(promise: Promise, uri: Uri, callbackScheme: String, parameter: String, state: String?, host: String?, path: String?, authTab: Boolean, ephemeral: Boolean, preempt: AstryxAuthSessionModule?, listedHost: String?, isStateful: Boolean, followUp: Pair<String, FollowUpLocation>?) {
    run {
      if (pending != null) {
        promise.resolve(result("unavailable", reason = "busy", message = "A sign-in is already open."))
        return
      }
      val activity = reactApplicationContext.currentActivity
      if (activity == null) {
        promise.resolve(result("unavailable", reason = "no-window", message = "There is no activity to open the sign-in from."))
        return
      }
      preempt?.settle(result("cancelled", message = "The app started its own sign-in."))
      pending = promise
      scheme = callbackScheme
      stateParameter = parameter
      callbackHost = host
      callbackPath = path
      allowedHost = listedHost
      stateful = isStateful
      // Version 5: the consent this flight passed covers its declared follow-up; held now, armed by this flight's success.
      followUpDeclared = followUp != null
      followUp?.let { (followUpHost, location) -> AstryxFollowUpGrants.hold(namespace, AstryxRequestOrigin.recorded(namespace), followUpHost, location) }
      var target = uri
      if (state != null) {
        // The provider echoes the state; the host's nonce in it ties the callback to this session.
        val bytes = ByteArray(16).also { secureRandom.nextBytes(it) }
        nonce = bytes
        callerState = state
        target = withParameter(uri, parameter, wrap(bytes, state))
      }
      opened = false
      active = this
      if (authTab && activity is ComponentActivity) {
        try {
          launchAuthTab(activity, target, callbackScheme, ephemeral)
          opened = true
        } catch (error: Exception) {
          settle(result("failed", reason = "error", message = LogRedaction.result(error.message ?: "The Auth Tab did not open.")))
        }
        return
      }
      try {
        CustomTabsIntent.Builder().setShowTitle(true).setShareState(CustomTabsIntent.SHARE_STATE_OFF).build().launchUrl(activity, target)
        opened = true
      } catch (error: ActivityNotFoundException) {
        settle(result("unavailable", reason = "no-browser", message = "No browser is installed."))
      }
    }
  }

  override fun cancel() {
    main.post { settle(result("cancelled")) }
  }

  /** The Auth Tab's result contract: the intent in, (result code, redirect URI) out. */
  private class AuthTabContract : ActivityResultContract<Intent, Pair<Int, Uri?>>() {
    override fun createIntent(context: android.content.Context, input: Intent): Intent = input

    override fun parseResult(resultCode: Int, intent: Intent?): Pair<Int, Uri?> = resultCode to intent?.data
  }

  private fun launchAuthTab(activity: ComponentActivity, target: Uri, callbackScheme: String, ephemeral: Boolean) {
    // Registered on the activity's registry directly (the lifecycle-bound form must be registered before onStart);
    // unregistered when the result arrives or the session settles.
    val launcher = activity.activityResultRegistry.register("org.astryx.platform.auth.tab.${++launches}", AuthTabContract()) { (code, uri) ->
      main.post { authTabResult(code, uri) }
    }
    authTabLauncher = launcher
    AuthTabIntent.Builder().setEphemeralBrowsingEnabled(ephemeral).build().launch(launcher, target, callbackScheme)
  }

  private fun authTabResult(code: Int, uri: Uri?) {
    if (pending == null || authTabLauncher == null) return
    when {
      code == AuthTabIntent.RESULT_OK && uri != null -> {
        val accepted = accept(uri)
        val owned = ownershipProblem(redirectNamespace(uri), namespace, stateful = stateful, allowedHost = allowedHost, callbackHost = uri.host?.lowercase())
        if (accepted != null) settle(result("success", url = accepted.toString()))
        else if (owned == "redirect-not-owned") settle(result("failed", reason = owned, message = "A Preview project's callback names its own namespace (getRedirectUri)."))
        else settle(result("failed", reason = "state-mismatch", message = "The callback is not this session's (state, host or path)."))
      }
      code == AuthTabIntent.RESULT_CANCELED -> settle(result("cancelled"))
      else -> settle(result("failed", reason = "error", message = "The Auth Tab ended with result $code."))
    }
  }

  /** The redirect activity's hand-off (main thread). Never for an Auth Tab session: its callback comes back as a result. */
  internal fun deliver(uri: Uri): Boolean {
    if (pending == null || authTabLauncher != null) return false
    val accepted = accept(uri) ?: return false
    settle(result("success", url = accepted.toString()))
    return true
  }

  /** The callback with the caller's own state back if it is this session's (scheme, host, path, namespace, state), else null. */
  private fun accept(uri: Uri): Uri? {
    if (uri.scheme?.lowercase() != scheme) return null
    callbackHost?.let { if (uri.host?.lowercase() != it) return null }
    callbackPath?.let { if (!pathUnder(uri.path ?: "", it)) return null }
    // Version 4: a Preview project's stateful callback must name its own namespace; a callback
    // naming none (the app's own, reached through a start page that redirects to the provider) is dropped.
    if (ownershipProblem(redirectNamespace(uri), namespace, stateful = stateful, allowedHost = allowedHost, callbackHost = uri.host?.lowercase()) != null) return null
    // No state to check (a stateless flight, or the app's own sign-in without one): only a callback that came back as the
    // Auth Tab's result is the session's; through the exported redirect activity any app could send it.
    val key = nonce ?: return if (acceptsWithoutState(viaAuthTab = authTabLauncher != null)) uri else null
    val wrapped = uri.getQueryParameter(stateParameter) ?: fragmentParameter(uri, stateParameter) ?: return null
    val state = unwrap(key, wrapped) ?: return null
    if (state != callerState) return null
    // The caller gets its own state back.
    return if (uri.getQueryParameter(stateParameter) != null) withParameter(uri, stateParameter, state) else uri
  }

  private fun fragmentParameter(uri: Uri, name: String): String? = uri.encodedFragment?.let { Uri.parse("x:?$it").getQueryParameter(name) }

  private fun redirectNamespace(uri: Uri): String? = if (uri.host?.lowercase() == REDIRECT_HOST) uri.pathSegments.firstOrNull()?.lowercase() else null

  override fun getRedirectUri(request: ReadableMap, promise: Promise) {
    val scheme = (request.getString("callbackScheme") ?: "").ifEmpty { configuredScheme() ?: "" }
    if (scheme.isEmpty() || !scheme.all { it.isLetterOrDigit() || it in "+-." }) {
      promise.resolve(redirectResult("error", "", "invalid-url", "A URL scheme (letters, digits, + - .)"))
      return
    }
    val path = (if (request.hasKey("path")) request.getString("path") else null)?.trim('/')?.takeIf { it.isNotEmpty() }?.let { "/" + Uri.encode(it, "/") } ?: ""
    promise.resolve(redirectResult("ok", "${scheme.lowercase()}://$REDIRECT_HOST/$namespace$path", "", ""))
  }

  private fun redirectResult(status: String, uri: String, reason: String, message: String): WritableMap =
      Arguments.createMap().apply {
        putString("status", status)
        putString("uri", uri)
        putString("namespace", namespace)
        putString("reason", reason)
        putString("message", message)
      }

  override fun createPkce(request: ReadableMap, promise: Promise) {
    val verifier = random(32)
    val challenge = Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)), Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    promise.resolve(
        Arguments.createMap().apply {
          putString("status", "ok")
          putString("verifier", verifier)
          putString("challenge", challenge)
          putString("method", "S256")
          putString("state", random(16))
          putString("reason", "")
          putString("message", "")
        })
  }

  private fun random(bytes: Int): String =
      Base64.encodeToString(ByteArray(bytes).also { secureRandom.nextBytes(it) }, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

  private fun settle(value: WritableMap) {
    cancelCheck?.let(main::removeCallbacks)
    cancelCheck = null
    val promise = pending ?: return
    pending = null
    if (followUpDeclared) AstryxFollowUpGrants.settled(namespace, value.getString("status") == "success", SystemClock.elapsedRealtime())
    followUpDeclared = false
    scheme = null
    nonce = null
    callerState = null
    stateParameter = "state"
    callbackHost = null
    callbackPath = null
    allowedHost = null
    stateful = false
    authTabLauncher?.unregister()
    authTabLauncher = null
    opened = false
    if (active === this) active = null
    promise.resolve(value)
  }

  override fun onHostResume() {
    // An Auth Tab session settles from its activity result (cancelled included).
    if (pending == null || !opened || authTabLauncher != null) return
    // The redirect's intent reaches the redirect activity before the app resumes; give it a moment before calling the
    // return a cancellation (the person closed the tab).
    val check = Runnable { if (pending != null) settle(result("cancelled")) }
    cancelCheck?.let(main::removeCallbacks)
    cancelCheck = check
    main.postDelayed(check, CANCEL_GRACE_MS)
  }

  override fun onHostPause(): Unit = Unit

  override fun onHostDestroy() {
    // An Auth Tab session's launcher is registered on this activity's registry; a recreated activity (rotation, process
    // death) has no callback for it, so the result would never arrive. Settle it now instead of leaving it open (and
    // every later start `busy`).
    if (authTabLauncher != null) main.post { if (authTabLauncher != null) settle(result("cancelled")) }
  }

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    settle(result("cancelled"))
    super.invalidate()
  }

  /** One AstryxAuthProjectCallbackHosts entry. */
  /** What a sign-in's destination names as its client, for the Preview boundary's sign-in grant (policy draft 11 §5). */
  internal sealed class SignInClient {
    object None : SignInClient()

    data class Named(val id: String) : SignInClient()

    object Ambiguous : SignInClient()
  }

  internal data class ProjectHost(val host: String, val authorize: List<String>, val clientParameter: String, val ownClientIds: List<String>, val clientShape: String? = null)

  internal companion object {
    const val MODULE_VERSION = 1
    private val LOOPBACK_HOSTS = setOf("localhost", "127.0.0.1", "::1", "[::1]")
    const val NAME = "AstryxAuthSession"
    private const val CANCEL_GRACE_MS = 600L
    private const val REDIRECT_HOST = "oauth"
    private const val TAG = "AstryxAuthSession"
    private const val AUTH_META_PREFIX = "org.astryx.platform.auth"
    private const val SCHEME_META_DATA = "$AUTH_META_PREFIX.callbackScheme"
    private const val STATELESS_HOSTS_META_DATA = "$AUTH_META_PREFIX.statelessCallbackHosts"

    /** The pre-rename meta-data names already warned about (once per key per process). */
    private val warnedLegacyMetaData: MutableSet<String> = java.util.Collections.synchronizedSet(HashSet())

    /**
     * Whether a callback naming `named` (`oauth/<named>`, null: none) may go to a flight of `namespace`: null when it may;
     * `wrong-project` for another runtime's namespace; `redirect-not-owned` for a Preview project's stateful flight and a
     * callback naming none. The app's runtime and stateless flights accept a callback naming none.
     */
    /**
     * Why a sign-in may not start for want of a state (as iOS), or null: a Preview project's stateful flight needs a state
     * of at least 16 characters; the app's own may go without one only through the Auth Tab (pure, for the JVM tests).
     */
    @JvmStatic
    fun stateRefusal(stateless: Boolean, isApp: Boolean, state: String?, authTab: Boolean, parameter: String = "state"): String? =
        when {
          stateless -> null
          !isApp && (state == null || state.length < 16) -> "A Preview project's sign-in URL must carry a $parameter of at least 16 characters (createPkce gives one)."
          isApp && state == null && !authTab -> "Without a $parameter the app's sign-in needs the browser's Auth Tab (its callback returns to this app alone)."
          else -> null
        }

    /** The bytes the provider carries as the state: the host nonce, then the caller's state (pure, for the JVM tests). */
    @JvmStatic
    fun wrappedBytes(nonce: ByteArray, state: String): ByteArray = nonce + state.toByteArray(Charsets.UTF_8)

    /** The caller's state from echoed bytes when they start with this session's nonce (constant time), else null (pure). */
    @JvmStatic
    fun stateFrom(nonce: ByteArray, bytes: ByteArray?): String? {
      if (bytes == null || bytes.size < nonce.size || !MessageDigest.isEqual(bytes.copyOfRange(0, nonce.size), nonce)) return null
      return String(bytes, nonce.size, bytes.size - nonce.size, Charsets.UTF_8)
    }

    /** Whether `path` is `want` or under it at a segment boundary (`/done` does not admit `/done-evil`; pure). */
    @JvmStatic
    fun pathUnder(path: String, want: String): Boolean =
        if (want.endsWith("/")) path.startsWith(want) else path == want || path.startsWith("$want/")

    /** `missing-state` when [stateRefusal] refuses the flight, else null (the JVM vectors' name; pure). */
    @JvmStatic
    fun stateProblem(namespace: String, stateless: Boolean, state: String?, authTab: Boolean): String? =
        stateRefusal(stateless, namespace == StorageNamespace.APP, state, authTab)?.let { "missing-state" }

    /** Whether a callback with no state to check is the session's: only as the Auth Tab's own result (pure). */
    @JvmStatic
    fun acceptsWithoutState(viaAuthTab: Boolean): Boolean = viaAuthTab

    @JvmStatic
    fun ownershipProblem(named: String?, namespace: String, stateful: Boolean, allowedHost: String? = null, callbackHost: String? = null): String? =
        when {
          named != null -> if (named == namespace) null else "wrong-project"
          !stateful || namespace == StorageNamespace.APP -> null
          // A project's flight that passed its listed host's conditions at start (projectHostCondition).
          allowedHost != null && callbackHost == allowedHost -> null
          else -> "redirect-not-owned"
        }

    private const val PROJECT_HOSTS_META_DATA = "$AUTH_META_PREFIX.projectCallbackHosts"


    /** A URL split by the one strict reading below. */
    data class StrictUrl(val scheme: String, val host: String, val port: Int, val path: String, val query: String?, val fragment: String?)

    private fun unreserved(c: Char) = c in 'A'..'Z' || c in 'a'..'z' || c in '0'..'9' || c == '-' || c == '.' || c == '_' || c == '~'

    /** Percent-decodes `text` (onlyUnreserved: only escapes of unreserved characters; others stay); null if malformed. */
    private fun percentDecode(text: String, onlyUnreserved: Boolean): String? {
      val out = java.io.ByteArrayOutputStream()
      var i = 0
      while (i < text.length) {
        val c = text[i]
        if (c == '%') {
          if (i + 2 >= text.length) return null
          val hi = Character.digit(text[i + 1], 16)
          val lo = Character.digit(text[i + 2], 16)
          if (hi < 0 || lo < 0) return null
          val b = hi * 16 + lo
          if (onlyUnreserved && !unreserved(b.toChar())) out.write(text.substring(i, i + 3).toByteArray(Charsets.US_ASCII)) else out.write(b)
          i += 3
        } else {
          out.write(c.code)
          i += 1
        }
      }
      return runCatching { Charsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(out.toByteArray())).toString() }.getOrNull()
    }

    /**
     * The one strict reading of a sign-in URL, the same as iOS (AstryxAuthRouting.mm): ASCII
     * without whitespace, control characters or backslashes; `scheme://host[:port]` with no user info, no trailing dot and a
     * canonical port; a path with only unreserved escapes decoded and no dot segments, empty segments, encoded slash or
     * backslash. Wherever a browser or the provider could read the text differently it is refused (null), not normalised.
     */
    @JvmStatic
    fun readStrict(text: String): StrictUrl? {
      if (text.isEmpty() || text.any { it.code <= 0x20 || it.code >= 0x7F || it == '\\' }) return null
      val sep = text.indexOf("://")
      if (sep <= 0) return null
      val scheme = text.substring(0, sep).lowercase()
      val rest = text.substring(sep + 3)
      var end = rest.indexOfFirst { it == '/' || it == '?' || it == '#' }
      if (end < 0) end = rest.length
      val authority = rest.substring(0, end)
      var tail = rest.substring(end)
      if (authority.isEmpty() || '@' in authority || authority.startsWith("[")) return null
      var host = authority
      var port = -1
      val colon = authority.lastIndexOf(':')
      if (colon >= 0) {
        host = authority.substring(0, colon)
        val digits = authority.substring(colon + 1)
        if (digits.isEmpty() || digits.length > 5 || digits.startsWith("0") || digits.any { it !in '0'..'9' }) return null
        port = digits.toInt()
        if (port !in 1..65535) return null
      }
      host = host.lowercase()
      if (host.isEmpty() || host.endsWith(".") || host.startsWith(".") || ".." in host || host.any { !(it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '.') }) return null
      // A WHATWG URL parser reads a host whose last label is a number (decimal, or `0x` hex: `0x7f000001`, `a.1`) as an
      // IPv4 address in its own spelling: refused, except a canonical dotted quad, which every reader takes the same way.
      if (lastLabelNumeric(host) && !canonicalDottedQuad(host)) return null
      var fragment: String? = null
      tail.indexOf('#').takeIf { it >= 0 }?.let { fragment = tail.substring(it + 1); tail = tail.substring(0, it) }
      var query: String? = null
      tail.indexOf('?').takeIf { it >= 0 }?.let { query = tail.substring(it + 1); tail = tail.substring(0, it) }
      val rawPath = tail.ifEmpty { "/" }
      if (!rawPath.startsWith("/")) return null
      val path = percentDecode(rawPath, onlyUnreserved = true) ?: return null
      if ("%2f" in path.lowercase() || "%5c" in path.lowercase()) return null
      val segments = path.split('/')
      for (index in 1 until segments.size) {
        val segment = segments[index]
        if (segment == "." || segment == "..") return null
        if (segment.isEmpty() && index + 1 < segments.size) return null // `//` (a trailing `/` is fine)
      }
      return StrictUrl(scheme, host, port, path, query, fragment)
    }

    internal fun numericHost(host: String) = host.all { it in '0'..'9' || it == '.' }

    private fun lastLabelNumeric(host: String): Boolean {
      val last = host.substringAfterLast('.')
      if (last.isEmpty()) return false
      if (last.all { it in '0'..'9' }) return true
      return last.startsWith("0x") && last.substring(2).all { it in '0'..'9' || it in 'a'..'f' }
    }

    private fun canonicalDottedQuad(host: String): Boolean {
      val labels = host.split('.')
      return labels.size == 4 && labels.all { it.isNotEmpty() && it.length <= 3 && !(it.length > 1 && it.startsWith("0")) && it.all { c -> c in '0'..'9' } && it.toInt() <= 255 }
    }

    /** Whether `url` (read strictly) is under `prefix`: same scheme, host and port, a path prefix on a segment boundary. */
    internal fun underPrefix(url: StrictUrl, prefix: String): Boolean {
      val base = readStrict(prefix) ?: return false
      val loopback = base.host == "localhost" || base.host == "127.0.0.1"
      if (!(base.scheme == "https" || (base.scheme == "http" && loopback)) || url.scheme != base.scheme) return false
      if (url.host != base.host) return false
      if (numericHost(url.host) && !numericHost(base.host)) return false
      val defaultPort = if (base.scheme == "https") 443 else 80
      if ((if (base.port > 0) base.port else defaultPort) != (if (url.port > 0) url.port else defaultPort)) return false
      val want = base.path
      return if (want.endsWith("/")) url.path.startsWith(want) else url.path == want || url.path.startsWith("$want/")
    }

    /**
     * Whether a decoded query name collides with the client parameter `name`: its PHP base
     * (leading spaces dropped, cut at the first `[`, `.` and space as `_`) or its unclosed form (`.`, space and `[` as
     * `_`) equals `name`, exactly or ignoring case, or it holds a control character. A server may read any such name as
     * the parameter. The same rule as iOS (AstryxNameCollides).
     */
    @JvmStatic
    fun nameCollides(decoded: String, name: String): Boolean {
      if (decoded.any { it.code < 0x20 || it.code == 0x7F }) return true
      val trimmed = decoded.trimStart(' ')
      val base = trimmed.substringBefore('[').replace('.', '_').replace(' ', '_')
      val unclosed = trimmed.replace('.', '_').replace(' ', '_').replace('[', '_')
      return asciiCaseEqual(base, name) || asciiCaseEqual(unclosed, name)
    }

    /** Equal ignoring ASCII case only (A–Z ↔ a–z; every other character exact), as iOS (`ı` is not `i`). */
    @JvmStatic
    fun asciiCaseEqual(a: String, b: String): Boolean =
        a.length == b.length && a.indices.all { i -> asciiLower(a[i]) == asciiLower(b[i]) }

    private fun asciiLower(c: Char): Char = if (c in 'A'..'Z') c + 32 else c

    /**
     * Every value of `name` (names and values fully percent-decoded; split on `&` only); null when malformed or when a
     * colliding name (nameCollides) other than the byte-exact `name` is present: a server's count and ours could differ.
     */
    private fun parameterValues(text: String?, name: String): List<String>? {
      if (text.isNullOrEmpty()) return emptyList()
      val values = ArrayList<String>()
      for (pair in text.split('&')) {
        if (pair.isEmpty()) continue
        val equals = pair.indexOf('=')
        val rawName = if (equals < 0) pair else pair.substring(0, equals)
        val rawValue = if (equals < 0) "" else pair.substring(equals + 1)
        val decodedName = percentDecode(rawName.replace('+', ' '), onlyUnreserved = false) ?: return null
        val decodedValue = percentDecode(rawValue.replace('+', ' '), onlyUnreserved = false) ?: return null
        if (!nameCollides(decodedName, name)) continue
        if (decodedName != name) return null
        values.add(decodedValue)
      }
      return values
    }

    private val CLIENT_CHARS = Regex("^[A-Za-z0-9._-]+$")

    /**
     * null when a project's sign-in URL (its text as given) may use `entry`'s host: read strictly, under one of its
     * `authorize` prefixes, naming the client parameter exactly once in the query and never in the fragment, with a plain
     * identifier value that is not one of the app's `ownClientIds` (both required); else the failed condition.
     */
    @JvmStatic
    fun projectHostCondition(entry: ProjectHost, startUrl: String): String? {
      if (entry.authorize.isEmpty() || entry.ownClientIds.isEmpty()) return "The app's entry for this callback host is incomplete (authorize and ownClientIds are required)."
      val url = readStrict(startUrl) ?: return "The sign-in URL is not one this rule can read unambiguously."
      if (entry.authorize.none { underPrefix(url, it) }) return "The sign-in URL is not one of this callback host's authorize endpoints."
      // A raw `;` in the query: servers that split pairs on it would see other pairs than ours (3n).
      if (url.query?.contains(';') == true) return "The sign-in URL's query uses `;`, which servers split differently."
      // The client parameter exactly once in the query and never in the fragment: one colliding name, byte-exact (3m).
      val clients = parameterValues(url.query, entry.clientParameter)
      val inFragment = parameterValues(url.fragment, entry.clientParameter)
      if (clients == null || inFragment == null || inFragment.isNotEmpty() || clients.size > 1) return "The sign-in URL must name its client (${entry.clientParameter}) exactly once, in the query."
      val client = clients.firstOrNull()
      if (client.isNullOrEmpty()) return "The sign-in URL names no client (${entry.clientParameter})."
      // The client in its canonical form before the exclusion compare: a server that reads it leniently (`0<id>`, `<id>.0`,
      // `<id>x` cast to a number) must not see the app's own id where we see another. Default: a numeric id without
      // leading zeros; an entry's `clientShape` (a regular expression, matched whole) for a provider whose ids are strings.
      // The shape must compile on its own: an unbalanced group (`a)|(b`) would otherwise escape the anchors around it.
      val shapeText = entry.clientShape ?: "[1-9][0-9]*"
      val shape = runCatching { Regex(shapeText); Regex("^(?:$shapeText)$") }.getOrNull() ?: return "The app's entry for this callback host has an invalid clientShape."
      if (!shape.matches(client) || !CLIENT_CHARS.matches(client)) return "The sign-in URL's client is not in its canonical form."
      if (client in entry.ownClientIds) return "A Preview project may not sign in as the app's own client."
      return null
    }
    /**
     * The client `startUrl` names: the listed callback host entry's clientParameter, else `client_id`, then `app_id`;
     * read exactly as projectHostCondition reads it (`&` pairs, `+` → space, percent-decoded, colliding names, once in
     * the query and never in the fragment, no raw `;`) and canonical ([A-Za-z0-9._-], the entry's clientShape whole,
     * else a numeric id without leading zeros). Ambiguous when present but not exactly one canonical id.
     */
    @JvmStatic
    fun canonicalClient(entry: ProjectHost?, startUrl: String): SignInClient {
      val url = readStrict(startUrl) ?: return SignInClient.Ambiguous
      if (url.query?.contains(';') == true) return SignInClient.Ambiguous
      // Every candidate parameter is read; any one present but not exactly one canonical value makes the whole reading
      // ambiguous (`app_id=&client_id=5` included: iOS's AstryxAuthCanonicalClient); the first named wins.
      var found: String? = null
      for (name in entry?.let { listOf(it.clientParameter) } ?: listOf("client_id", "app_id")) {
        val values = parameterValues(url.query, name) ?: return SignInClient.Ambiguous
        val inFragment = parameterValues(url.fragment, name) ?: return SignInClient.Ambiguous
        if (values.isEmpty() && inFragment.isEmpty()) continue
        if (inFragment.isNotEmpty() || values.size != 1) return SignInClient.Ambiguous
        val client = values.single()
        val shapeText = entry?.clientShape ?: "[1-9][0-9]*"
        val shape = runCatching { Regex(shapeText); Regex("^(?:$shapeText)$") }.getOrNull() ?: return SignInClient.Ambiguous
        if (client.isEmpty() || !shape.matches(client) || !CLIENT_CHARS.matches(client)) return SignInClient.Ambiguous
        if (found == null) found = client
      }
      return found?.let { SignInClient.Named(it) } ?: SignInClient.None
    }

    /**
     * What the Preview boundary's sign-in check is asked with. A plain sign-in: its destination origin and client for
     * the ten-minute consent grant (a stateless one asks every time). A sign-in that declares its follow-up (version 5): the
     * two-step detail, asked like a plain sign-in (a trusted origin shows no sheet), never remembered, and no consent grant
     * recorded or taken (the follow-up grant is AstryxFollowUpGrants').
     */
    @JvmStatic
    fun consentRequest(detail: String, stateless: Boolean, url: String, client: SignInClient, declaresFollowUp: Boolean): ConsentRequest =
        if (declaresFollowUp) ConsentRequest(detail = detail, alwaysAsk = false, grantKey = null, declaresFollowUp = true)
        else
            ConsentRequest(
                detail = detail,
                alwaysAsk = stateless,
                grantKey = readStrict(url)?.let { AstryxCapabilityGate.signInGrantOrigin(it.scheme, it.host, it.port) },
                grantClient = (client as? SignInClient.Named)?.id,
                grantClientAmbiguous = client is SignInClient.Ambiguous,
            )

    /**
     * The sheet's line for a sign-in and its declared follow-up (as iOS AstryxPreviewConsentForSignInWithFollowUp): "Opens
     * <host[:port]>[ for client “c”] and returns to <callback>, then opens <followUpHost[:port]> to enroll a certificate
     * and returns to <scheme>://<followUpHost>."
     */
    @JvmStatic
    fun followUpDetail(where: String, client: String?, callbackTarget: String, followUp: FollowUpLocation, followUpTarget: String): String =
        "Opens $where${client?.let { " for client “$it”" }.orEmpty()} and returns to $callbackTarget, then opens ${followUp.shown} to enroll a certificate and returns to $followUpTarget."

    /** Where a sheet says the sign-in goes: the strictly read host, with its port when not the scheme's default. */
    private fun destinationShown(url: String, uri: Uri): String {
      val read = readStrict(url) ?: return uri.host ?: url
      val defaultPort = read.port <= 0 || (read.scheme == "https" && read.port == 443) || (read.scheme == "http" && read.port == 80)
      return if (defaultPort) read.host else "${read.host}:${read.port}"
    }

    private var launches = 0
    private val secureRandom = SecureRandom()

    /** The module with an open session (the redirect activity's target). */
    @Volatile internal var active: AstryxAuthSessionModule? = null
  }
}
