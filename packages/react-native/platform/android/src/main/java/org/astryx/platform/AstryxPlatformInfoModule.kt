// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPlatformInfo on Android: what this binary has
// (src/specs/NativeAstryxPlatformInfo.ts; the iOS twin is ios/AstryxPlatformInfoService.mm). The work and its tables
// are AstryxPlatformInfoWork.kt; this class turns React Native's values into the seam's. Nothing runs at module
// creation.
package org.astryx.platform

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.WritableNativeArray
import org.astryx.platform.seam.AstryxPlatformInfoSeamPlatformMeasureResult
import org.astryx.platform.seam.AstryxPlatformInfoSeamRequest
import org.astryx.platform.seam.AstryxPlatformInfoSeamResult
import org.astryx.platform.seam.AstryxPlatformInfoModule as PlatformInfoSeam

/**
 * Public: the React Native module `AstryxPlatformInfo`, created by name through the package; its contract is the
 * JavaScript spec. The work is `seam` (AstryxPlatformInfoWork, the generated `AstryxPlatformInfoModule` interface);
 * each method below decodes the request map into its record and encodes the record it settles into the result map (same keys, order and types).
 */
public class AstryxPlatformInfoModule(reactContext: ReactApplicationContext) : NativeAstryxPlatformInfoSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxPlatformInfoWork): what this binary has, over this module's runtime. */
  internal val seam: PlatformInfoSeam = AstryxPlatformInfoWork(AstryxReactModuleHost(reactContext))

  // Version 2: `capabilities`; version 3: `components` too, so JavaScript reads a revision synchronously
  // (componentRevision); version 4: `app.installedAt`; version 5: `launch`, when this process started (the app runtime only).
  override fun getTypedExportedConstants(): Map<String, Any> {
    val c = seam.constants()
    val constants =
        mutableMapOf<String, Any>(
            "version" to c.version.toInt(),
            "app" to mapOf("version" to c.app.version, "build" to c.app.build, "identifier" to c.app.identifier, "installedAt" to (c.app.installedAt ?: "")),
            "capabilities" to (c.capabilities ?: ""),
            "components" to (c.components ?: emptyList()).map { mapOf("name" to it.name, "revision" to it.revision) },
            "contractFeatures" to (c.contractFeatures ?: emptyList()),
        )
    c.launch?.let { constants["launch"] = mapOf("processStartedAt" to it.processStartedAt, "isPrewarmed" to it.isPrewarmed) }
    return constants
  }

  override fun getMemory(request: ReadableMap, promise: Promise): Unit = seam.getMemory(decode(request), SeamGlue.promise(promise) { encode(it) })

  override fun getBundleSize(request: ReadableMap, promise: Promise): Unit = seam.getBundleSize(decode(request), SeamGlue.promise(promise) { encode(it) })

  override fun getInfo(request: ReadableMap, promise: Promise): Unit = seam.getInfo(decode(request), SeamGlue.promise(promise) { encode(it) })

  private fun decode(request: ReadableMap) = AstryxPlatformInfoSeamRequest(detail = request.booleanOrNull("detail"))

  private fun encode(r: AstryxPlatformInfoSeamPlatformMeasureResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putDouble("bytes", r.bytes)
        putString("measure", r.measure)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encode(r: AstryxPlatformInfoSeamResult): WritableMap {
    val components = WritableNativeArray()
    r.components.forEach { components.pushMap(Arguments.createMap().apply { putString("name", it.name); putDouble("revision", it.revision) }) }
    val features = WritableNativeArray()
    r.features.forEach { features.pushMap(Arguments.createMap().apply { putString("name", it.name); putBoolean("isSupported", it.isSupported); putString("note", it.note) }) }
    val checks = WritableNativeArray()
    r.compat.forEach { checks.pushMap(Arguments.createMap().apply { putString("name", it.name); putBoolean("isOk", it.isOk); putString("note", it.note) }) }
    return Arguments.createMap().apply {
      putString("status", r.status)
      putString("platform", r.platform)
      putString("namespace", r.namespaceField)
      putArray("components", components)
      putArray("features", features)
      putArray("compat", checks)
      putString("reason", r.reason)
      putString("message", r.message)
    }
  }

  internal companion object {
    const val NAME = "AstryxPlatformInfo"
    const val MODULE_VERSION = AstryxPlatformInfoWork.MODULE_VERSION
  }
}
