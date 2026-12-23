// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The Android stack host's pure decisions (StackPlan), mirroring iOS's stackDecisions tests. */
class StackPlanTest {
  @Test
  fun classifiesLikeIos() {
    assertEquals(StackChange.NONE, StackPlan.classify(listOf("a", "b"), listOf("a", "b")))
    assertEquals(StackChange.PUSH, StackPlan.classify(listOf("a"), listOf("a", "b")))
    assertEquals(StackChange.PUSH, StackPlan.classify(emptyList(), listOf("a")))
    assertEquals(StackChange.POP, StackPlan.classify(listOf("a", "b", "c"), listOf("a")))
    assertEquals(StackChange.POP, StackPlan.classify(listOf("a", "b"), listOf("a")))
    assertEquals(StackChange.REPLACE, StackPlan.classify(listOf("a", "b"), listOf("a", "c")))
    assertEquals(StackChange.REPLACE, StackPlan.classify(listOf("a"), listOf("b")))
    // A "replace" by a screen already in the stack is a reorder: rebuilt.
    assertEquals(StackChange.SET, StackPlan.classify(listOf("a", "b"), listOf("a", "a")))
    assertEquals(StackChange.SET, StackPlan.classify(listOf("a", "b"), listOf("b", "a")))
    assertEquals(StackChange.SET, StackPlan.classify(listOf("a"), listOf("a", "b", "c")))
    assertEquals(StackChange.SET, StackPlan.classify(listOf("a", "b"), emptyList()))
    assertEquals(StackChange.SET, StackPlan.classify(listOf("a", "b", "c"), listOf("x", "y")))
  }

  @Test
  fun commonPrefix() {
    assertEquals(2, StackPlan.commonPrefix(listOf(1, 2, 3), listOf(1, 2, 4)))
    assertEquals(0, StackPlan.commonPrefix(listOf(1), listOf(2)))
    assertEquals(1, StackPlan.commonPrefix(listOf(1), listOf(1, 2)))
  }

  @Test
  fun onlyPushPopReplaceAnimateAndOnlyOnScreen() {
    assertTrue(StackPlan.animates(StackChange.PUSH, onScreen = true, currentCount = 1))
    assertTrue(StackPlan.animates(StackChange.POP, onScreen = true, currentCount = 2))
    assertTrue(StackPlan.animates(StackChange.REPLACE, onScreen = true, currentCount = 2))
    assertFalse(StackPlan.animates(StackChange.SET, onScreen = true, currentCount = 2))
    assertFalse(StackPlan.animates(StackChange.PUSH, onScreen = false, currentCount = 1))
    // The first screen never animates in.
    assertFalse(StackPlan.animates(StackChange.PUSH, onScreen = true, currentCount = 0))
  }

  @Test
  fun pushSetsTheLaterPopsTransitionsEvenWhenNotAnimated() {
    val animated = StackPlan.push(StackAnimation.DEFAULT, animated = true)
    assertEquals(TransitionPlan(TransitionKind.AXIS_FORWARD, TransitionKind.AXIS_BACKWARD, TransitionKind.AXIS_FORWARD, TransitionKind.AXIS_BACKWARD), animated)
    val still = StackPlan.push(StackAnimation.DEFAULT, animated = false)
    assertEquals(TransitionKind.NONE, still.incomingEnter)
    assertEquals(TransitionKind.NONE, still.outgoingExit)
    assertEquals(TransitionKind.AXIS_BACKWARD, still.incomingReturn)
    assertEquals(TransitionKind.AXIS_BACKWARD, still.outgoingReenter)
  }

  @Test
  fun animationOptionPicksTheTransition() {
    assertEquals(TransitionKind.FADE, StackPlan.push(StackAnimation.FADE, true).incomingEnter)
    assertEquals(TransitionKind.NONE, StackPlan.push(StackAnimation.NONE, true).incomingEnter)
    assertEquals(TransitionKind.NONE, StackPlan.push(StackAnimation.NONE, true).incomingReturn)
    assertEquals(StackAnimation.FADE, StackAnimation.of("fade"))
    assertEquals(StackAnimation.NONE, StackAnimation.of("none"))
    assertEquals(StackAnimation.DEFAULT, StackAnimation.of("default"))
    // slide_from_bottom is mapped to default by the navigator; anything unknown is the default too.
    assertEquals(StackAnimation.DEFAULT, StackAnimation.of("slide_from_bottom"))
    assertEquals(StackAnimation.DEFAULT, StackAnimation.of(null))
  }

