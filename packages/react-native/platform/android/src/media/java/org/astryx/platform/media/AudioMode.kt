// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The audio mode's rules (AstryxAudio feature `audio-mode`; spec
// src/specs/media/NativeAstryxAudio.ts), kept apart from the module so they run as plain JVM tests
// (test/…/AudioModeTest.kt):
//
// - `doNotMix` (and no mode at all): ExoPlayer's own audio focus (AUDIOFOCUS_GAIN for media), today's behaviour.
// - `duckOthers`: ExoPlayer leaves focus alone and the module asks for AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK while one of
//   its players wants to play, so other apps play on, quieter.
// - `mixWithOthers`: no focus request at all.
// - `routesThroughEarpiece`: voice-communication attributes (speech), which the system routes like a call — the
//   earpiece on a phone with nothing plugged in; where it goes is the device's audio policy.
// - `playsInSilentMode` and `allowsRecording` are iOS session settings with nothing to set on Android.
package org.astryx.platform.media

import android.media.AudioDeviceInfo
import android.media.AudioManager
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import org.astryx.platform.seam.AstryxAudioSeamModeRequest

internal object AudioModes {
  private val INTERRUPTION_MODES = setOf("doNotMix", "duckOthers", "mixWithOthers")

  fun isValid(mode: AstryxAudioSeamModeRequest): Boolean = mode.interruptionMode in INTERRUPTION_MODES

  /** Whether ExoPlayer handles audio focus itself (only `doNotMix`, and no mode). */
  fun playerHandlesFocus(mode: AstryxAudioSeamModeRequest?): Boolean = mode == null || mode.interruptionMode == "doNotMix"

  /** The focus the module asks for itself while a player plays, or null for none (`doNotMix` is ExoPlayer's, `mixWithOthers` asks none). */
  fun ownFocusGain(mode: AstryxAudioSeamModeRequest?): Int? = if (mode?.interruptionMode == "duckOthers") AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK else null

  fun attributes(mode: AstryxAudioSeamModeRequest?): AudioAttributes =
      if (mode?.routesThroughEarpiece == true) {
        AudioAttributes.Builder().setUsage(C.USAGE_VOICE_COMMUNICATION).setContentType(C.AUDIO_CONTENT_TYPE_SPEECH).build()
      } else {
        AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_UNKNOWN).build()
      }

  /** AudioOutput.kind of an output device type (AudioDeviceInfo.TYPE_*). */
  fun outputKind(type: Int): String =
      when (type) {
        AudioDeviceInfo.TYPE_BUILTIN_SPEAKER, AudioDeviceInfo.TYPE_BUILTIN_SPEAKER_SAFE -> "speaker"
        AudioDeviceInfo.TYPE_BUILTIN_EARPIECE -> "earpiece"
        AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_LINE_ANALOG, AudioDeviceInfo.TYPE_LINE_DIGITAL, AudioDeviceInfo.TYPE_AUX_LINE -> "headphones"
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, AudioDeviceInfo.TYPE_BLUETOOTH_SCO, TYPE_BLE_HEADSET, TYPE_BLE_SPEAKER, TYPE_BLE_BROADCAST, AudioDeviceInfo.TYPE_HEARING_AID -> "bluetooth"
        AudioDeviceInfo.TYPE_USB_DEVICE, AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_USB_ACCESSORY, AudioDeviceInfo.TYPE_DOCK -> "usb"
        AudioDeviceInfo.TYPE_HDMI, AudioDeviceInfo.TYPE_HDMI_ARC, TYPE_HDMI_EARC -> "hdmi"
        AudioDeviceInfo.TYPE_BUS -> "car"
        else -> "other"
      }

  private val PRIORITY = listOf("bluetooth", "headphones", "usb", "hdmi", "car")

  /**
   * The output media plays through, from the connected outputs (`type` to product name): an external device first (a
   * Bluetooth or wired headset, USB, HDMI, a car), else the earpiece when the mode routes there, else the speaker.
   */
  fun preferredOutput(outputs: List<Pair<Int, String>>, earpiece: Boolean): Pair<String, String> {
    val kinds = outputs.map { (type, name) -> outputKind(type) to name }
    for (kind in PRIORITY) kinds.firstOrNull { it.first == kind }?.let { return it }
    val wanted = if (earpiece) "earpiece" else "speaker"
    return kinds.firstOrNull { it.first == wanted } ?: (wanted to "")
  }

  // AudioDeviceInfo types newer than the compile-time constants some SDKs name (API 31–34); the values are the platform's.
  private const val TYPE_BLE_HEADSET = 26
  private const val TYPE_BLE_SPEAKER = 27
  private const val TYPE_HDMI_EARC = 29
  private const val TYPE_BLE_BROADCAST = 30
}
