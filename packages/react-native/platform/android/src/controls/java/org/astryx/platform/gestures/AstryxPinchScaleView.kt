// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPinchScaleView (revision 1) on Android: the native pinch source around a scroll view, the twin of
// ios/controls/AstryxPinchScaleView.mm. Library component: PinchScaleView (platform/src/controls/NativePinchScale.tsx).
//
// - Layout: the React Native children, as a plain view's (a ReactViewGroup that draws and moves nothing).
// - Two fingers: dispatchTouchEvent sees every event of a touch inside this view before any child. When a second finger
//   comes down, the children hear ACTION_CANCEL (a ScrollView ends its drag in place, with no fling) and get no more events
//   until every finger lifts, so a pinch never scrolls and the leftover finger of a pinch does not scroll either; one
//   finger reaches the children unchanged (a ScrollView's own requestDisallowInterceptTouchEvent does not matter here:
//   this view does not intercept, it stops dispatching). PinchScaleSession holds the rule.
// - The pinch: ScaleGestureDetector (quick scale off) fed every event of the touch. It begins once the fingers' span has
//   changed past the platform's span slop; the scale is the product of the detector's factors since then (1 at the
//   begin, unclamped) and the focal point is the detector's focus in this view (dp). At its begin React Native's touch is
//   cancelled (NativeGestureUtil, as a scroll view does). It ends when fewer than two fingers remain, and is cancelled on
//   ACTION_CANCEL, detach or `pinchEnabled` off: exactly one onPinchEnd per begun pinch, with the last scale and focal
//   point and the velocity (the scale's rate of change per second over the last 100 ms of moves; PinchScaleSession).
// - Content scale (`contentScaleEnabled`): while pinching, the scale is also drawn here, on the content child of the scroll
//   view under the fingers (a ScrollView's one child: React Native's content container), through its scale, pivot and
//   translation: the content point under the fingers at the begin stays under the fingers' midpoint
//   (PinchScaleSession.contentTransform). Layout is untouched (the scroll view, its offset and content size stay React
//   Native's). After the end it holds until `contentResetToken` changes, which resets it in that prop update (the mount
//   batch that carries the caller's new layout); a new pinch starts from identity.
// - Reset frame: when `contentResetToken` changes after a pinch ended (and no pinch is under way), the view sends one more
//   frame, {scale: 1, focalX, focalY} at the last focal point, in that same prop update, so the driven values return to
//   scale 1 in the frame that resets the held content scale (with content scale off too).
// - Frames: with `framesEnabled`, every move (and the begin, at scale 1) sends `topPinchFrame` {scale, focalX, focalY}
//   straight to Android's NativeAnimatedNodesManager (DragFrameRoute, the drag snap's route), so
//   `Animated.attachNativeEvent` maps it and no frame crosses to JavaScript (C++ Animated on: dispatched as before).
// a11y-alternative: React Native's accessibilityActions prop — the library component's caller passes TalkBack actions that
// do what the pinch does (a grid's larger / smaller columns; docs/architecture/gesture-accessibility.md).
package org.astryx.platform.gestures

import android.os.SystemClock
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.view.ViewGroup
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import com.facebook.react.animated.NativeAnimatedNodesManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxPinchScaleViewEvents
import org.astryx.platform.seam.AstryxPinchScaleViewHost

/**
 * The pinch source's rule, free of Android types (PinchScaleSessionTest drives it): which events still reach the
 * children, when a pinch begins and ends, and its scale and velocity. The view feeds it the touch's pointer counts and
 * the scale detector's callbacks and does what it returns.
 */
internal class PinchScaleSession {
  /** What the view sends for one input. */
  sealed class Out {
    /** The children hear ACTION_CANCEL now (their drag ends) and nothing more until every finger lifts. */
    object CancelChildren : Out()

    data class Begin(val focalX: Double, val focalY: Double) : Out()

