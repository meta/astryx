// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM tests of the thumbnail view's stand-in rules (ThumbnailStandIn.kt): a size change keeps the asset's picture, a
// reused view given a held asset draws that asset's latest picture, a view never keeps another asset's (or another
// fit's) picture, clearing empties the latest pictures, their cost stays bounded, and memory trims release them.
package org.astryx.platform.photos

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class ThumbnailStandInTest {
  /** A decoded picture: its asset and size; its cost, the decoded bytes. */
  private data class Picture(val assetId: String, val side: Int) {
    val bytes: Long get() = side.toLong() * side * 4
  }

  private fun pictures(maxCost: Long = 1L shl 30) = LatestPictures<Picture>(maxCost) { it.bytes }

  /**
   * What a view shows while the picture at its new size decodes, as AstryxPhotoThumbnailView.reload decides it: the
   * picture it shows when kept, else the asset's latest if held, else nothing.
   */
  private fun standIn(shown: Picture?, shownFill: Boolean, assetId: String, fill: Boolean, latest: LatestPictures<Picture>): Picture? =
      if (ThumbnailStandIn.keepsShown(shown?.assetId, shownFill, assetId, fill)) shown else latest.get(assetId, fill)

  @Test
  fun aSizeChangeKeepsTheAssetsPicture() {
    val latest = pictures()
    val drawn = Picture("content://media/external/images/media/1", 360)
    latest.put(drawn.assetId, true, drawn)
    // The cell shrinks (a column change): the same asset and fit, so the picture it shows stays until the new size draws.
    assertTrue(ThumbnailStandIn.keepsShown(drawn.assetId, true, drawn.assetId, true))
    assertSame(drawn, standIn(drawn, true, drawn.assetId, true, latest))
    // Kept even when the latest cache let it go.
    latest.clear()
    assertSame(drawn, standIn(drawn, true, drawn.assetId, true, latest))
  }

  @Test
  fun aReusedViewGivenAHeldAssetDrawsItsLatestPictureAtAnySize() {
    val latest = pictures()
    val a = Picture("content://media/external/images/media/1", 240)
    val b = Picture("content://media/external/images/media/2", 480)
    latest.put(a.assetId, true, a)
    latest.put(b.assetId, true, b)
    // The view shows A; the grid moves and gives it B: B's latest picture (decoded at another size) shows at once.
    assertSame(b, standIn(a, true, b.assetId, true, latest))
    // A newer decode of B replaces the older one.
    val newer = Picture(b.assetId, 160)
    latest.put(b.assetId, true, newer)
    assertSame(newer, latest.get(b.assetId, true))
    assertEquals(2, latest.count())
  }

  @Test
  fun aViewNeverShowsAnotherAssetsPicture() {
    val latest = pictures()
    val a = Picture("content://media/external/images/media/1", 240)
    latest.put(a.assetId, true, a)
    // Given C, which nothing has decoded: nothing (the cell's own fill), never A's picture.
    assertFalse(ThumbnailStandIn.keepsShown(a.assetId, true, "content://media/external/images/media/3", true))
    assertNull(standIn(a, true, "content://media/external/images/media/3", true, latest))
    // Nor another fit's picture of the same asset: a cropped cover picture never stands in for a contained one.
    assertFalse(ThumbnailStandIn.keepsShown(a.assetId, true, a.assetId, false))
    assertNull(standIn(a, true, a.assetId, false, latest))
    // A view that shows nothing keeps nothing.
    assertFalse(ThumbnailStandIn.keepsShown(null, true, a.assetId, true))
    assertSame(a, standIn(null, true, a.assetId, true, latest))
  }

  @Test
  fun clearingEmptiesTheLatestPictures() {
    val latest = pictures()
    latest.put("a", true, Picture("a", 100))
    latest.put("a", false, Picture("a", 100))
    latest.put("b", true, Picture("b", 100))
    assertEquals(3, latest.count())
    latest.clear()
    assertEquals(0, latest.count())
    assertEquals(0L, latest.cost())
    assertNull(latest.get("a", true))
    assertNull(latest.get("b", true))
  }

  @Test
  fun theLatestPicturesStayWithinTheirCostLeastRecentlyUsedFirstOut() {
    val side = 100 // 40,000 bytes each
    val latest = pictures(maxCost = 3L * side * side * 4)
    for (id in listOf("a", "b", "c")) latest.put(id, true, Picture(id, side))
    // Reading a keeps it: b is now the least recently used.
    latest.get("a", true)
    latest.put("d", true, Picture("d", side))
    assertNull(latest.get("b", true))
    assertEquals(listOf(true, true, true), listOf("a", "c", "d").map { latest.get(it, true) != null })
    assertEquals(3L * side * side * 4, latest.cost())
    // A picture larger than the whole budget is not kept, and evicts nothing.
    latest.put("huge", true, Picture("huge", 1000))
    assertNull(latest.get("huge", true))
    assertEquals(3, latest.count())
    assertEquals(3L * side * side * 4, latest.cost())
  }

  @Test
  fun memoryTrimsReleaseTheStandInsThenEverything() {
    assertEquals(ThumbnailStandIn.Trim.NONE, ThumbnailStandIn.trimFor(5)) // TRIM_MEMORY_RUNNING_MODERATE
    assertEquals(ThumbnailStandIn.Trim.STAND_INS, ThumbnailStandIn.trimFor(10)) // TRIM_MEMORY_RUNNING_LOW
    assertEquals(ThumbnailStandIn.Trim.ALL, ThumbnailStandIn.trimFor(15)) // TRIM_MEMORY_RUNNING_CRITICAL
    assertEquals(ThumbnailStandIn.Trim.STAND_INS, ThumbnailStandIn.trimFor(20)) // TRIM_MEMORY_UI_HIDDEN
    assertEquals(ThumbnailStandIn.Trim.ALL, ThumbnailStandIn.trimFor(40)) // TRIM_MEMORY_BACKGROUND
    assertEquals(ThumbnailStandIn.Trim.ALL, ThumbnailStandIn.trimFor(80)) // TRIM_MEMORY_COMPLETE
  }

  @Test
  fun aPictureAViewLetsGoOfStaysFindableUntilTheFrameEnds() {
    val live = LivePictures<Picture>()
    val x = Picture("content://media/external/images/media/7", 240)
    // The first drop of a frame asks for the end-of-frame release; later ones in the same frame do not.
    assertTrue(live.drop(x.assetId, true, x))
    assertFalse(live.drop("content://media/external/images/media/8", true, Picture("content://media/external/images/media/8", 240)))
    assertEquals(2, live.heldCount())
    assertSame(x, live.get(x.assetId, true))
    // Never another fit's or another asset's.
    assertNull(live.get(x.assetId, false))
    assertNull(live.get("content://media/external/images/media/9", true))
    live.endTurn()
    assertEquals(0, live.heldCount())
    // Still found while something else holds it (here, this test).
    assertSame(x, live.get(x.assetId, true))
    assertTrue(live.drop(x.assetId, true, x))
    live.clear()
    assertNull(live.get(x.assetId, true))
    assertEquals(0, live.heldCount())
  }

  @Test
  fun rememberedPicturesAreFoundByAssetAndFit() {
    val live = LivePictures<Picture>()
    val cover = Picture("a", 100)
    val contained = Picture("a", 90)
    live.remember("a", true, cover)
    live.remember("a", false, contained)
    assertSame(cover, live.get("a", true))
    assertSame(contained, live.get("a", false))
    val newer = Picture("a", 50)
    live.remember("a", true, newer)
    assertSame(newer, live.get("a", true))
  }
}
