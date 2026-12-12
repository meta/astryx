// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxNetwork on Android: the default network's state and its changes.
//
// ConnectivityManager.registerDefaultNetworkCallback while the module lives (unregistered in invalidate). `connected`
// has one meaning on every platform: a default route to the internet exists — here the
// default network carries INTERNET (iOS: the path monitor's status is satisfied; the engine: a default route exists).
// Whether the system has VALIDATED it is not part of it (iOS has no such signal, so a captive portal before sign-in
// reads connected everywhere; requests fail and apps handle that). `type`: the network's first transport of Wi-Fi,
// cellular, Ethernet, else `other`; `none` without a default network. `expensive` (metered): no NOT_METERED
// capability. `constrained`: Data Saver restricts this app's background data (RESTRICT_BACKGROUND_STATUS_ENABLED). The
// change event fires only when one of those values changes.
// Needs ACCESS_NETWORK_STATE (a normal permission). The package declares none: the app does, through the config
// plugin's core declaration (declarations/core.json) or its own manifest; without it `getState` answers `unavailable`.
// Version 2: `getCookies` / `clearCookies` over the calling runtime's cookie store: the default
// android.webkit.CookieManager for the app (the jar React Native's networking uses, ForwardingCookieHandler), a Preview
// project's own web profile's CookieManager for a project (network/AstryxProjectNetworking.kt).
// Version 4 (AstryxCookies, src/network/cookies.ts): `setCookie`, `listCookies`, `removeCookie` over the same store.
// Checks and wire forms are AstryxCookieRules.kt. Flags come from CookieManagerCompat.getCookieInfo where the WebView
// has GET_COOKIE_INFO; without it every listed cookie reports httpOnly with its value withheld (flags unknown), and
// removal tries the host-only and parent-domain forms at `/` and the URL's path.
package org.astryx.platform.network

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.WritableNativeArray
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxNetworkSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.booleanOrNull
import org.astryx.platform.seam.AstryxNetworkModule as NetworkSeam
import org.astryx.platform.seam.AstryxNetworkModuleEvents
import org.astryx.platform.seam.AstryxNetworkSeamCookieListResult
import org.astryx.platform.seam.AstryxNetworkSeamCookieWriteResult
import org.astryx.platform.seam.AstryxNetworkSeamCookiesRequest
import org.astryx.platform.seam.AstryxNetworkSeamCookiesResult
import org.astryx.platform.seam.AstryxNetworkSeamDomainInfoRequest
import org.astryx.platform.seam.AstryxNetworkSeamDomainInfoResult
import org.astryx.platform.seam.AstryxNetworkSeamRemoveCookieRequest
import org.astryx.platform.seam.AstryxNetworkSeamSetCookieRequest
import org.astryx.platform.seam.AstryxNetworkSeamStateRequest
import org.astryx.platform.seam.AstryxNetworkSeamStateResult
import org.astryx.platform.seam.AstryxNetworkSeamUntrustedFetchHeader
import org.astryx.platform.seam.AstryxNetworkSeamUntrustedFetchRequest
import org.astryx.platform.seam.AstryxNetworkSeamUntrustedFetchResult

/**
 * Public: the React Native module `AstryxNetwork`, created by name through the package; its contract is the JavaScript
 * spec. The work is `seam` (AstryxNetworkWork, the generated `AstryxNetworkModule` interface); each method below decodes
 * the request map into its record and encodes the record it settles into the result map; its network-change event reaches React Native
 * through the seam's event sink.
 */
public class AstryxNetworkModule(reactContext: ReactApplicationContext) : NativeAstryxNetworkSpec(reactContext) {
  override fun getName(): String = NAME

  /** The engine-neutral seam: reachability, the runtime's cookie jar and the identity-less fetch. */
  internal val seam: NetworkSeam get() = work

  private val work = AstryxNetworkWork(AstryxReactModuleHost(reactContext))

  init {
    seam.eventSink =
        object : AstryxNetworkModuleEvents {
          override fun onNetworkChange(connected: Boolean, type: String, expensive: Boolean, constrained: Boolean) =
              emitNetworkChange(
                  Arguments.createMap().apply {
                    putBoolean("connected", connected)
                    putString("type", type)
                    putBoolean("expensive", expensive)
                    putBoolean("constrained", constrained)
                  })
        }
  }

  private fun emitNetworkChange(payload: WritableMap) = emitOnNetworkChange(payload)

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxNetwork.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun getState(request: ReadableMap, promise: Promise): Unit =
      seam.getState(AstryxNetworkSeamStateRequest(detail = request.booleanOrNull("detail")), SeamGlue.promise(promise) { encode(it) })

  override fun getCookies(request: ReadableMap, promise: Promise): Unit =
      seam.getCookies(AstryxNetworkSeamCookiesRequest(url = if (request.hasKey("url")) request.getString("url") else null), SeamGlue.promise(promise) { encode(it) })

  override fun clearCookies(request: ReadableMap, promise: Promise): Unit =
      seam.clearCookies(AstryxNetworkSeamCookiesRequest(url = request.text("url").ifEmpty { null }), SeamGlue.promise(promise) { encode(it) })

  override fun getDomainInfo(request: ReadableMap, promise: Promise): Unit =
      seam.getDomainInfo(AstryxNetworkSeamDomainInfoRequest(host = if (request.hasKey("host")) request.getString("host").orEmpty() else ""), SeamGlue.promise(promise) { encode(it) })

