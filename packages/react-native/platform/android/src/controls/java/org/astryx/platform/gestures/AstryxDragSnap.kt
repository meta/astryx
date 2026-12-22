// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragSnap (Android): the native drag-and-snap view behind the library's `gestures` engine (stage
// 2). It ports the library's rules (platform/gestures/dragSnap: dragSnapBand, dragSnapRelease, dragSnapHandoff), so it
// behaves as the drawn BottomSheet and Toast do, with every frame on the UI thread.
//
// - A ReactViewGroup whose children are the component's surface; it owns a position along one axis (dp: + down,
//   + right) and hands it every frame as an event (`topDragFrame` {x, y, progress}) straight to Android's
//   NativeAnimatedNodesManager (DragFrameRoute: the call the Fabric event dispatcher makes for its listeners), so
//   `Animated.attachNativeEvent` maps it and no frame crosses to JavaScript (a dispatched frame woke
//   the JavaScript thread every frame; C++ Animated on: dispatched as usual). Milestones: drag state, snap {index, chosen}, dismiss, dismiss attempt,
//   and (r2) threshold {target, axis} when the release target changes during a drag (DragThreshold).
// - Claim: onInterceptTouchEvent decides the axis past `claim` (for `either`, sideways or vertical by `verticalIntent`);
//   the travel up to the claim is the drag's first step (DragTravel), so the surface catches up and stays under the finger.
//   A claimed drag takes the touch (the parent may no longer intercept; React Native's touch is cancelled, as a scroll
//   view does). Positions past the first/last detent are free, held or rubber-banded (dragSnapBand).
// - Scroll hand-off (`scrollHandoff`, vertical): a touch over a vertical scroll view inside is the view's while it is
//   below its first detent, or at it pulling down with the content at its top (dragSnapHandoff); otherwise the content
//   scrolls. A drag that raises the view to its first detent and keeps going scrolls the content (scrollBy) and a release
//   then flings it. Content scrolling that reaches its top while pulling down hands back through nested scrolling (the
//   scroll view needs `nestedScrollEnabled`): onNestedScroll moves the view, onNestedPreScroll raises it back first,
//   onNestedPreFling releases it with the fling's velocity.
//   With the IME up or coming (the window's insets show it, or a text field inside was focused within IME_EXPECT_MS), a
//   downward pull from the scroll view (taken here or handed back at the content's top) hides the IME, focus kept, and
//   the view does not move for that gesture (ChatLayout's transcript rule); the grabber and pulls with no IME are as usual.
// - IME hold (a view inside a keyboard dock that follows the IME: a drawn BottomSheet lifted natively): while the IME is
//   up or coming, the view goes no further DOWN than its base detent plus the room between the dock's content and the
//   IME's drawn top (AstryxKeyboardDockView.imeClearancePx, re-read on every IME frame the dock follows), so a grabber
//   drag never carries the sheet's content (its composer) under the IME — the dock lifts the panel only with the IME,
//   the drag moved it with the finger (Social Comments: a grabber drag begun before the IME rose, composer under
//   it 17 + 24 frames). The IME stays (Material's grabber keeps it); upward drags, drags with no IME and every view
//   outside a keyboard dock are unchanged. A held release does not fling down or dismiss: it settles on its stop.
// - Release: dragSnapRelease — the detent nearest where it would coast (one stop per fling), or a dismiss past a line
//   (or a flick); with canDismiss false it settles back and reports an attempt. The settle is a critically damped,
//   clamped spring from the release velocity on Choreographer frames, advanced by the real time between them (DragSpring). A touch-down stops it (interruptible); a touch
//   that ends without a drag resumes it. Reduce Motion (prop, or the system's animator scale at 0): jumps. RTL (prop):
//   a horizontal axis's edges mirror.
// - Commands: snapTo(index, animated), placeAt(position, index).
// a11y-alternative: React Native's accessibilityActions prop — BaseViewManager installs the accessibility delegate that
// exposes them to TalkBack, so the library component passes the actions that run what the gesture runs
// (docs/architecture/gesture-accessibility.md).
package org.astryx.platform.gestures

import android.content.Context
import android.graphics.Rect
import android.os.SystemClock
import android.provider.Settings
import android.view.Choreographer
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.ScrollView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.animated.NativeAnimatedNodesManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.keyboard.AstryxKeyboardDockView
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sign
import org.astryx.platform.seam.AstryxDragSnapEvents
import org.astryx.platform.seam.AstryxDragSnapHost
import org.astryx.platform.seam.AstryxDragSnapSeamDragAxis

/** A dismiss line at or beyond this is none. */
private const val NONE = 1e8

/**
 * Frames over which a resting position is re-sent (resendRest). React Native's Android Animated module runs the
 * operations JavaScript queued (a setValue, a node's creation, the frame event's attachment) on the UI thread one mount
 * batch behind, and at most a few frame dispatches late when no batch follows; a frame dispatched before they run is
 * overwritten or dropped. Six frames covers that lag with room to spare.
 */
internal const val REST_RESEND_FRAMES = 6

/** How long after a text field inside the view is focused a downward body pull counts the IME as coming (imeUpOrComing). */
internal const val IME_EXPECT_MS = 2000L

/**
 * The resting frame's re-sends (AstryxDragSnapView.resendRest) as plain counting, so a JVM test pins it: a new rest
 * (re)starts the count, each frame spends one and sends only while the view is idle, and the frame callback is posted
 * again until the count runs out.
 */
internal class RestResend(private val frames: Int = REST_RESEND_FRAMES) {
  var left: Int = 0
    private set

  /** A new rest: true when the frame callback must be posted (none is pending). */
  fun start(): Boolean {
    val post = left == 0
    left = frames
    return post
  }

  /** One frame: sends (`emit`) when `idle`; true when the callback must be posted for the next frame. */
  fun frame(idle: Boolean, emit: () -> Unit): Boolean {
    if (left <= 0) return false
    left--
    if (idle) emit()
    return left > 0
  }

  /** Detached: true when a callback was pending (the caller removes it). */
  fun cancel(): Boolean {
    val pending = left > 0
    left = 0
    return pending
  }
}

/**
 * dragSnapSplit (platform/gestures/dragSnap.ts; the iOS twin is -split:view:content:): one finger step (dp, + down) shared
 * between the view and its scroll view, as (view, content) with view + content = delta (content in finger terms: −
 * scrolls the content forward). Below its first detent the view moves, going up only as far as the detent (the rest
 * scrolls the content); at it, a step up scrolls the content and a step down brings the content back to its top
 * (`contentOffset`, dp from the top) first, then moves the view with the rest.
 */
/**
 * What the view reports about a release (the iOS twin is AstryxDragRelease.h), pure so the JVM tests pin it: the dismiss
 * event's `velocity` is the release velocity along the locked axis in dp/ms, signed like the axis (+ down / + right),
 * from the tracker's dp/s; one it could not measure (not finite) is 0, so the component's exit starts from rest.
 */
internal object DragRelease {
  fun dismissVelocity(dpPerSecond: Double): Double = if (dpPerSecond.isFinite()) dpPerSecond / 1000.0 else 0.0

  /** What a prop update does to the view (dragSnap.ts dragSnapIdleUpdate). */
  enum class IdleUpdate {
    NONE,
    RETARGET,
    MOVE,
    ANCHOR,
  }

  fun idleUpdate(
      dragging: Boolean,
      moving: Boolean,
      ownTimedMove: Boolean,
      goalIndex: Int,
      dismissHeld: Boolean,
      anchored: Boolean,
      wanted: Int,
      restIndex: Int,
      offRest: Boolean,
      hasTimedMove: Boolean,
  ): IdleUpdate {
    if (moving && ownTimedMove && !dragging && wanted != goalIndex) return IdleUpdate.RETARGET
    if (dragging || moving || dismissHeld) return IdleUpdate.NONE
    if (!anchored || wanted != restIndex || offRest) {
      return if (anchored && hasTimedMove && wanted != restIndex) IdleUpdate.MOVE else IdleUpdate.ANCHOR
    }
    return IdleUpdate.NONE
  }

  /** The detent nearest [at] (dragSnap.ts dragSnapNearestIndex); exactly between two, the higher with [tieHigher], else the lower. */
  fun nearestIndex(at: Double, detents: DoubleArray, tieHigher: Boolean): Int {
    var best = 0
    for (i in 1 until detents.size) {
      val d = abs(detents[i] - at)
      val b = abs(detents[best] - at)
      if (d < b || (tieHigher && d == b)) best = i
    }
    return best
  }

