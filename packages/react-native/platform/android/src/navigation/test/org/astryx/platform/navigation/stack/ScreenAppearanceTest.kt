// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A stack screen's own `appearance`: the prop, the scheme its bar and background take,
 * the status/navigation bar glyphs it asks, and the moment the window's chrome follows a transition (ScreenAppearance).
 */
class ScreenAppearanceTest {
  @Test
  fun readsTheProp() {
    assertEquals("dark", ScreenAppearance.of("dark"))
    assertEquals("light", ScreenAppearance.of("light"))
    assertEquals("unspecified", ScreenAppearance.of("system"))
    assertEquals("unspecified", ScreenAppearance.of(null))
    assertEquals("dark", ScreenOptions().with("appearance", "dark").appearance)
    assertEquals("unspecified", ScreenOptions().with("appearance", "dark").with("appearance", null).appearance)
  }

  @Test
  fun theScreensOwnAppearanceWinsOverTheHostsScheme() {
    assertEquals("dark", ScreenAppearance.schemeFor("dark", "light"))
    assertEquals("light", ScreenAppearance.schemeFor("light", "unspecified"))
    // Without one the screen follows the host, as before.
    assertEquals("light", ScreenAppearance.schemeFor("unspecified", "light"))
    assertEquals("unspecified", ScreenAppearance.schemeFor("unspecified", "unspecified"))
  }

  @Test
  fun autoGlyphsFollowTheAppearanceAndAnExplicitStyleWins() {
    assertEquals("light", ScreenAppearance.statusBarStyle("auto", "dark"))
    assertEquals("dark", ScreenAppearance.statusBarStyle("auto", "light"))
    assertEquals("dark", ScreenAppearance.statusBarStyle("dark", "dark"))
    assertEquals("auto", ScreenAppearance.statusBarStyle("auto", "unspecified"))
    assertEquals(false, ScreenAppearance.navigationLight("dark"))
    assertEquals(true, ScreenAppearance.navigationLight("light"))
    assertNull(ScreenAppearance.navigationLight("unspecified"))
  }

  @Test
  fun theChromeMovesWithTheTransitionOrAtTheGesturesCommitNeverAtTransitionStart() {
    // A push or pop with an appearance at either end: with the transition, frame by frame (ChromeTimeline).
    assertEquals(ScreenAppearance.Moment.WITH_TRANSITION, ScreenAppearance.moment("dark", listOf("unspecified"), gesture = false))
    assertEquals(ScreenAppearance.Moment.WITH_TRANSITION, ScreenAppearance.moment("unspecified", listOf("dark"), gesture = false))
    // Predictive back: only when it commits (a cancel changes nothing).
    assertEquals(ScreenAppearance.Moment.ON_COMMIT, ScreenAppearance.moment("unspecified", listOf("dark"), gesture = true))
    // No appearance anywhere: as before (the settle).
    assertEquals(ScreenAppearance.Moment.SETTLE, ScreenAppearance.moment("unspecified", listOf("unspecified"), gesture = false))
    assertEquals(ScreenAppearance.Moment.SETTLE, ScreenAppearance.moment("unspecified", emptyList(), gesture = true))
  }

  @Test
  fun aRequestWithOnlyANavigationBarAskStillHoldsTheBar() {
    val requests = StatusBarRequests()
    val host = Any()
    requests.request(host, StatusBarRequest("auto", hide = false, navigationLight = false))
    assertEquals(false, requests.newest()?.second?.navigationLight)
  }

  @Test
  fun theTabBarWaitsForThePagesToCross() {
    assertEquals(false, ScreenAppearance.crossed(incomingAlpha = 0f, leavingAlpha = 1f))  // first frame of a fade-through
    assertEquals(false, ScreenAppearance.crossed(incomingAlpha = 0.3f, leavingAlpha = 0f))
    assertEquals(true, ScreenAppearance.crossed(incomingAlpha = 0.5f, leavingAlpha = 0f))
    assertEquals(false, ScreenAppearance.crossed(incomingAlpha = 1f, leavingAlpha = 0.8f))
    assertEquals(true, ScreenAppearance.crossed(incomingAlpha = 1f, leavingAlpha = 0f))  // no fades, or a revealed page
  }

  private fun frame(incoming: Float, leaving: Float, moving: Boolean) = ScreenAppearance.TransitionFrame(incoming, leaving, moving)

  @Test
  fun aPushAsksForTheSystemBarsOnItsFirstFrameBeforeTheMotionAndTheTabBarAtTheCrossing() {
    val timeline = ScreenAppearance.ChromeTimeline(animated = true, fades = true, maxFrames = 40, barsAtFirstFrame = true)
    // The transaction's first frame, nothing moving yet: the system bars are asked now, so the system's hold on the
    // app's frames while it draws them comes before the animation (asked inside it, the push froze for 12 frames).
    assertTrue(timeline.frame(frame(incoming = 0f, leaving = 1f, moving = false)))
    assertTrue(timeline.systemBarsDue)
    assertFalse(timeline.tabBarDue)
    repeat(5) { timeline.frame(frame(incoming = 0f, leaving = 1f, moving = false)) }
    timeline.frame(frame(incoming = 0f, leaving = 0.5f, moving = true))
    timeline.frame(frame(incoming = 0.2f, leaving = 0f, moving = true))
    assertFalse(timeline.tabBarDue)
    // The pages cross: the tab bar, drawn in this process, on that very frame.
    assertTrue(timeline.frame(frame(incoming = 0.6f, leaving = 0f, moving = true)))
    assertTrue(timeline.done)
  }

