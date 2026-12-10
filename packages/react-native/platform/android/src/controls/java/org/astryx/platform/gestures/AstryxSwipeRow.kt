// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSwipeRow (Android): the native swipe row behind the library's `gestures` engine, the Kotlin twin
// of ios/gestures/AstryxSwipeRow.mm.
//
// - A ReactViewGroup whose children are the component's panels and row; it owns the row's offset (dp, + right) and
//   hands it every frame as an event (`topSwipeFrame`) straight to Android's NativeAnimatedNodesManager (DragFrameRoute:
//   the call the Fabric event dispatcher makes for its listeners), so `Animated.attachNativeEvent` maps it on the UI
//   thread and no frame crosses to JavaScript (C++ Animated on: dispatched as before). Milestones go to JavaScript
//   through the dispatcher: begin {side}, threshold {armed}, settle {index}, commit {side}.
// - Gesture: onInterceptTouchEvent decides the axis past the axis lock; a horizontal move toward a side with a panel
//   (either way while the row is open or moving) is taken: the parent may no longer intercept and React Native's touch
//   is cancelled (NativeGestureUtil, as a scroll view does). A vertical move is left to the list. VelocityTracker gives
//   the release velocity; the release follows the library's numbers (props), as on iOS.
// - Motion: a Choreographer frame callback runs the critically damped, clamped spring from the release velocity, or the
//   ease-out slide past the edge; a fire emits commit when the slide ends. A touch-down stops a settle (interruptible);
//   a touch that then ends without a drag resumes it. Reduce Motion (prop): jumps. RTL (prop): mirrored.
// - Commands: snapTo(index) — 0 closed, 1 leading open, 2 trailing open, 3/4 out past the inline-end/start edge.
// a11y-alternative: React Native's accessibilityActions prop — BaseViewManager installs the accessibility delegate that
// exposes them to TalkBack, so the library component passes the actions that run what the gesture runs
// (docs/architecture/gesture-accessibility.md).
// - Per side (revision 2, `leadingDrag` / `trailingDrag`; SwipeRowRules.kt): `none` — a closed row does not intercept a
//   drag toward the side (the parent keeps it; snapTo still opens it) — or `hold` — intercepted without a panel, the
//   row only rubber-bands. The row excludes nothing from the system back gesture (no exclusion rects, under every rule,
//   open or closed): at the screen edges the system's back swipe wins, as everywhere else (SwipeRowSystemBackTest).
package org.astryx.platform.gestures

import android.view.Choreographer
import android.view.MotionEvent
import android.view.VelocityTracker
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
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import org.astryx.platform.seam.AstryxSwipeRowEvents
import org.astryx.platform.seam.AstryxSwipeRowHost
import org.astryx.platform.seam.AstryxSwipeRowSeamLeadingDrag
import org.astryx.platform.seam.AstryxSwipeRowSeamSwipeBehavior
import org.astryx.platform.seam.AstryxSwipeRowSeamTrailingDrag

private const val CLOSED = 0
private const val LEADING = 1
private const val TRAILING = 2
private const val LEADING_OUT = 3
private const val TRAILING_OUT = 4

