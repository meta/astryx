// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.keyboard

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * The Android keyboard dock's arithmetic (KeyboardDockMath): the children stand on the IME's animated top on every frame
 * of a show and a hide, whatever padding React has laid out at that instant, and the translation is 0 once the IME has
 * settled and the padding matches (the rest and raised positions are React's, unchanged).
 *
 * A Pixel-like window in px: 2400 tall, a 126 px navigation bar (the resting inset), a 942 px IME (its bottom inset).
 */
class KeyboardDockMathTest {
  private val window = 2400f
  private val dockBottom = 2400f
  private val rest = 126f
  private val ime = 942f
  private val snap = 4f

  /** The children's bottom edge (window px) for a laid-out inset and a translation. */
  private fun childrenBottom(laidOut: Float, translation: Float) = dockBottom - laidOut + translation

  private fun imeTop(imeBottom: Float) = window - imeBottom

  @Test
  fun overlapIsTheDockBottomAgainstTheImeTop() {
    assertEquals(0f, KeyboardDockMath.overlap(dockBottom, window, 0f), 0f)
    assertEquals(942f, KeyboardDockMath.overlap(dockBottom, window, ime), 0f)
    // A dock ending above the IME (a resized window, a lifted surface) is not covered.
    assertEquals(0f, KeyboardDockMath.overlap(1400f, window, ime), 0f)
    assertEquals(42f, KeyboardDockMath.overlap(1500f, window, ime), 0f)
  }

  @Test
  fun showTracksTheImeTopEveryFrameBeforeAndAfterReactsPaddingArrives() {
    val full = KeyboardDockMath.overlap(dockBottom, window, ime)
    // 18 frames of an IME show; React's padding (the end overlap) lands at frame 3 — the old path's lead.
    for (frame in 0..18) {
      val now = ime * frame / 18f
      val laidOut = if (frame < 3) rest else full
      val desired = KeyboardDockMath.desiredInset(rest, KeyboardDockMath.overlap(dockBottom, window, now), full)
      val t = KeyboardDockMath.translation(laidOut, desired, isAnimating = frame < 18, snap = snap)
      val bottom = childrenBottom(laidOut, t)
      // Above the rest the children stand exactly on the IME's top; below it they wait at their rest.
      val expected = minOf(dockBottom - rest, imeTop(now))
      assertEquals("frame $frame", expected, bottom, 0.01f)
    }
  }

  @Test
  fun hideTracksTheImeDownAndNeverLeavesABlankBand() {
    val full = KeyboardDockMath.overlap(dockBottom, window, ime)
    // React's rest padding lands at frame 4 of a 20-frame hide (or only after it: both hold).
    for (landsAt in listOf(4, 25)) {
      for (frame in 0..20) {
        val now = ime * (20 - frame) / 20f
        val laidOut = if (frame < landsAt) full else rest
        val desired = KeyboardDockMath.desiredInset(rest, KeyboardDockMath.overlap(dockBottom, window, now), full)
        val t = KeyboardDockMath.translation(laidOut, desired, isAnimating = frame < 20, snap = snap)
        val gap = imeTop(now) - childrenBottom(laidOut, t)
        val expectedGap = if (now >= rest) 0f else imeTop(now) - (dockBottom - rest)
        assertEquals("lands $landsAt frame $frame", expectedGap, gap, 0.01f)
      }
    }
  }

  @Test
  fun settledPositionsAreReactsLayoutWithNoTranslation() {
    val full = KeyboardDockMath.overlap(dockBottom, window, ime)
    // Raised: React pads by the overlap (rounded to dp: within the snap) and the dock adds nothing.
    val raised = KeyboardDockMath.desiredInset(rest, full, full)
    assertEquals(0f, KeyboardDockMath.translation(full + 1.3f, raised, isAnimating = false, snap = snap), 0f)
    // Rest.
    val resting = KeyboardDockMath.desiredInset(rest, 0f, full)
    assertEquals(rest, resting, 0f)
    assertEquals(0f, KeyboardDockMath.translation(rest, resting, isAnimating = false, snap = snap), 0f)
    // React not caught up yet after the IME settled: the dock holds the children where they belong.
    assertEquals(full - rest, KeyboardDockMath.translation(full, resting, isAnimating = false, snap = snap), 0f)
  }

  @Test
  fun aShownImeCoveringLessThanTheRestEasesTheFloorSoBothEndsMeetReact() {
    // A dock lifted part of the way: the shown IME covers 60 px of it, less than the 126 px rest.
    val full = 60f
    assertEquals(rest, KeyboardDockMath.desiredInset(rest, 0f, full), 0f)
    assertEquals(full, KeyboardDockMath.desiredInset(rest, full, full), 0f)
    val mid = KeyboardDockMath.desiredInset(rest, 30f, full)
    assertEquals(93f, mid, 0.01f)
  }

  @Test
  fun noKnownImeKeepsTheRest() {
    assertEquals(rest, KeyboardDockMath.desiredInset(rest, 0f, 0f), 0f)
    assertEquals(0f, KeyboardDockMath.desiredInset(-5f, 0f, 0f), 0f)
  }

  @Test
  fun clearanceIsTheRoomBetweenTheChildrenAndTheImeTop() {
    // No IME: the resting inset (the band below the children). Rising past the rest, and fully up: none.
    assertEquals(rest, KeyboardDockMath.clearance(rest, 0f), 0f)
    assertEquals(76f, KeyboardDockMath.clearance(rest, 50f), 0f)
    val full = KeyboardDockMath.overlap(dockBottom, window, ime)
    assertEquals(0f, KeyboardDockMath.clearance(KeyboardDockMath.desiredInset(rest, 400f, full), 400f), 0f)
    assertEquals(0f, KeyboardDockMath.clearance(KeyboardDockMath.desiredInset(rest, full, full), full), 0f)
    // Never negative.
    assertEquals(0f, KeyboardDockMath.clearance(10f, 400f), 0f)
  }
}