    data class Frame(val scale: Double, val focalX: Double, val focalY: Double) : Out()

    data class End(val scale: Double, val focalX: Double, val focalY: Double, val velocity: Double, val cancelled: Boolean) : Out()
  }

  var enabled = true
  /** Two or more fingers came down in this touch: the children get nothing until every finger lifts. */
  var childrenHeldOff = false
    private set
  var pinching = false
    private set
  var scale = 1.0
    private set
  private var focalX = 0.0
  private var focalY = 0.0
  /** A pinch ended and its last values are still held (the driven values stay there until the reset token changes). */
  var holdsValues = false
    private set
  private val samples = ArrayDeque<Pair<Long, Double>>()

  /** Whether this event goes on to the children (false once they were cancelled in this touch). */
  fun routesToChildren(): Boolean = !childrenHeldOff

  /** A finger came down; [count] fingers are down now. */
  fun fingersDown(count: Int): List<Out> {
    if (!enabled || count < 2 || childrenHeldOff) return emptyList()
    childrenHeldOff = true
    return listOf(Out.CancelChildren)
  }

  /** A finger lifted; [remaining] fingers stay down. */
  fun fingerUp(remaining: Int): List<Out> = if (pinching && remaining < 2) listOfNotNull(end(false)) else emptyList()

  /** The touch is over (the last finger lifted, or it was cancelled). */
  fun touchOver(cancelled: Boolean): List<Out> {
    val out = listOfNotNull(end(cancelled))
    childrenHeldOff = false
    return out
  }

  /** The scale detector began, at [focalX], [focalY] (dp) and [timeMs]. */
  fun scaleBegan(focalX: Double, focalY: Double, timeMs: Long): List<Out> {
    if (!enabled || pinching) return emptyList()
    pinching = true
    holdsValues = false
    scale = 1.0
    this.focalX = focalX
    this.focalY = focalY
    samples.clear()
    samples.addLast(timeMs to 1.0)
    return listOf(Out.Begin(focalX, focalY), Out.Frame(1.0, focalX, focalY))
  }

  /**
   * One scale step: [factor] since the last step. A step that changes nothing (the detector's factor-1 step in the same
   * event as its begin) sends no frame: the begin's frame at 1 is the only one.
   */
  fun scaled(factor: Double, focalX: Double, focalY: Double, timeMs: Long): List<Out> {
    if (!pinching || !factor.isFinite() || factor <= 0) return emptyList()
    if (factor == 1.0 && focalX == this.focalX && focalY == this.focalY) return emptyList()
    scale *= factor
    this.focalX = focalX
    this.focalY = focalY
    samples.addLast(timeMs to scale)
    while (samples.size > 2 && timeMs - samples.first().first > VELOCITY_WINDOW_MS) samples.removeFirst()
    return listOf(Out.Frame(scale, focalX, focalY))
  }

  /**
   * The reset token changed: the values an ended pinch left behind go back to scale 1 with one last frame at the last
   * focal point, sent in this same prop update (the one that resets the held content scale), so whatever reads the scale
   * is back to normal in the frame the new layout draws. Nothing while a pinch is under way, or with nothing held.
   */
  fun tokenReset(): List<Out> {
    if (pinching || !holdsValues) return emptyList()
    holdsValues = false
    return listOf(Out.Frame(1.0, focalX, focalY))
  }

  /** The pinch ends here, whatever the touch does next (`pinchEnabled` off, detach). */
  fun cancel(): List<Out> = listOfNotNull(end(true))

  /** The scale's rate of change per second over the last [VELOCITY_WINDOW_MS] of moves (0 with fewer than two). */
  fun velocity(): Double {
    if (samples.size < 2) return 0.0
    val (t0, s0) = samples.first()
    val (t1, s1) = samples.last()
    val dt = (t1 - t0) / 1000.0
    return if (dt > 0) (s1 - s0) / dt else 0.0
  }

