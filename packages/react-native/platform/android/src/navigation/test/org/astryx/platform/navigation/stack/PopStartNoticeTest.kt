// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Test

/** AstryxStackHost revision 3: onPopStart on the leaving screen comes before the pop's transaction, once per pop. */
class PopStartNoticeTest {
  private val log = mutableListOf<String>()
  private val notice = PopStartNotice<String>(emit = { screen, source -> log += "popStart $screen $source" }, emitCancel = { log += "gestureCancel $it" })

  @Test
  fun aGestureAnnouncesBeforeTheBridgePreparesThePop() {
    notice.started("detail", "gesture") { log += "transaction" }
    notice.pressed("detail") { log += "commit" }
    assertEquals(listOf("popStart detail gesture", "transaction", "commit"), log)
  }

  @Test
  fun aPressWithoutAGestureIsAKeyAnnouncedBeforePopBackStack() {
    notice.pressed("detail") { log += "transaction" }
    assertEquals(listOf("popStart detail key", "transaction"), log)
  }

  @Test
  fun theBackArrowIsAButtonAnnouncedBeforePopBackStack() {
    notice.button("detail") { log += "transaction" }
    assertEquals(listOf("popStart detail button", "transaction"), log)
  }

  @Test
  fun aCancelledGestureWithATransactionLeavesTheCancelToTheFragmentManager() {
    notice.started("detail", "gesture") { log += "transaction" }
    notice.cancelled(transactionBegan = true) { log += "cancel transaction" }
    assertEquals(listOf("popStart detail gesture", "transaction", "cancel transaction"), log)
  }

  @Test
  fun aCancelledGestureWithoutATransactionReportsGestureCancelItself() {
    notice.started("detail", "gesture") {}
    notice.cancelled(transactionBegan = false) { log += "cancel transaction" }
    assertEquals(listOf("popStart detail gesture", "gestureCancel detail"), log)
  }

  @Test
  fun eachPopIsAnnouncedOnceAndTheNextPressIsAnnouncedAgain() {
    notice.started("c", "gesture") {}
    notice.pressed("c") { log += "pop c" }
    notice.pressed("b") { log += "pop b" }
    assertEquals(listOf("popStart c gesture", "pop c", "popStart b key", "pop b"), log)
  }

  @Test
  fun aCancelThenAPressAnnouncesThePressAsAKey() {
    notice.started("detail", "gesture") {}
    notice.cancelled(transactionBegan = true) {}
    notice.pressed("detail") {}
    assertEquals(listOf("popStart detail gesture", "popStart detail key"), log)
  }

  @Test
  fun anEdgeSwipeIsAGestureAndAnyOtherStartIsAKey() {
    assertEquals("gesture", PopStartNotice.startSource(0))
    assertEquals("gesture", PopStartNotice.startSource(1))
    // Android 16 animates three-button and key back too (BackEvent.EDGE_NONE = 2): still a key press.
    assertEquals("key", PopStartNotice.startSource(2))
  }

  @Test
  fun anAnimatedKeyPressIsAnnouncedOnceAsAKeyBeforeItsTransaction() {
    notice.started("detail", PopStartNotice.startSource(2)) { log += "transaction" }
    notice.pressed("detail") { log += "commit" }
    assertEquals(listOf("popStart detail key", "transaction", "commit"), log)
  }

  @Test
  fun noTopScreenAnnouncesNothing() {
    notice.started(null, "gesture") { log += "prepare" }
    notice.cancelled(transactionBegan = false) {}
    notice.pressed(null) { log += "pop" }
    assertEquals(listOf("prepare", "pop"), log)
  }

  @Test
  fun aResetForgetsTheGesture() {
    notice.started("detail", "gesture") {}
    notice.reset()
    notice.cancelled(transactionBegan = false) {}
    assertEquals(listOf("popStart detail gesture"), log)
  }
}
