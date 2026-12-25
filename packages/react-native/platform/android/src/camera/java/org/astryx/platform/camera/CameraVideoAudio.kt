// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Whether the camera view's video records sound: the app's opt-in, the `<application>`
// meta-data org.astryx.platform.camera.videoAudio (`on`), which the config plugin writes with RECORD_AUDIO for the
// camera capability's `camera.videoAudio`, and the take's own mute choice. Without the opt-in every take is silent: no
// audio source, no prompt, never `microphone-required` — whatever else in the merged manifest declares RECORD_AUDIO.
// Plain functions; CameraVideoAudioTest runs them on the JVM.
package org.astryx.platform.camera

import android.content.Context
import org.astryx.platform.AstryxPlatformInitializer

internal object CameraVideoAudio {
  /** The `<application>` meta-data the plugin writes for `camera.videoAudio`. */
  const val META = "org.astryx.platform.camera.videoAudio"

  /** Whether a meta-data value opts in: `on` (what the plugin writes), or `true` (a boolean resource or value). */
  fun optedIn(value: String?): Boolean = value?.trim()?.lowercase() in setOf("on", "true")

  /** The app's opt-in, read once per view from its manifest. */
  fun optedIn(context: Context): Boolean = optedIn(AstryxPlatformInitializer.appMetaData(context, META))

  /** A take records sound only with the opt-in and when it is not muted. */
  fun withAudio(optedIn: Boolean, muted: Boolean): Boolean = optedIn && !muted

  /**
   * Whether a take must fail `microphone-required`: it wants sound (opted in and not muted) and the microphone cannot be
   * recorded here. Never without the opt-in.
   */
  fun microphoneRequired(optedIn: Boolean, muted: Boolean, microphoneUsable: Boolean): Boolean =
      withAudio(optedIn, muted) && !microphoneUsable
}
