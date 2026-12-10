// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation

import org.astryx.platform.navigation.stack.ScreenMetrics
import org.astryx.platform.navigation.tabs.TabSize
import org.astryx.platform.safeArea.SafeAreaEdges
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class StateFeedbackGateTest {
  /**
   * The idle loop: each state update commits and comes back as an UPDATE_STATE mount with a new wrapper, and the view
   * then measures the same size again. Before the fix every new wrapper re-sent the value (~1,000 updates/s on an idle
   * Home); now an idle screen sends once.
   */
  private fun <T : Any> idleUpdates(gate: StateFeedbackGate<T>, value: T, echoes: Int): Int {
    var updates = 0
    gate.wrapperArrived(present = true) // the mount that creates the view; the view then sends through offer()
    repeat(echoes) {
      if (gate.offer(value)) updates++ else return updates
      // The update's commit mounts UPDATE_STATE: a new wrapper for the same view, then the same measurement.
      gate.wrapperArrived(present = true)
    }
    return updates
  }

  @Test
  fun anIdleStackScreenSendsItsStateOnceNotOnEveryUpdateStateMount() {
    val gate = StateFeedbackGate<ScreenMetrics> { sent, next -> next.differsFrom(sent) }
    val metrics = ScreenMetrics(411f, 914f, SafeAreaEdges(24f, 0f, 48f, 0f))
    assertEquals(1, idleUpdates(gate, metrics, echoes = 1000))
  }

  @Test
  fun anIdleTabScreenOrAccessorySendsItsSizeOnce() {
    val gate = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }
    assertEquals(1, idleUpdates(gate, TabSize(411f, 800f), echoes = 1000))
  }

  @Test
  fun aNewWrapperForTheSameViewDoesNotResendAnUnchangedValue() {
    val gate = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }
    assertTrue(gate.wrapperArrived(present = true))
    assertTrue(gate.offer(TabSize(411f, 800f)))
    repeat(5) {
      assertFalse(gate.wrapperArrived(present = true))
      assertFalse(gate.offer(TabSize(411f, 800f)))
      assertFalse(gate.offer(TabSize(411.3f, 800.2f))) // px↔dp rounding is not a change
    }
  }

  @Test
  fun realSizeChangesStillReachTheShadowNode() {
    val gate = StateFeedbackGate<ScreenMetrics> { sent, next -> next.differsFrom(sent) }
    val portrait = ScreenMetrics(411f, 914f, SafeAreaEdges(24f, 0f, 48f, 0f))
    assertTrue(gate.wrapperArrived(present = true))
    assertTrue(gate.offer(portrait))
    assertFalse(gate.wrapperArrived(present = true))
    // Rotation.
    val landscape = ScreenMetrics(914f, 411f, SafeAreaEdges(0f, 48f, 0f, 24f))
    assertTrue(gate.offer(landscape))
    assertFalse(gate.offer(landscape))
    // Keyboard (bottom inset), then it hides.
    val keyboard = landscape.copy(insets = SafeAreaEdges(0f, 48f, 280f, 24f))
    assertTrue(gate.offer(keyboard))
    assertTrue(gate.offer(landscape))
    // Top bar only (the event's field) counts as a change too, as before.
    assertTrue(gate.offer(landscape.copy(topBarBottom = 64f)))
  }

  @Test
  fun aWrapperAfterNoneResendsTheLatestValue() {
    val gate = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }
    assertFalse(gate.offer(TabSize(411f, 800f))) // no wrapper yet: nothing to send to
    assertTrue(gate.wrapperArrived(present = true))
    assertTrue(gate.offer(TabSize(411f, 800f)))
    assertFalse(gate.wrapperArrived(present = false))
    assertTrue(gate.wrapperArrived(present = true)) // a fresh shadow node starts from its own state
    assertTrue(gate.offer(TabSize(411f, 800f)))
  }

  @Test
  fun aStateThatAlreadyHoldsTheValueIsNotSentAgain() {
    val gate = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }
    assertTrue(gate.wrapperArrived(present = true))
    assertTrue(gate.alreadyHolds(TabSize(411f, 800f))) // seeded by the host's size in C++
    assertFalse(gate.offer(TabSize(411f, 800f)))
    assertTrue(gate.offer(TabSize(411f, 700f)))
  }

  @Test
  fun aWrapperShowingAnOlderValueAfterASendProvesNothing() {
    val gate = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }
    assertTrue(gate.wrapperArrived(present = true))
    assertTrue(gate.offer(TabSize(411f, 914f)))
    assertTrue(gate.offer(TabSize(411f, 838f)))
    assertFalse(gate.wrapperArrived(present = true)) // the echo of the 914 update, 838 still in flight
    assertFalse(gate.alreadyHolds(TabSize(411f, 914f)))
    assertTrue(gate.offer(TabSize(411f, 914f)))
  }
}
