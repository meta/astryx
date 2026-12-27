// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of AudioModes: the rules AstryxAudio's `audio-mode` feature applies on Android (who handles focus,
// which focus the module asks for, the attributes, the output a set of devices plays through). Focus changes, ducking and
// routing themselves are emulator/device evidence.
package org.astryx.platform.media

import android.media.AudioDeviceInfo
import android.media.AudioManager
import androidx.media3.common.C
import org.astryx.platform.seam.AstryxAudioSeamModeRequest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AudioModeTest {
  private fun mode(interruption: String, earpiece: Boolean = false) = AstryxAudioSeamModeRequest(interruption, playsInSilentMode = true, allowsRecording = false, routesThroughEarpiece = earpiece)

  @Test
  fun onlyTheThreeInterruptionModesAreValid() {
    assertTrue(AudioModes.isValid(mode("doNotMix")))
    assertTrue(AudioModes.isValid(mode("duckOthers")))
    assertTrue(AudioModes.isValid(mode("mixWithOthers")))
    assertFalse(AudioModes.isValid(mode("duck")))
    assertFalse(AudioModes.isValid(mode("")))
  }

  @Test
  fun exoPlayerKeepsFocusForDoNotMixAndNoModeTheModuleDucksAndMixingAsksNone() {
    assertTrue(AudioModes.playerHandlesFocus(null))
    assertTrue(AudioModes.playerHandlesFocus(mode("doNotMix")))
    assertFalse(AudioModes.playerHandlesFocus(mode("duckOthers")))
    assertFalse(AudioModes.playerHandlesFocus(mode("mixWithOthers")))
    assertNull(AudioModes.ownFocusGain(null))
    assertNull(AudioModes.ownFocusGain(mode("doNotMix")))
    assertEquals(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK, AudioModes.ownFocusGain(mode("duckOthers")))
    assertNull(AudioModes.ownFocusGain(mode("mixWithOthers")))
  }

  @Test
  fun theEarpieceUsesVoiceCommunicationAttributesElseMedia() {
    assertEquals(C.USAGE_MEDIA, AudioModes.attributes(null).usage)
    assertEquals(C.USAGE_MEDIA, AudioModes.attributes(mode("duckOthers")).usage)
    val earpiece = AudioModes.attributes(mode("doNotMix", earpiece = true))
    assertEquals(C.USAGE_VOICE_COMMUNICATION, earpiece.usage)
    assertEquals(C.AUDIO_CONTENT_TYPE_SPEECH, earpiece.contentType)
  }

  @Test
  fun anExternalOutputWinsElseTheEarpieceWhenAskedElseTheSpeaker() {
    val speaker = AudioDeviceInfo.TYPE_BUILTIN_SPEAKER to "Phone"
    val earpiece = AudioDeviceInfo.TYPE_BUILTIN_EARPIECE to "Phone"
    assertEquals("speaker" to "Phone", AudioModes.preferredOutput(listOf(earpiece, speaker), earpiece = false))
    assertEquals("earpiece" to "Phone", AudioModes.preferredOutput(listOf(speaker, earpiece), earpiece = true))
    assertEquals("headphones" to "Wired", AudioModes.preferredOutput(listOf(speaker, AudioDeviceInfo.TYPE_WIRED_HEADPHONES to "Wired"), earpiece = true))
    assertEquals("bluetooth" to "Buds", AudioModes.preferredOutput(listOf(speaker, AudioDeviceInfo.TYPE_WIRED_HEADSET to "Wired", AudioDeviceInfo.TYPE_BLUETOOTH_A2DP to "Buds"), earpiece = false))
    assertEquals("speaker" to "", AudioModes.preferredOutput(emptyList(), earpiece = false))
    assertEquals("usb", AudioModes.outputKind(AudioDeviceInfo.TYPE_USB_HEADSET))
    assertEquals("hdmi", AudioModes.outputKind(AudioDeviceInfo.TYPE_HDMI))
    assertEquals("car", AudioModes.outputKind(AudioDeviceInfo.TYPE_BUS))
    assertEquals("other", AudioModes.outputKind(AudioDeviceInfo.TYPE_TELEPHONY))
  }
}