  override fun setCookie(request: ReadableMap, promise: Promise): Unit =
      seam.setCookie(
          AstryxNetworkSeamSetCookieRequest(
              url = request.text("url"),
              name = request.text("name"),
              value = request.text("value"),
              path = request.text("path"),
              domain = request.text("domain"),
              secure = request.bool("secure"),
              httpOnly = request.bool("httpOnly"),
              sameSite = request.text("sameSite"),
              expires = request.number("expires", -1.0),
          ),
          SeamGlue.promise(promise) { encode(it) })

  override fun redirectModes(): Boolean = seam.redirectModes()

  override fun listCookies(request: ReadableMap, promise: Promise): Unit =
      seam.listCookies(AstryxNetworkSeamCookiesRequest(url = request.text("url")), SeamGlue.promise(promise) { encode(it) })

  override fun removeCookie(request: ReadableMap, promise: Promise): Unit =
      seam.removeCookie(AstryxNetworkSeamRemoveCookieRequest(url = request.text("url"), name = request.text("name")), SeamGlue.promise(promise) { encode(it) })

  // Header rows missing a string name or value are dropped; absent timeouts and size take the defaults below.
  override fun fetchUntrusted(request: ReadableMap, promise: Promise) {
    val headers = ArrayList<AstryxNetworkSeamUntrustedFetchHeader>()
    if (request.hasKey("headers") && !request.isNull("headers")) {
      val list = request.getArray("headers")
      for (i in 0 until (list?.size() ?: 0)) {
        val one = list?.getMap(i) ?: continue
        val name = if (one.hasKey("name")) one.getString("name") else null
        val value = if (one.hasKey("value")) one.getString("value") else null
        if (name != null && value != null) headers.add(AstryxNetworkSeamUntrustedFetchHeader(name = name, value = value))
      }
    }
    seam.fetchUntrusted(
        AstryxNetworkSeamUntrustedFetchRequest(
            url = (if (request.hasKey("url")) request.getString("url") else null).orEmpty(),
            method = if (request.hasKey("method")) request.getString("method") else null,
            headers = headers,
            connectTimeoutMs = if (request.hasKey("connectTimeoutMs") && !request.isNull("connectTimeoutMs")) request.getDouble("connectTimeoutMs") else null,
            totalTimeoutMs = if (request.hasKey("totalTimeoutMs") && !request.isNull("totalTimeoutMs")) request.getDouble("totalTimeoutMs") else null,
            maxBytes = if (request.hasKey("maxBytes") && !request.isNull("maxBytes")) request.getDouble("maxBytes") else null,
        ),
        SeamGlue.promise(promise) { encode(it) })
  }

  private fun ReadableMap.text(key: String): String = if (hasKey(key) && !isNull(key)) getString(key) ?: "" else ""

  private fun ReadableMap.bool(key: String): Boolean = hasKey(key) && !isNull(key) && getBoolean(key)

  private fun ReadableMap.number(key: String, fallback: Double): Double = if (hasKey(key) && !isNull(key)) getDouble(key) else fallback

  // The records as the result maps the module has always resolved.
  private fun encode(r: AstryxNetworkSeamStateResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putBoolean("connected", r.connected)
        putString("type", r.type)
        putBoolean("expensive", r.expensive)
        putBoolean("constrained", r.constrained)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encode(r: AstryxNetworkSeamCookiesResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putArray("names", WritableNativeArray().apply { r.names.forEach { pushString(it) } })
        putDouble("removed", r.removed)
        putString("namespace", r.namespaceField)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encode(r: AstryxNetworkSeamDomainInfoResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("publicSuffix", r.publicSuffix)
        putString("registrableDomain", r.registrableDomain)
        putBoolean("isPublicSuffix", r.isPublicSuffix)
        putString("listVersion", r.listVersion)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encode(r: AstryxNetworkSeamCookieWriteResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putDouble("removed", r.removed)
        putString("namespace", r.namespaceField)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encode(r: AstryxNetworkSeamCookieListResult): WritableMap =
      Arguments.createMap().apply {
        putString("namespace", r.namespaceField)
        putString("status", r.status)
        putArray(
            "cookies",
            WritableNativeArray().apply {
              for (row in r.cookies) {
                pushMap(
                    Arguments.createMap().apply {
                      putString("name", row.name)
                      putString("value", row.value)
                      putString("domain", row.domain)
                      putString("path", row.path)
                      putBoolean("secure", row.secure)
                      putBoolean("httpOnly", row.httpOnly)
                      putString("sameSite", row.sameSite)
                      putDouble("expires", row.expires)
                    })
              }
            })
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encode(r: AstryxNetworkSeamUntrustedFetchResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("reason", r.reason)
        putString("message", r.message)
        putInt("httpStatus", r.httpStatus.toInt())
        putString("statusText", r.statusText)
        putArray("headers", WritableNativeArray().apply { for (h in r.headers) pushMap(Arguments.createMap().apply { putString("name", h.name); putString("value", h.value) }) })
        putString("url", r.url)
        putString("bodyBase64", r.bodyBase64)
        putDouble("bytes", r.bytes)
      }

  override fun invalidate() {
    work.stop()
    super.invalidate()
  }

  internal companion object {
    const val MODULE_VERSION = AstryxNetworkWork.MODULE_VERSION
    const val NAME = "AstryxNetwork"
  }
}
