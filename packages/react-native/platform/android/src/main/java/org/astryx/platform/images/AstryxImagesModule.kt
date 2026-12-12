// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The React Native module `AstryxImages` (spec src/specs/NativeAstryxImages.ts; the iOS
// twin is ios/images/AstryxImages.mm): it turns React Native's values into the seam's records and forwards to
// AstryxImagesWork, where the work sits with no React Native type.
package org.astryx.platform.images

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxImagesSpec
import org.astryx.platform.seam.AstryxImagesSeamClearRequest
import org.astryx.platform.seam.AstryxImagesSeamClearResult
import org.astryx.platform.seam.AstryxImagesSeamPrefetchRequest
import org.astryx.platform.seam.AstryxImagesSeamPrefetchResult
import org.astryx.platform.seam.AstryxSeamPromise

/** Public: the React Native module `AstryxImages`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxImagesModule(reactContext: ReactApplicationContext) : NativeAstryxImagesSpec(reactContext) {
  private val work = AstryxImagesWork(AstryxReactModuleHost(reactContext))

  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to work.constants().version)

  override fun prefetch(request: ReadableMap, promise: Promise) {
    val uris = request.getArray("uris")
    val list = if (uris == null) emptyList() else (0 until uris.size()).mapNotNull { i -> uris.getString(i) }
    val policy = if (request.hasKey("cachePolicy")) request.getString("cachePolicy") ?: "memoryDisk" else "memoryDisk"
    work.prefetch(
        AstryxImagesSeamPrefetchRequest(list, policy),
        object : AstryxSeamPromise<AstryxImagesSeamPrefetchResult> {
          override fun resolve(value: AstryxImagesSeamPrefetchResult) =
              promise.resolve(
                  Arguments.createMap().apply {
                    putString("status", value.status)
                    putInt("loaded", value.loaded.toInt())
                    putInt("failed", value.failed.toInt())
                    putString("reason", value.reason)
                    putString("message", value.message)
                  })

          override fun reject(code: String, message: String) = promise.reject(code, message)
        })
  }

  override fun clearCache(request: ReadableMap, promise: Promise) {
    val memory = request.hasKey("memory") && request.getBoolean("memory")
    val disk = request.hasKey("disk") && request.getBoolean("disk")
    work.clearCache(
        AstryxImagesSeamClearRequest(memory, disk),
        object : AstryxSeamPromise<AstryxImagesSeamClearResult> {
          override fun resolve(value: AstryxImagesSeamClearResult) =
              promise.resolve(
                  Arguments.createMap().apply {
                    putString("status", value.status)
                    putString("reason", value.reason)
                    putString("message", value.message)
                  })

          override fun reject(code: String, message: String) = promise.reject(code, message)
        })
  }

  internal companion object {
    const val NAME = "AstryxImages"
    const val MODULE_VERSION = AstryxImagesWork.MODULE_VERSION
  }
}
