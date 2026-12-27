// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSafeArea (Android): the window's safe area (`initialWindowMetrics`: the root insets for `systemBars |
// displayCutout`, the keyboard excluded, and the window's size, in dp), so a SafeAreaProvider's first render already has
// real numbers. The iOS twin is ios/safeArea/AstryxSafeArea.mm.
// The answer is live, not a launch-time snapshot: SafeAreaSnapshot is kept current on the UI thread (the resumed
// activity's layouts, every provider's measurement), and getConstants returns it without blocking. Before anything was
// measured it answers without `initialWindowMetrics` (the provider then waits for its first measurement) and posts a read
// to the UI thread for the next call. Nothing runs at module creation.
package org.astryx.platform.safeArea

import com.facebook.react.bridge.ReactApplicationContext
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxSafeAreaSpec
import org.astryx.platform.seam.AstryxSafeAreaSeamConstantsInitialWindowMetrics
import org.astryx.platform.seam.AstryxSafeAreaModule as SafeAreaSeam

/**
 * Public: the React Native module `AstryxSafeArea`, created by name through the package; its contract is the JavaScript
 * spec. The work is `seam` (AstryxSafeAreaWork, the generated `AstryxSafeAreaModule` interface); the constants below
 * encode its record.
 */
public class AstryxSafeAreaModule(reactContext: ReactApplicationContext) : NativeAstryxSafeAreaSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxSafeAreaWork): the window's safe area from SafeAreaSnapshot. */
  internal val seam: SafeAreaSeam = AstryxSafeAreaWork(AstryxReactModuleHost(reactContext))

  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    val metrics = constants.initialWindowMetrics ?: return mapOf("version" to constants.version)
    return mapOf("version" to constants.version, "initialWindowMetrics" to encode(metrics))
  }

  internal companion object {
    const val NAME = "AstryxSafeArea"

    /** The record as the constants' `initialWindowMetrics` map, keys in the same order as SafeAreaSnapshot writes them. */
    internal fun encode(metrics: AstryxSafeAreaSeamConstantsInitialWindowMetrics): Map<String, Any> =
        mapOf(
            "insets" to mapOf("top" to metrics.insets.top, "right" to metrics.insets.right, "bottom" to metrics.insets.bottom, "left" to metrics.insets.left),
            "frame" to mapOf("x" to metrics.frame.x, "y" to metrics.frame.y, "width" to metrics.frame.width, "height" to metrics.frame.height),
        )
  }
}