  @Test
  fun popUsesTheLeavingTopsAnimationBackward() {
    val pop = StackPlan.pop(StackAnimation.DEFAULT, animated = true)
    assertEquals(TransitionKind.AXIS_BACKWARD, pop.incomingReturn)
    assertEquals(TransitionKind.AXIS_BACKWARD, pop.outgoingReenter)
    assertEquals(TransitionKind.NONE, StackPlan.pop(StackAnimation.DEFAULT, animated = false).incomingReturn)
  }

  @Test
  fun replaceAsPushOrAsPop() {
    val asPush = StackPlan.replace(StackAnimation.DEFAULT, asPop = false, animated = true)
    assertEquals(TransitionKind.AXIS_FORWARD, asPush.incomingEnter)
    assertEquals(TransitionKind.AXIS_FORWARD, asPush.outgoingExit)
    val asPop = StackPlan.replace(StackAnimation.DEFAULT, asPop = true, animated = true)
    assertEquals(TransitionKind.AXIS_BACKWARD, asPop.incomingEnter)
    assertEquals(TransitionKind.AXIS_BACKWARD, asPop.outgoingExit)
    // Either way the new top's own pop goes backward.
    assertEquals(TransitionKind.AXIS_BACKWARD, asPush.incomingReturn)
    assertEquals(TransitionKind.AXIS_BACKWARD, asPop.incomingReturn)
  }

  @Test
  fun nativelyPoppedAreTheListedScreensThatLeft() {
    val listed = setOf("a", "b", "c")
    assertEquals(listOf("c"), StackPlan.nativelyPopped(listOf("a", "b", "c"), listOf("a", "b")) { it in listed })
    assertEquals(listOf("b", "c"), StackPlan.nativelyPopped(listOf("a", "b", "c"), listOf("a")) { it in listed })
    // A screen JavaScript already removed (inactive) is not a native pop.
    assertEquals(emptyList<String>(), StackPlan.nativelyPopped(listOf("a", "b"), listOf("a")) { it == "a" })
    // A cancelled predictive back leaves the stack as it was: nothing.
    assertEquals(emptyList<String>(), StackPlan.nativelyPopped(listOf("a", "b"), listOf("a", "b")) { true })
  }

  @Test
  fun hostTakesBackOnlyWhenEveryConditionHolds() {
    assertTrue(StackPlan.hostTakesBack(depth = 2, backEnabled = true, topGestureEnabled = true, shown = true, transitioning = false))
    // At the root: React Native's callback (JavaScript, then the system's back-to-home).
    assertFalse(StackPlan.hostTakesBack(1, true, true, true, false))
    // A JavaScript back consumer (sheet, menu, Modal, keyboard) or prevent-remove clears backEnabled.
    assertFalse(StackPlan.hostTakesBack(2, false, true, true, false))
    // gestureEnabled: false leaves back to JavaScript.
    assertFalse(StackPlan.hostTakesBack(2, true, false, true, false))
    // A stack in an unselected tab never takes back.
    assertFalse(StackPlan.hostTakesBack(3, true, true, false, false))
    assertFalse(StackPlan.hostTakesBack(3, true, true, true, true))
  }

  @Test
  fun innermostOpenStackTakesBack() {
    // Outer open, inner (in the outer's top screen) open: the inner takes it, the outer does not.
    assertTrue(StackPlan.innermostTakesBack(ownGate = true, innerTakesBack = false))
    assertFalse(StackPlan.innermostTakesBack(ownGate = true, innerTakesBack = true))
    assertFalse(StackPlan.innermostTakesBack(ownGate = false, innerTakesBack = false))
  }

  @Test
  fun backCallbackYieldsToTheKeyboard() {
    // Keyboard up: off whatever the stack says, so the IME's callback hides it (no pop, no predictive preview).
    assertFalse(StackPlan.backCallbackEnabled(takesBack = true, imeVisible = true, inGesture = false))
    assertFalse(StackPlan.backCallbackEnabled(takesBack = false, imeVisible = true, inGesture = false))
    // Keyboard down: as the stack's gate (backEnabled) says.
    assertTrue(StackPlan.backCallbackEnabled(takesBack = true, imeVisible = false, inGesture = false))
    assertFalse(StackPlan.backCallbackEnabled(takesBack = false, imeVisible = false, inGesture = false))
    // A gesture it began keeps it on until its end, keyboard or not.
    assertTrue(StackPlan.backCallbackEnabled(takesBack = false, imeVisible = true, inGesture = true))
  }

