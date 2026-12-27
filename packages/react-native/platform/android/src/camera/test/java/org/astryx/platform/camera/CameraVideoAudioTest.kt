// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM tests of the camera view's video-sound rule (CameraVideoAudio.kt): the app's opt-in read from the `<application>`
// meta-data value, and a take's sound — without the opt-in every take is silent and never fails `microphone-required`;
// with it, sound is on unless the take is muted, and a take wanting sound needs the microphone. Recording itself needs a
// device.
package org.astryx.platform.camera

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CameraVideoAudioTest {
  @Test
  fun theOptInIsTheMetaDataThePluginWrites() {
    assertEquals("org.astryx.platform.camera.videoAudio", CameraVideoAudio.META)
    assertTrue(CameraVideoAudio.optedIn("on"))
    assertTrue(CameraVideoAudio.optedIn("true"))
    assertTrue(CameraVideoAudio.optedIn(" ON "))
    assertFalse("absent: off (the default)", CameraVideoAudio.optedIn(null))
    assertFalse(CameraVideoAudio.optedIn(""))
    assertFalse(CameraVideoAudio.optedIn("disabled"))
    assertFalse(CameraVideoAudio.optedIn("false"))
  }

  @Test
  fun withoutTheOptInEveryTakeIsSilentAndNeverNeedsTheMicrophone() {
    for (muted in listOf(false, true)) {
      for (usable in listOf(false, true)) {
        assertFalse(CameraVideoAudio.withAudio(optedIn = false, muted = muted))
        assertFalse(CameraVideoAudio.microphoneRequired(optedIn = false, muted = muted, microphoneUsable = usable))
      }
    }
  }

  @Test
  fun withTheOptInSoundIsOnUnlessMutedAndNeedsTheMicrophone() {
    assertTrue(CameraVideoAudio.withAudio(optedIn = true, muted = false))
    assertFalse(CameraVideoAudio.withAudio(optedIn = true, muted = true))
    assertFalse(CameraVideoAudio.microphoneRequired(optedIn = true, muted = false, microphoneUsable = true))
    assertTrue(CameraVideoAudio.microphoneRequired(optedIn = true, muted = false, microphoneUsable = false))
    assertFalse("isMuted records silent, no error", CameraVideoAudio.microphoneRequired(optedIn = true, muted = true, microphoneUsable = false))
  }
}