  /** A finger still for longer than this (ms) before lifting has stopped (dragSnap.ts DRAG_SNAP_STOP_MS). */
  const val STOP_MS = 40L

  /**
   * The release velocity the view decides with (dragSnap.ts dragSnapReleaseVelocity): none once the finger has been
   * still for longer than [STOP_MS] before lifting, so an earlier flick does not change the landing.
   */
  fun releaseVelocity(velocity: Double, sinceLastMoveMs: Long): Double = if (sinceLastMoveMs > STOP_MS) 0.0 else velocity

  /** The step flick's detent (dragSnap.ts dragSnapStepFlickIndex): the first beyond [at] (by more than half a point) in [direction], else the end that way. */
  fun stepFlickIndex(at: Double, direction: Double, detents: DoubleArray): Int {
    val onStop = 0.5
    if (detents.isEmpty()) return 0
    if (direction > 0) {
      val beyond = detents.indexOfFirst { it > at + onStop }
      return if (beyond < 0) detents.size - 1 else beyond
    }
    for (i in detents.indices.reversed()) if (detents[i] < at - onStop) return i
    return 0
  }

  /**
   * A timed move's eased share at [t] (0…1) on the cubic bezier (x1, y1, x2, y2), as CSS and React Native's
   * Easing.bezier: x(s) solved for s by Newton's method with a bisection fallback, then y(s).
   */
  fun cubicBezier(x1: Double, y1: Double, x2: Double, y2: Double, t: Double): Double {
    if (t <= 0.0) return 0.0
    if (t >= 1.0) return 1.0
    fun bx(s: Double) = ((1 - 3 * x2 + 3 * x1) * s + (3 * x2 - 6 * x1)) * s * s + 3 * x1 * s
    fun by(s: Double) = ((1 - 3 * y2 + 3 * y1) * s + (3 * y2 - 6 * y1)) * s * s + 3 * y1 * s
    fun dx(s: Double) = 3 * (1 - 3 * x2 + 3 * x1) * s * s + 2 * (3 * x2 - 6 * x1) * s + 3 * x1
    var s = t
    for (i in 0 until 8) {
      val err = bx(s) - t
      if (abs(err) < 1e-7) return by(s)
      val slope = dx(s)
      if (abs(slope) < 1e-6) break
      s -= err / slope
    }
    var lo = 0.0
    var hi = 1.0
    s = t
    for (i in 0 until 40) {
      val x = bx(s)
      if (abs(x - t) < 1e-7) break
      if (x < t) lo = s else hi = s
      s = (lo + hi) / 2
    }
    return by(s)
  }
}

/**
 * The settle's spring step (the critically damped spring from the release velocity, 1/240 s substeps), pure so the JVM
 * tests pin it. [dtSeconds] is the real time since the last frame, capped at [MAX_FRAME_S] (a stall longer than that —
 * a debugger, the process paused — lands the rest on the next frames instead of jumping). It was capped at 50 ms per
 * frame: when the UI thread dropped frames (a keyboard show on a loaded device, frames ~140 ms apart) the settle ran at
 * a third of its speed — a 373 px return took 2.3 s instead of ~0.75 s, and the Social Comments composer stayed under
 * the arriving keyboard by the panel's remaining offset for that long.
 */
internal object DragSpring {
  const val MAX_FRAME_S = 0.5
  const val SUBSTEPS_PER_S = 240

  /** Writes the new position and velocity into [out] (index 0 and 1; no allocation per frame). */
  fun advance(position: Double, velocity: Double, target: Double, stiffness: Double, damping: Double, mass: Double, dtSeconds: Double, out: DoubleArray) {
    val dt = dtSeconds.coerceIn(0.0, MAX_FRAME_S)
    if (dt <= 0.0) {
      out[0] = position
      out[1] = velocity
      return
    }
    val steps = max(1, ceil(dt * SUBSTEPS_PER_S).toInt())
    val h = dt / steps
    var p = position
    var v = velocity
    repeat(steps) {
      val a = (-stiffness * (p - target) - damping * v) / max(0.01, mass)
      v += a * h
      p += v * h
    }
    out[0] = p
    out[1] = v
  }
}

internal object DragSplit {
  fun split(delta: Double, position: Double, firstDetent: Double, contentOffset: Double): Pair<Double, Double> {
    val offset = max(0.0, contentOffset)
    val above = position - firstDetent
    if (above > 0.5 || (delta > 0 && offset <= 0.5)) {
      if (delta < 0 && above + delta < 0) {
        val view = -max(0.0, above)
        return Pair(view, delta - view)
      }
      return Pair(delta, 0.0)
    }
    if (delta > 0) {
      val content = min(delta, offset)
      return Pair(delta - content, content)
    }
    return Pair(0.0, delta)
  }
}

/** One axis's ends (dragSnap.ts DragSnapEdges): free (< 0), held (0) or banded (> 0) past the ends; dismiss lines. */
private data class Edges(val before: Double, val after: Double, val dismissBefore: Double, val dismissAfter: Double)

