// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test of the screen-capture hold rules: ref counting (the flag with the first hold, gone with the last, never a
// negative count), the re-apply on an activity's resume (a re-created activity gets the flag while holds remain), the
// sync actions over the front window, and the app-set flag rule the shared counter keeps (AstryxSecureWindow).
package org.astryx.platform.screenCapture

import org.astryx.platform.AstryxSecureWindow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxScreenCaptureRuleTest {
  @Test
  fun theFlagComesWithTheFirstHoldAndGoesWithTheLast() {
    var count = 0
    assertFalse(AstryxScreenCaptureRule.flagWanted(count))
    count = AstryxScreenCaptureRule.next(count, +1)
    assertTrue("the first hold sets it", AstryxScreenCaptureRule.flagWanted(count))
    count = AstryxScreenCaptureRule.next(count, +1)
    count = AstryxScreenCaptureRule.next(count, -1)
    assertTrue("one hold left keeps it", AstryxScreenCaptureRule.flagWanted(count))
    count = AstryxScreenCaptureRule.next(count, -1)
    assertFalse("the last release clears it", AstryxScreenCaptureRule.flagWanted(count))
    assertEquals("a release past zero stays at zero", 0, AstryxScreenCaptureRule.next(count, -1))
  }

  @Test
  fun anActivityThatResumesGetsTheFlagWhileHoldsRemain() {
    // The count is process-wide; a re-created activity (configuration change, process kept) starts with a fresh window.
    assertTrue(AstryxScreenCaptureRule.reappliesOnResume(1))
    assertTrue(AstryxScreenCaptureRule.reappliesOnResume(3))
    assertFalse(AstryxScreenCaptureRule.reappliesOnResume(0))
  }

  @Test
  fun theSyncActionFollowsTheCountAndWhereTheHoldIs() {
    // Holds wanted: on the front window already → keep; elsewhere or nowhere with a front → acquire; no front → none (no-window).
    assertEquals("keep", AstryxScreenCaptureRule.action(1, holdOnFront = true, holdElsewhere = false, hasFront = true))
    assertEquals("acquire", AstryxScreenCaptureRule.action(1, holdOnFront = false, holdElsewhere = false, hasFront = true))
    assertEquals("acquire", AstryxScreenCaptureRule.action(1, holdOnFront = false, holdElsewhere = true, hasFront = true))
    assertEquals("none", AstryxScreenCaptureRule.action(1, holdOnFront = false, holdElsewhere = false, hasFront = false))
    // No holds: release whatever is held, else nothing.
    assertEquals("release", AstryxScreenCaptureRule.action(0, holdOnFront = true, holdElsewhere = false, hasFront = true))
    assertEquals("release", AstryxScreenCaptureRule.action(0, holdOnFront = false, holdElsewhere = true, hasFront = false))
    assertEquals("none", AstryxScreenCaptureRule.action(0, holdOnFront = false, holdElsewhere = false, hasFront = true))
  }

  @Test
  fun aRuntimeThatGoesAwayTakesItsHoldsWithItAndNeverLowersAnothers() {
    val ledger = AstryxScreenCaptureLedger()
    val appRuntime = Any()
    val reloadedRuntime = Any()
    assertEquals(1, ledger.change(appRuntime, +1))
    assertEquals(3, ledger.change(appRuntime, +2))
    assertEquals(4, ledger.change(reloadedRuntime, +1))
    // A release past its own holds changes nothing: one runtime cannot cancel another's hold.
    assertEquals(3, ledger.change(reloadedRuntime, -1))
    assertEquals(3, ledger.change(reloadedRuntime, -1))
    assertEquals(0, ledger.tally(reloadedRuntime))
    assertEquals(3, ledger.tally(appRuntime))
    // The runtime goes away without running its cleanups (a JS reload): its holds go with it; the count is the others'.
    assertEquals(4, ledger.change(reloadedRuntime, +1))
    assertEquals(1, ledger.forget(appRuntime))
    assertEquals(1, ledger.total())
    assertEquals(0, ledger.forget(reloadedRuntime))
    assertFalse("no holds left: the flag goes", AstryxScreenCaptureRule.flagWanted(ledger.total()))
  }

  @Test
  fun aFlagTheAppSetItselfIsLeftAloneByTheLastRelease() {
    // The shared per-window counter's rule (the web view's preventsCapture uses the same one).
    assertFalse("the app set it before the first hold: keep it", AstryxSecureWindow.clearsOnLastRelease(wasSecureBeforeFirstHold = true))
    assertTrue("the holds set it: clear it", AstryxSecureWindow.clearsOnLastRelease(wasSecureBeforeFirstHold = false))
  }
}
