// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebSessions on Android: the web view's session registry (web view revision 4;
// the iOS twin is ios/web/AstryxWebSessions.mm). `create` validates an embedded page's session — each cookie under the
// platform's one cookie rule (network/AstryxCookieRules.checkSessionCookie: a plain name, value and path for one host,
// the `__Host-` prefix rule), cookies need an ephemeral store, a pin is an https origin — and keeps it in memory under
// a random id (16 bytes from SecureRandom, base64url) with the namespace of the runtime that created it;
// AstryxWebView's `sessionId` prop names it, and the view applies it only when its own runtime is that namespace.
// Nothing is written to disk or logged; a session ends with `remove` or when the process ends. Version 2 (web view
// revision 7): the request's `allowsPageStorage` rides in the record (AstryxWebView applies it as the flat prop).
package org.astryx.platform.web

import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxWebSessionsSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionCookieInput
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionCreateRequest
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionRemoveRequest
import org.astryx.platform.seam.AstryxWebSessionsModule as WebSessionsSeam

/**
 * Public: the React Native module `AstryxWebSessions`, created by name through the package; its contract is the
 * JavaScript spec. The work is `seam` (AstryxWebSessionsWork, the generated `AstryxWebSessionsModule` interface); each
 * method below decodes the request map into its record and encodes the record it settles into the result map.
 */
public class AstryxWebSessionsModule(reactContext: ReactApplicationContext) : NativeAstryxWebSessionsSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxWebSessionsWork): web sessions registered for this runtime's namespace. */
  internal val seam: WebSessionsSeam = AstryxWebSessionsWork(AstryxReactModuleHost(reactContext))

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  // Cookie fields absent or null read as ''; absent isEphemeral and allowsPageStorage read as true.
  override fun create(request: ReadableMap, promise: Promise) {
    val list = if (request.hasKey("cookies") && !request.isNull("cookies")) request.getArray("cookies") else null
    val cookies =
        list?.let {
          (0 until it.size()).mapNotNull { i ->
            val map = it.getMap(i) ?: return@mapNotNull null
            fun field(key: String) = if (map.hasKey(key) && !map.isNull(key)) map.getString(key) ?: "" else ""
            AstryxWebSessionsSeamWebSessionCookieInput(name = field("name"), value = field("value"), domain = field("domain"), path = field("path"))
          }
        }
    seam.create(
        AstryxWebSessionsSeamWebSessionCreateRequest(
            cookies = cookies,
            isEphemeral = if (request.hasKey("isEphemeral") && !request.isNull("isEphemeral")) request.getBoolean("isEphemeral") else null,
            allowsPageStorage = if (request.hasKey("allowsPageStorage") && !request.isNull("allowsPageStorage")) request.getBoolean("allowsPageStorage") else null,
            pinnedOrigin = if (request.hasKey("pinnedOrigin") && !request.isNull("pinnedOrigin")) request.getString("pinnedOrigin").orEmpty() else null,
            pinnedPathPrefix = if (request.hasKey("pinnedPathPrefix") && !request.isNull("pinnedPathPrefix")) request.getString("pinnedPathPrefix").orEmpty() else null,
        ),
        SeamGlue.promise(promise) { r ->
          Arguments.createMap().apply {
            putString("status", r.status)
            putString("sessionId", r.sessionId)
            putString("reason", r.reason)
            putString("message", r.message)
          }
        })
  }

  override fun remove(request: ReadableMap, promise: Promise): Unit =
      seam.remove(
          AstryxWebSessionsSeamWebSessionRemoveRequest(sessionId = if (request.hasKey("sessionId") && !request.isNull("sessionId")) request.getString("sessionId").orEmpty() else ""),
          SeamGlue.promise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  internal companion object {
    const val NAME = "AstryxWebSessions"
    const val MODULE_VERSION = AstryxWebSessionsWork.MODULE_VERSION
  }
}
