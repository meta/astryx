// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of MediaTracks: the caption and audio rows of a player's tracks (ids, labels, languages, selection,
// unsupported tracks left out) and which ids name a track. Selection on a real player is emulator evidence.
package org.astryx.platform.media

import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MimeTypes
import androidx.media3.common.TrackGroup
import androidx.media3.common.Tracks
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MediaTracksTest {
  private fun group(mime: String, vararg formats: Format, selected: Int = -1, unsupported: Int = -1): Tracks.Group {
    val built = formats.map { it.buildUpon().setSampleMimeType(mime).build() }.toTypedArray()
    val support = IntArray(built.size) { if (it == unsupported) C.FORMAT_UNSUPPORTED_TYPE else C.FORMAT_HANDLED }
    val chosen = BooleanArray(built.size) { it == selected }
    return Tracks.Group(TrackGroup(*built), false, support, chosen)
  }

  private val tracks =
      Tracks(
          listOf(
              group(MimeTypes.VIDEO_H264, Format.Builder().build(), selected = 0),
              group(MimeTypes.AUDIO_AAC, Format.Builder().setLanguage("en").setLabel("English").build(), selected = 0),
              group(MimeTypes.AUDIO_AAC, Format.Builder().setLanguage("es").build()),
              // One language per group (a group that mixes languages logs through android.util.Log, a stub on the JVM).
              group(MimeTypes.TEXT_VTT, Format.Builder().setLanguage("fr").setLabel("Français").build(), Format.Builder().setLanguage("fr").setLabel("Français (SDH)").build(), unsupported = 1),
          ))

  @Test
  fun rowsListSupportedTracksOfTheKindWithGroupTrackIds() {
    assertEquals(
        listOf(MediaTracks.Row("1:0", "English", "en", true), MediaTracks.Row("2:0", java.util.Locale.forLanguageTag("es").displayName, "es", false)),
        MediaTracks.rows(tracks, C.TRACK_TYPE_AUDIO))
    assertEquals(listOf(MediaTracks.Row("3:0", "Français", "fr", false)), MediaTracks.rows(tracks, C.TRACK_TYPE_TEXT))
  }

  @Test
  fun anIdNamesOnlyASupportedTrackOfTheKind() {
    assertEquals(0, MediaTracks.find(tracks, C.TRACK_TYPE_TEXT, "3:0")?.second)
    assertNull(MediaTracks.find(tracks, C.TRACK_TYPE_TEXT, "3:1")) // unsupported
    assertNull(MediaTracks.find(tracks, C.TRACK_TYPE_TEXT, "1:0")) // an audio group
    assertNull(MediaTracks.find(tracks, C.TRACK_TYPE_TEXT, "03:0")) // not canonical
    assertNull(MediaTracks.find(tracks, C.TRACK_TYPE_TEXT, "9:0"))
    assertNull(MediaTracks.find(tracks, C.TRACK_TYPE_TEXT, "x"))
    assertNull(MediaTracks.typeOf("video"))
  }
}
