// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A stack screen's own `appearance` on Android: the pure rules. The
// screen's app bar is built in the screen's own Material context (AppBarColors.materialContext with the screen's scheme)
// and rides its fragment, so the header is right in every frame of a push or pop. The window's chrome — the status and
// navigation bar glyphs and the navigation bar's colour (StatusBarOwner), and a tabs host's bar — follows the incoming
// screen as ChromeTimeline decides, frame by frame. On a push the system bars are asked for on the transaction's first
// frame: the system's bar update holds the app's frames until it has drawn the bars (measured on the API 36 emulator:
// ~330 ms), and asked inside the motion it froze the push for 12 frames, so the hold sits before the animation instead
// (the bars then land a few frames before the incoming page shows). On a pop the leaving screen keeps its bars until the
// pop's first moving frame (asked at the transaction they re-themed the leaving page for up to 18 frames before it moved;
// pops showed no hold cost). The tab bar, drawn in this process, follows when the pages cross. For a predictive back
// gesture nothing switches until it commits: a cancelled gesture leaves everything in the top screen's appearance.
package org.astryx.platform.navigation.stack

internal object ScreenAppearance {
  const val UNSPECIFIED = "unspecified"

  /** The `appearance` prop: `light` / `dark`, anything else `unspecified` (the screen follows its host). */
  fun of(value: Any?): String = (value as? String)?.takeIf { it == "light" || it == "dark" } ?: UNSPECIFIED

  /** The scheme a screen's app bar (and background) takes: its own appearance, else the host's `colorScheme`. */
  fun schemeFor(appearance: String, hostScheme: String): String = if (appearance != UNSPECIFIED) appearance else hostScheme

  /** The status bar style a screen asks: its own `statusBarStyle`, or with `auto` the glyphs of its appearance. */
  fun statusBarStyle(style: String, appearance: String): String =
      if (style == "auto" && appearance != UNSPECIFIED) (if (appearance == "dark") "light" else "dark") else style

  /** Whether the navigation bar shows dark (light-bar) glyphs for the appearance; null: the app's own. */
  fun navigationLight(appearance: String): Boolean? =
      when (appearance) {
        "light" -> true
        "dark" -> false
        else -> null
      }

  /** When the window's chrome takes the incoming screen's. */
  enum class Moment {
    /** Neither end has an appearance: when the stack settles, as usual. */
    SETTLE,
    /** A push, a pop or a replace: with the transition, frame by frame (ChromeTimeline: a push's bars at its first frame, a pop's with its motion). */
    WITH_TRANSITION,
    /** A predictive back gesture: when it commits (a cancel changes nothing). */
    ON_COMMIT,
  }

  fun moment(incoming: String, outgoing: List<String>, gesture: Boolean): Moment {
    val involved = incoming != UNSPECIFIED || outgoing.any { it != UNSPECIFIED }
    return when {
      !involved -> Moment.SETTLE
      gesture -> Moment.ON_COMMIT
      else -> Moment.WITH_TRANSITION
    }
  }

  /**
   * Whether a transition's pages have crossed, for the chrome drawn in-process (the tab bar): the incoming page at least
   * half shown and every leaving one at most half (their alphas; a page out of the window counts as gone). A transition
   * without fades crosses on its first frame.
   */
  fun crossed(incomingAlpha: Float, leavingAlpha: Float): Boolean = incomingAlpha >= 0.5f && leavingAlpha <= 0.5f

  /**
   * How far the leaving page of a fading pop has faded when the system bars are asked for: halfway through its fade-out,
   * ahead of the pages' crossing by about the system's own latency in drawing the bars (another process: the glyphs land
   * a few frames after the ask), so they turn as the leaving page goes and before the revealed page shows.
   */
  const val SYSTEM_BARS_LEAVING_SHOWN = 0.5f

  /** One drawn frame of a transition as the host sees it: how much of each page shows, and whether either is off rest. */
  data class TransitionFrame(val incomingShown: Float, val leavingShown: Float, val moving: Boolean)

  /**
   * When the window's chrome takes the incoming screen's during one push, pop or replace, decided frame by frame from
   * the host's pre-draw (one [frame] call per drawn frame, from the frame after the fragment transaction):
   * - The system bars ([systemBarsDue]). A push or replace ([barsAtFirstFrame]): on the first frame, before the animators
   *   start, so the system's hold on the app's frames while it draws the bars comes before the motion, not inside it. A
   *   pop: on the first frame the transition moves (a page off its rest pose: alpha, transition alpha, translation or
   *   scale), and for a fading transition once the leaving page is at most [SYSTEM_BARS_LEAVING_SHOWN] shown; before
   *   that the leaving page still fills the screen and keeps its own bars.
   * - The tab bar ([tabBarDue], drawn in this process: it shows on the frame it is set): when the pages cross ([crossed]);
   *   a page that fades in crosses only after it was seen faded. Never before the system bars.
   * Without animation both are due on the first frame. [midway]: the transition may be past its start when the timeline
   * starts (a predictive back gesture that just committed, its pages already moved by the gesture), so the incoming
   * page's fade-in may never be seen; its motion is still read from the frames. A transition that never shows motion
   * gets both after [maxFrames] frames (the stack's settle takes them in any case).
   */
  class ChromeTimeline(private val animated: Boolean, private val fades: Boolean, private val maxFrames: Int, midway: Boolean = false, private val barsAtFirstFrame: Boolean = false) {
    var systemBarsDue = false
      private set
    var tabBarDue = false
      private set
    private var moved = false
    private var seenFaded = !fades || midway
    private var frames = 0

    /** Feeds one drawn frame; returns true when something became due on it. */
    fun frame(frame: TransitionFrame): Boolean {
      val before = systemBarsDue to tabBarDue
      frames += 1
      if (frame.moving) moved = true
      if (frame.incomingShown < 0.5f) seenFaded = true
      val late = frames > maxFrames
      if (!systemBarsDue) {
        systemBarsDue = !animated || barsAtFirstFrame || late || (moved && (!fades || frame.leavingShown <= SYSTEM_BARS_LEAVING_SHOWN))
      }
      if (systemBarsDue && !tabBarDue) {
        tabBarDue = !animated || late || (moved && seenFaded && crossed(frame.incomingShown, frame.leavingShown))
      }
      return (systemBarsDue to tabBarDue) != before
    }

    val done: Boolean
      get() = systemBarsDue && tabBarDue
  }

  /**
   * Whether a page is off its rest pose (a transition is moving it): shown less than fully, shifted or scaled. A page not
   * in the window counts as at rest (it has not started). Pure.
   */
  fun offRest(attached: Boolean, shown: Float, translationX: Float, translationY: Float, scaleX: Float, scaleY: Float): Boolean =
      attached && (shown < 0.99f || translationX != 0f || translationY != 0f || scaleX != 1f || scaleY != 1f)

  /**
   * Whether a page's motion can be seen on this frame: it is off its rest pose and shows at all. An incoming page that
   * starts fully faded is off rest from the transaction on, but nothing moves on screen until it, or the page leaving
   * over it, shows a change. Pure.
   */
  fun visiblyMoving(offRest: Boolean, shown: Float): Boolean = offRest && shown > 0.01f
}
