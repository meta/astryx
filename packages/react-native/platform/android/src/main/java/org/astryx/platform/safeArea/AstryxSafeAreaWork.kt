// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSafeArea's work behind its native seam (the generated AstryxSafeAreaModule
// interface), with no engine type: the window's safe area from SafeAreaSnapshot (the root insets for `systemBars |
// displayCutout`, the keyboard excluded, and the window's size, in dp). Live, not a launch-time snapshot; before
// anything was measured it answers without `initialWindowMetrics` and posts a read of the current activity to the UI
// thread for the next call.
package org.astryx.platform.safeArea

import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxSafeAreaSeamConstants
import org.astryx.platform.seam.AstryxSafeAreaSeamConstantsInitialWindowMetrics
import org.astryx.platform.seam.AstryxSafeAreaSeamModuleFrame
import org.astryx.platform.seam.AstryxSafeAreaSeamModuleInsets
import org.astryx.platform.seam.AstryxSafeAreaModule as SafeAreaSeam

/** AstryxSafeArea's work as its native seam: any engine reads it with typed values. */
internal class AstryxSafeAreaWork(private val host: AstryxModuleHost) : SafeAreaSeam {
  override fun constants(): AstryxSafeAreaSeamConstants {
    val metrics = SafeAreaSnapshot.metrics
    if (metrics == null) {
      val activity = host.currentActivity
      if (activity != null) AstryxMainThread.post { SafeAreaSnapshot.watch(activity) }
    }
    return AstryxSafeAreaSeamConstants(version = MODULE_VERSION, initialWindowMetrics = metrics?.let { decode(it) })
  }

  internal companion object {
    const val MODULE_VERSION = 1.0

    /** SafeAreaSnapshot's metrics map as the seam's record (insets top/right/bottom/left, frame x/y/width/height, dp). */
    fun decode(metrics: Map<String, Any>): AstryxSafeAreaSeamConstantsInitialWindowMetrics {
      val insets = metrics["insets"] as Map<*, *>
      val frame = metrics["frame"] as Map<*, *>
      fun Map<*, *>.d(key: String): Double = (this[key] as Number).toDouble()
      return AstryxSafeAreaSeamConstantsInitialWindowMetrics(
          insets = AstryxSafeAreaSeamModuleInsets(top = insets.d("top"), right = insets.d("right"), bottom = insets.d("bottom"), left = insets.d("left")),
          frame = AstryxSafeAreaSeamModuleFrame(x = frame.d("x"), y = frame.d("y"), width = frame.d("width"), height = frame.d("height")),
      )
    }
  }
}
