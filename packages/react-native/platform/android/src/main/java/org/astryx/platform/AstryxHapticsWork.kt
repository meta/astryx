// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxHaptics' work behind its native seam (the generated AstryxHapticsModule
// interface), with no engine type: plays the library's haptic moments with View.performHapticFeedback on the current
// activity's decor view
// (its AstryxModuleHost's). The caller passes HapticFeedbackConstants names, preferred first; this plays the first the
// device's API level has and nothing when none does. performHapticFeedback honours the system touch-feedback setting
// and needs no VIBRATE permission. Each play is logged at debug level (tag AstryxHaptics).
package org.astryx.platform

import android.os.Build
import android.util.Log
import android.view.HapticFeedbackConstants
import org.astryx.platform.seam.AstryxHapticsSeamConstants
import org.astryx.platform.seam.AstryxHapticsModule as HapticsSeam

/** AstryxHaptics' work as its native seam: any engine calls it with typed values. */
internal class AstryxHapticsWork(private val host: AstryxModuleHost) : HapticsSeam {
  override fun constants(): AstryxHapticsSeamConstants = AstryxHapticsSeamConstants(version = MODULE_VERSION.toDouble())

  override fun isSupported(): Boolean = true

  override fun play(kind: String, androidConstants: List<String>) {
    val constant = androidConstants.firstNotNullOfOrNull { constantFor(it) }
    if (constant == null) {
      Log.d(TAG, "play $kind: no constant on API ${Build.VERSION.SDK_INT} in $androidConstants")
      return
    }
    AstryxMainThread.post {
      val view = host.currentActivity?.window?.decorView ?: return@post
      val played = view.performHapticFeedback(constant)
      Log.d(TAG, "play $kind -> $constant (played=$played)")
    }
  }

  // performHapticFeedback has no warm-up; the call is a no-op kept for the shared contract.
  override fun prepare(kind: String): Unit = Unit

  internal companion object {
    const val MODULE_VERSION = 1
    private const val TAG = "AstryxHaptics"

    /** The constant for a name when this API level has it, else null. */
    fun constantFor(name: String): Int? {
      val sdk = Build.VERSION.SDK_INT
      return when (name) {
        "LONG_PRESS" -> HapticFeedbackConstants.LONG_PRESS
        "VIRTUAL_KEY" -> HapticFeedbackConstants.VIRTUAL_KEY
        "CLOCK_TICK" -> HapticFeedbackConstants.CLOCK_TICK
        "CONTEXT_CLICK" -> if (sdk >= Build.VERSION_CODES.M) HapticFeedbackConstants.CONTEXT_CLICK else null
        "CONFIRM" -> if (sdk >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM else null
        "REJECT" -> if (sdk >= Build.VERSION_CODES.R) HapticFeedbackConstants.REJECT else null
        "TOGGLE_ON" -> if (sdk >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) HapticFeedbackConstants.TOGGLE_ON else null
        "TOGGLE_OFF" -> if (sdk >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) HapticFeedbackConstants.TOGGLE_OFF else null
        "GESTURE_THRESHOLD_ACTIVATE" ->
            if (sdk >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) HapticFeedbackConstants.GESTURE_THRESHOLD_ACTIVATE else null
        "GESTURE_THRESHOLD_DEACTIVATE" ->
            if (sdk >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) HapticFeedbackConstants.GESTURE_THRESHOLD_DEACTIVATE else null
        "SEGMENT_TICK" -> if (sdk >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) HapticFeedbackConstants.SEGMENT_TICK else null
        else -> null
      }
    }
  }
}