  @Test
  fun backArrowAndItsOutcome() {
    assertFalse(StackPlan.showsBackArrow(0, true))
    assertTrue(StackPlan.showsBackArrow(1, true))
    assertFalse(StackPlan.showsBackArrow(1, false))
    assertEquals(BackButtonOutcome.POP, StackPlan.backButtonOutcome(canPop = true, isTop = true, depth = 2, transitioning = false))
    assertEquals(BackButtonOutcome.PREVENTED, StackPlan.backButtonOutcome(canPop = false, isTop = true, depth = 2, transitioning = false))
    assertEquals(BackButtonOutcome.IGNORE, StackPlan.backButtonOutcome(true, isTop = false, depth = 2, transitioning = false))
    assertEquals(BackButtonOutcome.IGNORE, StackPlan.backButtonOutcome(true, true, depth = 1, transitioning = false))
    assertEquals(BackButtonOutcome.IGNORE, StackPlan.backButtonOutcome(true, true, depth = 2, transitioning = true))
  }

  @Test
  fun restoredHostFragmentRemovesItself() {
    assertTrue(StackRestore.removesItself(boundToHost = false))
    assertFalse(StackRestore.removesItself(boundToHost = true))
  }

  @Test
  fun theSafeAreaFrameIsTheLaidOutOneNotWhereAnAnimatedAncestorIsMidFlight() {
    // The container's parent at (0, 0) in a presented route laid out at the window's top, sliding up by a translation
    // the chain does not carry: its laid-out origin is (0, 0), not the 690 dp still below the window mid-animation.
    assertEquals(0 to 0, StackPlan.layoutOrigin(listOf(StackPlan.LaidOut(0, 0), StackPlan.LaidOut(0, 0), StackPlan.LaidOut(0, 0))))
    // Nested offsets add up; a scrolled parent subtracts its scroll.
    assertEquals(30 to 140, StackPlan.layoutOrigin(listOf(StackPlan.LaidOut(10, 100), StackPlan.LaidOut(20, 60, parentScrollY = 20))))
  }

  @Test
  fun aHiddenAppBarHasNoFrameSoItTakesNoTaps() {
    assertEquals(304, StackPlan.barFrameHeight(true, 304))
    assertEquals(0, StackPlan.barFrameHeight(false, 304))
  }

  @Test
  fun backPreviewShrinkSetsTheTopsReturnAndKeepsTheRevealedScreenStill() {
    val push = StackPlan.push(StackAnimation.DEFAULT, animated = true, shrinkBack = true)
    assertEquals(TransitionKind.AXIS_FORWARD, push.incomingEnter)
    assertEquals(TransitionKind.SHRINK, push.incomingReturn)
    assertEquals(TransitionKind.HOLD, push.outgoingReenter)
    val pop = StackPlan.pop(StackAnimation.DEFAULT, animated = true, shrinkBack = true)
    assertEquals(TransitionKind.SHRINK, pop.incomingReturn)
    assertEquals(TransitionKind.HOLD, pop.outgoingReenter)
    assertEquals(TransitionKind.NONE, StackPlan.pop(StackAnimation.DEFAULT, animated = false, shrinkBack = true).incomingReturn)
    // Without it the default stays the shared axis.
    assertEquals(TransitionKind.AXIS_BACKWARD, StackPlan.push(StackAnimation.DEFAULT, animated = true).incomingReturn)
    assertEquals(ScreenOptions().with("backPreview", "shrink").backPreviewShrink, true)
    assertEquals(ScreenOptions().with("backPreview", "unknown").backPreviewShrink, false)
  }

  @Test
  fun backPreviewCurvesFollowTheKotlinViewer() {
    assertEquals(1f, BackPreview.scale(0f), 1e-6f)
    assertEquals(0.95f, BackPreview.scale(0.5f), 1e-6f)
    assertEquals(0.9f, BackPreview.scale(1f), 1e-6f)
    assertEquals(0.03f, BackPreview.shift(0.5f), 1e-6f)
    assertEquals(1f, BackPreview.corner(0.25f), 1e-6f)
    assertEquals(0.4f, BackPreview.corner(0.1f), 1e-6f)
    assertEquals(1f, BackPreview.alpha(0.6f), 1e-6f)
    assertEquals(0f, BackPreview.alpha(1f), 1e-6f)
  }

