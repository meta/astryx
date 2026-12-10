// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.gestures

import com.facebook.react.animated.NativeAnimatedModule
import com.facebook.react.animated.NativeAnimatedNodesManager
import com.facebook.react.bridge.ReactContext
import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags
import com.facebook.react.uimanager.events.Event

/**
 * Where a gesture host's per-frame event goes (AstryxDragSnap `topDragFrame`, AstryxSwipeRow `topSwipeFrame`,
 * AstryxPanZoomView `topCameraFrame`, AstryxZoomPager `topPagerFrame`). Its only consumer is Animated's native
 * driver (`Animated.attachNativeEvent` on the host, no JavaScript handler: platform/src/controls/nativeFrameEvent),
 * so the frame is handed straight to the Java NativeAnimatedNodesManager on the UI thread, the same call the Fabric
 * event dispatcher makes for each listener, and never enters the dispatcher: a dispatched event also crosses to the
 * JavaScript thread, which woke once per frame of every gesture and settle to find no handler (native-driven
 * motion never wakes JavaScript per frame). iOS already posts its frames to the native driver only (AstryxDragEmitFrame,
 * AstryxSwipeEmitFrame, AstryxPanZoomEmitFrame, AstryxPagerEmitFrame). With the C++
 * Animated backend on (its listener sits behind the C++ event dispatcher) or no Java animated module, the frame is
 * dispatched as before.
 */
internal object DragFrameRoute {
  enum class Route {
    /** Straight to NativeAnimatedNodesManager.onEventDispatch: no JavaScript. */
    ANIMATED_ONLY,
    /** Through the Fabric event dispatcher (its listeners and JavaScript). */
    DISPATCH,
  }

  /** The rule: native driver only when the Java animated backend drives the values and its nodes manager exists. */
  fun choose(isCxxAnimated: Boolean, hasNodesManager: Boolean): Route = if (!isCxxAnimated && hasNodesManager) Route.ANIMATED_ONLY else Route.DISPATCH

  /** The Java animated backend's nodes manager for [context], or null (C++ Animated on, or no animated module). */
  fun nodesManager(context: ReactContext): NativeAnimatedNodesManager? {
    if (isCxxAnimated()) return null
    return try {
      context.getNativeModule(NativeAnimatedModule::class.java)?.nodesManager
    } catch (_: RuntimeException) {
      null
    }
  }

  /** Delivers one frame event by [choose]; [dispatch] is the ordinary route. */
  fun deliver(event: Event<*>, nodes: NativeAnimatedNodesManager?, dispatch: (Event<*>) -> Unit) {
    if (choose(isCxxAnimated(), nodes != null) == Route.ANIMATED_ONLY && nodes != null) {
      nodes.onEventDispatch(event)
      event.dispose()
    } else {
      dispatch(event)
    }
  }

  private fun isCxxAnimated(): Boolean =
      try {
        ReactNativeFeatureFlags.cxxNativeAnimatedEnabled()
      } catch (_: Throwable) {
        false
      }
}
