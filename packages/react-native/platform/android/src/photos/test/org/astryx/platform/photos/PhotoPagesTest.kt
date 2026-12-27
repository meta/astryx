// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM tests of the photos capability's pure rules (PhotoPages.kt): the cursor, the access each API level's grants mean,
// the permissions a request asks for, an export's bounded size and name.
package org.astryx.platform.photos

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PhotoPagesTest {
  @Test
  fun cursorsRoundTripAndForeignOnesAreRefused() {
    assertEquals(PhotoPages.Parsed.Newest, PhotoPages.parse(""))
    val dated = PhotoPages.Anchor(taken = 1_700_000_000_000, added = 1_700_000_000, id = 42)
    assertEquals(PhotoPages.Parsed.After(dated), PhotoPages.parse(PhotoPages.cursorOf(dated)))
    val undated = PhotoPages.Anchor(taken = null, added = 5, id = 7)
    assertEquals("k:n:5:7", PhotoPages.cursorOf(undated))
    assertEquals(PhotoPages.Parsed.After(undated), PhotoPages.parse("k:n:5:7"))
    for (bad in listOf("o:60", "k:1:2", "k:x:2:3", "k:1:2:3:4", "60")) assertEquals(bad, PhotoPages.Parsed.Invalid, PhotoPages.parse(bad))
    // One row more than the page means there is a next page; the page size is never a ceiling on the library.
    assertEquals("k:n:5:7", PhotoPages.nextCursor(undated, 60, 61))
    assertEquals("", PhotoPages.nextCursor(undated, 60, 60))
  }

  @Test
  fun theKeysetSelectsStrictlyAfterTheAnchorInTheListsOrder() {
    // The rows of a small library in ORDER: dated newest first, then the undated ones by date added, ties by _ID.
    data class Row(val taken: Long?, val added: Long, val id: Long)
    val rows = listOf(Row(300, 30, 3), Row(200, 20, 9), Row(200, 20, 2), Row(100, 50, 5), Row(null, 60, 8), Row(null, 60, 4), Row(null, 10, 6))
    fun matches(row: Row, anchor: PhotoPages.Anchor): Boolean =
        if (anchor.taken != null) row.taken == null || row.taken < anchor.taken || (row.taken == anchor.taken && (row.added < anchor.added || (row.added == anchor.added && row.id < anchor.id)))
        else row.taken == null && (row.added < anchor.added || (row.added == anchor.added && row.id < anchor.id))
    // Mirrors PhotoPages.after's SQL: from every row as the anchor, the rest of the list follows exactly.
    for ((index, row) in rows.withIndex()) {
      val anchor = PhotoPages.Anchor(row.taken, row.added, row.id)
      assertEquals(rows.drop(index + 1), rows.filter { matches(it, anchor) })
      assertEquals(if (row.taken != null) 5 else 3, PhotoPages.after(anchor).second.size)
    }
  }

  @Test
  fun readPermissionsPerApiLevel() {
    assertEquals(listOf(PhotoPages.READ_EXTERNAL_STORAGE), PhotoPages.readPermissions(32))
    assertEquals(listOf(PhotoPages.READ_MEDIA_IMAGES, PhotoPages.READ_MEDIA_VIDEO), PhotoPages.readPermissions(33))
    assertEquals(listOf(PhotoPages.READ_MEDIA_IMAGES, PhotoPages.READ_MEDIA_VIDEO, PhotoPages.READ_MEDIA_VISUAL_USER_SELECTED), PhotoPages.readPermissions(34))
  }

  @Test
  fun accessFromGrants() {
    assertEquals(PhotoPages.Access("undetermined", true), PhotoPages.access(34, emptySet(), rationale = false, askedBefore = false))
    assertEquals(PhotoPages.Access("full", false), PhotoPages.access(34, setOf(PhotoPages.READ_MEDIA_IMAGES, PhotoPages.READ_MEDIA_VIDEO), rationale = false, askedBefore = true))
    assertEquals(PhotoPages.Access("limited", false), PhotoPages.access(34, setOf(PhotoPages.READ_MEDIA_VISUAL_USER_SELECTED), rationale = false, askedBefore = true))
    // Android 13 has no partial grant: the selected-photos permission means nothing there.
    assertEquals(PhotoPages.Access("denied", false), PhotoPages.access(33, setOf(PhotoPages.READ_MEDIA_VISUAL_USER_SELECTED), rationale = false, askedBefore = true))
    assertEquals(PhotoPages.Access("denied", true), PhotoPages.access(33, emptySet(), rationale = true, askedBefore = true))
    assertEquals(PhotoPages.Access("full", false), PhotoPages.access(29, setOf(PhotoPages.READ_EXTERNAL_STORAGE), rationale = false, askedBefore = true))
    assertEquals(PhotoPages.Access("denied", false), PhotoPages.access(29, setOf(PhotoPages.READ_MEDIA_IMAGES), rationale = false, askedBefore = true))
  }

  @Test
  fun boundedSizeKeepsAspectAndNeverUpscales() {
    assertEquals(Pair(100, 67), PhotoPages.boundedSize(300, 200, 100))
    assertEquals(Pair(67, 100), PhotoPages.boundedSize(200, 300, 100))
    assertEquals(Pair(300, 200), PhotoPages.boundedSize(300, 200, 0))
    assertEquals(Pair(300, 200), PhotoPages.boundedSize(300, 200, 4000))
    assertEquals(Pair(1, 1000), PhotoPages.boundedSize(10, 100000, 1000))
  }

  @Test
  fun exportNamesAreStablePerAssetChangeAndOptions() {
    val a = PhotoPages.exportName("content://media/external/images/media/7", 1000, "jpeg", 0, 0.85, "jpg")
    assertTrue(Regex("^photo-[0-9a-f]{64}\\.jpg$").matches(a))
    assertEquals(a, PhotoPages.exportName("content://media/external/images/media/7", 1000, "jpeg", 0, 0.85, "jpg"))
    assertNotEquals(a, PhotoPages.exportName("content://media/external/images/media/7", 1001, "jpeg", 0, 0.85, "jpg"))
    assertNotEquals(a, PhotoPages.exportName("content://media/external/images/media/7", 1000, "jpeg", 512, 0.85, "jpg"))
    assertEquals("mov", PhotoPages.extensionFor("video/quicktime", video = true))
    assertEquals("heic", PhotoPages.extensionFor("IMAGE/HEIC", video = false))
    assertEquals(0.5, PhotoPages.fraction(50, 100), 1e-9)
    assertEquals(0.0, PhotoPages.fraction(50, -1), 1e-9)
  }

  @Test
  fun bucketsKeepTheOrderOfTheirNewestRowAndCountEveryRow() {
    val rows = sequenceOf<Pair<Long?, String?>>(Pair(7L, "Camera"), Pair(3L, "Screenshots"), Pair(7L, "Camera"), Pair(null, null), Pair(3L, null), Pair(9L, null))
    assertEquals(
        listOf(PhotoPages.Bucket(7L, "Camera", 2), PhotoPages.Bucket(3L, "Screenshots", 2), PhotoPages.Bucket(9L, "", 1)),
        PhotoPages.buckets(rows),
    )
    assertEquals(emptyList<PhotoPages.Bucket>(), PhotoPages.buckets(emptySequence()))
  }
}
