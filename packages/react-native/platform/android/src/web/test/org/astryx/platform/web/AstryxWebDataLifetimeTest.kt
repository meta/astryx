// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the web data lifetime rule (AstryxWebDataLifetime; the iOS twin is AstryxWebDataLifetimeTests.mm, the
// same vectors): per namespace, under `clearsWhenLastViewCloses`, the first shared-store view up writes the pending
// mark, the last one to go schedules a clear that runs only if no view came up in the meantime, a clear with no view up
// removes the mark, `clear()` runs whatever the count, and the start sweep clears only namespaces with no live view.
// With the policy off nothing is scheduled or marked.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AstryxWebDataLifetimeTest {
  private val scheduled = ArrayList<() -> Unit>()
  private val clears = ArrayList<String>()
  private val marks = ArrayList<String>()
  private var clearError: String? = null
  private lateinit var rule: AstryxWebDataLifetime

  @Before
  fun setUp() {
    rule =
        AstryxWebDataLifetime(
            schedule = { block -> scheduled.add(block) },
            clear = { namespace, done ->
              clears.add(namespace)
              done(clearError)
            },
            mark = { namespace, pending -> marks.add("${if (pending) "mark" else "unmark"}:$namespace") },
        )
  }

  private fun runScheduled() {
    val blocks = ArrayList(scheduled)
    scheduled.clear()
    blocks.forEach { it() }
  }

  @Test
  fun policyOffCountsViewsAndDoesNothingElse() {
    rule.viewOpened("app")
    rule.viewOpened("app")
    assertEquals(2, rule.liveViews("app"))
    rule.viewClosed("app")
    rule.viewClosed("app")
    assertEquals(0, rule.liveViews("app"))
    // One close too many (a view that was never counted) is ignored.
    rule.viewClosed("app")
    assertEquals(0, rule.liveViews("app"))
    assertTrue(scheduled.isEmpty())
    assertTrue(clears.isEmpty())
    assertTrue(marks.isEmpty())
  }

  @Test
  fun lastViewClosingUnderThePolicyClearsAfterAScheduleAndUnmarks() {
    rule.setPolicy(true, "app")
    assertTrue(rule.policy("app"))
    rule.viewOpened("app")
    assertEquals(listOf("mark:app"), marks)
    rule.viewOpened("app")
    assertEquals("marked once", listOf("mark:app"), marks)
    rule.viewClosed("app")
    assertEquals("one view still up: nothing scheduled", 0, scheduled.size)
    rule.viewClosed("app")
    assertEquals(1, scheduled.size)
    assertTrue("the clear waits for the schedule", clears.isEmpty())
    runScheduled()
    assertEquals(listOf("app"), clears)
    assertEquals(listOf("mark:app", "unmark:app"), marks)
  }

  @Test
  fun aViewReplacedBeforeTheScheduleRunsCancelsTheClear() {
    rule.setPolicy(true, "app")
    rule.viewOpened("app")
    rule.viewClosed("app")
    assertEquals(1, scheduled.size)
    // The same frame mounts the replacement (a `key` change): the scheduled clear finds a view up and does nothing.
    rule.viewOpened("app")
    runScheduled()
    assertTrue(clears.isEmpty())
    assertEquals("still marked: a view is up", listOf("mark:app"), marks)
    // And a close after that schedules again.
    rule.viewClosed("app")
    runScheduled()
    assertEquals(listOf("app"), clears)
  }

  @Test
  fun aStaleScheduleAfterOpenAndCloseAgainClearsOnce() {
    rule.setPolicy(true, "app")
    rule.viewOpened("app")
    rule.viewClosed("app")
    rule.viewOpened("app")
    rule.viewClosed("app")
    assertEquals(2, scheduled.size)
    runScheduled()
    assertEquals("the first schedule is stale (its generation moved on); the second clears", listOf("app"), clears)
  }

  @Test
  fun namespacesAreCountedApart() {
    rule.setPolicy(true, "app")
    rule.setPolicy(true, "preview-0123456789abcdef")
    rule.viewOpened("app")
    rule.viewOpened("preview-0123456789abcdef")
    rule.viewClosed("preview-0123456789abcdef")
    runScheduled()
    assertEquals("the app's view is still up: only the project's store is cleared", listOf("preview-0123456789abcdef"), clears)
    assertEquals(1, rule.liveViews("app"))
    assertEquals(listOf("mark:app", "mark:preview-0123456789abcdef", "unmark:preview-0123456789abcdef"), marks)
  }

  @Test
  fun policySetWhileAViewIsUpMarksAtOnceAndPolicyOffStopsClearing() {
    rule.viewOpened("app")
    assertTrue(marks.isEmpty())
    rule.setPolicy(true, "app")
    assertEquals(listOf("mark:app"), marks)
    rule.setPolicy(false, "app")
    assertEquals("policy off: the mark goes, so no start sweep wipes a store the app chose to keep", listOf("mark:app", "unmark:app"), marks)
    rule.viewClosed("app")
    runScheduled()
    assertTrue("policy off: the last close clears nothing", clears.isEmpty())
  }

  @Test
  fun explicitClearRunsWhateverTheCountAndUnmarksOnlyWhenNoViewIsUp() {
    rule.setPolicy(true, "app")
    rule.viewOpened("app")
    var result: String? = "pending"
    rule.clearNamespace("app") { error -> result = error ?: "" }
    assertEquals("", result)
    assertEquals(listOf("app"), clears)
    assertEquals("a view is still up: the mark stays", listOf("mark:app"), marks)
    rule.viewClosed("app")
    runScheduled()
    assertEquals(listOf("mark:app", "unmark:app"), marks)
    // A failed clear keeps the mark (the next start sweeps) and reports.
    clearError = "WebView refused"
    rule.viewOpened("app")
    rule.viewClosed("app")
    runScheduled()
    assertEquals("mark:app", marks.last())
  }

  @Test
  fun startSweepClearsPendingNamespacesWithoutALiveView() {
    rule.viewOpened("app")
    rule.sweepPending(listOf("app", "preview-0123456789abcdef"))
    assertEquals("the app has a view up already: left to its own close", listOf("preview-0123456789abcdef"), clears)
    assertEquals(listOf("unmark:preview-0123456789abcdef"), marks)
  }

  @Test
  fun markFileNamesAreTheNamespacesOnly() {
    assertTrue(AstryxWebDataLifetime.isFileName("app"))
    assertTrue(AstryxWebDataLifetime.isFileName("preview-0123456789abcdef"))
    assertFalse(AstryxWebDataLifetime.isFileName(""))
    assertFalse(AstryxWebDataLifetime.isFileName("../app"))
    assertFalse(AstryxWebDataLifetime.isFileName("App"))
    assertFalse(AstryxWebDataLifetime.isFileName("a".repeat(65)))
  }

  @Test
  fun aSessionRecordKeepsPageStorageUnlessToldOtherwise() {
    assertTrue(WebSessionRecord("app", emptyList(), true, null, null).allowsPageStorage)
    assertFalse(WebSessionRecord("app", emptyList(), true, null, null, allowsPageStorage = false).allowsPageStorage)
  }
}
