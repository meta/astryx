// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of MediaControls: the volume, mute and loop rules AstryxAudio version 3 applies to a Media3 player.
// The player itself, the audio output and the wrap at the end are emulator evidence.
package org.astryx.platform.media

import androidx.media3.common.Player
import org.junit.Assert.assertEquals
import org.junit.Test

class MediaControlsTest {
  @Test
  fun theVolumeIsHeldInsideZeroToOneAndNotANumberReadsFull() {
    assertEquals(0.5, MediaControls.clampVolume(0.5), 0.0)
    assertEquals(0.0, MediaControls.clampVolume(0.0), 0.0)
    assertEquals(1.0, MediaControls.clampVolume(1.0), 0.0)
    assertEquals(1.0, MediaControls.clampVolume(7.0), 0.0)
    assertEquals(0.0, MediaControls.clampVolume(-3.0), 0.0)
    assertEquals(1.0, MediaControls.clampVolume(Double.NaN), 0.0)
    assertEquals(1.0, MediaControls.clampVolume(Double.POSITIVE_INFINITY), 0.0)
    assertEquals(0.0, MediaControls.clampVolume(Double.NEGATIVE_INFINITY), 0.0)
  }

  @Test
  fun mutedPlaysAtZeroAndKeepsTheVolumeForUnmuting() {
    assertEquals(0.4f, MediaControls.effectiveVolume(0.4, isMuted = false), 0f)
    assertEquals(0f, MediaControls.effectiveVolume(0.4, isMuted = true), 0f)
    // Unmuting applies the kept volume again (the entry keeps 0.4; only the player heard 0).
    assertEquals(0.4f, MediaControls.effectiveVolume(0.4, isMuted = false), 0f)
    // The player's volume is held inside 0–1 whatever was asked.
    assertEquals(1f, MediaControls.effectiveVolume(2.5, isMuted = false), 0f)
    assertEquals(0f, MediaControls.effectiveVolume(-1.0, isMuted = false), 0f)
  }

  @Test
  fun loopingIsTheOneItemRepeatedAndOffOtherwise() {
    assertEquals(Player.REPEAT_MODE_ONE, MediaControls.repeatMode(isLooping = true))
    assertEquals(Player.REPEAT_MODE_OFF, MediaControls.repeatMode(isLooping = false))
  }
}