/** Public: the view `AstryxSwipeRowManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxSwipeRowView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  // Props (dp, dp/ms, ms).
  internal var leadingWidth = 0.0
  internal var trailingWidth = 0.0
  internal var reveal = true
  internal var rtl = false
  internal var reduceMotion = false
  internal var swipeEnabled = true
  internal var leadingDrag = SwipeRowRules.DragRule.PANEL
  internal var trailingDrag = SwipeRowRules.DragRule.PANEL
  internal var axisLock = 8.0
  internal var commitPastPanel = 48.0
  internal var commitFraction = 0.5
  internal var restFraction = 0.5
  internal var resistance = 0.35
  internal var flingVelocity = 0.6
  internal var flingMin = 44.0
  internal var slideOutOvershoot = 24.0
  internal var slideOutMs = 200.0
  internal var stiffness = 400.0
  internal var damping = 40.0
  internal var mass = 1.0

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this row's state, the
   * command moves it; the row sends its events to `eventSink`.
   */
  internal val host: AstryxSwipeRowHost =
      object : AstryxSwipeRowHost {
        override var leadingWidth: Double
          get() = this@AstryxSwipeRowView.leadingWidth
          set(value) {
            this@AstryxSwipeRowView.leadingWidth = value
          }

        override var trailingWidth: Double
          get() = this@AstryxSwipeRowView.trailingWidth
          set(value) {
            this@AstryxSwipeRowView.trailingWidth = value
          }

        override var swipeBehavior: AstryxSwipeRowSeamSwipeBehavior
          get() = if (reveal) AstryxSwipeRowSeamSwipeBehavior.REVEAL else AstryxSwipeRowSeamSwipeBehavior.COMMIT
          set(value) {
            reveal = value != AstryxSwipeRowSeamSwipeBehavior.COMMIT
          }

        override var rtl: Boolean
          get() = this@AstryxSwipeRowView.rtl
          set(value) {
            this@AstryxSwipeRowView.rtl = value
          }

        override var reduceMotion: Boolean
          get() = this@AstryxSwipeRowView.reduceMotion
          set(value) {
            this@AstryxSwipeRowView.reduceMotion = value
          }

        override var swipeEnabled: Boolean
          get() = this@AstryxSwipeRowView.swipeEnabled
          set(value) {
            this@AstryxSwipeRowView.swipeEnabled = value
          }

        override var leadingDrag: AstryxSwipeRowSeamLeadingDrag
          get() = AstryxSwipeRowSeamLeadingDrag.fromWire(this@AstryxSwipeRowView.leadingDrag.name.lowercase())
          set(value) {
            this@AstryxSwipeRowView.leadingDrag = SwipeRowRules.ruleOf(value.wire)
          }

        override var trailingDrag: AstryxSwipeRowSeamTrailingDrag
          get() = AstryxSwipeRowSeamTrailingDrag.fromWire(this@AstryxSwipeRowView.trailingDrag.name.lowercase())
          set(value) {
            this@AstryxSwipeRowView.trailingDrag = SwipeRowRules.ruleOf(value.wire)
          }

        override var axisLock: Double
          get() = this@AstryxSwipeRowView.axisLock
          set(value) {
            this@AstryxSwipeRowView.axisLock = value
          }

        override var commitPastPanel: Double
          get() = this@AstryxSwipeRowView.commitPastPanel
          set(value) {
            this@AstryxSwipeRowView.commitPastPanel = value
          }

        override var commitFraction: Double
          get() = this@AstryxSwipeRowView.commitFraction
          set(value) {
            this@AstryxSwipeRowView.commitFraction = value
          }

        override var restFraction: Double
          get() = this@AstryxSwipeRowView.restFraction
          set(value) {
            this@AstryxSwipeRowView.restFraction = value
          }

        override var overshootResistance: Double
          get() = this@AstryxSwipeRowView.resistance
          set(value) {
            this@AstryxSwipeRowView.resistance = value
          }

        override var flingVelocity: Double
          get() = this@AstryxSwipeRowView.flingVelocity
          set(value) {
            this@AstryxSwipeRowView.flingVelocity = value
          }

        override var flingMin: Double
          get() = this@AstryxSwipeRowView.flingMin
          set(value) {
            this@AstryxSwipeRowView.flingMin = value
          }

        override var slideOutOvershoot: Double
          get() = this@AstryxSwipeRowView.slideOutOvershoot
          set(value) {
            this@AstryxSwipeRowView.slideOutOvershoot = value
          }

        override var slideOutMs: Double
          get() = this@AstryxSwipeRowView.slideOutMs
          set(value) {
            this@AstryxSwipeRowView.slideOutMs = value
          }

        override var springStiffness: Double
          get() = this@AstryxSwipeRowView.stiffness
          set(value) {
            this@AstryxSwipeRowView.stiffness = value
          }

        override var springDamping: Double
          get() = this@AstryxSwipeRowView.damping
          set(value) {
            this@AstryxSwipeRowView.damping = value
          }

        override var springMass: Double
          get() = this@AstryxSwipeRowView.mass
          set(value) {
            this@AstryxSwipeRowView.mass = value
          }

        override var eventSink: AstryxSwipeRowEvents? = null

        override fun snapTo(index: Int) = this@AstryxSwipeRowView.snapTo(index)
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxSwipeRowEvents {
    override fun onSwipeFrame(offset: Double) {
      DragFrameRoute.deliver(FrameEvent(surfaceId(), id, offset), frameNodes ?: DragFrameRoute.nodesManager(reactContext as ReactContext).also { frameNodes = it }) { dispatch(it) }
    }

    override fun onSwipeBegin(side: String) = dispatch(SideEvent(surfaceId(), id, "topSwipeBegin", side))

    override fun onSwipeThreshold(armed: Boolean) = dispatch(ThresholdEvent(surfaceId(), id, armed))

    override fun onSwipeSettle(index: Int) = dispatch(SettleEvent(surfaceId(), id, index))

    override fun onSwipeCommit(side: String) = dispatch(SideEvent(surfaceId(), id, "topSwipeCommit", side))
  }

  // State, in dp: the row's offset and velocity (dp/s), the drag, the settle.
  private var offset = 0.0
  private var velocity = 0.0
  private var downX = 0f
  private var downY = 0f
  private var decided = false
  private var dragging = false
  private var leadingSide = true
  private var base = 0.0
  private var raw = 0.0
  private var armed = false
  private var tracker: VelocityTracker? = null
  private var moving = false
  private var sliding = false
  private var target = 0.0
  private var slideFrom = 0.0
  private var slideStart = 0L
  private var lastFrame = 0L
  private var targetIndex = CLOSED
  private var commitAfter = false
  private var interrupted = false

  private val frameCallback =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          step(frameTimeNanos)
        }
      }

  private fun dp(px: Float): Double = PixelUtil.toDIPFromPixel(px).toDouble()

  private val widthDp: Double
    get() = dp(width.toFloat())

  private fun leadingSign(): Double = if (rtl) -1.0 else 1.0

  private fun sideSign(leading: Boolean): Double = if (leading) leadingSign() else -leadingSign()

  private fun panel(leading: Boolean): Double = if (leading) leadingWidth else trailingWidth

  private fun sides(): SwipeRowRules.Sides = SwipeRowRules.Sides(leadingWidth, trailingWidth, leadingDrag, trailingDrag, rtl)

  private fun commitPoint(leading: Boolean): Double = max(panel(leading) + commitPastPanel, widthDp * commitFraction)

  private fun offsetFor(index: Int): Double {
    val out = widthDp + slideOutOvershoot
    return when (index) {
      LEADING -> leadingSign() * leadingWidth
      TRAILING -> -leadingSign() * trailingWidth
      LEADING_OUT -> leadingSign() * out
      TRAILING_OUT -> -leadingSign() * out
      else -> 0.0
    }
  }

  // ----- Touch -----

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    if (!swipeEnabled) return super.onInterceptTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.rawX
        downY = event.rawY
        decided = false
        dragging = false
        tracker?.recycle()
        tracker = VelocityTracker.obtain().also { it.addMovement(event) }
        if (moving) {
          // Interruptible: the settle stops where the row is now.
          interrupted = true
          stop()
        }
      }
      MotionEvent.ACTION_MOVE -> {
        tracker?.addMovement(event)
        if (event.pointerCount > 1 || decided) return dragging
        val dx = dp(event.rawX - downX)
        val dy = dp(event.rawY - downY)
        if (max(abs(dx), abs(dy)) <= axisLock) return false
        decided = true
        if (abs(dx) <= abs(dy)) return false
        // A gesture owner inside the row that owns this drag (a horizontal Slider in the row's content) keeps it.
        if (GestureOwners.claims(this, event.downTime, dx, dy)) return false
        // An open row takes either direction (closes first); a closed one goes by the side's rule (`none`: not taken).
        if (!SwipeRowRules.panBegins(dx, dy, offset, false, sides())) return false
        beginDrag(SwipeRowRules.dragIsLeading(offset, dx, rtl), event)
        return true
      }
      MotionEvent.ACTION_UP,
      MotionEvent.ACTION_CANCEL -> {
        if (!dragging) endUntaken()
      }
    }
    return super.onInterceptTouchEvent(event)
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (!dragging) {
      if (event.actionMasked == MotionEvent.ACTION_UP || event.actionMasked == MotionEvent.ACTION_CANCEL) endUntaken()
      return super.onTouchEvent(event)
    }
    tracker?.addMovement(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_MOVE -> follow(dp(event.rawX - downX))
      MotionEvent.ACTION_UP -> release(false, event)
      MotionEvent.ACTION_CANCEL -> release(true, event)
    }
    return true
  }

  /** A touch the row did not take: an interrupted settle finishes. */
  private fun endUntaken() {
    tracker?.recycle()
    tracker = null
    if (interrupted) {
      interrupted = false
      moveTo(targetIndex, commitAfter)
    }
  }

  private fun beginDrag(leading: Boolean, event: MotionEvent) {
    dragging = true
    interrupted = false
    commitAfter = false
    stop()
    parent?.requestDisallowInterceptTouchEvent(true)
    NativeGestureUtil.notifyNativeGestureStarted(this, event)
    leadingSide = leading
    base = max(0.0, offset * sideSign(leading))
    armed = false
    // The finger travel so far counts from here, so the row does not jump by the axis lock.
    downX = event.rawX
    raw = max(0.0, base)
    host.eventSink?.onSwipeBegin(if (leading) "leading" else "trailing")
  }

  private fun follow(dx: Double) {
    val sign = sideSign(leadingSide)
    val sides = sides()
    val opens = SwipeRowRules.dragOpens(leadingSide, base, sides)
    val holds = SwipeRowRules.dragHolds(leadingSide, base, sides)
    raw = if (opens) max(0.0, dx * sign + base) else 0.0
    val commit = commitPoint(leadingSide)
    val travel = SwipeRowRules.dragTravel(dx * sign, base, opens, holds, commit, resistance, slideOutOvershoot)
    offset = sign * travel
    emitFrame()
    val nowArmed = raw >= commit
    if (nowArmed != armed) {
      armed = nowArmed
      host.eventSink?.onSwipeThreshold(nowArmed)
    }
  }

  private fun release(cancelled: Boolean, event: MotionEvent) {
    dragging = false
    // Hands the touch stream back to React Native's dispatchers (as a scroll view does when its drag ends).
    NativeGestureUtil.notifyNativeGestureEnded(this, event)
    val t = tracker
    t?.computeCurrentVelocity(1000)
    val vx = dp(t?.xVelocity ?: 0f) // dp/s
    t?.recycle()
    tracker = null
    velocity = vx
    if (cancelled) {
      moveTo(CLOSED, false)
      return
    }
    val toward = vx * sideSign(leadingSide) / 1000.0 // dp/ms
    val opens = SwipeRowRules.dragOpens(leadingSide, base, sides())
    when (SwipeRowRules.release(opens, panel(leadingSide), raw, commitPoint(leadingSide), toward, flingVelocity, flingMin, reveal, restFraction)) {
      SwipeRowRules.Release.OUT -> moveTo(if (leadingSide) LEADING_OUT else TRAILING_OUT, true)
      SwipeRowRules.Release.OPEN -> moveTo(if (leadingSide) LEADING else TRAILING, false)
      SwipeRowRules.Release.CLOSED -> moveTo(CLOSED, false)
    }
  }

  // ----- Motion -----

  internal fun snapTo(index: Int) {
    if (index < CLOSED || index > TRAILING_OUT) return
    if ((index == LEADING && leadingWidth <= 0) || (index == TRAILING && trailingWidth <= 0)) return
    velocity = 0.0
    moveTo(index, false)
  }

  private fun moveTo(index: Int, commit: Boolean) {
    stop()
    targetIndex = index
    commitAfter = commit
    target = offsetFor(index)
    if (reduceMotion) {
      offset = target
      velocity = 0.0
      emitFrame()
      finish()
      return
    }
    sliding = index == LEADING_OUT || index == TRAILING_OUT
    slideFrom = offset
    slideStart = System.nanoTime()
    lastFrame = slideStart
    moving = true
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  private fun stop() {
    if (moving) Choreographer.getInstance().removeFrameCallback(frameCallback)
    moving = false
  }

  private fun step(frameTimeNanos: Long) {
    if (!moving) return
    val now = System.nanoTime()
    val dt = min(0.05, (now - lastFrame) / 1e9)
    lastFrame = now
    if (sliding) {
      val p = if (slideOutMs > 0) min(1.0, (now - slideStart) / 1e6 / slideOutMs) else 1.0
      val eased = 1 - (1 - p).pow(3) // ease-out
      offset = slideFrom + (target - slideFrom) * eased
      emitFrame()
      if (p >= 1) {
        moving = false
        finish()
      } else {
        Choreographer.getInstance().postFrameCallback(frameCallback)
      }
      return
    }
    // Critically damped spring from the release velocity, clamped at the target, 1/240 s substeps.
    val steps = max(1, ceil(dt * 240).toInt())
    val h = dt / steps
    val from = offset
    repeat(steps) {
      val a = (-stiffness * (offset - target) - damping * velocity) / max(0.01, mass)
      velocity += a * h
      offset += velocity * h
    }
    val crossed = (from - target) * (offset - target) < 0
    if (crossed || (abs(offset - target) < 0.5 && abs(velocity) < 20)) {
      offset = target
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
    if (commitAfter) {
      commitAfter = false
      host.eventSink?.onSwipeCommit(if (targetIndex == LEADING_OUT) "leading" else "trailing")
      return
    }
    host.eventSink?.onSwipeSettle(targetIndex)
  }

  override fun onDetachedFromWindow() {
    // A row detached mid-settle (unmounted, or a clipped list row scrolled away: removeClippedSubviews) lands where it
    // was going and reports it, so the component is not left waiting for a settle that never comes.
    if (moving) {
      stop()
      offset = target
      velocity = 0.0
      emitFrame()
      finish()
    }
    if (dragging) {
      // Detached mid-drag: closed, as a cancelled drag closes.
      dragging = false
      targetIndex = CLOSED
      commitAfter = false
      target = 0.0
      offset = 0.0
      velocity = 0.0
      emitFrame()
      finish()
    }
    tracker?.recycle()
    tracker = null
    interrupted = false
    super.onDetachedFromWindow()
  }

  // ----- Events -----

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  private fun emitFrame() {
    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    host.eventSink?.onSwipeFrame(offset)
  }

  /** The Java animated nodes manager the frames go to (looked up on the first frame; null: dispatch them). */
  private var frameNodes: NativeAnimatedNodesManager? = null

  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  /** One frame of the row's offset: Animated's native driver maps it (DragFrameRoute hands it to NativeAnimatedNodesManager). */
  private class FrameEvent(surfaceId: Int, viewId: Int, private val offset: Double) : Event<FrameEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topSwipeFrame"

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putDouble("offset", offset) }
  }

  private class SideEvent(surfaceId: Int, viewId: Int, private val name: String, private val side: String) : Event<SideEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putString("side", side) }
  }

  private class ThresholdEvent(surfaceId: Int, viewId: Int, private val armed: Boolean) : Event<ThresholdEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topSwipeThreshold"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putBoolean("armed", armed) }
  }

  private class SettleEvent(surfaceId: Int, viewId: Int, private val index: Int) : Event<SettleEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topSwipeSettle"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putInt("index", index) }
  }
}

