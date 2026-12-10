// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.tabs

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A tab screen's size state under Fabric's ordering: each `updateState` commits later and comes back as an UPDATE_STATE
 * mount whose new wrapper shows THAT update's data, so a wrapper can show a size older than one still in flight. The
 * shadow node ends at the last size sent; the screen's React content (a nested stack, its pages) lays out at it.
 *
 * Android Gallery (API 36): the tabs host's content was briefly shorter while the showcase route laid out
 * (838.5 dp of 914), then full height again; about half the launches kept 838.5 dp in the tab's state, so the nested
 * stack and the Select toolbar pinned to its bottom ended 199 px above the window's bottom (behind or above the bar).
 */
class TabSizeSenderTest {
  /** The shadow node: updates in flight in order, the state it holds, and the wrapper the view has now. */
  private class Fabric(seed: TabSize?) {
    val inFlight = ArrayDeque<TabSize>()
    var committed: TabSize? = seed
    /** The state data of the wrapper the view holds (what `StateWrapper.stateData` reads). */
    var wrapperData: TabSize? = seed

    fun send(size: TabSize) = inFlight.addLast(size)

    /** The next update commits and its UPDATE_STATE mount hands the view a new wrapper with that data. */
    fun deliverEcho(sender: TabSizeSender) {
      val size = inFlight.removeFirst()
      committed = size
      wrapperData = size
      sender.wrapperArrived(present = true)
    }

    fun drain(sender: TabSizeSender) {
      while (inFlight.isNotEmpty()) deliverEcho(sender)
    }
  }

  private fun measure(sender: TabSizeSender, fabric: Fabric, size: TabSize): Boolean {
    val send = sender.shouldSend(size, fabric.wrapperData)
    if (send) fabric.send(size)
    return send
  }

  private val full = TabSize(411.4f, 914.3f)
  private val short = TabSize(411.4f, 838.5f)

  @Test
  fun aSizeBackToOneAnOlderWrapperShowsIsSentWhileAnotherUpdateIsInFlight() {
    val sender = TabSizeSender()
    val fabric = Fabric(seed = null)
    assertTrue(sender.wrapperArrived(present = true))
    assertTrue(measure(sender, fabric, full))
    // The host's content is briefly shorter (the route around the tabs laying out), then full height again, while the
    // first update's echo arrives in between.
    assertTrue(measure(sender, fabric, short))
    fabric.deliverEcho(sender) // its wrapper shows `full`, but `short` is still in flight
    assertTrue("full height must be sent again: `short` is still in flight", measure(sender, fabric, full))
    fabric.drain(sender)
    assertEquals(full, fabric.committed)
  }

  @Test
  fun theNodeAlwaysEndsAtTheLastMeasuredSizeWhateverTheEchoTiming() {
    // Every point at which the echoes can arrive between three layouts (full → short → full).
    for (echoesAfterFirst in 0..1) for (echoesAfterSecond in 0..2) {
      val sender = TabSizeSender()
      val fabric = Fabric(seed = null)
      sender.wrapperArrived(present = true)
      measure(sender, fabric, full)
      repeat(echoesAfterFirst) { if (fabric.inFlight.isNotEmpty()) fabric.deliverEcho(sender) }
      measure(sender, fabric, short)
      repeat(echoesAfterSecond) { if (fabric.inFlight.isNotEmpty()) fabric.deliverEcho(sender) }
      measure(sender, fabric, full)
      fabric.drain(sender)
      assertEquals("echoes $echoesAfterFirst/$echoesAfterSecond", full, fabric.committed)
    }
  }

  @Test
  fun aFreshNodeSeededWithTheSizeSendsNothingAndAnIdleScreenStaysQuiet() {
    val sender = TabSizeSender()
    val fabric = Fabric(seed = full) // the C++ node already holds the host's size
    assertTrue(sender.wrapperArrived(present = true))
    assertFalse(measure(sender, fabric, full))
    // Idle: UPDATE_STATE mounts for other reasons hand new wrappers with the same data; nothing is sent.
    repeat(1000) {
      assertFalse(sender.wrapperArrived(present = true))
      assertFalse(measure(sender, fabric, full))
    }
    assertTrue(fabric.inFlight.isEmpty())
  }

  @Test
  fun anIdleScreenSendsItsSizeOnceThroughItsOwnEchoes() {
    val sender = TabSizeSender()
    val fabric = Fabric(seed = null)
    sender.wrapperArrived(present = true)
    var updates = 0
    repeat(1000) {
      if (measure(sender, fabric, full)) updates++
      if (fabric.inFlight.isNotEmpty()) fabric.deliverEcho(sender)
    }
    assertEquals(1, updates)
  }
}
