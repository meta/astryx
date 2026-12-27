// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.gestures

import org.junit.Assert.assertEquals
import org.junit.Test

/** The drag-and-snap frame route. */
class DragFrameRouteTest {
  @Test
  fun javaAnimatedTakesTheFrameWithoutJavaScript() {
    assertEquals(DragFrameRoute.Route.ANIMATED_ONLY, DragFrameRoute.choose(isCxxAnimated = false, hasNodesManager = true))
  }

  @Test
  fun cxxAnimatedKeepsTheDispatcher() {
    // The C++ backend listens behind the C++ event dispatcher: only a dispatched frame reaches it.
    assertEquals(DragFrameRoute.Route.DISPATCH, DragFrameRoute.choose(isCxxAnimated = true, hasNodesManager = true))
    assertEquals(DragFrameRoute.Route.DISPATCH, DragFrameRoute.choose(isCxxAnimated = true, hasNodesManager = false))
  }

  @Test
  fun noAnimatedModuleKeepsTheDispatcher() {
    assertEquals(DragFrameRoute.Route.DISPATCH, DragFrameRoute.choose(isCxxAnimated = false, hasNodesManager = false))
  }

  @Test
  fun dispatchesWithoutANodesManager() {
    val sent = mutableListOf<Any>()
    val event = object : com.facebook.react.uimanager.events.Event<Nothing>(1, 2) {
      override fun getEventName(): String = "topDragFrame"
    }
    DragFrameRoute.deliver(event, null) { sent.add(it) }
    assertEquals(listOf<Any>(event), sent)
  }
}
