// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.gestures

import android.view.MotionEvent

/**
 * Which of the drag-and-snap view's touch callbacks decides the drag (AstryxDragSnap `claimDrag`).
 *
 * Android's `ViewGroup.dispatchTouchEvent` calls `onInterceptTouchEvent` for ACTION_DOWN and, after it, only while a
 * child holds the gesture (a touch target). When no child takes the DOWN (the finger is on the view itself: a
 * text-only child, or layout-only children Fabric flattens away) and the view's own `onTouchEvent` returns true (React
 * Native's view does), the view becomes the target and every later event of that gesture goes to its `onTouchEvent`
 * alone; the intercept is not called again. A claim made only in the intercept never runs for such a touch, so the
 * own touch handler runs the same claim. The two never see the same event: an intercepted move reaches the child as a
 * cancel and the view's `onTouchEvent` only from the next event on.
 */
internal object DragTouchRoute {
  enum class Callback {
    INTERCEPT,
    OWN_TOUCH,
  }

  enum class Step {
    /** Touch-down: the gesture's start is recorded (the intercept always sees it). */
    RECORD_DOWN,
    /** A move before the drag is decided: the claim runs. */
    CLAIM,
    /** Dragging: the view follows the finger. */
    FOLLOW,
    /** The gesture ended without a drag. */
    END_UNTAKEN,
    /** Nothing for the drag to do. */
    NONE,
  }

  /** The callback Android delivers [action] to, by `ViewGroup.dispatchTouchEvent`'s rule. */
  fun callback(action: Int, childHoldsTouch: Boolean, intercepted: Boolean): Callback =
      when {
        action == MotionEvent.ACTION_DOWN -> Callback.INTERCEPT
        childHoldsTouch && !intercepted -> Callback.INTERCEPT
        else -> Callback.OWN_TOUCH
      }

  /** What the intercept does with [action] while not dragging. */
  fun interceptStep(action: Int, enabled: Boolean): Step =
      if (!enabled) {
        Step.NONE
      } else {
        when (action) {
          MotionEvent.ACTION_DOWN -> Step.RECORD_DOWN
          MotionEvent.ACTION_MOVE -> Step.CLAIM
          MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> Step.END_UNTAKEN
          else -> Step.NONE
        }
      }

  /** What the view's own touch handler does with [action] while not dragging. */
  fun ownTouchStep(action: Int, enabled: Boolean): Step =
      when (action) {
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> Step.END_UNTAKEN
        MotionEvent.ACTION_MOVE -> if (enabled) Step.CLAIM else Step.NONE
        else -> Step.NONE
      }
}