  @Test
  fun aFadingPopKeepsEveryBarUntilItMovesThenTheSystemBarsGoAsTheLeavingPageFades() {
    val timeline = ScreenAppearance.ChromeTimeline(animated = true, fades = true, maxFrames = 40)
    // The transaction's frames: the revealed page not shown yet, the leaving page at rest. Nothing switches, however many
    // frames pass before the animators start (asked here, the leaving page's bars turned up to 18 frames early).
    repeat(8) { timeline.frame(frame(incoming = 0f, leaving = 1f, moving = false)) }
    assertFalse(timeline.systemBarsDue)
    assertFalse(timeline.tabBarDue)
    // The animators' first frame: moving, but the leaving page still shows whole.
    timeline.frame(frame(incoming = 0f, leaving = 1f, moving = true))
    timeline.frame(frame(incoming = 0f, leaving = 0.8f, moving = true))
    assertFalse(timeline.systemBarsDue)
    // Half faded: the system bars are asked; the tab bar waits for the crossing.
    assertTrue(timeline.frame(frame(incoming = 0f, leaving = 0.5f, moving = true)))
    assertTrue(timeline.systemBarsDue)
    assertFalse(timeline.tabBarDue)
    assertTrue(timeline.frame(frame(incoming = 0.6f, leaving = 0f, moving = true)))
    assertTrue(timeline.done)
  }

  @Test
  fun aPopKeepsTheLeavingScreensBarsUntilThePopsFirstFrame() {
    // backPreview 'shrink': no fade, the revealed page stays still under the shrinking one.
    val timeline = ScreenAppearance.ChromeTimeline(animated = true, fades = false, maxFrames = 40)
    repeat(5) { timeline.frame(frame(incoming = 1f, leaving = 1f, moving = false)) }
    assertFalse(timeline.systemBarsDue)
    // The leaving page's first scaled frame: the system bars follow (the revealed page shows around it).
    assertTrue(timeline.frame(frame(incoming = 1f, leaving = 1f, moving = true)))
    assertTrue(timeline.systemBarsDue)
    // The tab bar when the pages cross, as before: the shrinking page fades out at its end.
    assertFalse(timeline.tabBarDue)
    assertTrue(timeline.frame(frame(incoming = 1f, leaving = 0.4f, moving = true)))
    assertTrue(timeline.done)
  }

  @Test
  fun withoutAnimationEverythingFollowsOnTheFirstFrame() {
    val timeline = ScreenAppearance.ChromeTimeline(animated = false, fades = false, maxFrames = 40)
    assertTrue(timeline.frame(frame(incoming = 1f, leaving = 0f, moving = false)))
    assertTrue(timeline.done)
  }

  @Test
  fun aCommittedGesturesPopFollowsWithItsRemainingMotion() {
    // The gesture dragged the pages past their crossing: the fade-in will not be seen again, the motion still is.
    val timeline = ScreenAppearance.ChromeTimeline(animated = true, fades = true, maxFrames = 40, midway = true)
    assertTrue(timeline.frame(frame(incoming = 0.7f, leaving = 0.3f, moving = true)))
    assertTrue(timeline.done)
    // Committed before anything moved (a key press the system animates as a gesture): it still waits for motion.
    val early = ScreenAppearance.ChromeTimeline(animated = true, fades = true, maxFrames = 40, midway = true)
    early.frame(frame(incoming = 0f, leaving = 1f, moving = false))
    assertFalse(early.systemBarsDue)
  }

  @Test
  fun aTransitionThatNeverMovesStillHandsTheChromeOverAfterItsFrameBudget() {
    val timeline = ScreenAppearance.ChromeTimeline(animated = true, fades = true, maxFrames = 3)
    repeat(3) { timeline.frame(frame(incoming = 0f, leaving = 1f, moving = false)) }
    assertFalse(timeline.systemBarsDue)
    assertTrue(timeline.frame(frame(incoming = 0f, leaving = 1f, moving = false)))
    assertTrue(timeline.done)
  }

  @Test
  fun aPageIsMovingWhenOffItsRestPoseAndOnlyInTheWindow() {
    assertFalse(ScreenAppearance.offRest(attached = true, shown = 1f, translationX = 0f, translationY = 0f, scaleX = 1f, scaleY = 1f))
    assertTrue(ScreenAppearance.offRest(attached = true, shown = 0f, translationX = 0f, translationY = 0f, scaleX = 1f, scaleY = 1f))
    assertTrue(ScreenAppearance.offRest(attached = true, shown = 1f, translationX = 12f, translationY = 0f, scaleX = 1f, scaleY = 1f))
    assertTrue(ScreenAppearance.offRest(attached = true, shown = 1f, translationX = 0f, translationY = 0f, scaleX = 0.98f, scaleY = 0.98f))
    // Not in the window (or held invisible by its fragment until the transition starts): at rest.
    assertFalse(ScreenAppearance.offRest(attached = false, shown = 0f, translationX = 40f, translationY = 0f, scaleX = 1f, scaleY = 1f))
  }

  @Test
  fun aPopsMotionIsSeenOnlyOnAPageThatShows() {
    // The revealed page fully faded at the transaction: off rest, nothing on screen moves yet.
    assertFalse(ScreenAppearance.visiblyMoving(offRest = true, shown = 0f))
    // It starts to show, or the leaving page moves: the pop's first moving frame.
    assertTrue(ScreenAppearance.visiblyMoving(offRest = true, shown = 0.08f))
    assertTrue(ScreenAppearance.visiblyMoving(offRest = true, shown = 1f))
    // A page at rest moves nothing, shown or not.
    assertFalse(ScreenAppearance.visiblyMoving(offRest = false, shown = 1f))
  }
}
