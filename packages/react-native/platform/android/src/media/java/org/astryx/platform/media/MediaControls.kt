// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The volume, mute and loop a player carries (AstryxAudio version 3) as they are read
// from JavaScript and applied to a Media3 player: ExoPlayer has one volume and no mute of its own, so mute is kept
// beside the asked volume and the player hears 0 while muted (unmuting restores the volume, as AVPlayer's `muted`
// does on iOS); looping is `REPEAT_MODE_ONE`, so the player wraps to the start itself and never reaches `STATE_ENDED`.
// Pure logic, JVM-tested (src/media/test); the iOS twin is AstryxMediaControls.h.
package org.astryx.platform.media

import androidx.media3.common.Player

internal object MediaControls {
  /** A requested volume held inside 0–1; a value that is not a number reads 1 (full volume, the default). */
  fun clampVolume(volume: Double): Double = if (volume.isNaN()) 1.0 else volume.coerceIn(0.0, 1.0)

  /** What the player hears: 0 while muted, else the kept volume. */
  fun effectiveVolume(volume: Double, isMuted: Boolean): Float = if (isMuted) 0f else clampVolume(volume).toFloat()

  /** The player's repeat mode for `isLooping`: the one item again and again, or off. */
  fun repeatMode(isLooping: Boolean): Int = if (isLooping) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
}