/** Public: the view `AstryxDragSnapManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxDragSnapView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  // Props (dp, dp/ms, ms).
  internal var axisMode = "vertical"
  internal var detents: DoubleArray = doubleArrayOf(0.0)
  internal var restIndexProp = 0
  internal var verticalEdges = doubleArrayOf(0.0, 0.0, -1e9, 1e9)
  internal var horizontalEdges = doubleArrayOf(0.0, 0.0, -1e9, 1e9)
  internal var canDismiss = true
  internal var reduceMotionProp = false
  internal var dragEnabled = true
  internal var rtl = false
  internal var scrollHandoff = false
  internal var claim = 6.0
  internal var verticalIntent = 1.0
  internal var projectionFactor = 0.0
  internal var projectionMinTravel = 0.0
  internal var stepPerFling = false
  internal var flickVelocity = 0.0
  internal var flickMinTravel = 0.0
  internal var rubberDimension = 0.0
  internal var rubberCoefficient = 0.55
  internal var stiffness = 158.0
  internal var damping = 25.0
  internal var mass = 1.0
  internal var stepFlickVelocity = 0.0
  internal var stepFlickMinTravel = 0.0
  /** The view's own moves (snapTo, an idle restIndex change) on a timed curve: ms (0: spring / anchor) and the bezier. */
  internal var moveDuration = 0.0
  internal var moveEasing = doubleArrayOf(0.42, 0.0, 0.58, 1.0)
  internal var moveSettles = false
  /** A release exactly between two detents settles on the higher one (else the lower). */
  internal var nearestTieHigher = false

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this view's state,
   * `didUpdateProps` applies it once per update, the commands move the drag; the view sends its events to `eventSink`.
   */
  internal val host: AstryxDragSnapHost =
      object : AstryxDragSnapHost {
        override var dragAxis: AstryxDragSnapSeamDragAxis
          get() = AstryxDragSnapSeamDragAxis.fromWire(axisMode)
          set(value) {
            axisMode = value.wire
          }

        override var detents: List<Double>
          get() = this@AstryxDragSnapView.detents.toList()
          set(value) {
            this@AstryxDragSnapView.detents = value.toDoubleArray()
          }

        override var restIndex: Int
          get() = restIndexProp
          set(value) {
            restIndexProp = value
          }

        override var verticalBefore: Double
          get() = verticalEdges[0]
          set(value) {
            verticalEdges[0] = value
          }

        override var verticalAfter: Double
          get() = verticalEdges[1]
          set(value) {
            verticalEdges[1] = value
          }

        override var verticalDismissBefore: Double
          get() = verticalEdges[2]
          set(value) {
            verticalEdges[2] = value
          }

        override var verticalDismissAfter: Double
          get() = verticalEdges[3]
          set(value) {
            verticalEdges[3] = value
          }

        override var horizontalBefore: Double
          get() = horizontalEdges[0]
          set(value) {
            horizontalEdges[0] = value
          }

        override var horizontalAfter: Double
          get() = horizontalEdges[1]
          set(value) {
            horizontalEdges[1] = value
          }

        override var horizontalDismissBefore: Double
          get() = horizontalEdges[2]
          set(value) {
            horizontalEdges[2] = value
          }

        override var horizontalDismissAfter: Double
          get() = horizontalEdges[3]
          set(value) {
            horizontalEdges[3] = value
          }

        override var canDismiss: Boolean
          get() = this@AstryxDragSnapView.canDismiss
          set(value) {
            this@AstryxDragSnapView.canDismiss = value
          }

        override var reduceMotion: Boolean
          get() = this@AstryxDragSnapView.reduceMotionProp
          set(value) {
            this@AstryxDragSnapView.reduceMotionProp = value
          }

        override var dragEnabled: Boolean
          get() = this@AstryxDragSnapView.dragEnabled
          set(value) {
            this@AstryxDragSnapView.dragEnabled = value
          }

        override var rtl: Boolean
          get() = this@AstryxDragSnapView.rtl
          set(value) {
            this@AstryxDragSnapView.rtl = value
          }

        override var scrollHandoff: Boolean
          get() = this@AstryxDragSnapView.scrollHandoff
          set(value) {
            this@AstryxDragSnapView.scrollHandoff = value
          }

        override var claim: Double
          get() = this@AstryxDragSnapView.claim
          set(value) {
            this@AstryxDragSnapView.claim = value
          }

        override var verticalIntent: Double
          get() = this@AstryxDragSnapView.verticalIntent
          set(value) {
            this@AstryxDragSnapView.verticalIntent = value
          }

        override var projectionFactor: Double
          get() = this@AstryxDragSnapView.projectionFactor
          set(value) {
            this@AstryxDragSnapView.projectionFactor = value
          }

        override var projectionMinTravel: Double
          get() = this@AstryxDragSnapView.projectionMinTravel
          set(value) {
            this@AstryxDragSnapView.projectionMinTravel = value
          }

        override var stepPerFling: Boolean
          get() = this@AstryxDragSnapView.stepPerFling
          set(value) {
            this@AstryxDragSnapView.stepPerFling = value
          }

        override var flickVelocity: Double
          get() = this@AstryxDragSnapView.flickVelocity
          set(value) {
            this@AstryxDragSnapView.flickVelocity = value
          }

        override var flickMinTravel: Double
          get() = this@AstryxDragSnapView.flickMinTravel
          set(value) {
            this@AstryxDragSnapView.flickMinTravel = value
          }

        override var rubberDimension: Double
          get() = this@AstryxDragSnapView.rubberDimension
          set(value) {
            this@AstryxDragSnapView.rubberDimension = value
          }

        override var rubberCoefficient: Double
          get() = this@AstryxDragSnapView.rubberCoefficient
          set(value) {
            this@AstryxDragSnapView.rubberCoefficient = value
          }

        override var springStiffness: Double
          get() = this@AstryxDragSnapView.stiffness
          set(value) {
            this@AstryxDragSnapView.stiffness = value
          }

        override var springDamping: Double
          get() = this@AstryxDragSnapView.damping
          set(value) {
            this@AstryxDragSnapView.damping = value
          }

        override var springMass: Double
          get() = this@AstryxDragSnapView.mass
          set(value) {
            this@AstryxDragSnapView.mass = value
          }

        override var stepFlickVelocity: Double
          get() = this@AstryxDragSnapView.stepFlickVelocity
          set(value) {
            this@AstryxDragSnapView.stepFlickVelocity = value
          }

        override var stepFlickMinTravel: Double
          get() = this@AstryxDragSnapView.stepFlickMinTravel
          set(value) {
            this@AstryxDragSnapView.stepFlickMinTravel = value
          }

        override var moveDuration: Double
          get() = this@AstryxDragSnapView.moveDuration
          set(value) {
            this@AstryxDragSnapView.moveDuration = max(0.0, value)
          }

        override var nearestTieHigher: Boolean
          get() = this@AstryxDragSnapView.nearestTieHigher
          set(value) {
            this@AstryxDragSnapView.nearestTieHigher = value
          }

        override var moveSettles: Boolean
          get() = this@AstryxDragSnapView.moveSettles
          set(value) {
            this@AstryxDragSnapView.moveSettles = value
          }

        override var moveEasing: List<Double>
          get() = this@AstryxDragSnapView.moveEasing.toList()
          set(value) {
            this@AstryxDragSnapView.moveEasing = if (value.size == 4) value.toDoubleArray() else doubleArrayOf(0.42, 0.0, 0.58, 1.0)
          }

        override var eventSink: AstryxDragSnapEvents? = null

        override fun snapTo(index: Int, animated: Boolean) = this@AstryxDragSnapView.snapTo(index, animated)

        override fun placeAt(position: Double, index: Int) = this@AstryxDragSnapView.placeAt(position, index)

        override fun didUpdateProps() = afterProps()
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxDragSnapEvents {
    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    override fun onDragFrame(x: Double, y: Double, progress: Double) {
      DragFrameRoute.deliver(FrameEvent(surfaceId(), id, x, y, progress), frameNodes ?: DragFrameRoute.nodesManager(reactContext).also { frameNodes = it }) { dispatch(it) }
    }

    override fun onDragStateChange(state: String, axis: String) = dispatch(StateEvent(surfaceId(), id, state, axis))

    override fun onDragSnap(index: Int, chosen: Boolean) = dispatch(SnapEvent(surfaceId(), id, index, chosen))

    override fun onDragDismiss(axis: String, direction: Int, velocity: Double) = dispatch(DismissEvent(surfaceId(), id, axis, direction, velocity))

    override fun onDragDismissAttempt() = dispatch(AttemptEvent(surfaceId(), id))

    override fun onDragThreshold(target: Int, axis: String) = dispatch(ThresholdEvent(surfaceId(), id, target, axis))
  }

  // State: the position along the locked axis (dp) and its velocity (dp/s), the resting detent, the drag, the settle.
  private var axis = 'y'
  private var position = 0.0
  private var velocity = 0.0
  private var restIndex = 0
  private var anchored = false
  /**
   * After a dismissal the component runs its exit on the values this view drives: until the next drag or command, a prop
   * change does not re-anchor the view (that frame would stop the exit).
   */
  private var dismissHold = false
  private var downX = 0f
  private var downY = 0f
  private var decided = false
  private var dragging = false
  private var base = 0.0
  private var raw = 0.0
  private var travel = 0.0
  /** When the finger last moved the drag (event time, ms): the release velocity clears after a stop. */
  private var lastMoveAt = 0L
  private val steps = DragTravel()
  private val threshold = DragThreshold()
  private var scrollTarget: View? = null
  private var contentScrolled = false
  private var nestedDragging = false
  /**
   * Latched at touch-down (UIKit's tracked scroll view; contract C1): a drag that begins at the first detent with the
   * content scrolled is the content's for its whole life (the view never moves, the content overscrolls at its top).
   */
  private var contentLatched = false
  private var nestedLatched = false
  private var tracker: VelocityTracker? = null
  private var moving = false
  private var target = 0.0
  private var targetIndex = 0
  private var targetChosen = false
  private var lastFrame = 0L
  /** The current move is timed (moveDuration): from [timedFrom], started at [timedStart] (System.nanoTime). */
  private var timed = false
  private var timedFrom = 0.0
  private var timedStart = 0L
  private val springOut = DoubleArray(2)
  private var interrupted = false
  /**
   * This gesture is a downward pull from the body's scroll view made while the IME is up or coming (imeUpOrComing): it
   * hid the IME, and the view does not move for it (neither taken here nor through nested scrolling) — ChatLayout's
   * transcript rule (TranscriptDragDismiss; Google Messages). A sheet dragged down past a keyboard carried its composer
   * under it (Social Comments: 15/16 drags, up to 173 px). Reset at each touch-down.
   */
  private var imePull = false
  /**
   * Until when (uptime ms) a text field focused inside this view counts as bringing up the IME before the window's
   * insets show it (the IME starts rising some frames — on a loaded emulator about a second — after the focus).
   */
  private var imeExpectedUntil = 0L
  /** The keyboard dock this view sits in (found at attach), whose IME frames bound a downward drag (the IME hold); null: none. */
  private var liftDock: AstryxKeyboardDockView? = null
  /** This drag was held above the IME at some point (DragImeHold): its release neither flings down nor dismisses. */
  private var imeHeld = false
  private val onDockImeFrame: () -> Unit = { holdOnImeFrame() }

  private val focusListener =
      ViewTreeObserver.OnGlobalFocusChangeListener { _, newFocus ->
        imeExpectedUntil = if (newFocus is EditText && isInside(newFocus)) SystemClock.uptimeMillis() + IME_EXPECT_MS else 0L
      }

  private fun isInside(view: View): Boolean {
    var parentView = view.parent
    while (parentView != null) {
      if (parentView === this) return true
      parentView = parentView.parent
    }
    return false
  }

  /** The window's IME is shown or rising (its insets carry the end visibility from the animation's start), or a field inside was just focused. */
  private fun imeUpOrComing(): Boolean {
    if (ViewCompat.getRootWindowInsets(this)?.isVisible(WindowInsetsCompat.Type.ime()) == true) return true
    val focused = findFocus()
    return SystemClock.uptimeMillis() < imeExpectedUntil && focused is EditText && isInside(focused)
  }

  /**
   * How far (dp) the view may go below its base detent so the dock's content stays above the IME's drawn top, while the
   * IME is up or coming in the keyboard dock this view sits in; null: no limit (no dock, or no IME).
   */
  private fun imeRoom(): Double? {
    if (axis != 'y') return null
    val dock = liftDock ?: return null
    if (!dock.isImeShowing() && !imeUpOrComing()) return null
    val clearance = dock.imeClearancePx() ?: return null
    return dp(clearance)
  }

  /** Applies the IME hold to the position (and the raw finger position it follows, so finger travel past it is not banked). */
  private fun holdAboveIme(from: Double): Boolean {
    val room = imeRoom() ?: return false
    val held = DragImeHold.limit(position, from, room)
    if (held >= position) return false
    position = held
    raw = held
    imeHeld = true
    return true
  }

  /** The dock placed its content for a new IME frame: a drag or a settle back stays above the IME's top. */
  private fun holdOnImeFrame() {
    if (dragging || nestedDragging) {
      if (holdAboveIme(base)) {
        emitFrame()
        reportThreshold()
      }
    } else if (moving && position > target) {
      // Settling back up (a release made before the IME came): the spring may not trail the IME's top.
      if (holdAboveIme(target)) emitFrame()
    }
  }

  /** Hides the IME and leaves focus where it is (the IME's own back does the same), as the keyboard dock's transcript rule does. */
  private fun hideIme() {
    imeExpectedUntil = 0L
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return
    imm.hideSoftInputFromWindow(windowToken, 0)
  }

  private val frameCallback =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          step()
        }
      }

  /** The resting position's re-sends (resendRest). */
  private val restResends = RestResend()
  private val restResendCallback =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          resendRestFrame()
        }
      }

  private fun dp(px: Float): Double = PixelUtil.toDIPFromPixel(px).toDouble()

  private fun px(dp: Double): Int = PixelUtil.toPixelFromDIP(dp.toFloat()).toInt()

  private fun first(): Double = detents.firstOrNull() ?: 0.0

  private fun last(): Double = detents.lastOrNull() ?: 0.0

  private fun detent(index: Int): Double = detents.getOrElse(index.coerceIn(0, max(0, detents.size - 1))) { 0.0 }

  private fun edges(): Edges {
    val e = if (axis == 'x') horizontalEdges else verticalEdges
    val edges = Edges(e[0], e[1], e[2], e[3])
    // RTL: a horizontal axis's inline start is on the right.
    return if (axis == 'x' && rtl) Edges(edges.after, edges.before, -edges.dismissAfter, -edges.dismissBefore) else edges
  }

  private fun reduceMotion(): Boolean {
    if (reduceMotionProp) return true
    return try {
      Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    } catch (error: Exception) {
      false
    }
  }

  // ----- The rules (dragSnap.ts) -----

  private fun rubber(over: Double): Double {
    if (over <= 0 || rubberDimension <= 0) return 0.0
    return (1 - 1 / ((over * rubberCoefficient) / rubberDimension + 1)) * rubberDimension
  }

  private fun band(at: Double): Double {
    val e = edges()
    fun past(over: Double, limit: Double) = if (limit < 0) over else if (limit == 0.0) 0.0 else min(limit, rubber(over))
    if (at < first()) return first() - past(first() - at, e.before)
    if (at > last()) return last() + past(at - last(), e.after)
    return at
  }

  private fun nearestIndex(value: Double): Int {
    var best = 0
    for (i in detents.indices) if (abs(detents[i] - value) < abs(detents[best] - value)) best = i
    return best
  }

  /** dragSnapRelease: Pair(dismissDirection or 0, settle index), and whether it was an attempt. */
  private fun release(at: Double, rawAt: Double, v: Double, travelled: Double, dismissible: Boolean): Triple<Int, Int, Boolean> {
    val e = edges()
    val dir = sign(travelled)
    fun project(p: Double) = if (projectionFactor > 0 && abs(travelled) > projectionMinTravel) p + v * projectionFactor else p
    val here = nearestIndex(at.coerceIn(first(), last()))
    fun crossed(p: Double): Int {
      val projected = project(p)
      val flick = flickVelocity > 0 && abs(travelled) >= flickMinTravel && abs(v) >= flickVelocity
      if (dir > 0 && abs(e.dismissAfter) < NONE && (projected > e.dismissAfter || (flick && v > 0))) return 1
      if (dir < 0 && abs(e.dismissBefore) < NONE && (projected < e.dismissBefore || (flick && v < 0))) return -1
      return 0
    }
    val side = crossed(at)
    if (side != 0) {
      if (stepPerFling) {
        if (side > 0 && here < detents.size - 1 && at <= last()) return Triple(0, here + 1, false)
        if (side < 0 && here > 0 && at >= first()) return Triple(0, here - 1, false)
      }
      if (dismissible) return Triple(side, here, false)
      return Triple(0, if (side > 0) detents.size - 1 else 0, true)
    }
    val attempted = !dismissible && release(rawAt, rawAt, v, travelled, true).first != 0
    val clamped = project(at).coerceIn(first(), last())
    // A step flick (a switch's): the first detent beyond the release in the fling's direction, else the end detent.
    if (!stepPerFling && stepFlickVelocity > 0 && abs(travelled) >= stepFlickMinTravel && abs(v) >= stepFlickVelocity) {
      return Triple(0, DragRelease.stepFlickIndex(at, sign(v), detents), attempted)
    }
    if (!stepPerFling) return Triple(0, DragRelease.nearestIndex(clamped, detents, nearestTieHigher), attempted)
    val ahead = detents.indices.filter { i -> if (dir > 0) detents[i] >= base else if (dir < 0) detents[i] <= base else true }
    val pool = if (ahead.isNotEmpty()) ahead else detents.indices.toList()
    var targetIdx = pool.first()
    for (i in pool) if (abs(detents[i] - clamped) < abs(detents[targetIdx] - clamped)) targetIdx = i
    val limit = (here + dir.toInt()).coerceIn(0, detents.size - 1)
    val index = if (dir > 0) min(targetIdx, limit) else if (dir < 0) max(targetIdx, limit) else targetIdx
    return Triple(0, index, attempted)
  }

  // ----- Touch -----

  /** The deepest vertical scroll view under the touch, inside this view. */
  private fun findScrollTarget(group: ViewGroup, x: Int, y: Int): View? {
    val rect = Rect()
    for (i in group.childCount - 1 downTo 0) {
      val child = group.getChildAt(i)
      if (child.visibility != View.VISIBLE) continue
      child.getGlobalVisibleRect(rect)
      if (!rect.contains(x, y)) continue
      val deeper = if (child is ViewGroup) findScrollTarget(child, x, y) else null
      if (deeper != null) return deeper
      if (child is ScrollView || child.javaClass.simpleName.contains("NestedScrollView")) return child
    }
    return null
  }

  private fun contentAtTop(): Boolean = scrollTarget?.canScrollVertically(-1) != true

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    if (!dragEnabled || detents.isEmpty()) return super.onInterceptTouchEvent(event)
    when (DragTouchRoute.interceptStep(event.actionMasked, true)) {
      DragTouchRoute.Step.RECORD_DOWN -> {
        downX = event.rawX
        downY = event.rawY
        decided = false
        dragging = false
        contentScrolled = false
        imePull = false
        tracker?.recycle()
        tracker = VelocityTracker.obtain().also { track(it, event) }
        scrollTarget = if (scrollHandoff) findScrollTarget(this, event.rawX.toInt(), event.rawY.toInt()) else null
        contentLatched = scrollTarget?.canScrollVertically(-1) == true && position <= first() + 0.5
        if (moving) {
          // Interruptible: the settle stops where the view is now.
          interrupted = true
          stop()
        }
      }
      DragTouchRoute.Step.CLAIM -> return claimDrag(event)
      DragTouchRoute.Step.END_UNTAKEN -> if (!dragging) endUntaken()
      else -> {}
    }
    return super.onInterceptTouchEvent(event)
  }

  /**
   * Decides, once per gesture, whether a move past the claim distance starts this view's drag, and starts it. Runs from
   * whichever callback the move reaches (DragTouchRoute): the intercept while a child holds the touch, this view's own
   * touch handler when the touch landed on the view itself (no touchable child under the finger: a text-only or
   * flattened child), where Android stops calling the intercept for the rest of the gesture. True once dragging.
   */
  private fun claimDrag(event: MotionEvent): Boolean {
    tracker?.let { track(it, event) }
    if (event.pointerCount > 1 || decided) return dragging
    val dx = dp(event.rawX - downX)
    val dy = dp(event.rawY - downY)
    if (max(abs(dx), abs(dy)) <= claim) return false
    decided = true
    val chosen: Char? =
        when (axisMode) {
          "horizontal" -> if (abs(dx) > abs(dy)) 'x' else null
          "either" -> if (abs(dx) > abs(dy)) 'x' else if (abs(dy) > abs(dx) * verticalIntent) 'y' else null
          else -> if (abs(dy) > abs(dx)) 'y' else null
        }
    if (chosen == null) return false
    axis = chosen
    // A horizontal drag toward a held end with nothing there (no detent beyond, no dismiss line) is not taken: it
    // stays the system's back gesture or an outer scroll's (the iOS twin is hasRoomToward:).
    if (axis == 'x' && !hasRoomToward(if (dx > 0) 1.0 else -1.0)) return false
    // `either`: a vertical drag away from the only dismiss side (a Toast pulled away from its edge) is not taken.
    if (axisMode == "either" && axis == 'y') {
      val e = edges()
      val toward = if (dy > 0) abs(e.dismissAfter) < NONE || e.after != 0.0 else abs(e.dismissBefore) < NONE || e.before != 0.0
      if (!toward) return false
    }
    // A gesture owner inside the view that owns this drag (a vertical Slider in a sheet) keeps it.
    if (GestureOwners.claims(this, event.downTime, dx, dy)) return false
    if (axis == 'y' && scrollTarget != null) {
      if (contentLatched) return false
      val who = handoff(dy, position, contentAtTop())
      if (who == "content") return false
      // A downward pull with the IME up or coming hides it; the view stays (imePull).
      if (dy > 0 && imeUpOrComing()) {
        imePull = true
        hideIme()
        // The gesture is the IME's, not a tap: React Native's touch is cancelled (as when a native scroll view takes
        // a drag), or a pull that scrolls nothing ended as a tap on the list, and a scroll view's tap-to-dismiss rule
        // (keyboardShouldPersistTaps other than 'always', with the keyboard up) blurred the field: focus is kept.
        NativeGestureUtil.notifyNativeGestureStarted(this, event)
        return false
      }
    }
    beginDrag(event)
    // Catch up: the travel up to the claim is the first step, so the surface stays under the finger (DragTravel).
    follow(if (axis == 'x') dx else dy)
    return true
  }

  /**
   * Velocity in screen coordinates: the view moves under the finger (it is inside the surface it drags), so the event's
   * own coordinates barely change and would read as no speed, or the wrong way.
   */
  private fun track(velocityTracker: VelocityTracker, event: MotionEvent) {
    val screen = MotionEvent.obtain(event)
    screen.setLocation(event.rawX, event.rawY)
    velocityTracker.addMovement(screen)
    screen.recycle()
  }

  /** Whether a drag toward [direction] (+1 after, −1 before) has anywhere to go: a detent beyond, a dismiss line, an end that is not held. */
  private fun hasRoomToward(direction: Double): Boolean {
    val e = edges()
    return DragThreshold.hasRoom(direction, if (direction > 0) e.after else e.before, if (direction > 0) e.dismissAfter else e.dismissBefore, detents, position)
  }

  /** dragSnapHandoff. */
  private fun handoff(delta: Double, at: Double, atTop: Boolean): String {
    if (at > first() + 0.5) return "view"
    if (delta > 0 && atTop) return "view"
    return "content"
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (!dragging) {
      val step = DragTouchRoute.ownTouchStep(event.actionMasked, dragEnabled && detents.isNotEmpty())
      if (step == DragTouchRoute.Step.END_UNTAKEN) endUntaken()
      // The touch landed on this view itself: the same claim as the intercept's, from here.
      if (step == DragTouchRoute.Step.CLAIM && claimDrag(event)) return true
      return super.onTouchEvent(event)
    }
    tracker?.let { track(it, event) }
    when (event.actionMasked) {
      MotionEvent.ACTION_MOVE -> {
        val finger = if (axis == 'x') dp(event.rawX - downX) else dp(event.rawY - downY)
        if (abs(finger - travel) > 0.01) lastMoveAt = event.eventTime
        follow(finger)
      }
      MotionEvent.ACTION_UP -> finishDrag(false, event)
      MotionEvent.ACTION_CANCEL -> finishDrag(true, event)
    }
    return true
  }

  private fun endUntaken() {
    tracker?.recycle()
    tracker = null
    if (interrupted) {
      interrupted = false
      moveTo(targetIndex, targetChosen)
    }
  }

  private fun beginDrag(event: MotionEvent?) {
    dragging = true
    if (event != null) lastMoveAt = event.eventTime
    interrupted = false
    stop()
    parent?.requestDisallowInterceptTouchEvent(true)
    if (event != null) NativeGestureUtil.notifyNativeGestureStarted(this, event)
    if (dismissHold) {
      // The first drag after a dismissal starts from rest (the component has put its values back by then).
      dismissHold = false
      position = detent(restIndex)
    }
    base = detent(restIndex)
    position = band(position)
    // The finger travel counts from touch-down (downX/downY stay): the first step catches up with the finger.
    raw = position
    travel = 0.0
    steps.begin()
    threshold.begin(restIndex)
    contentScrolled = false
    imeHeld = false
    dispatchState("dragging")
  }

  private fun follow(finger: Double) {
    val step = steps.step(finger)
    travel = finger
    var next = raw + step
    // Scroll-to-expand, shared step by step (DragSplit): past the first detent upward the content scrolls with the rest
    // of the step (as far as it can); pulling down with the content scrolled, it comes back to its top first and the
    // view moves with the rest, so finger travel = view travel + content travel.
    val content = scrollTarget
    if (axis == 'y' && content != null) {
      val offset = if (content.canScrollVertically(-1)) dp(content.scrollY.toFloat()) else 0.0
      val (viewPart, contentPart) = DragSplit.split(step, position, first(), offset)
      if (contentPart < 0 && content.canScrollVertically(1)) {
        content.scrollBy(0, px(-contentPart))
        contentScrolled = true
        next = raw + viewPart
      } else if (contentPart > 0) {
        content.scrollBy(0, -px(contentPart))
        contentScrolled = true
        next = raw + viewPart
      }
    }
    raw = next
    position = band(raw)
    holdAboveIme(base)
    emitFrame()
    reportThreshold()
  }

  /** onDragThreshold (r2): the release target changed, past the hysteresis (DragThreshold). */
  private fun reportThreshold() {
    val e = edges()
    // With stepPerFling the dismiss line on the drag's side is a step line, as release() treats it: the drag's direction
    // from its base decides which.
    val stepDirection = if (stepPerFling) (if (position > base) 1 else if (position < base) -1 else 0) else 0
    val target = threshold.update(position, detents, e.dismissBefore, e.dismissAfter, canDismiss, stepDirection)
    if (target != DragThreshold.NONE) host.eventSink?.onDragThreshold(target, if (axis == 'x') "x" else "y")
  }

  private fun finishDrag(cancelled: Boolean, event: MotionEvent) {
    dragging = false
    NativeGestureUtil.notifyNativeGestureEnded(this, event)
    val t = tracker
    t?.computeCurrentVelocity(1000)
    val v = DragRelease.releaseVelocity(dp((if (axis == 'x') t?.xVelocity else t?.yVelocity) ?: 0f), event.eventTime - lastMoveAt) // dp/s
    t?.recycle()
    tracker = null
    if (cancelled) {
      velocity = 0.0
      moveTo(restIndex, false)
      return
    }
    if (contentScrolled && position <= first() + 0.5) {
      // Let go while scrolling the content: it coasts on (a fling), the view rests at its first detent.
      (scrollTarget as? ScrollView)?.fling(-px(v))
      velocity = 0.0
      moveTo(0, restIndex != 0)
      return
    }
    settleFromRelease(v)
  }

  private fun settleFromRelease(releaseVelocity: Double) {
    // A drag held above the IME keeps no downward speed or travel: it settles on its stop, never flings down or dismisses.
    val (vDpPerS, travelled) = if (imeHeld) DragImeHold.release(releaseVelocity, position - base) else Pair(releaseVelocity, travel)
    imeHeld = false
    val (dismiss, index, attempted) = release(position, raw, vDpPerS / 1000.0, travelled, canDismiss)
    if (dismiss != 0) {
      velocity = 0.0
      dispatchState("idle")
      // The release velocity (dp/ms along the axis) rides along, so the component's exit continues at the finger's speed.
      dismissHold = true
      // A pending re-send of the old rest frame would stop the component's exit: the view holds from here.
      if (restResends.cancel()) Choreographer.getInstance().removeFrameCallback(restResendCallback)
      host.eventSink?.onDragDismiss(if (axis == 'x') "x" else "y", dismiss, DragRelease.dismissVelocity(vDpPerS))
      return
    }
    if (attempted) host.eventSink?.onDragDismissAttempt()
    velocity = vDpPerS
    moveTo(index, true)
  }

  // ----- Nested scrolling (content first, then the view) -----

  override fun onStartNestedScroll(child: View, target: View, nestedScrollAxes: Int): Boolean =
      dragEnabled && scrollHandoff && axisMode != "horizontal" && (nestedScrollAxes and View.SCROLL_AXIS_VERTICAL) != 0

  override fun onNestedScrollAccepted(child: View, target: View, axes: Int) {
    scrollTarget = target
    nestedDragging = false
    // Contract C1: content that was scrolled when this drag began keeps it (no hand-back to the view at its top).
    nestedLatched = target.canScrollVertically(-1) && position <= first() + 0.5
  }

  private fun nestedMove(deltaDp: Double) {
    if (!nestedDragging) {
      nestedDragging = true
      axis = 'y'
      stop()
      if (dismissHold) {
        dismissHold = false
        position = detent(restIndex)
      }
      base = detent(restIndex)
      raw = position
      travel = 0.0
      tracker?.recycle()
      tracker = null
      threshold.begin(restIndex)
      imeHeld = false
      dispatchState("dragging")
    }
    travel += deltaDp
    raw += deltaDp
    position = band(raw)
    holdAboveIme(base)
    emitFrame()
    reportThreshold()
  }

  override fun onNestedPreScroll(target: View, dx: Int, dy: Int, consumed: IntArray) {
    if (imePull) return
    // Finger up (dy > 0) while the view is below its first detent: the view rises first.
    if (dy > 0 && position > first() + 0.5) {
      val room = px(position - first())
      val take = min(dy, room)
      nestedMove(-dp(take.toFloat()))
      consumed[1] = take
    }
  }

  override fun onNestedScroll(target: View, dxConsumed: Int, dyConsumed: Int, dxUnconsumed: Int, dyUnconsumed: Int) {
    // Finger down past the content's top: the view moves down, unless the drag began with the content scrolled (C1).
    if (dyUnconsumed >= 0 || nestedLatched || imePull) return
    // The content handing a downward pull back at its top with the IME up or coming: the pull hides it (imePull).
    if (!nestedDragging && imeUpOrComing()) {
      imePull = true
      hideIme()
      return
    }
    nestedMove(dp(-dyUnconsumed.toFloat()))
  }

  override fun onNestedPreFling(target: View, velocityX: Float, velocityY: Float): Boolean {
    if (!nestedDragging) return false
    nestedDragging = false
    // A fling's velocity is positive scrolling the content down, i.e. the finger moving up.
    settleFromRelease(-dp(velocityY))
    return true
  }

  override fun onStopNestedScroll(child: View) {
    if (nestedDragging) {
      nestedDragging = false
      settleFromRelease(0.0)
    }
  }

  // ----- Motion -----

  internal fun snapTo(index: Int, animated: Boolean) {
    dismissHold = false
    if (detents.isEmpty()) return
    velocity = 0.0
    if (!animated) {
      stop()
      targetIndex = index.coerceIn(0, detents.size - 1)
      targetChosen = false
      position = detent(targetIndex)
      emitFrame()
      finish()
      return
    }
    moveTo(index.coerceIn(0, detents.size - 1), false)
  }

  internal fun placeAt(at: Double, index: Int) {
    dismissHold = false
    stop()
    position = at
    restIndex = index.coerceIn(0, max(0, detents.size - 1))
    emitFrame()
    resendRest()
  }

  private fun moveTo(index: Int, chosen: Boolean) {
    stop()
    targetIndex = index
    targetChosen = chosen
    target = detent(index)
    if (reduceMotion() || abs(position - target) < 0.5) {
      position = target
      velocity = 0.0
      emitFrame()
      finish()
      return
    }
    lastFrame = System.nanoTime()
    moving = true
    // The view's own moves (not a release's settle) run on the timed curve when it has one (moveDuration).
    timed = (!chosen || moveSettles) && moveDuration > 0
    timedFrom = position
    timedStart = lastFrame
    dispatchState("settling")
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  private fun stop() {
    if (moving) Choreographer.getInstance().removeFrameCallback(frameCallback)
    moving = false
    timed = false
  }

  private fun step() {
    if (!moving) return
    val now = System.nanoTime()
    // The real time since the last frame (DragSpring): a frame the UI thread dropped advances the spring by the time it
    // took, so the settle ends in the same wall time however few frames are drawn.
    val dt = (now - lastFrame) / 1e9
    lastFrame = now
    if (timed) {
      val share = min(1.0, (now - timedStart) / 1e6 / moveDuration)
      position = timedFrom + (target - timedFrom) * DragRelease.cubicBezier(moveEasing[0], moveEasing[1], moveEasing[2], moveEasing[3], share)
      velocity = 0.0
      if (share >= 1.0) {
        position = target
        moving = false
        timed = false
        emitFrame()
        finish()
        return
      }
      emitFrame()
      Choreographer.getInstance().postFrameCallback(frameCallback)
      return
    }
    val from = position
    DragSpring.advance(position, velocity, target, stiffness, damping, mass, dt, springOut)
    position = springOut[0]
    velocity = springOut[1]
    if (from > target && holdAboveIme(target)) velocity = min(0.0, velocity)
    val crossed = (from - target) * (position - target) < 0
    if (crossed || (abs(position - target) < 0.5 && abs(velocity) < 20)) {
      position = target
      velocity = 0.0
      moving = false
      emitFrame()
      finish()
      return
    }
    emitFrame()
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  private fun finish() {
    restIndex = targetIndex
    resendRest()
    dispatchState("idle")
    host.eventSink?.onDragSnap(targetIndex, targetChosen)
  }

  /** Props applied: rest on `restIndex` (anchored without motion) when idle, and follow detents that moved. */
  internal fun afterProps() {
    if (detents.isEmpty()) return
    val wanted = restIndexProp.coerceIn(0, detents.size - 1)
    // A one-axis view's frames are on that axis from the start: a command or an index change before any drag moves it there.
    if (!dragging && !nestedDragging) {
      if (axisMode == "horizontal") axis = 'x' else if (axisMode == "vertical") axis = 'y'
    }
    // dragSnapIdleUpdate: a quick second toggle retargets a timed move; after a dismissal the view holds (the component's
    // exit runs on the values it drives) until the next drag or command; an index change moves on the timed curve.
    when (
        DragRelease.idleUpdate(
            dragging = dragging || nestedDragging,
            moving = moving,
            ownTimedMove = timed && !targetChosen,
            goalIndex = targetIndex,
            dismissHeld = dismissHold,
            anchored = anchored,
            wanted = wanted,
            restIndex = restIndex,
            offRest = abs(position - detent(wanted)) > 0.01,
            hasTimedMove = moveDuration > 0,
        )) {
      DragRelease.IdleUpdate.RETARGET,
      DragRelease.IdleUpdate.MOVE -> moveTo(wanted, false)
      DragRelease.IdleUpdate.ANCHOR -> {
        anchored = true
        restIndex = wanted
        position = detent(wanted)
        emitFrame()
        resendRest()
      }
      DragRelease.IdleUpdate.NONE -> Unit
    }
  }

  /**
   * The view is the last writer of the values it drives: after it comes to rest (anchored on new props, a snap, a
   * placement, a settle's end) it re-sends that frame on the next frames. Otherwise an Animated operation JavaScript
   * queued earlier (a first placement's setValue for older stops, the value's node created with its JavaScript value)
   * could run after the frame and leave the surface there with nothing to move it back, and a frame sent before the
   * frame event attached would be lost. The same position
   * again moves nothing; a drag or a settle that starts meanwhile sends its own frames instead.
   */
  private fun resendRest() {
    if (restResends.start()) Choreographer.getInstance().postFrameCallback(restResendCallback)
  }

  private fun resendRestFrame() {
    val again = restResends.frame(!dragging && !nestedDragging && !moving && isAttachedToWindow) { emitFrame() }
    if (again) Choreographer.getInstance().postFrameCallback(restResendCallback)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnGlobalFocusChangeListener(focusListener)
    liftDock = findLiftDock()?.also { it.addImeFrameListener(onDockImeFrame) }
  }

  /** The nearest keyboard dock among the ancestors (a natively lifted sheet's lift dock). */
  private fun findLiftDock(): AstryxKeyboardDockView? {
    var parentView = parent
    while (parentView != null) {
      if (parentView is AstryxKeyboardDockView) return parentView
      parentView = parentView.parent
    }
    return null
  }

  override fun onDetachedFromWindow() {
    dismissHold = false
    viewTreeObserver.removeOnGlobalFocusChangeListener(focusListener)
    liftDock?.removeImeFrameListener(onDockImeFrame)
    liftDock = null
    imeExpectedUntil = 0L
    imePull = false
    imeHeld = false
    if (moving) {
      stop()
      position = target
      velocity = 0.0
      emitFrame()
      finish()
    }
    dragging = false
    nestedDragging = false
    tracker?.recycle()
    tracker = null
    interrupted = false
    if (restResends.cancel()) Choreographer.getInstance().removeFrameCallback(restResendCallback)
    super.onDetachedFromWindow()
  }

  // ----- Events -----

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  private fun emitFrame() {
    val size = dp((if (axis == 'x') width else height).toFloat())
    val progress = if (size > 0) min(1.0, abs(position - first()) / size) else 0.0
    host.eventSink?.onDragFrame(if (axis == 'x') position else 0.0, if (axis == 'y') position else 0.0, progress)
  }

  /** The Java animated nodes manager the frames go to (looked up on the first frame; null: dispatch them). */
  private var frameNodes: NativeAnimatedNodesManager? = null

  private fun dispatchState(state: String) {
    host.eventSink?.onDragStateChange(state, if (axis == 'x') "x" else "y")
  }

  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  private class FrameEvent(surfaceId: Int, viewId: Int, private val x: Double, private val y: Double, private val progress: Double) : Event<FrameEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragFrame"

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("x", x)
          putDouble("y", y)
          putDouble("progress", progress)
        }
  }

  private class StateEvent(surfaceId: Int, viewId: Int, private val state: String, private val axis: String) : Event<StateEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragStateChange"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putString("state", state)
          putString("axis", axis)
        }
  }

  private class ThresholdEvent(surfaceId: Int, viewId: Int, private val target: Int, private val axis: String) : Event<ThresholdEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragThreshold"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putInt("target", target)
          putString("axis", axis)
        }
  }

  private class SnapEvent(surfaceId: Int, viewId: Int, private val index: Int, private val chosen: Boolean) : Event<SnapEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragSnap"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putInt("index", index)
          putBoolean("chosen", chosen)
        }
  }

  private class DismissEvent(surfaceId: Int, viewId: Int, private val axis: String, private val direction: Int, private val velocity: Double) : Event<DismissEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragDismiss"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putString("axis", axis)
          putInt("direction", direction)
          putDouble("velocity", velocity)
        }
  }

  private class AttemptEvent(surfaceId: Int, viewId: Int) : Event<AttemptEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragDismissAttempt"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap()
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept), with the drag's props, commands and direct events.
 *
 * Public: the view manager of the native component `AstryxDragSnap`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxDragSnapManager.NAME)