/**
 * The view manager: a ReactViewManager (so the frame keeps every View prop: overflow clipping, radius, background), with
 * the swipe row's props, its snapTo command and its direct events.
 *
 * Public: the view manager of the native component `AstryxSwipeRow`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxSwipeRowManager.NAME)
public class AstryxSwipeRowManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxSwipeRowView(context).also { it.host.eventSink = it.ReactEvents() }

  private fun row(view: ReactViewGroup): AstryxSwipeRowView? = view as? AstryxSwipeRowView

  @ReactProp(name = "leadingWidth", defaultDouble = 0.0)
  public fun setLeadingWidth(view: ReactViewGroup, value: Double) {
    row(view)?.host?.leadingWidth = value
  }

  @ReactProp(name = "trailingWidth", defaultDouble = 0.0)
  public fun setTrailingWidth(view: ReactViewGroup, value: Double) {
    row(view)?.host?.trailingWidth = value
  }

  @ReactProp(name = "swipeBehavior")
  public fun setSwipeBehavior(view: ReactViewGroup, value: String?) {
    row(view)?.host?.swipeBehavior = AstryxSwipeRowSeamSwipeBehavior.fromWire(value ?: "reveal")
  }

  @ReactProp(name = "rtl", defaultBoolean = false)
  public fun setRtl(view: ReactViewGroup, value: Boolean) {
    row(view)?.host?.rtl = value
  }

  @ReactProp(name = "reduceMotion", defaultBoolean = false)
  public fun setReduceMotion(view: ReactViewGroup, value: Boolean) {
    row(view)?.host?.reduceMotion = value
  }

  @ReactProp(name = "swipeEnabled", defaultBoolean = true)
  public fun setSwipeEnabled(view: ReactViewGroup, value: Boolean) {
    row(view)?.host?.swipeEnabled = value
  }

  @ReactProp(name = "leadingDrag")
  public fun setLeadingDrag(view: ReactViewGroup, value: String?) {
    row(view)?.host?.leadingDrag = AstryxSwipeRowSeamLeadingDrag.fromWire(value)
  }

  @ReactProp(name = "trailingDrag")
  public fun setTrailingDrag(view: ReactViewGroup, value: String?) {
    row(view)?.host?.trailingDrag = AstryxSwipeRowSeamTrailingDrag.fromWire(value)
  }

  @ReactProp(name = "axisLock", defaultDouble = 8.0)
  public fun setAxisLock(view: ReactViewGroup, value: Double) {
    row(view)?.host?.axisLock = value
  }

  @ReactProp(name = "commitPastPanel", defaultDouble = 48.0)
  public fun setCommitPastPanel(view: ReactViewGroup, value: Double) {
    row(view)?.host?.commitPastPanel = value
  }

  @ReactProp(name = "commitFraction", defaultDouble = 0.5)
  public fun setCommitFraction(view: ReactViewGroup, value: Double) {
    row(view)?.host?.commitFraction = value
  }

  @ReactProp(name = "restFraction", defaultDouble = 0.5)
  public fun setRestFraction(view: ReactViewGroup, value: Double) {
    row(view)?.host?.restFraction = value
  }

  @ReactProp(name = "overshootResistance", defaultDouble = 0.35)
  public fun setOvershootResistance(view: ReactViewGroup, value: Double) {
    row(view)?.host?.overshootResistance = value
  }

  @ReactProp(name = "flingVelocity", defaultDouble = 0.6)
  public fun setFlingVelocity(view: ReactViewGroup, value: Double) {
    row(view)?.host?.flingVelocity = value
  }

  @ReactProp(name = "flingMin", defaultDouble = 44.0)
  public fun setFlingMin(view: ReactViewGroup, value: Double) {
    row(view)?.host?.flingMin = value
  }

  @ReactProp(name = "slideOutOvershoot", defaultDouble = 24.0)
  public fun setSlideOutOvershoot(view: ReactViewGroup, value: Double) {
    row(view)?.host?.slideOutOvershoot = value
  }

  @ReactProp(name = "slideOutMs", defaultDouble = 200.0)
  public fun setSlideOutMs(view: ReactViewGroup, value: Double) {
    row(view)?.host?.slideOutMs = value
  }

  @ReactProp(name = "springStiffness", defaultDouble = 400.0)
  public fun setSpringStiffness(view: ReactViewGroup, value: Double) {
    row(view)?.host?.springStiffness = value
  }

  @ReactProp(name = "springDamping", defaultDouble = 40.0)
  public fun setSpringDamping(view: ReactViewGroup, value: Double) {
    row(view)?.host?.springDamping = value
  }

  @ReactProp(name = "springMass", defaultDouble = 1.0)
  public fun setSpringMass(view: ReactViewGroup, value: Double) {
    row(view)?.host?.springMass = value
  }

  override fun receiveCommand(root: ReactViewGroup, commandId: String, args: ReadableArray?) {
    if (commandId == "snapTo") {
      row(root)?.host?.snapTo(args?.getInt(0) ?: CLOSED)
      return
    }
    super.receiveCommand(root, commandId, args)
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topSwipeFrame" to mapOf("registrationName" to "onSwipeFrame"),
        "topSwipeBegin" to mapOf("registrationName" to "onSwipeBegin"),
        "topSwipeThreshold" to mapOf("registrationName" to "onSwipeThreshold"),
        "topSwipeSettle" to mapOf("registrationName" to "onSwipeSettle"),
        "topSwipeCommit" to mapOf("registrationName" to "onSwipeCommit"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxSwipeRow"
  }
}
