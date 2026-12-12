// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Bundled web folders from a private origin on Android (AstryxWebView revision 8; the
// module spec src/specs/web/NativeAstryxWebBundles.ts; docs/architecture/web-bundled-origin.md §7, step A). The iOS
// twin is ios/web/AstryxWebBundles.mm + AstryxWebBundleSchemeHandler.mm.
//
// - The origin. Android has no scheme handler, so a bundle is served from `https://<name>.astryx-bundle.invalid/`
//   through `shouldInterceptRequest` (AstryxWebBundleServer): `.invalid` never resolves, so a request interception
//   misses cannot reach a network (and the bundle view's block answers it 403 anyway, AstryxWebBundleGuard); https makes
//   the page a secure context in Chromium (`crypto.subtle`, module workers). JavaScript sees the iOS-shaped URL
//   (`astryx-bundle://<name>/…`) in every event (`eventUrl`), so an app compares one origin on both platforms.
// - The registry: `register({name, resource})` records a folder of the app's assets (`assets/<resource>/`, placed by
//   the shell generator's `astryx.shell.resources`) under the calling runtime's namespace; only the `app` runtime may
//   (a Preview project would otherwise serve the host app's own assets into its page). A view applies a bundle only
//   when its own runtime registered it. `remove` forgets it (mounted views keep their record).
// - The byte route (step B, AstryxWebBundleRequests.kt): `/_app/<path>` → `onRequest` on the runtime's module →
//   `respond`/`write`/`end`, answered on WebView's I/O thread through AstryxWebBundleRouter.
// - The rules (pure, JVM-tested in AstryxWebBundleRulesTest; the same vectors as iOS's XCTests): the name (a DNS
//   label), the checked path (percent-decoded whole, then segment by segment: no empty inner segment, `.`, `..`, a
//   leading dot, a backslash or a control character; `/` and a trailing slash are that folder's `index.html`; under
//   `/_app/` a trailing slash stays), the closed media-type table (unknown → 404, never sniffed), one `Range` header
//   (206/416; several ranges → the whole body), and the Content Security Policy every served HTML carries.
package org.astryx.platform.web

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxWebBundlesSpec
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxWebBundlesModule as WebBundlesSeam
import org.astryx.platform.seam.AstryxWebBundlesModuleEvents
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleNameRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRegisterRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRegisterResult
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRequestIdRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRespondRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleResult
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleWriteRequest

/** Public: the React Native module `AstryxWebBundles`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxWebBundlesModule(reactContext: ReactApplicationContext) : NativeAstryxWebBundlesSpec(reactContext) {
  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  /**
   * The module's seam (platform/seam): its methods with typed requests and results. React Native's methods below read the
   * request maps into records, call it, and answer with the same maps as always. A nested object, because the seam is
   * internal to the platform module and this class is public. The work is AstryxWebBundlesWork; its `onRequest` event
   * comes back through ReactEvents.
   */
  private val work = AstryxWebBundlesWork(AstryxReactModuleHost(reactContext)).also { it.eventSink = ReactEvents() }

  internal val seam: WebBundlesSeam = work

  /** React Native's side of the module's event: `onRequest` with the same payload as always. */
  private inner class ReactEvents : AstryxWebBundlesModuleEvents {
    override fun onRequest(requestId: String, name: String, path: String, query: String, hasRange: Boolean, rangeStart: Double, rangeEnd: Double) {
      emitOnRequest(
          Arguments.createMap().apply {
            putString("requestId", requestId)
            putString("name", name)
            putString("path", path)
            putString("query", query)
            putBoolean("hasRange", hasRange)
            putDouble("rangeStart", rangeStart)
            putDouble("rangeEnd", rangeEnd)
          })
    }
  }

  private fun ReadableMap.string(key: String): String? = if (hasKey(key) && !isNull(key)) getString(key) else null

  private fun ReadableMap.number(key: String): Double? = if (hasKey(key) && !isNull(key)) getDouble(key) else null

  private fun ReadableMap.flag(key: String): Boolean? = if (hasKey(key) && !isNull(key)) getBoolean(key) else null

  /** A seam promise answering React Native's promise with a result map. */
  private fun <T> answer(promise: Promise, toMap: (T) -> WritableMap): AstryxSeamPromise<T> =
      object : AstryxSeamPromise<T> {
        override fun resolve(value: T) = promise.resolve(toMap(value))

        override fun reject(code: String, message: String) = promise.reject(code, message)
      }

  private fun resultMap(result: AstryxWebBundlesSeamWebBundleResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", result.status)
        putString("reason", result.reason)
        putString("message", result.message)
      }

  // A missing string is the empty one: every check below refuses an empty name, id or type exactly as a missing one.
  override fun register(request: ReadableMap, promise: Promise) {
    val name = request.string("name")
    val registerRequest = AstryxWebBundlesSeamWebBundleRegisterRequest(name ?: "", request.string("resource") ?: "")
    seam.register(registerRequest, answer(promise) { result: AstryxWebBundlesSeamWebBundleRegisterResult ->
      Arguments.createMap().apply {
        putString("status", result.status)
        putString("reason", result.reason)
        putString("message", result.message)
        // No name at all reports no origin (an empty name still reports the scheme's, as always).
        putString("origin", if (name != null) result.origin else "")
        putBoolean("isReplaced", result.isReplaced)
      }
    })
  }

  override fun remove(request: ReadableMap, promise: Promise) {
    seam.remove(AstryxWebBundlesSeamWebBundleNameRequest(request.string("name") ?: ""), answer(promise, ::resultMap))
  }

  override fun respond(request: ReadableMap, promise: Promise) {
    val respond =
        AstryxWebBundlesSeamWebBundleRespondRequest(
            requestId = request.string("requestId") ?: "",
            status = request.number("status"),
            contentType = request.string("contentType") ?: "",
            text = request.string("text"),
            base64 = request.string("base64"),
            file = request.string("file"),
            isStream = request.flag("isStream"),
            contentRangeStart = request.number("contentRangeStart"),
            contentRangeEnd = request.number("contentRangeEnd"),
            contentRangeTotal = request.number("contentRangeTotal"),
            errorCode = request.string("errorCode"),
        )
    seam.respond(respond, answer(promise, ::resultMap))
  }

  override fun write(request: ReadableMap, promise: Promise): Unit =
      seam.write(AstryxWebBundlesSeamWebBundleWriteRequest(request.string("requestId") ?: "", request.string("base64") ?: ""), answer(promise, ::resultMap))

  override fun end(request: ReadableMap, promise: Promise): Unit =
      seam.end(AstryxWebBundlesSeamWebBundleRequestIdRequest(request.string("requestId") ?: ""), answer(promise, ::resultMap))

  override fun invalidate() {
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxWebBundles"
    const val MODULE_VERSION = AstryxWebBundlesWork.MODULE_VERSION
  }
}

