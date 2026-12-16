// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxIcons: `prefetch({uris, scale})` loads a theme's remote (http/https) icon masks
// into AstryxIconCache so every AstryxIconView of the set draws in its first frame (the library calls it when its icon
// set changes). The work sits behind the module's generated native seam (AstryxIconsWork); the React Native module
// converts. Misses only; resolves with the counts once the last one has landed or failed (status ok / partial /
// unavailable). A Preview project's runtime gets `not-allowed` and nothing is fetched: the cache's client is the app's,
// and a project's requests go only through its own networking (namespace, no Origin, public-suffix rules), which this
// module does not route through yet (README § Preview boundary).
package org.astryx.platform.icons

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.ReactApplicationContext
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxIconsSpec
import org.astryx.platform.seam.AstryxIconsSeamPrefetchRequest
import org.astryx.platform.seam.AstryxIconsSeamPrefetchResult
import org.astryx.platform.seam.AstryxSeamPromise

/** Public: the React Native module `AstryxIcons`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxIconsModule(reactContext: ReactApplicationContext) : NativeAstryxIconsSpec(reactContext) {
  /** The module's work, behind its native seam (AstryxIcons): this class turns React Native's values into the seam's. */
  private val work = AstryxIconsWork(AstryxReactModuleHost(reactContext))

  override fun getName(): String = NAME

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxIcons.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to work.constants().version)

  override fun isSupported(): Boolean = work.isSupported()

  override fun cacheInfo(): WritableMap = Arguments.createMap().apply { putInt("count", work.cacheInfo().count.toInt()) }

  override fun prefetch(request: ReadableMap, promise: Promise) {
    val uris = request.getArray("uris")
    val scale = if (request.hasKey("scale")) request.getDouble("scale") else 1.0
    val list = if (uris == null) emptyList() else (0 until uris.size()).mapNotNull { i -> uris.getString(i) }
    work.prefetch(
        AstryxIconsSeamPrefetchRequest(list, scale),
        object : AstryxSeamPromise<AstryxIconsSeamPrefetchResult> {
          override fun resolve(value: AstryxIconsSeamPrefetchResult) {
            promise.resolve(
                Arguments.createMap().apply {
                  putString("status", value.status)
                  putInt("loaded", value.loaded.toInt())
                  putInt("failed", value.failed.toInt())
                  putString("reason", value.reason)
                  putString("message", value.message)
                })
          }

          override fun reject(code: String, message: String) = promise.reject(code, message)
        })
  }

  internal companion object {
    const val NAME = "AstryxIcons"
    const val MODULE_VERSION = AstryxIconsWork.MODULE_VERSION
  }
}