public class AstryxDragSnapManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxDragSnapView(context).also { it.host.eventSink = it.ReactEvents() }

  private fun drag(view: ReactViewGroup): AstryxDragSnapView? = view as? AstryxDragSnapView

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    drag(view)?.host?.didUpdateProps()
  }

  @ReactProp(name = "dragAxis")
  public fun setDragAxis(view: ReactViewGroup, value: String?) {
    drag(view)?.host?.dragAxis = AstryxDragSnapSeamDragAxis.fromWire(value ?: "vertical")
  }

  @ReactProp(name = "detents")
  public fun setDetents(view: ReactViewGroup, value: ReadableArray?) {
    val list = value ?: return
    drag(view)?.host?.detents = List(list.size()) { list.getDouble(it) }
  }

  @ReactProp(name = "restIndex", defaultInt = 0)
  public fun setRestIndex(view: ReactViewGroup, value: Int) {
    drag(view)?.host?.restIndex = value
  }

  @ReactProp(name = "verticalBefore", defaultDouble = 0.0)
  public fun setVerticalBefore(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.verticalBefore = value
  }

  @ReactProp(name = "verticalAfter", defaultDouble = 0.0)
  public fun setVerticalAfter(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.verticalAfter = value
  }

  @ReactProp(name = "verticalDismissBefore", defaultDouble = -1e9)
  public fun setVerticalDismissBefore(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.verticalDismissBefore = value
  }

  @ReactProp(name = "verticalDismissAfter", defaultDouble = 1e9)
  public fun setVerticalDismissAfter(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.verticalDismissAfter = value
  }

  @ReactProp(name = "horizontalBefore", defaultDouble = 0.0)
  public fun setHorizontalBefore(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.horizontalBefore = value
  }

  @ReactProp(name = "horizontalAfter", defaultDouble = 0.0)
  public fun setHorizontalAfter(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.horizontalAfter = value
  }

  @ReactProp(name = "horizontalDismissBefore", defaultDouble = -1e9)
  public fun setHorizontalDismissBefore(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.horizontalDismissBefore = value
  }

  @ReactProp(name = "horizontalDismissAfter", defaultDouble = 1e9)
  public fun setHorizontalDismissAfter(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.horizontalDismissAfter = value
  }

  @ReactProp(name = "canDismiss", defaultBoolean = true)
  public fun setCanDismiss(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.canDismiss = value
  }

  @ReactProp(name = "reduceMotion", defaultBoolean = false)
  public fun setReduceMotion(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.reduceMotion = value
  }

  @ReactProp(name = "dragEnabled", defaultBoolean = true)
  public fun setDragEnabled(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.dragEnabled = value
  }

  @ReactProp(name = "rtl", defaultBoolean = false)
  public fun setRtl(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.rtl = value
  }

  @ReactProp(name = "scrollHandoff", defaultBoolean = false)
  public fun setScrollHandoff(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.scrollHandoff = value
  }

  @ReactProp(name = "claim", defaultDouble = 6.0)
  public fun setClaim(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.claim = value
  }

  @ReactProp(name = "verticalIntent", defaultDouble = 1.0)
  public fun setVerticalIntent(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.verticalIntent = value
  }

  @ReactProp(name = "projectionFactor", defaultDouble = 0.0)
  public fun setProjectionFactor(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.projectionFactor = value
  }

  @ReactProp(name = "projectionMinTravel", defaultDouble = 0.0)
  public fun setProjectionMinTravel(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.projectionMinTravel = value
  }

  @ReactProp(name = "stepPerFling", defaultBoolean = false)
  public fun setStepPerFling(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.stepPerFling = value
  }

  @ReactProp(name = "flickVelocity", defaultDouble = 0.0)
  public fun setFlickVelocity(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.flickVelocity = value
  }

  @ReactProp(name = "flickMinTravel", defaultDouble = 0.0)
  public fun setFlickMinTravel(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.flickMinTravel = value
  }

  @ReactProp(name = "rubberDimension", defaultDouble = 0.0)
  public fun setRubberDimension(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.rubberDimension = value
  }

  @ReactProp(name = "rubberCoefficient", defaultDouble = 0.55)
  public fun setRubberCoefficient(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.rubberCoefficient = value
  }

  @ReactProp(name = "springStiffness", defaultDouble = 158.0)
  public fun setSpringStiffness(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.springStiffness = value
  }

  @ReactProp(name = "springDamping", defaultDouble = 25.0)
  public fun setSpringDamping(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.springDamping = value
  }

  @ReactProp(name = "springMass", defaultDouble = 1.0)
  public fun setSpringMass(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.springMass = value
  }

  @ReactProp(name = "stepFlickVelocity", defaultDouble = 0.0)
  public fun setStepFlickVelocity(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.stepFlickVelocity = value
  }

  @ReactProp(name = "stepFlickMinTravel", defaultDouble = 0.0)
  public fun setStepFlickMinTravel(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.stepFlickMinTravel = value
  }

  @ReactProp(name = "moveDuration", defaultDouble = 0.0)
  public fun setMoveDuration(view: ReactViewGroup, value: Double) {
    drag(view)?.host?.moveDuration = value
  }

  @ReactProp(name = "nearestTieHigher", defaultBoolean = false)
  public fun setNearestTieHigher(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.nearestTieHigher = value
  }

  @ReactProp(name = "moveSettles", defaultBoolean = false)
  public fun setMoveSettles(view: ReactViewGroup, value: Boolean) {
    drag(view)?.host?.moveSettles = value
  }

  @ReactProp(name = "moveEasing")
  public fun setMoveEasing(view: ReactViewGroup, value: ReadableArray?) {
    val list = value ?: return
    drag(view)?.host?.moveEasing = List(list.size()) { list.getDouble(it) }
  }

  override fun receiveCommand(root: ReactViewGroup, commandId: String, args: ReadableArray?) {
    when (commandId) {
      "snapTo" -> {
        drag(root)?.host?.snapTo(args?.getInt(0) ?: 0, args?.getBoolean(1) ?: true)
        return
      }
      "placeAt" -> {
        drag(root)?.host?.placeAt(args?.getDouble(0) ?: 0.0, args?.getInt(1) ?: 0)
        return
      }
    }
    super.receiveCommand(root, commandId, args)
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topDragFrame" to mapOf("registrationName" to "onDragFrame"),
        "topDragStateChange" to mapOf("registrationName" to "onDragStateChange"),
        "topDragSnap" to mapOf("registrationName" to "onDragSnap"),
        "topDragThreshold" to mapOf("registrationName" to "onDragThreshold"),
        "topDragDismiss" to mapOf("registrationName" to "onDragDismiss"),
        "topDragDismissAttempt" to mapOf("registrationName" to "onDragDismissAttempt"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxDragSnap"
  }
}

