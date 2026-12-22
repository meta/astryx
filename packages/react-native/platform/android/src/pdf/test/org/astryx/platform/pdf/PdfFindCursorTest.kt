// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of PdfFindCursor (the PDF view's find state): a find starts at the first match on or after the page
// shown (else the first), steps wrap both ways, every match counts, and no match leaves -1.
package org.astryx.platform.pdf

import org.junit.Assert.assertEquals
import org.junit.Test

class PdfFindCursorTest {
  @Test
  fun aFindStartsAtTheFirstMatchOnOrAfterThePageShown() {
    val pages = intArrayOf(1, 1, 2, 4)
    assertEquals(0, PdfFindCursor("a", pages, shownPage = 0).index)
    assertEquals(2, PdfFindCursor("a", pages, shownPage = 2).index)
    assertEquals(3, PdfFindCursor("a", pages, shownPage = 3).index)
    // Past the last match's page: the first.
    val wrapped = PdfFindCursor("a", pages, shownPage = 5)
    assertEquals(0, wrapped.index)
    assertEquals(1, wrapped.pageIndex)
  }

  @Test
  fun stepsWrapBothWays() {
    val cursor = PdfFindCursor("a", intArrayOf(0, 3, 7), shownPage = 0)
    cursor.step(forward = true)
    assertEquals(1, cursor.index)
    assertEquals(3, cursor.pageIndex)
    cursor.step(forward = true)
    cursor.step(forward = true)
    assertEquals(0, cursor.index)
    cursor.step(forward = false)
    assertEquals(2, cursor.index)
    assertEquals(7, cursor.pageIndex)
  }

  @Test
  fun everyMatchCountsAndNoMatchIsMinusOne() {
    val many = IntArray(250_000) { it / 1000 }
    assertEquals(250_000, PdfFindCursor("a", many, shownPage = 0).count)
    val none = PdfFindCursor("zz", IntArray(0), shownPage = 3)
    assertEquals(0, none.count)
    assertEquals(-1, none.index)
    assertEquals(-1, none.pageIndex)
    none.step(forward = true)
    assertEquals(-1, none.index)
  }
}
