// Copyright (c) Meta Platforms, Inc. and affiliates.

// The file picker's media details (MediaDetails.kt): the EXIF and video date forms it reads.
package org.astryx.platform

import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MediaDetailsTest {
  @Test
  fun aVideoDateIsReadAsUtc() {
    assertEquals(1793714709000.0, MediaDetails.videoDate("20261103T140509.000Z")!!, 0.0)
    assertEquals(1793714709000.0, MediaDetails.videoDate("20261103T140509")!!, 0.0)
  }

  @Test
  fun anExifDateIsReadInTheDeviceZone() {
    val saved = TimeZone.getDefault()
    try {
      TimeZone.setDefault(TimeZone.getTimeZone("UTC"))
      assertEquals(1793714709000.0, MediaDetails.exifDate("2026:11:03 14:05:09")!!, 0.0)
    } finally {
      TimeZone.setDefault(saved)
    }
  }

  @Test
  fun missingOrMalformedDatesAreNull() {
    assertNull(MediaDetails.exifDate(null))
    assertNull(MediaDetails.exifDate(""))
    assertNull(MediaDetails.exifDate("0000:00:00 00:00:00"))
    assertNull(MediaDetails.videoDate("19040101T000000.000Z"))
    assertNull(MediaDetails.videoDate("not a date"))
  }
}