/**
 * The IME hold (AstryxDragSnap in a keyboard dock): with the IME up or coming, the view goes no further down than [from]
 * (the drag's base detent, or a settle's target) plus [room], the space between the dock's content and the IME's drawn
 * top this frame, so the content never goes under the IME. Upward positions are untouched.
 */
internal object DragImeHold {
  fun limit(position: Double, from: Double, room: Double): Double = min(position, from + max(0.0, room))

  /** A held drag's release: no downward velocity, and its travel is where it is against its base (never past a dismiss line by travel). */
  fun release(velocity: Double, offsetFromBase: Double): Pair<Double, Double> = Pair(min(0.0, velocity), min(0.0, offsetFromBase))
}

/**
 * The finger's travel along the drag axis since touch-down, turned into view steps (the iOS twin is AstryxDragTravel.h). A
 * drag is taken only past the claim; the first step then carries all the travel so far, so the surface catches up with
 * the finger and stays under it (as UIKit's sheet does) instead of starting the claim late and trailing the finger by it.
 * Each later step is the change since the previous one.
 */
internal class DragTravel {
  private var last = 0.0

  /** A new drag: its travel counts from touch-down. */
  fun begin() {
    last = 0.0
  }

  /** The view's step for the finger's travel now (the first call after begin() is the catch-up). */
  fun step(travel: Double): Double {
    val delta = travel - last
    last = travel
    return delta
  }
}

