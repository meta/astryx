// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Plays the library's haptic moments with View.performHapticFeedback on the current
// activity's decor view. JS passes HapticFeedbackConstants names, preferred first (the library's androidHapticChain:
// e.g. SEGMENT_TICK on API 34+, else CLOCK_TICK); this plays the first the device's API level has and nothing when none
// does. performHapticFeedback honours the system touch-feedback setting (HAPTIC_FEEDBACK_ENABLED) because no
// FLAG_IGNORE_GLOBAL_SETTING is passed, and needs no VIBRATE permission. Each play is logged at debug level (tag
// AstryxHaptics) so an emulator run can verify the calls; an emulator has no motor.
package org.astryx.platform

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import org.astryx.platform.seam.AstryxHapticsModule as HapticsSeam

/**
 * Public: the React Native module `AstryxHaptics`, created by name through the package; its contract is the JavaScript
 * spec. The work is `seam` (AstryxHapticsWork, the generated `AstryxHapticsModule` interface); the methods below
 * forward to it.
 */
public class AstryxHapticsModule(reactContext: ReactApplicationContext) : NativeAstryxHapticsSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxHapticsWork): plays on the current activity's decor view. */
  internal val seam: HapticsSeam = AstryxHapticsWork(AstryxReactModuleHost(reactContext))

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxHaptics.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun isSupported(): Boolean = seam.isSupported()

  override fun play(kind: String, androidConstants: ReadableArray): Unit =
      seam.play(kind, (0 until androidConstants.size()).mapNotNull { androidConstants.getString(it) })

  override fun prepare(kind: String): Unit = seam.prepare(kind)

  internal companion object {
    const val MODULE_VERSION = AstryxHapticsWork.MODULE_VERSION
    const val NAME = "AstryxHaptics"
  }
}
