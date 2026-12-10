// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of PdfPageCache: the one page cache every PDF view shares (Android health audit: each view used to
// size its own cache at an eighth of the heap). Keyed by (document, page, width); least recently used first; a page
// at a new width replaces the old; a view's drop forgets its document only; a page is never refused. Sizes here are
// plain integers (the Android Bitmap stub answers defaults on the JVM).
package org.astryx.platform.pdf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PdfPageCacheTest {
  private fun cache(maxSize: Int) = PdfPageCache<Int>(maxSize) { it }

  @Test
  fun aPageAtANewWidthReplacesItsOldBitmapAndLatestFindsIt() {
    val cache = cache(1000)
    cache.put(PdfPageKey(1, 0, 400), 40)
    assertEquals(40, cache.get(PdfPageKey(1, 0, 400)))
    assertEquals(PdfPageKey(1, 0, 400) to 40, cache.latest(1, 0))
    cache.put(PdfPageKey(1, 0, 800), 80)
    assertNull("the old width stayed", cache.get(PdfPageKey(1, 0, 400)))
    assertEquals(PdfPageKey(1, 0, 800) to 80, cache.latest(1, 0))
    assertEquals(1, cache.count())
    assertEquals(80, cache.size())
    assertNull(cache.latest(1, 1))
    assertNull(cache.latest(2, 0))
  }

  @Test
  fun theLeastRecentlyUsedPageGoesFirst() {
    val cache = cache(10)
    cache.put(PdfPageKey(1, 0, 100), 3)
    cache.put(PdfPageKey(1, 1, 100), 3)
    cache.put(PdfPageKey(1, 2, 100), 3)
    // Drawing page 0 again makes it recent; the fourth page then evicts page 1, the least recently used.
    assertNotNull(cache.latest(1, 0))
    cache.put(PdfPageKey(1, 3, 100), 3)
    assertEquals(9, cache.size())
    assertEquals(3, cache.count())
    assertNotNull(cache.latest(1, 0))
    assertNull(cache.latest(1, 1))
    assertNotNull(cache.latest(1, 2))
    assertNotNull(cache.latest(1, 3))
  }

  @Test
  fun twoViewsShareOneBoundAndADropForgetsOneDocumentOnly() {
    val cache = cache(100)
    for (page in 0 until 5) cache.put(PdfPageKey(1, page, 100), 10)
    for (page in 0 until 5) cache.put(PdfPageKey(2, page, 100), 10)
    assertEquals("the two documents share the one bound", 100, cache.size())
    // A sixth page of the second document evicts the first document's oldest page, not more.
    cache.put(PdfPageKey(2, 5, 100), 10)
    assertEquals(100, cache.size())
    assertNull(cache.latest(1, 0))
    assertNotNull(cache.latest(1, 1))
    cache.dropDocument(2)
    assertEquals(4, cache.count())
    assertEquals(40, cache.size())
    for (page in 0 until 6) assertNull(cache.latest(2, page))
    for (page in 1 until 5) assertNotNull(cache.latest(1, page))
    // Dropping an unknown or already dropped document changes nothing.
    cache.dropDocument(2)
    cache.dropDocument(9)
    assertEquals(40, cache.size())
  }

  @Test
  fun aPageLargerThanTheWholeCacheIsStillServedNotRefused() {
    val cache = cache(10)
    cache.put(PdfPageKey(1, 0, 100), 4)
    cache.put(PdfPageKey(1, 1, 100), 25)
    assertEquals(PdfPageKey(1, 1, 100) to 25, cache.latest(1, 1))
    assertNull("the smaller page should have made room", cache.latest(1, 0))
    assertEquals(1, cache.count())
    // The next page evicts the oversized one.
    cache.put(PdfPageKey(1, 2, 100), 4)
    assertNull(cache.latest(1, 1))
    assertNotNull(cache.latest(1, 2))
    assertEquals(4, cache.size())
  }

  @Test
  fun evictAllEmptiesTheCache() {
    val cache = cache(100)
    cache.put(PdfPageKey(1, 0, 100), 10)
    cache.put(PdfPageKey(3, 7, 100), 10)
    cache.evictAll()
    assertEquals(0, cache.count())
    assertEquals(0, cache.size())
    assertNull(cache.latest(1, 0))
    assertNull(cache.latest(3, 7))
    cache.put(PdfPageKey(1, 0, 100), 10)
    assertEquals(10, cache.size())
  }

  @Test
  fun documentIdsAreNeverReused() {
    val first = AstryxPdfPageCache.newDocument()
    val second = AstryxPdfPageCache.newDocument()
    assertEquals(first + 1, second)
  }
}