/**
 * The release target during a drag (onDragThreshold, AstryxDragSnap r2; the iOS twin is AstryxDragThreshold.h): the
 * stop a release at the current position with no velocity would choose — the nearest detent, or [DISMISS] once past a
 * dismiss line (when the view can be dismissed). With stepPerFling (`stepDirection` ±1, the drag's direction) the dismiss
 * line on the drag's side is a step line, as the release treats it: past it the target is the stop after the stop nearest
 * the position (the release's rule on Android), or, with no stop left before the end, [DISMISS] when the view can be
 * dismissed and the end stop when it cannot. It changes only [HYSTERESIS] dp past the boundary between the two
 * targets (the midpoint between neighbouring detents, or the dismiss line), so a jittering finger reports one crossing;
 * moving back reports again.
 */
internal class DragThreshold {
  var current = NONE
    private set

  /** Which dismiss line the target crossed into dismiss by (−1 before, +1 after): the anchor on the way back. */
  private var dismissSide = 0

  /** A drag starts from detent [restIndex]. */
  fun begin(restIndex: Int) {
    current = restIndex
    dismissSide = 0
  }

  /** The new target when far enough past a boundary to change it, else [NONE]. */
  fun update(position: Double, detents: DoubleArray, dismissBefore: Double, dismissAfter: Double, canDismiss: Boolean, stepDirection: Int = 0): Int {
    val next = targetAt(position, detents, dismissBefore, dismissAfter, canDismiss, stepDirection)
    if (next == current || next == NONE) return NONE
    val anchor = if (current >= 0 && current < detents.size) detents[current] else if (dismissSide < 0) dismissBefore else dismissAfter
    val back = if (position > anchor) -HYSTERESIS else HYSTERESIS
    if (targetAt(position + back, detents, dismissBefore, dismissAfter, canDismiss, stepDirection) != next) return NONE
    if (next == DISMISS) dismissSide = if (isLine(dismissBefore) && position <= dismissBefore) -1 else 1
    current = next
    return next
  }