  private fun end(cancelled: Boolean): Out.End? {
    if (!pinching) return null
    pinching = false
    holdsValues = true
    val v = velocity()
    samples.clear()
    return Out.End(scale, focalX, focalY, if (v.isFinite()) v else 0.0, cancelled)
  }

  /** A content view's scale, pivot and translation: content point (p0x, p0y) drawn at (fx, fy) at [scale]. */
  data class ContentTransform(val pivotX: Double, val pivotY: Double, val scale: Double, val translationX: Double, val translationY: Double)

  companion object {
    const val VELOCITY_WINDOW_MS = 100L

    /** With the pivot at the anchor, the scale leaves it in place and the translation carries it to the focal point. */
    fun contentTransform(p0x: Double, p0y: Double, fx: Double, fy: Double, scale: Double): ContentTransform = ContentTransform(p0x, p0y, scale, fx - p0x, fy - p0y)

    /** Whether a new reset token resets a held content scale now (never during a pinch: it keeps scaling). */
    fun resetsOnToken(old: Int, new: Int, pinching: Boolean): Boolean = old != new && !pinching
  }
}

internal class AstryxPinchScaleView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext), AstryxPinchScaleViewHost {
  internal val session = PinchScaleSession()
  override var framesEnabled = false
  override var contentScaleEnabled = false
    set(value) {
      if (field == value) return
      field = value
      if (!value) resetContent()
    }
  override var contentResetToken = 0
    set(value) {
      val resets = PinchScaleSession.resetsOnToken(field, value, session.pinching)
      field = value
      if (resets) {
        resetContent()
        // The driven values go back to 1 in the same prop update (applyContent finds no held content now).
        send(session.tokenReset(), null)
      }
    }
  /** The content view carrying the pinch's scale (held after the end until the reset token changes). */
  internal var scaledContent: View? = null
    private set
  private var anchorX = 0.0
  private var anchorY = 0.0
  /** The content view's origin in this view's coordinates (px) at the begin (the scroll is held during the pinch). */
  private var contentOriginX = 0f
  private var contentOriginY = 0f
  override var pinchEnabled = true
    set(value) {
      if (field == value) return
      field = value
      session.enabled = value
      if (!value) send(session.cancel(), null)
    }

  private val detector =
      ScaleGestureDetector(
          reactContext,
          object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
              send(session.scaleBegan(dp(detector.focusX), dp(detector.focusY), SystemClock.uptimeMillis()), current)
              return session.pinching
            }

            override fun onScale(detector: ScaleGestureDetector): Boolean {
              send(session.scaled(detector.scaleFactor.toDouble(), dp(detector.focusX), dp(detector.focusY), SystemClock.uptimeMillis()), current)
              return true
            }