  private fun slot(tag: String, route: String, mounted: Boolean = true) = StackPlan.Slot(tag, route, mounted)

  @Test
  fun aRootReactMountedAnewForTheSameRouteIsAdoptedInPlaceNotAReset() {
    // The cold link's first mount: the root's appearance went from unset to light, React replaced its native screen
    // (astryx-screen-1 -> astryx-screen-7); the top (astryx-screen-2) is the same view. Before: read as a reset that
    // removed and re-added both screens, and the top came back blank.
    val current = listOf(slot("astryx-screen-1", "home-k", mounted = false), slot("astryx-screen-2", "link-k"))
    val desired = listOf(slot("astryx-screen-7", "home-k"), slot("astryx-screen-2", "link-k"))
    assertEquals(listOf(0), StackPlan.remounted(current, desired))
    // Once adopted, the stack is unchanged.
    assertEquals(StackChange.NONE, StackPlan.classify(listOf("astryx-screen-1", "astryx-screen-2"), listOf("astryx-screen-1", "astryx-screen-2")))
    // Before the adoption the same lists were a reset.
    assertEquals(StackChange.SET, StackPlan.classify(current.map { it.tag }, desired.map { it.tag }))
  }

  @Test
  fun onlyTheSameRouteWhoseOldScreenIsGoneIsAdopted() {
    // A different route at that position: a real reset, nothing adopted.
    assertEquals(emptyList<Int>(), StackPlan.remounted(listOf(slot("s1", "home-k", mounted = false)), listOf(slot("s9", "other-k"))))
    // The old screen still mounted (two screens for one route in React's list): not a remount.
    assertEquals(emptyList<Int>(), StackPlan.remounted(listOf(slot("s1", "home-k", mounted = true)), listOf(slot("s9", "home-k"))))
    // The new view is already in the stack elsewhere (a move, not a remount).
    assertEquals(emptyList<Int>(), StackPlan.remounted(listOf(slot("s1", "a", mounted = false), slot("s2", "b")), listOf(slot("s2", "a"), slot("s3", "b"))))
    // No route key: never adopted.
    assertEquals(emptyList<Int>(), StackPlan.remounted(listOf(slot("s1", "", mounted = false)), listOf(slot("s9", ""))))
    // Past the shorter list: nothing.
    assertEquals(emptyList<Int>(), StackPlan.remounted(listOf(slot("s1", "a")), listOf(slot("s1", "a"), slot("s2", "b"))))
  }

  @Test
  fun aStackScreenViewTakenOutUnderItsFragmentIsPutBack() {
    // The newer fragment of a screen resumed, but the older one's removal took the shared view out of the container.
    assertTrue(StackPlan.needsReattach(hasView = true, viewHasParent = false, added = true, removing = false))
    // On screen already, or the fragment leaving / gone, or no view: nothing to do.
    assertFalse(StackPlan.needsReattach(hasView = true, viewHasParent = true, added = true, removing = false))
    assertFalse(StackPlan.needsReattach(hasView = true, viewHasParent = false, added = true, removing = true))
    assertFalse(StackPlan.needsReattach(hasView = true, viewHasParent = false, added = false, removing = false))
    assertFalse(StackPlan.needsReattach(hasView = false, viewHasParent = false, added = true, removing = false))
  }

  @Test
  fun aNewScreenFocusesFirstTheViewNearestItsTopThenItsStartEdge() {
    val frames = listOf(StackPlan.FocusFrame(top = 1716, left = 0, right = 1080), StackPlan.FocusFrame(top = 147, left = 900, right = 1000), StackPlan.FocusFrame(top = 147, left = 780, right = 880), StackPlan.FocusFrame(top = 473, left = 32, right = 860))
    // The header's first control, not the row far down the list that turned focusable first.
    assertEquals(2, StackPlan.initialFocus(frames, rtl = false))
    // Right to left: the control nearest the right edge on the top row.
    assertEquals(1, StackPlan.initialFocus(frames, rtl = true))
    assertEquals(null, StackPlan.initialFocus(emptyList(), rtl = false))
  }
}