  companion object {
    const val HYSTERESIS = 4.0
    const val DISMISS = -1
    const val NONE = -2

    private fun isLine(value: Double): Boolean = value.isFinite() && kotlin.math.abs(value) < 1e8

    /**
     * Whether a drag toward [direction] (+1 after, −1 before) has anywhere to go: a dismiss line on that side, an end
     * that is not held ([end] ≠ 0), or a detent beyond [position] (the iOS twin is AstryxDragHasRoom).
     */
    fun hasRoom(direction: Double, end: Double, dismissLine: Double, detents: DoubleArray, position: Double): Boolean {
      if (isLine(dismissLine) || end != 0.0) return true
      return detents.any { if (direction > 0) it > position + 0.5 else it < position - 0.5 }
    }

    /**
     * The target at [position], without hysteresis. [stepDirection] 0: no stepPerFling; ±1: stepPerFling, the drag's
     * direction (only the line on that side counts, as in the release).
     */
    fun targetAt(position: Double, detents: DoubleArray, dismissBefore: Double, dismissAfter: Double, canDismiss: Boolean, stepDirection: Int = 0): Int {
      if (stepDirection != 0 && detents.isNotEmpty()) {
        val line = if (stepDirection > 0) dismissAfter else dismissBefore
        if (isLine(line) && (if (stepDirection > 0) position >= line else position <= line)) {
          var here = 0
          for (i in 1 until detents.size) if (kotlin.math.abs(detents[i] - position) < kotlin.math.abs(detents[here] - position)) here = i
          if (stepDirection > 0 && here < detents.size - 1 && position <= detents.last()) return here + 1
          if (stepDirection < 0 && here > 0 && position >= detents.first()) return here - 1
          if (canDismiss) return DISMISS
          return if (stepDirection > 0) detents.size - 1 else 0
        }
      } else if (canDismiss) {
        if (isLine(dismissBefore) && position <= dismissBefore) return DISMISS
        if (isLine(dismissAfter) && position >= dismissAfter) return DISMISS
      }
      if (detents.isEmpty()) return NONE
      var best = 0
      for (i in 1 until detents.size) if (kotlin.math.abs(detents[i] - position) < kotlin.math.abs(detents[best] - position)) best = i
      return best
    }
  }
}
