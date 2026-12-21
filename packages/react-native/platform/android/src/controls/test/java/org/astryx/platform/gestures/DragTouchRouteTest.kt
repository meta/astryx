// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.gestures

import android.view.MotionEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The drag-and-snap view's touch route (DragTouchRoute): a drag starts whether the touch lands on a touchable child or
 * on the view itself. Each gesture is played through Android's `ViewGroup.dispatchTouchEvent` rule with the view's two
 * callbacks; the claim takes the drag on the first move past [CLAIM_DP].
 */
class DragTouchRouteTest {
  private val down = MotionEvent.ACTION_DOWN
  private val move = MotionEvent.ACTION_MOVE
  private val up = MotionEvent.ACTION_UP
  private val cancel = MotionEvent.ACTION_CANCEL

  private data class Played(val claimsRun: Int, val claimedAt: Int?, val followed: Int, val endedUntaken: Boolean, val claimCallbacks: List<DragTouchRoute.Callback>)

  /** Plays [actions] (with each move's travel from touch-down in [travel]) as the view sees them. */
  private fun play(actions: List<Int>, travel: List<Double>, childTakesDown: Boolean, enabled: Boolean = true): Played {
    var dragging = false
    var intercepted = false
    var claimsRun = 0
    var claimedAt: Int? = null
    var followed = 0
    var endedUntaken = false
    val claimCallbacks = mutableListOf<DragTouchRoute.Callback>()
    actions.forEachIndexed { i, action ->
      val callback = DragTouchRoute.callback(action, childTakesDown, intercepted)
      if (dragging) {
        assertEquals("a drag is followed in the view's own touch handler", DragTouchRoute.Callback.OWN_TOUCH, callback)
        followed++
        return@forEachIndexed
      }
      val step =
          when (callback) {
            DragTouchRoute.Callback.INTERCEPT -> DragTouchRoute.interceptStep(action, enabled)
            DragTouchRoute.Callback.OWN_TOUCH -> DragTouchRoute.ownTouchStep(action, enabled)
          }
      when (step) {
        DragTouchRoute.Step.CLAIM -> {
          claimsRun++
          claimCallbacks.add(callback)
          if (claimedAt == null && travel[i] > CLAIM_DP) {
            claimedAt = i
            dragging = true
            // An intercepted move goes to the child as a cancel; the view's own handler takes the rest.
            if (callback == DragTouchRoute.Callback.INTERCEPT) intercepted = true
          }
        }
        DragTouchRoute.Step.END_UNTAKEN -> endedUntaken = true
        else -> {}
      }
    }
    return Played(claimsRun, claimedAt, followed, endedUntaken, claimCallbacks)
  }

  private val drag = listOf(down, move, move, move, move, up)
  private val dragTravel = listOf(0.0, 4.0, 12.0, 30.0, 60.0, 60.0)

  @Test
  fun aTouchOnTheViewItselfStartsADrag() {
    val played = play(drag, dragTravel, childTakesDown = false)
    assertEquals(2, played.claimedAt)
    assertEquals(listOf(DragTouchRoute.Callback.OWN_TOUCH, DragTouchRoute.Callback.OWN_TOUCH), played.claimCallbacks)
    // The rest of the moves and the release follow the drag.
    assertEquals(3, played.followed)
  }

  @Test
  fun withNoChildTargetTheInterceptNeverSeesAMove() {
    // The defect's cause: a claim made only in the intercept never runs for a touch on the view itself.
    for (action in listOf(move, up, cancel)) {
      assertEquals(DragTouchRoute.Callback.OWN_TOUCH, DragTouchRoute.callback(action, childHoldsTouch = false, intercepted = false))
    }
    assertEquals(DragTouchRoute.Callback.INTERCEPT, DragTouchRoute.callback(down, childHoldsTouch = false, intercepted = false))
  }

  @Test
  fun aTouchOnAChildStillStartsTheDragFromTheIntercept() {
    val played = play(drag, dragTravel, childTakesDown = true)
    assertEquals(2, played.claimedAt)
    assertEquals(listOf(DragTouchRoute.Callback.INTERCEPT, DragTouchRoute.Callback.INTERCEPT), played.claimCallbacks)
    assertEquals(3, played.followed)
  }

  @Test
  fun eachMoveIsClaimedFromOneCallbackOnly() {
    for (childTakesDown in listOf(true, false)) {
      val played = play(drag, dragTravel, childTakesDown)
      assertEquals(played.claimCallbacks.size, played.claimsRun)
      assertTrue(played.claimCallbacks.distinct().size == 1)
    }
  }

  @Test
  fun aTapOnTheViewItselfEndsUntaken() {
    val played = play(listOf(down, move, up), listOf(0.0, 2.0, 2.0), childTakesDown = false)
    assertEquals(null, played.claimedAt)
    assertTrue(played.endedUntaken)
  }

  @Test
  fun aDisabledViewNeverClaimsButStillEndsTheGesture() {
    val played = play(drag, dragTravel, childTakesDown = false, enabled = false)
    assertEquals(0, played.claimsRun)
    assertTrue(played.endedUntaken)
    assertEquals(DragTouchRoute.Step.NONE, DragTouchRoute.interceptStep(move, enabled = false))
  }

  @Test
  fun aCancelledTouchOnTheViewItselfEndsUntaken() {
    assertEquals(DragTouchRoute.Step.END_UNTAKEN, DragTouchRoute.ownTouchStep(cancel, enabled = true))
    assertEquals(DragTouchRoute.Step.NONE, DragTouchRoute.ownTouchStep(down, enabled = true))
  }

  private companion object {
    const val CLAIM_DP = 10.0
  }
}
