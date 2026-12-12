// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.keyboard

import org.astryx.platform.keyboard.TranscriptDragDismiss.Action
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The transcript's drag-down rule (TranscriptDragDismiss), Google Messages' as measured on the API 36 emulator: a finger
 * dragging the conversation down hides the IME (once), an upward drag and a tap leave it up. Window px, y grows downward;
 * the distance is the touch slop (21 px on a 420 dpi Pixel).
 */
class TranscriptDragDismissTest {
  private val slop = 21f

  /** Feeds a gesture and returns how many times it asked to hide the IME. */
  private fun hides(rule: TranscriptDragDismiss, vararg events: Pair<Action, Float>, imeVisible: Boolean = true): Int =
      events.count { (action, y) -> rule.onTouch(action, y, imeVisible) }

  @Test
  fun downwardDragHidesOncePerGesture() {
    val rule = TranscriptDragDismiss(slop)
    assertEquals(1, hides(rule, Action.DOWN to 900f, Action.MOVE to 910f, Action.MOVE to 925f, Action.MOVE to 1100f, Action.MOVE to 1600f, Action.UP to 1600f))
    // The next gesture is a new one.
    assertEquals(1, hides(rule, Action.DOWN to 900f, Action.MOVE to 960f, Action.UP to 960f))
  }

  @Test
  fun upwardDragAndTapNeverHide() {
    val rule = TranscriptDragDismiss(slop)
    assertEquals(0, hides(rule, Action.DOWN to 1500f, Action.MOVE to 1400f, Action.MOVE to 900f, Action.MOVE to 500f, Action.UP to 500f))
    assertEquals(0, hides(rule, Action.DOWN to 900f, Action.UP to 900f))
    assertEquals(0, hides(rule, Action.DOWN to 900f, Action.MOVE to 910f, Action.UP to 910f))
  }

  @Test
  fun aDragThatTurnsBackDownCountsOnlyTheDownwardTravel() {
    val rule = TranscriptDragDismiss(slop)
    // Up 400 px, then down 15: still under the distance from the highest point.
    assertFalse(hides(rule, Action.DOWN to 1500f, Action.MOVE to 1100f, Action.MOVE to 1115f) > 0)
    // … then down past it.
    assertTrue(rule.onTouch(Action.MOVE, 1125f, true))
    rule.onTouch(Action.UP, 1125f, true)
  }

  @Test
  fun aGestureSeenFromItsMiddleHidesOnItsFirstDownwardMovement() {
    // The scroll view sees a gesture once it took it as a drag (the touch slop already travelled): the DOWN went to a row.
    val rule = TranscriptDragDismiss(slop)
    assertEquals(1, hides(rule, Action.MOVE to 930f, Action.MOVE to 933f, Action.MOVE to 960f, Action.UP to 960f))
    // First movement up: an upward drag; a small wobble down at the end does not hide …
    assertEquals(0, hides(rule, Action.MOVE to 900f, Action.MOVE to 880f, Action.MOVE to 600f, Action.MOVE to 610f, Action.UP to 610f))
    // … turning back down by the slop does.
    assertEquals(1, hides(rule, Action.MOVE to 900f, Action.MOVE to 880f, Action.MOVE to 600f, Action.MOVE to 625f, Action.UP to 625f))
  }

  @Test
  fun aDragTakenOnItsLastMoveReadsItsDirectionFromTheScrollOffset() {
    // A 25 px drag: the scroll view takes it on its last moves (the slop is 21 px), so it sees one MOVE and the lift at
    // the same y; the first move scrolled the list towards its start (the finger went down) …
    val rule = TranscriptDragDismiss(slop)
    assertFalse(rule.onTouch(Action.MOVE, 925f, true, scrollY = 5000))
    assertTrue(rule.onTouch(Action.UP, 925f, true, scrollY = 4999))
    // … or towards its end (the finger went up): nothing.
    assertFalse(rule.onTouch(Action.MOVE, 875f, true, scrollY = 5000))
    assertFalse(rule.onTouch(Action.UP, 875f, true, scrollY = 5001))
    // No movement read at all (the lift is the first event seen, or nothing scrolled): nothing.
    assertFalse(rule.onTouch(Action.UP, 925f, true, scrollY = 4000))
    assertFalse(rule.onTouch(Action.MOVE, 925f, true, scrollY = 4000))
    assertFalse(rule.onTouch(Action.UP, 925f, true, scrollY = 4000))
  }

  @Test
  fun nothingWhileTheImeIsDownAndACancelEndsTheGesture() {
    val rule = TranscriptDragDismiss(slop)
    assertEquals(0, hides(rule, Action.DOWN to 900f, Action.MOVE to 1400f, Action.UP to 1400f, imeVisible = false))
    // A cancelled gesture's reference is dropped: the next MOVE starts a new one.
    assertEquals(0, hides(rule, Action.DOWN to 300f, Action.MOVE to 310f, Action.CANCEL to 310f))
    // A gesture seen while the IME is down never hides later in that gesture by its first movement.
    assertEquals(0, hides(rule, Action.MOVE to 900f, Action.MOVE to 910f, imeVisible = false))
    assertEquals(0, hides(rule, Action.MOVE to 912f, Action.UP to 912f))
  }
}
