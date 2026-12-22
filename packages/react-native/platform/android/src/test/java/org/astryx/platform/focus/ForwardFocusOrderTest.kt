// Copyright (c) Meta Platforms, Inc. and affiliates.

// Reading order for Tab (ForwardFocusOrder.readingOrder), on the frames measured on a feed post (px, a 1080 px wide
// window): the author and a More options button in the top row, a full-width photo, then Like, Comment and Share in a
// row that overlaps the photo's bottom edge. The window ordered them photo, Like, author, Comment, Share, More options
// (one row, by start edge), because the post's background view spans the whole post.
package org.astryx.platform.focus

import android.view.View
import org.astryx.platform.focus.ForwardFocusOrder.Frame
import org.junit.Assert.assertEquals
import org.junit.Test

class ForwardFocusOrderTest {
  private val author = Frame(32, 990, 954, 1127)
  private val more = Frame(965, 990, 1059, 1085)
  private val photo = Frame(0, 1570, 1080, 2380)
  private val like = Frame(21, 2305, 360, 2399)
  private val comment = Frame(371, 2305, 710, 2399)
  private val share = Frame(842, 2305, 937, 2399)
  private val nextAuthor = Frame(32, 2460, 954, 2597)

  @Test
  fun aPostReadsItsTopRowThenThePhotoThenItsActions() {
    // Given in the window's order: photo, Like, author, Comment, Share, More options, then the next post's author.
    val frames = listOf(photo, like, author, comment, share, more, nextAuthor)
    val order = ForwardFocusOrder.readingOrder(frames, rtl = false).map { frames[it] }
    assertEquals(listOf(author, more, photo, like, comment, share, nextAuthor), order)
  }

  @Test
  fun aRowReadsFromTheEndEdgeInRightToLeft() {
    val start = Frame(700, 100, 1000, 200)
    val end = Frame(100, 110, 400, 190)
    val below = Frame(0, 300, 1080, 400)
    val frames = listOf(end, below, start)
    assertEquals(listOf(start, end, below), ForwardFocusOrder.readingOrder(frames, rtl = true).map { frames[it] })
    assertEquals(listOf(end, start, below), ForwardFocusOrder.readingOrder(frames, rtl = false).map { frames[it] })
  }

  @Test
  fun aViewOverlappingARowByLessThanHalfStartsTheNextRow() {
    val tall = Frame(500, 0, 1000, 1000)
    val low = Frame(0, 950, 100, 1150)
    val frames = listOf(low, tall)
    assertEquals(listOf(tall, low), ForwardFocusOrder.readingOrder(frames, rtl = false).map { frames[it] })
  }

  @Test
  fun aCarouselsNextCardComesAfterAndAPhotoAboveDoesNot() {
    val card = Frame(282, 672, 1080, 1612)
    val nextCard = Frame(1101, 672, 1899, 1612)
    assertEquals(true, ForwardFocusOrder.comesAfter(card, nextCard, View.FOCUS_FORWARD, rtl = false))
    assertEquals(false, ForwardFocusOrder.comesAfter(card, nextCard, View.FOCUS_BACKWARD, rtl = false))
    // The photo the scroll view's rule picked from a post's last control is above it: not after.
    assertEquals(false, ForwardFocusOrder.comesAfter(share, photo, View.FOCUS_FORWARD, rtl = false))
    assertEquals(true, ForwardFocusOrder.comesAfter(share, nextAuthor, View.FOCUS_FORWARD, rtl = false))
  }

  // Entering a list from outside it (ForwardFocusOrder.entered), on a chat thread's rows (px): the list's sight is
  // y 304..1329 (under the header, above the composer); rows mounted above and below it are out of sight.
  private val sight = Frame(0, 304, 1080, 1329)
  private val aboveSight = Frame(121, -436, 817, -247)
  private val underHeader = Frame(121, 110, 817, 299)
  private val firstShown = Frame(255, 304, 1018, 493)
  private val middle = Frame(121, 640, 729, 766)
  private val lastShown = Frame(556, 1118, 1018, 1244)
  private val belowSight = Frame(121, 1400, 459, 1526)

  @Test
  fun enteringTakesTheFirstRowInSightOrTheLastRow() {
    val rows = listOf(aboveSight, underHeader, firstShown, middle, lastShown, belowSight)
    assertEquals(2, ForwardFocusOrder.entered(rows, sight, View.FOCUS_FORWARD))
    // Shift+Tab takes the last row, below the sight too: the rows there come next going back.
    assertEquals(5, ForwardFocusOrder.entered(rows, sight, View.FOCUS_BACKWARD))
  }

  @Test
  fun aRowHalfInSightCountsAndOneLessDoesNot() {
    val halfIn = Frame(0, 241, 500, 367)
    val lessIn = Frame(0, 240, 500, 366)
    assertEquals(0, ForwardFocusOrder.entered(listOf(halfIn, middle), sight, View.FOCUS_FORWARD))
    assertEquals(1, ForwardFocusOrder.entered(listOf(lessIn, middle), sight, View.FOCUS_FORWARD))
  }

  @Test
  fun aRowTallerThanTheSightCountsWhenItFillsHalfOfIt() {
    val tall = Frame(0, 800, 1080, 3000)
    assertEquals(0, ForwardFocusOrder.entered(listOf(tall), sight, View.FOCUS_FORWARD))
  }

  @Test
  fun withNoRowInSightTabTakesTheNearestOne() {
    val far = Frame(0, -2000, 500, -1900)
    // Above the sight by 551 px, below it by 71 px: the one below.
    assertEquals(2, ForwardFocusOrder.entered(listOf(far, aboveSight, belowSight), sight, View.FOCUS_FORWARD))
  }

  @Test
  fun shiftTabTakesTheLastRowWhereverItIs() {
    // A row in sight, then one below it: the one below (the last in sight would be index 0).
    assertEquals(1, ForwardFocusOrder.entered(listOf(firstShown, belowSight), sight, View.FOCUS_BACKWARD))
    // Above, in sight, below: the one below (the last in sight would be index 1).
    assertEquals(2, ForwardFocusOrder.entered(listOf(aboveSight, firstShown, belowSight), sight, View.FOCUS_BACKWARD))
  }

  @Test
  fun withNoSightKnownTheFirstOrLastMountedIsTaken() {
    val rows = listOf(aboveSight, firstShown, belowSight)
    assertEquals(0, ForwardFocusOrder.entered(rows, null, View.FOCUS_FORWARD))
    assertEquals(2, ForwardFocusOrder.entered(rows, null, View.FOCUS_BACKWARD))
    assertEquals(null, ForwardFocusOrder.entered(emptyList(), sight, View.FOCUS_FORWARD))
  }
}
