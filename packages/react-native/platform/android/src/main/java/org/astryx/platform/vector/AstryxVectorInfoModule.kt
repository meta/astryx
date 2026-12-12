// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The vector view's report on Android (src/specs/NativeAstryxVectorInfo.ts): a
// constant-only TurboModule whose `version` is its contract revision (1, revision epoch 1): a binary of this package
// reads every VectorScene wire version this package's JavaScript writes (SCENE_VERSION, the highest), which
// AstryxVectorInfo.version() in src/vector/vectorInfo.ts answers.
package org.astryx.platform.vector

import com.facebook.react.bridge.ReactApplicationContext
import org.astryx.platform.NativeAstryxVectorInfoSpec
import org.astryx.platform.seam.AstryxVectorInfoModule as VectorInfoSeam

/** Public: the React Native module `AstryxVectorInfo`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxVectorInfoModule(reactContext: ReactApplicationContext) : NativeAstryxVectorInfoSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxVectorInfoWork, the generated `AstryxVectorInfoModule` interface). */
  internal val seam: VectorInfoSeam = AstryxVectorInfoWork()

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  internal companion object {
    const val NAME = "AstryxVectorInfo"
    const val MODULE_VERSION = AstryxVectorInfoWork.MODULE_VERSION
    /** The highest VectorScene wire version AstryxVectorView reads. */
    const val SCENE_VERSION = AstryxVectorInfoWork.SCENE_VERSION
  }
}
