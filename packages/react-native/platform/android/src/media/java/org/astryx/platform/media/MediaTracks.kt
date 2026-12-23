// Copyright (c) Meta Platforms, Inc. and affiliates.

// A player's caption and audio-language tracks (AstryxAudio feature `tracks`) and its adaptive bitrate cap (feature
// `max-bitrate`), over Media3's Tracks and TrackSelectionParameters. A track's id is "<group>:<track>" in the player's
// current tracks; '' turns captions off. Until the app selects, captions follow the system's captioning settings
// (open sets the preferred caption language and role from CaptioningManager). Rows and ids are JVM-tested.
package org.astryx.platform.media

import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import java.util.Locale

internal object MediaTracks {
  data class Row(val id: String, val label: String, val language: String, val selected: Boolean)

  fun typeOf(kind: String): Int? =
      when (kind) {
        "text" -> C.TRACK_TYPE_TEXT
        "audio" -> C.TRACK_TYPE_AUDIO
        else -> null
      }

  /** The playable tracks of `type`, in the player's order. */
  fun rows(tracks: Tracks, type: Int): List<Row> {
    val rows = mutableListOf<Row>()
    tracks.groups.forEachIndexed { g, group ->
      if (group.type != type) return@forEachIndexed
      for (t in 0 until group.length) {
        if (!group.isTrackSupported(t)) continue
        val format = group.getTrackFormat(t)
        val language = format.language?.takeIf { it != C.LANGUAGE_UNDETERMINED } ?: ""
        val label = format.label ?: language.takeIf { it.isNotEmpty() }?.let { Locale.forLanguageTag(it).displayName } ?: "${rows.size + 1}"
        rows += Row("$g:$t", label, language, group.isTrackSelected(t))
      }
    }
    return rows
  }

  /** The group and track an id names when it is a supported track of `type`, else null. */
  fun find(tracks: Tracks, type: Int, id: String): Pair<Tracks.Group, Int>? {
    val parts = id.split(':')
    if (parts.size != 2) return null
    val g = parts[0].toIntOrNull() ?: return null
    val t = parts[1].toIntOrNull() ?: return null
    if ("$g:$t" != id) return null
    val group = tracks.groups.getOrNull(g) ?: return null
    if (group.type != type || t !in 0 until group.length || !group.isTrackSupported(t)) return null
    return group to t
  }

  /** Selects track `id` of `kind`; '' turns captions off. False for an unknown kind or id (or audio off). */
  fun select(player: Player, kind: String, id: String): Boolean {
    val type = typeOf(kind) ?: return false
    val params = player.trackSelectionParameters.buildUpon()
    if (id.isEmpty()) {
      if (type != C.TRACK_TYPE_TEXT) return false
      player.trackSelectionParameters = params.clearOverridesOfType(type).setTrackTypeDisabled(type, true).build()
      return true
    }
    val (group, t) = find(player.currentTracks, type, id) ?: return false
    player.trackSelectionParameters = params.setTrackTypeDisabled(type, false).setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, t)).build()
    return true
  }

  /** Caps adaptive video at `bitrate` bits per second; 0 (or less) removes the cap. */
  fun setMaxBitrate(player: Player, bitrate: Double) {
    val cap = if (bitrate > 0) bitrate.coerceAtMost(Int.MAX_VALUE.toDouble()).toInt() else Int.MAX_VALUE
    player.trackSelectionParameters = player.trackSelectionParameters.buildUpon().setMaxVideoBitrate(cap).build()
  }
}
