// Copyright (c) Meta Platforms, Inc. and affiliates.

// The transcript's drag-down rule on Android (AstryxKeyboardDock with a `transcriptNativeID`): a finger dragging the
// chat transcript DOWN — the finger moving towards the bottom of the screen, which scrolls the list towards older
// messages — hides the IME once per gesture, as Google Messages does (measured on the API 36 emulator: every downward
// drag of the conversation past the touch slop hides it, 25 px slow to 1000 px, slow or fast; 15 px does not; an upward
// drag and a tap leave it up; the compose field keeps its focus and its draft). The dock watches the transcript's scroll
// view on the UI thread; the hide goes through the input method manager, which never clears focus (as the IME's own back
// does). This class is the gesture arithmetic, kept free of Android types so it runs on the JVM.
package org.astryx.platform.keyboard

internal class TranscriptDragDismiss(private val distancePx: Float) {
  internal enum class Action {
    DOWN,
    MOVE,
    UP,
    CANCEL,
  }

  /** The highest finger position seen in this gesture (px, window y grows downward); NaN between gestures. */
  private var highest = Float.NaN
  private var last = Float.NaN
  /** The scroll view's offset at the first event seen of a gesture seen from its middle. */
  private var firstScroll = 0
  /** Whether the direction of a gesture seen from its middle has been read (always true from a DOWN). */
  private var directionRead = false
  private var hid = false

  /**
   * One touch event the transcript's scroll view received, with its scroll offset (`scrollY`, px) as the event arrives.
   * Returns true at most once per gesture, while the IME is up:
   * - seen from its DOWN: when the finger has moved down by [distancePx] from the highest point it reached;
   * - seen from its middle (a row took the DOWN; the scroll view gets the gesture once it took it as a drag, which needs
   *   the touch slop of travel): when its first movement seen goes down — the travel that made it a drag went down —
   *   read from the finger, or, when the finger shows no step (a drag taken on its last move, then lifted), from the
   *   scroll offset the first move left (an offset that went towards the start: the finger went down); after a first
   *   movement up, when the finger has turned back down by [distancePx] from its highest point. The lift itself may
   *   be the event that reads it.
   * A drag up, or a tap (no drag: the scroll view never takes it), never hides.
   */
  fun onTouch(action: Action, y: Float, imeVisible: Boolean, scrollY: Int = 0): Boolean {
    when (action) {
      Action.DOWN -> {
        reset()
        highest = y
        last = y
        directionRead = true
      }
      Action.MOVE,
      Action.UP -> {
        if (highest.isNaN()) {
          if (action == Action.UP) return false
          highest = y
          last = y
          firstScroll = scrollY
          return false
        }
        val step = y - last
        last = y
        if (y < highest) highest = y
        var hides = false
        if (!directionRead) {
          val down =
              when {
                step != 0f -> step > 0f
                scrollY != firstScroll -> scrollY < firstScroll
                else -> null
              }
          if (down != null) {
            directionRead = true
            hides = down
          }
        }
        if (directionRead && y - highest >= distancePx) hides = true
        val fire = hides && !hid && imeVisible
        if (fire) hid = true
        if (action == Action.UP) reset()
        return fire
      }
      Action.CANCEL -> reset()
    }
    return false
  }

  private fun reset() {
    highest = Float.NaN
    last = Float.NaN
    firstScroll = 0
    directionRead = false
    hid = false
  }
}
