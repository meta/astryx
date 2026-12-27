// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.tabs

/**
 * When the tab bar shows the colours the router sends (its surface, selection pill and item tints), paired with the
 * moment the bar's scheme follows a screen's own appearance. The router resolves those colours in the focused tab's top
 * screen's appearance and sends them in the commit that changes the top screen, while the bar takes the screen's scheme
 * at the stack's own moment (the frame the pages cross; for a native back, when the gesture commits). Unpaired, the
 * colours ran ahead of a push (a light bar over the still-dark page) and behind a native back (the leaving screen's bar
 * over the page it returns to). The host calls this on each event and shows what [shown] says. Pure: the host owns the
 * timers ([HOLD_MS], [AWAIT_MS]) and calls [holdExpired] / [awaitExpired] when they fire.
 *
 * - Colours that change while the bar is on screen are held (the bar keeps the ones it shows) until the bar's scheme
 *   follows a screen's appearance; a change with no such moment shows after [HOLD_MS].
 * - A screen-appearance moment with no colours held (a native back, a tab tapped natively: the router hears of it after
 *   the platform) shows the router's colours last shown in the new scheme (Material's when there are none) until the
 *   router's colours arrive, or [AWAIT_MS] pass. An
 *   app whose colours did not follow the last such moment (plain colours, the same in every mode) keeps its colours
 *   through the next one instead.
 * - Any other scheme change (the app's own light/dark, the system's) shows the held colours at once.
 */
internal class TabColorPairing {
  enum class Shown {
    /** The colours last received. */
    LATEST,
    /** The colours shown before the last change (the bar's scheme has not followed yet). */
    PREVIOUS,
    /**
     * The router's colours last shown in the bar's new scheme (Material's when there are none): a native back returns
     * to the screen they were sent for, and the router's own arrive once it hears of the pop.
     */
    LAST_IN_SCHEME,
  }

  /** What to do after an event: show [shown]; start ([HOLD_MS] / [AWAIT_MS]) or stop the host's timer. */
  data class Step(val shown: Shown, val timer: Timer)

  enum class Timer { KEEP, NONE, HOLD, AWAIT }

  private enum class State { IDLE, HELD, AWAITING }

  private var state = State.IDLE
  /** Whether the router's colours followed the last screen-appearance moment (unknown at first: assumed). */
  private var colorsFollowAppearance = true

  val shown: Shown
    get() = when (state) {
      State.IDLE -> Shown.LATEST
      State.HELD -> Shown.PREVIOUS
      State.AWAITING -> Shown.LAST_IN_SCHEME
    }

  /** The router's colours changed (one prop transaction); [onScreen]: the bar is attached and drawn. */
  fun colorsChanged(onScreen: Boolean): Step =
      when (state) {
        State.AWAITING -> {
          colorsFollowAppearance = true
          state = State.IDLE
          Step(shown, Timer.NONE)
        }
        State.HELD -> Step(shown, Timer.KEEP)
        State.IDLE ->
            if (!onScreen) {
              Step(shown, Timer.NONE)
            } else {
              state = State.HELD
              Step(shown, Timer.HOLD)
            }
      }

  /** The bar's scheme followed a screen's own appearance (it came or went, or the selected tab changed). */
  fun appearanceMoment(): Step =
      when (state) {
        State.HELD -> {
          colorsFollowAppearance = true
          state = State.IDLE
          Step(shown, Timer.NONE)
        }
        State.AWAITING -> Step(shown, Timer.AWAIT)
        State.IDLE ->
            if (colorsFollowAppearance) {
              state = State.AWAITING
              Step(shown, Timer.AWAIT)
            } else {
              Step(shown, Timer.NONE)
            }
      }

  /** Another scheme change (the app's or the system's light/dark): held colours show with it. */
  fun otherSchemeChange(): Step {
    if (state == State.HELD) state = State.IDLE
    return Step(shown, if (state == State.IDLE) Timer.NONE else Timer.KEEP)
  }

  /** The bar left the screen: nothing held or awaited (what it learnt about the app's colours stays). */
  fun reset(): Step {
    state = State.IDLE
    return Step(shown, Timer.NONE)
  }

  /** [HOLD_MS] passed with the colours held: no moment came, so they show. */
  fun holdExpired(): Step {
    if (state == State.HELD) state = State.IDLE
    return Step(shown, Timer.NONE)
  }

  /** [AWAIT_MS] passed after a moment with no colours: they are the same in this mode (plain colours). */
  fun awaitExpired(): Step {
    if (state == State.AWAITING) {
      colorsFollowAppearance = false
      state = State.IDLE
    }
    return Step(shown, Timer.NONE)
  }

  companion object {
    /**
     * The longest colours wait for the bar's scheme moment: past the stack's crossing wait (40 frames) at 60 Hz, with
     * room for a slower frame rate.
     */
    const val HOLD_MS = 1000L
    /** The longest a moment waits for the router's colours: the router hears of a native back when it settles. */
    const val AWAIT_MS = 700L
  }
}