            // The end comes from the pointer counts (fewer than two fingers), never from here: one source of the end.
          })

  /** The event being dispatched (the scale detector's callbacks run inside it). */
  private var current: MotionEvent? = null

  init {
    detector.isQuickScaleEnabled = false
  }

  private fun dp(px: Float): Double = PixelUtil.toDIPFromPixel(px).toDouble()

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!pinchEnabled && !session.pinching && !session.childrenHeldOff) return super.dispatchTouchEvent(event)
    val action = event.actionMasked
    current = event
    try {
      when (action) {
        MotionEvent.ACTION_POINTER_DOWN -> send(session.fingersDown(event.pointerCount), event)
        MotionEvent.ACTION_POINTER_UP -> send(session.fingerUp(event.pointerCount - 1), event)
      }
      if (pinchEnabled) detector.onTouchEvent(event)
      val routed = session.routesToChildren()
      val handled = if (routed) super.dispatchTouchEvent(event) else true
      when (action) {
        MotionEvent.ACTION_UP -> send(session.touchOver(false), event)
        MotionEvent.ACTION_CANCEL -> send(session.touchOver(true), event)
      }
      return handled || !routed || action == MotionEvent.ACTION_DOWN
    } finally {
      current = null
    }
  }

  private fun send(out: List<PinchScaleSession.Out>, event: MotionEvent?) {
    for (o in out) {
      when (o) {
        PinchScaleSession.Out.CancelChildren -> {
          if (event != null) {
            val cancel = MotionEvent.obtain(event)
            cancel.action = MotionEvent.ACTION_CANCEL
            super.dispatchTouchEvent(cancel)
            cancel.recycle()
          }
        }
        is PinchScaleSession.Out.Begin -> {
          if (contentScaleEnabled) beginContent(o.focalX, o.focalY)
          // React Native's touch lets go (a pressed row), as when a scroll view starts its drag.
          if (event != null) NativeGestureUtil.notifyNativeGestureStarted(this, event)
          eventSink?.onPinchBegin(o.focalX, o.focalY)
        }
        is PinchScaleSession.Out.Frame -> {
          applyContent(o)
          emitFrame(o)
        }
        is PinchScaleSession.Out.End -> {
          if (event != null) NativeGestureUtil.notifyNativeGestureEnded(this, event)
          eventSink?.onPinchEnd(o.scale, o.focalX, o.focalY, o.velocity, o.cancelled)
        }
      }
    }
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    send(session.cancel(), null)
    session.touchOver(true)
    resetContent()
  }

  // ----- Content scale -----

  private fun px(dp: Double): Float = PixelUtil.toPixelFromDIP(dp)

  /** The scroll view under the point (px, this view's coordinates), depth first through the children that contain it. */
  private fun scrollViewAt(x: Float, y: Float): ViewGroup? {
    var group: ViewGroup = this
    var gx = x
    var gy = y
    while (true) {
      var next: View? = null
      for (i in group.childCount - 1 downTo 0) {
        val child = group.getChildAt(i)
        if (child.visibility != View.VISIBLE) continue
        val cx = gx + group.scrollX - child.left
        val cy = gy + group.scrollY - child.top
        if (cx >= 0 && cy >= 0 && cx < child.width && cy < child.height) {
          next = child
          gx = cx
          gy = cy
          break
        }
      }
      if (next == null) return null
      if (next is ScrollView || next is HorizontalScrollView || next.javaClass.name == "androidx.core.widget.NestedScrollView") return next as ViewGroup
      if (next !is ViewGroup) return null
      group = next
    }
  }

  /** `view`'s origin in this view's coordinates (px), through layout positions and scroll offsets (no transforms). */
  private fun originOf(view: View): Pair<Float, Float> {
    var x = 0f
    var y = 0f
    var v: View = view
    while (v !== this) {
      x += v.left
      y += v.top
      val parent = v.parent as? View ?: break
      x -= parent.scrollX
      y -= parent.scrollY
      v = parent
    }
    return x to y
  }

  private fun beginContent(focalX: Double, focalY: Double) {
    // A held scale from the last pinch goes back first.
    resetContent()
    val scroll = scrollViewAt(px(focalX), px(focalY)) ?: return
    val content = (if (scroll.childCount > 0) scroll.getChildAt(0) else null) ?: return
    val (ox, oy) = originOf(content)
    contentOriginX = ox
    contentOriginY = oy
    anchorX = px(focalX) - ox.toDouble()
    anchorY = px(focalY) - oy.toDouble()
    scaledContent = content
  }

  private fun applyContent(frame: PinchScaleSession.Out.Frame) {
    val content = scaledContent ?: return
    val t = PinchScaleSession.contentTransform(anchorX, anchorY, px(frame.focalX) - contentOriginX.toDouble(), px(frame.focalY) - contentOriginY.toDouble(), frame.scale)
    content.pivotX = t.pivotX.toFloat()
    content.pivotY = t.pivotY.toFloat()
    content.scaleX = t.scale.toFloat()
    content.scaleY = t.scale.toFloat()
    content.translationX = t.translationX.toFloat()
    content.translationY = t.translationY.toFloat()
  }

  private fun resetContent() {
    val content = scaledContent ?: return
    scaledContent = null
    content.scaleX = 1f
    content.scaleY = 1f
    content.translationX = 0f
    content.translationY = 0f
  }

  // ----- Events -----

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  /** The Java animated nodes manager the frames go to (looked up on the first frame; null: dispatch them). */
  private var frameNodes: NativeAnimatedNodesManager? = null

  /** Where this view sends its events (the seam's AstryxPinchScaleViewEvents; React Native's manager installs ReactEvents). */
  override var eventSink: AstryxPinchScaleViewEvents? = null

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxPinchScaleViewEvents {
    override fun onPinchBegin(focalX: Double, focalY: Double) = dispatch(BeginEvent(surfaceId(), id, focalX, focalY))

    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    override fun onPinchFrame(scale: Double, focalX: Double, focalY: Double) {
      DragFrameRoute.deliver(FrameEvent(surfaceId(), id, scale, focalX, focalY), frameNodes ?: DragFrameRoute.nodesManager(reactContext as ReactContext).also { frameNodes = it }) { dispatch(it) }
    }

    override fun onPinchEnd(scale: Double, focalX: Double, focalY: Double, velocity: Double, cancelled: Boolean) =
        dispatch(EndEvent(surfaceId(), id, scale, focalX, focalY, velocity, cancelled))
  }

  private fun emitFrame(frame: PinchScaleSession.Out.Frame) {
    if (!framesEnabled) return
    eventSink?.onPinchFrame(frame.scale, frame.focalX, frame.focalY)
  }

  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  private class BeginEvent(surfaceId: Int, viewId: Int, private val focalX: Double, private val focalY: Double) : Event<BeginEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topPinchBegin"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("focalX", focalX)
          putDouble("focalY", focalY)
        }
  }

  private class FrameEvent(surfaceId: Int, viewId: Int, private val scale: Double, private val focalX: Double, private val focalY: Double) : Event<FrameEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topPinchFrame"

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("scale", scale)
          putDouble("focalX", focalX)
          putDouble("focalY", focalY)
        }
  }

  private class EndEvent(surfaceId: Int, viewId: Int, private val scale: Double, private val focalX: Double, private val focalY: Double, private val velocity: Double, private val cancelled: Boolean) : Event<EndEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topPinchEnd"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("scale", scale)
          putDouble("focalX", focalX)
          putDouble("focalY", focalY)
          putDouble("velocity", velocity)
          putBoolean("cancelled", cancelled)
        }
  }
}

