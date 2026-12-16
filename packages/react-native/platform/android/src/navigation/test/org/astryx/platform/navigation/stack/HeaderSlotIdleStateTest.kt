// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class HeaderSlotIdleStateTest {
  /**
   * The idle loop on Android Home: the slot sends its content offset, the commit comes back as an UPDATE_STATE mount
   * with a new wrapper for the same view, and the bar lays out at the same place. Before the fix every new wrapper
   * re-sent the offset (one Fabric UPDATE_STATE per frame, ~4% CPU on an idle Home); now an idle slot sends once.
   */
  private fun idleSends(sender: SlotOffsetSender, offset: ContentOffset, echoes: Int): Int {
    var sends = 0
    sender.wrapperArrived(present = true) // the mount that creates the view
    if (sender.report(offset) != null) sends++ // the bar's first layout
    repeat(echoes) {
      // A send commits and mounts UPDATE_STATE: a new wrapper for the same view.
      if (sender.wrapperArrived(present = true) != null) sends++ else return sends
    }
    return sends
  }

  @Test
  fun anIdleHeaderSlotSendsItsOffsetOnceNotOnEveryUpdateStateMount() {
    assertEquals(1, idleSends(SlotOffsetSender(), ContentOffset(379.43f, 67.81f), echoes = 1000))
  }

  @Test
  fun theBarLayingOutAtTheSamePlaceSendsNothing() {
    val sender = SlotOffsetSender()
    sender.wrapperArrived(present = true)
    assertEquals(ContentOffset(379.43f, 67.81f), sender.report(ContentOffset(379.43f, 67.81f)))
    repeat(5) {
      assertNull(sender.wrapperArrived(present = true))
      assertNull(sender.report(ContentOffset(379.43f, 67.81f)))
      assertNull(sender.report(ContentOffset(379.6f, 67.7f))) // px↔dp rounding is not a move
    }
  }

  @Test
  fun realMovesStillReachTheShadowNode() {
    val sender = SlotOffsetSender()
    sender.wrapperArrived(present = true)
    assertEquals(ContentOffset(411.43f, 32f), sender.report(ContentOffset(411.43f, 32f)))
    assertNull(sender.wrapperArrived(present = true))
    // Large title collapse, rotation, insets: each new place is sent once.
    assertEquals(ContentOffset(379.43f, 67.81f), sender.report(ContentOffset(379.43f, 67.81f)))
    assertNull(sender.wrapperArrived(present = true))
    assertEquals(ContentOffset(843.43f, 24f), sender.report(ContentOffset(843.43f, 24f)))
    assertNull(sender.report(ContentOffset(843.43f, 24f)))
  }

  @Test
  fun anOffsetReportedBeforeAnyWrapperIsSentOnTheFirstWrapper() {
    val sender = SlotOffsetSender()
    assertNull(sender.report(ContentOffset(16f, 8f))) // nothing to send to yet
    assertEquals(ContentOffset(16f, 8f), sender.wrapperArrived(present = true))
    assertNull(sender.wrapperArrived(present = true))
  }

  @Test
  fun aWrapperAfterNoneResendsTheLatestOffset() {
    val sender = SlotOffsetSender()
    sender.wrapperArrived(present = true)
    assertEquals(ContentOffset(16f, 8f), sender.report(ContentOffset(16f, 8f)))
    assertNull(sender.wrapperArrived(present = false))
    assertEquals(ContentOffset(16f, 8f), sender.wrapperArrived(present = true)) // a fresh shadow node starts from its own state
  }
}