public class AstryxPinchScaleViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxPinchScaleView(context).also { it.eventSink = it.ReactEvents() }

  private fun pinch(view: ReactViewGroup): AstryxPinchScaleView? = view as? AstryxPinchScaleView

  @ReactProp(name = "pinchEnabled", defaultBoolean = true)
  public fun setPinchEnabled(view: ReactViewGroup, value: Boolean) {
    pinch(view)?.pinchEnabled = value
  }

  @ReactProp(name = "framesEnabled", defaultBoolean = false)
  public fun setFramesEnabled(view: ReactViewGroup, value: Boolean) {
    pinch(view)?.framesEnabled = value
  }

  @ReactProp(name = "contentScaleEnabled", defaultBoolean = false)
  public fun setContentScaleEnabled(view: ReactViewGroup, value: Boolean) {
    pinch(view)?.contentScaleEnabled = value
  }

  @ReactProp(name = "contentResetToken", defaultInt = 0)
  public fun setContentResetToken(view: ReactViewGroup, value: Int) {
    pinch(view)?.contentResetToken = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topPinchBegin" to mapOf("registrationName" to "onPinchBegin"),
        "topPinchFrame" to mapOf("registrationName" to "onPinchFrame"),
        "topPinchEnd" to mapOf("registrationName" to "onPinchEnd"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxPinchScaleView"
  }
}
