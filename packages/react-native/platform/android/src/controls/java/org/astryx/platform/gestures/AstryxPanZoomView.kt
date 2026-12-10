// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPanZoomView (revision 3) on Android: the native 2D pan and zoom surface with a programmatic camera, the twin of
// ios/controls/AstryxPanZoomView.mm. Library component: PanZoomView (platform/src/controls/NativePanZoom.tsx).
//
// - Content: the React Native children, laid out at scale 1 in contentWidth × contentHeight; the view moves them with
//   each child's scale and translation (pivot 0), so React Native's hit testing (which follows child transforms) still
//   finds a pressed pin. The library hands it one content view (never flattened) holding the caller's children (plus,
//   with `values`, a hidden keep-alive view), so a child's own transform is never overwritten here. The camera is the content point at the viewport's centre (dp at scale 1) and the scale.
// - One finger pans (past the touch slop), with a fling on OverScroller (decelerationRate fast: more friction); two
//   fingers zoom about their focal point (ScaleGestureDetector; the content point under it stays under it and follows
//   it), rubber-banded past min/max and eased back on release; a double-tap zooms in by doubleTapScale about the tap.
//   React Native's touch is cancelled when a pan or pinch begins (NativeGestureUtil, as a scroll view does).
// - animateTo: a ValueAnimator (PathInterpolator: easeInOut 0.42 0 0.58 1, easeOut, linear), the centre linearly and
//   the scale geometrically; exactly one onCameraAnimationEnd per id (unfinished when a touch, a newer animateTo or
//   setCamera interrupts it). Reduce Motion (the prop, or "Remove animations": the animator duration scale 0): jumps.
// - onCameraChange {settled: true} when the camera comes to rest; while it moves only with cameraChangeInterval > 0.
// - Revision 2: with cameraFramesEnabled, every camera change (apply: pan, fling, pinch with its rubber band, animations,
//   sets, a new size) dispatches `topCameraFrame` {x, y, scale} once per change (an unchanged camera sends nothing, so
//   none at rest; PanZoomCamera.FrameGate), plus once with the current camera when frames are turned on, handed
//   straight to Android's NativeAnimatedNodesManager (DragFrameRoute, the drag snap's route), so
//   `Animated.attachNativeEvent` maps it and no frame crosses to JavaScript (C++ Animated on: dispatched as before).
// - Revision 3, `topTap` {x, y, viewX, viewY}: a one-finger single tap from GestureDetector's onSingleTapConfirmed (the
//   double-tap detector's own: it comes once the double-tap timeout has passed and never for either tap of a double
//   tap), dropped when the touch became a pan (past the slop) or a pinch, a second finger landed, or the touch stopped a
//   fling (PanZoomTaps; PanZoomCamera.tapReported). x, y = the tapped content point (dp at scale 1), viewX, viewY = the
//   point in the view (dp). React Native's touch is not cancelled by it; the library forwards it only when no child took
//   the touch.
// - Not here yet (iOS has it): the two-finger tap zoom-out.
// a11y-alternative: by default the surface is a container (its children stay reachable by TalkBack); with `accessible` the
// library component makes it one adjustable element whose increment and decrement zoom in and out through animateTo
// (docs/architecture/gesture-accessibility.md).
package org.astryx.platform.gestures

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.os.SystemClock
import android.provider.Settings
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.LinearInterpolator
import android.view.animation.PathInterpolator
import android.widget.OverScroller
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
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import org.astryx.platform.seam.AstryxPanZoomViewEvents
import org.astryx.platform.seam.AstryxPanZoomViewHost
import org.astryx.platform.seam.AstryxPanZoomViewSeamDecelerationRate

/** The camera maths, the twin of ios/controls/AstryxPanZoomCamera.h. */
internal object PanZoomCamera {
  data class Camera(val x: Double, val y: Double, val scale: Double)

  fun clampAxis(centre: Double, content: Double, viewport: Double, scale: Double): Double {
    if (viewport <= 0 || scale <= 0) return min(max(0.0, content), max(0.0, centre))
    val half = viewport / (2 * scale)
    if (content <= 2 * half) return content / 2
    return min(content - half, max(half, centre))
  }

  fun clamp(c: Camera, contentW: Double, contentH: Double, viewW: Double, viewH: Double, minScale: Double, maxScale: Double): Camera {
    val s = min(max(minScale, maxScale), max(minScale, c.scale))
    return Camera(clampAxis(c.x, contentW, viewW, s), clampAxis(c.y, contentH, viewH, s), s)
  }

  fun interpolate(from: Camera, to: Camera, p: Double): Camera {
    val s = if (from.scale > 0 && to.scale > 0) from.scale * (to.scale / from.scale).pow(p) else from.scale + (to.scale - from.scale) * p
    return Camera(from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p, s)
  }

  fun zoomAbout(c: Camera, viewW: Double, viewH: Double, fx: Double, fy: Double, scale: Double): Camera {
    val ox = c.x * c.scale - viewW / 2
    val oy = c.y * c.scale - viewH / 2
    val px = (ox + fx) / c.scale
    val py = (oy + fy) / c.scale
    return Camera((px * scale - fx + viewW / 2) / scale, (py * scale - fy + viewH / 2) / scale, scale)
  }

  /** Revision 2: sends a frame only when the camera changed since the last one (none at rest); `reset` forces the next. */
  class FrameGate {
    private var last: Camera? = null

    fun shouldSend(c: Camera): Boolean {
      if (c == last) return false
      last = c
      return true
    }

    fun reset() {
      last = null
    }
  }

  /** What a lifted (or cancelled) touch sequence does to the camera: report it settled, glide, or nothing. */
  enum class Release { SETTLE, FLING, NONE }

  /**
   * The settle rule, the twin of the iOS delegate paths: a pan with no fling settles at the lift; a fling settles when its
   * glide ends (FLING here); a touch that stopped a fling and never panned settles at its lift; a pinch or an animation
   * reports its own settle.
   */
  fun release(taken: Boolean, stoppedFling: Boolean, scaling: Boolean, animating: Boolean, cancelled: Boolean, vx: Float, vy: Float, minFling: Int): Release =
      when {
        scaling || animating -> Release.NONE
        !taken -> if (stoppedFling) Release.SETTLE else Release.NONE
        cancelled || (abs(vx) < minFling && abs(vy) < minFling) -> Release.SETTLE
        else -> Release.FLING
      }

  /**
   * Revision 3: whether a confirmed single tap is reported: not when the touch sequence was taken (a pan past the slop,
   * a pinch), a second finger landed, it only stopped a fling, or gestures are off.
   */
  fun tapReported(taken: Boolean, multiTouch: Boolean, stoppedFling: Boolean, enabled: Boolean): Boolean = enabled && !taken && !multiTouch && !stoppedFling

  fun rubberScale(s: Double, lo: Double, hi: Double): Double =
      when {
        s < lo -> lo * (s / lo).pow(0.35)
        s > hi -> hi * (s / hi).pow(0.35)
        else -> s
      }
}

/**
 * The surface view.
 *
 * Public: the view `AstryxPanZoomViewManager` creates and names in its signature (React Native's component contract, not a host API).
 */
public class AstryxPanZoomSurface(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  // Props (dp, ms).
  internal var contentWidth = 0.0
  internal var contentHeight = 0.0
  internal var minScale = 1.0
  internal var maxScale = 4.0
  internal var initialX = -1.0
  internal var initialY = -1.0
  internal var initialScale = 1.0
  internal var doubleTapScale = 2.0
  internal var fastDeceleration = false
  internal var changeIntervalMs = 0.0
  internal var reduceMotionProp = false
  internal var panZoomEnabled = true
  internal var cameraFramesEnabled = false
    set(value) {
      if (field == value) return
      field = value
      frameGate.reset()
      // Turned on: the current camera once, so the values start where the camera is.
      if (value) emitFrame()
    }

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this surface's state,
   * `didUpdateProps` applies it once per update, the commands move the camera; the surface sends its events to `eventSink`.
   */
  internal val host: AstryxPanZoomViewHost =
      object : AstryxPanZoomViewHost {
        override var contentWidth: Double
          get() = this@AstryxPanZoomSurface.contentWidth
          set(value) {
            this@AstryxPanZoomSurface.contentWidth = max(0.0, value)
          }

        override var contentHeight: Double
          get() = this@AstryxPanZoomSurface.contentHeight
          set(value) {
            this@AstryxPanZoomSurface.contentHeight = max(0.0, value)
          }

        override var minScale: Double
          get() = this@AstryxPanZoomSurface.minScale
          set(value) {
            this@AstryxPanZoomSurface.minScale = if (value > 0) value else 1.0
          }

        override var maxScale: Double
          get() = this@AstryxPanZoomSurface.maxScale
          set(value) {
            this@AstryxPanZoomSurface.maxScale = value
          }

        override var initialX: Double
          get() = this@AstryxPanZoomSurface.initialX
          set(value) {
            this@AstryxPanZoomSurface.initialX = value
          }

        override var initialY: Double
          get() = this@AstryxPanZoomSurface.initialY
          set(value) {
            this@AstryxPanZoomSurface.initialY = value
          }

        override var initialScale: Double
          get() = this@AstryxPanZoomSurface.initialScale
          set(value) {
            this@AstryxPanZoomSurface.initialScale = value
          }

        override var doubleTapScale: Double
          get() = this@AstryxPanZoomSurface.doubleTapScale
          set(value) {
            this@AstryxPanZoomSurface.doubleTapScale = value
          }

        override var decelerationRate: AstryxPanZoomViewSeamDecelerationRate
          get() = if (fastDeceleration) AstryxPanZoomViewSeamDecelerationRate.FAST else AstryxPanZoomViewSeamDecelerationRate.NORMAL
          set(value) {
            fastDeceleration = value == AstryxPanZoomViewSeamDecelerationRate.FAST
          }

        override var cameraChangeInterval: Double
          get() = changeIntervalMs
          set(value) {
            changeIntervalMs = max(0.0, value)
          }

        override var reduceMotion: Boolean
          get() = this@AstryxPanZoomSurface.reduceMotionProp
          set(value) {
            this@AstryxPanZoomSurface.reduceMotionProp = value
          }

        override var panZoomEnabled: Boolean
          get() = this@AstryxPanZoomSurface.panZoomEnabled
          set(value) {
            this@AstryxPanZoomSurface.panZoomEnabled = value
          }

        override var cameraFramesEnabled: Boolean
          get() = this@AstryxPanZoomSurface.cameraFramesEnabled
          set(value) {
            this@AstryxPanZoomSurface.cameraFramesEnabled = value
          }

        override var eventSink: AstryxPanZoomViewEvents? = null

        override fun animateTo(animationId: Int, x: Double, y: Double, scale: Double, durationMs: Double, easing: String) =
            this@AstryxPanZoomSurface.animateTo(animationId, x, y, scale, durationMs, easing)

        override fun setCamera(x: Double, y: Double, scale: Double) = this@AstryxPanZoomSurface.setCamera(x, y, scale)

        override fun didUpdateProps() = afterProps()
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxPanZoomViewEvents {
    override fun onCameraChange(x: Double, y: Double, scale: Double, settled: Boolean, reason: String) =
        dispatch(CameraEvent(surfaceId(), id, x, y, scale, settled, reason))

    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    override fun onCameraFrame(x: Double, y: Double, scale: Double) {
      DragFrameRoute.deliver(FrameEvent(surfaceId(), id, x, y, scale), frameNodes ?: DragFrameRoute.nodesManager(reactContext as ReactContext).also { frameNodes = it }) { dispatch(it) }
    }

    override fun onCameraAnimationEnd(idValue: Int, finished: Boolean) = dispatch(AnimationEndEvent(surfaceId(), id, idValue, finished))

    override fun onTap(x: Double, y: Double, viewX: Double, viewY: Double) = dispatch(TapEvent(surfaceId(), id, x, y, viewX, viewY))
  }
  private val frameGate = PanZoomCamera.FrameGate()

  // State.
  private var camera = PanZoomCamera.Camera(0.0, 0.0, 1.0)
  private var placed = false
  private var reason = "gesture"
  private var lastChangeEmit = 0L
  // Touch.
  private var taken = false
  private var downX = 0f
  private var downY = 0f
  private var lastX = 0f
  private var lastY = 0f
  private var activePointer = MotionEvent.INVALID_POINTER_ID
  private var scaling = false
  private var pinchS0 = 1.0
  private var pinchAccum = 1.0
  private var anchorX = 0.0
  private var anchorY = 0.0
  private var lastFocusX = 0.0
  private var lastFocusY = 0.0
  private var velocity: VelocityTracker? = null
  private val touchSlop = ViewConfiguration.get(reactContext).scaledTouchSlop
  private val scroller = OverScroller(reactContext)
  private var flinging = false
  private var stoppedFling = false // the current touch sequence began on a fling (the touch stopped it)
  // Animation.
  private var animator: ValueAnimator? = null
  private var animationId = 0
  private var animationGesture = false

  private val scaleDetector =
      ScaleGestureDetector(
          reactContext,
          object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
              if (!panZoomEnabled) return false
              pinchBegan(dp(detector.focusX), dp(detector.focusY))
              return true
            }

            override fun onScale(detector: ScaleGestureDetector): Boolean {
              pinchAccum *= detector.scaleFactor.toDouble()
              pinchChanged(pinchAccum, dp(detector.focusX), dp(detector.focusY))
              return true
            }

            override fun onScaleEnd(detector: ScaleGestureDetector) {
              pinchEnded(lastFocusX, lastFocusY)
            }
          })

  private val taps =
      PanZoomTaps(
          reactContext,
          onDoubleTap = { x, y ->
            if (!panZoomEnabled) false
            else {
              zoomBy(doubleTapScale, dp(x), dp(y))
              true
            }
          },
          onTap = { x, y -> if (panZoomEnabled) emitTap(dp(x), dp(y)) },
      )

  init {
    clipChildren = true
    scaleDetector.isQuickScaleEnabled = false
  }

  private fun dp(px: Float): Double = PixelUtil.toDIPFromPixel(px).toDouble()

  private fun px(dp: Double): Float = PixelUtil.toPixelFromDIP(dp)

  private fun viewW(): Double = dp(width.toFloat())

  private fun viewH(): Double = dp(height.toFloat())

  private fun reduceMotion(): Boolean {
    if (reduceMotionProp) return true
    return try {
      Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    } catch (error: Exception) {
      false
    }
  }

  private fun clamped(c: PanZoomCamera.Camera): PanZoomCamera.Camera = PanZoomCamera.clamp(c, contentWidth, contentHeight, viewW(), viewH(), minScale, max(minScale, maxScale))

  // ----- Camera -----

  private fun apply(c: PanZoomCamera.Camera) {
    camera = c
    emitFrame()
    val s = c.scale.toFloat()
    // Each child at its layout position (content dp at scale 1) → screen: left * s + (viewport / 2 - centre * s).
    val tx = px(viewW() / 2 - c.x * c.scale)
    val ty = px(viewH() / 2 - c.y * c.scale)
    for (i in 0 until childCount) {
      val child = getChildAt(i)
      child.pivotX = 0f
      child.pivotY = 0f
      child.scaleX = s
      child.scaleY = s
      child.translationX = child.left * (s - 1f) + tx
      child.translationY = child.top * (s - 1f) + ty
    }
  }

  private val childLayoutListener = View.OnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> apply(camera) }

  override fun onViewAdded(child: View) {
    super.onViewAdded(child)
    child.addOnLayoutChangeListener(childLayoutListener)
    apply(camera)
  }

  override fun onViewRemoved(child: View) {
    super.onViewRemoved(child)
    child.removeOnLayoutChangeListener(childLayoutListener)
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    if (placed) apply(clamped(camera)) else placeIfReady()
  }

  internal fun afterProps() {
    if (placed) apply(clamped(camera)) else placeIfReady()
  }

  private fun placeIfReady() {
    if (placed || contentWidth <= 0 || contentHeight <= 0 || width <= 0 || height <= 0) return
    placed = true
    val initial = PanZoomCamera.Camera(if (initialX >= 0) initialX else contentWidth / 2, if (initialY >= 0) initialY else contentHeight / 2, if (initialScale > 0) initialScale else 1.0)
    apply(clamped(initial))
  }

  // ----- Commands -----

  internal fun animateTo(id: Int, x: Double, y: Double, scale: Double, durationMs: Double, easing: String?) {
    interruptAnimation()
    stopFling()
    if (!placed) {
      initialX = x
      initialY = y
      initialScale = scale
      placeIfReady()
    }
    val target = clamped(PanZoomCamera.Camera(x, y, scale))
    reason = "animation"
    if (reduceMotion() || durationMs <= 0 || !placed) {
      if (placed) apply(target)
      emitCamera(true)
      host.eventSink?.onCameraAnimationEnd(id, true)
      return
    }
    start(target, id, durationMs.toLong(), easing ?: "easeInOut", false)
  }

  internal fun setCamera(x: Double, y: Double, scale: Double) {
    interruptAnimation()
    stopFling()
    if (!placed) {
      initialX = x
      initialY = y
      initialScale = scale
      placeIfReady()
    } else {
      apply(clamped(PanZoomCamera.Camera(x, y, scale)))
    }
    reason = "set"
    emitCamera(true)
  }

  private fun start(target: PanZoomCamera.Camera, id: Int, durationMs: Long, easing: String, gesture: Boolean) {
    val from = camera
    animationId = id
    animationGesture = gesture
    reason = if (gesture) "gesture" else "animation"
    val anim = ValueAnimator.ofFloat(0f, 1f)
    anim.duration = durationMs
    anim.interpolator =
        when (easing) {
          "linear" -> LinearInterpolator()
          "easeOut" -> PathInterpolator(0f, 0f, 0.58f, 1f)
          else -> PathInterpolator(0.42f, 0f, 0.58f, 1f)
        }
    anim.addUpdateListener {
      apply(PanZoomCamera.interpolate(from, target, (it.animatedValue as Float).toDouble()))
      maybeEmitInFlight()
    }
    anim.addListener(
        object : AnimatorListenerAdapter() {
          private var cancelled = false

          override fun onAnimationCancel(animation: Animator) {
            cancelled = true
          }

          override fun onAnimationEnd(animation: Animator) {
            if (cancelled || animator !== animation) return
            animator = null
            apply(target)
            emitCamera(true)
            if (id != 0) host.eventSink?.onCameraAnimationEnd(id, true)
          }
        })
    animator = anim
    anim.start()
  }

  /** Ends a running animation where it is; its id ends unfinished. */
  private fun interruptAnimation() {
    val anim = animator ?: return
    animator = null
    anim.cancel()
    if (animationId != 0) host.eventSink?.onCameraAnimationEnd(animationId, false)
  }

  private fun zoomBy(factor: Double, fx: Double, fy: Double) {
    if (factor <= 0 || factor == 1.0) return
    interruptAnimation()
    stopFling()
    val s = min(maxScale, max(minScale, camera.scale * factor))
    if (abs(s - camera.scale) < 1e-6) return
    val target = clamped(PanZoomCamera.zoomAbout(camera, viewW(), viewH(), fx, fy, s))
    reason = "gesture"
    if (reduceMotion()) {
      apply(target)
      emitCamera(true)
      return
    }
    start(target, 0, 300, "easeInOut", true)
  }

  // ----- Pinch -----

  private fun pinchBegan(fx: Double, fy: Double) {
    interruptAnimation()
    stopFling()
    scaling = true
    reason = "gesture"
    pinchS0 = camera.scale
    pinchAccum = 1.0
    val ox = camera.x * camera.scale - viewW() / 2
    val oy = camera.y * camera.scale - viewH() / 2
    anchorX = (ox + fx) / camera.scale
    anchorY = (oy + fy) / camera.scale
    lastFocusX = fx
    lastFocusY = fy
  }

  private fun pinchChanged(scale: Double, fx: Double, fy: Double) {
    lastFocusX = fx
    lastFocusY = fy
    val s = PanZoomCamera.rubberScale(pinchS0 * scale, minScale, maxScale)
    val cx = (anchorX * s - fx + viewW() / 2) / s
    val cy = (anchorY * s - fy + viewH() / 2) / s
    apply(PanZoomCamera.Camera(PanZoomCamera.clampAxis(cx, contentWidth, viewW(), s), PanZoomCamera.clampAxis(cy, contentHeight, viewH(), s), s))
    maybeEmitInFlight()
  }

  private fun pinchEnded(fx: Double, fy: Double) {
    scaling = false
    val s = min(maxScale, max(minScale, camera.scale))
    val target = clamped(PanZoomCamera.zoomAbout(camera, viewW(), viewH(), fx, fy, s))
    if (target == camera || (abs(target.scale - camera.scale) < 1e-6 && abs(target.x - camera.x) < 1e-3 && abs(target.y - camera.y) < 1e-3)) {
      emitCamera(true)
      return
    }
    if (reduceMotion()) {
      apply(target)
      emitCamera(true)
      return
    }
    start(target, 0, 250, "easeOut", true)
  }

  // ----- Touch -----

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!panZoomEnabled) return super.dispatchTouchEvent(event)
    val action = event.actionMasked
    if (action == MotionEvent.ACTION_DOWN) {
      taken = false
      scaling = false
      downX = event.x
      downY = event.y
      lastX = event.x
      lastY = event.y
      activePointer = event.getPointerId(0)
      // A touch stops a camera animation and a fling where they are.
      interruptAnimation()
      stoppedFling = flinging
      stopFling()
      // Revision 3: a touch that stops a fling is not a tap (it is reset by the detector's own down first).
      taps.onTouchEvent(event)
      if (stoppedFling) taps.drop()
      velocity?.recycle()
      velocity = VelocityTracker.obtain()
    }
    velocity?.addMovement(event)
    if (action != MotionEvent.ACTION_DOWN) taps.onTouchEvent(event)
    scaleDetector.onTouchEvent(event)
    if (!taken) {
      val moved = action == MotionEvent.ACTION_MOVE && event.pointerCount == 1 && (abs(event.x - downX) > touchSlop || abs(event.y - downY) > touchSlop)
      if (scaling || moved || (action == MotionEvent.ACTION_POINTER_DOWN && event.pointerCount >= 2)) {
        take(event)
        lastX = event.x
        lastY = event.y
      }
    }
    if (!taken) {
      val handled = super.dispatchTouchEvent(event)
      if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
        // A touch that stopped a fling and never panned: the camera rests where the touch stopped it.
        val stopped = stoppedFling
        stoppedFling = false
        if (PanZoomCamera.release(false, stopped, scaling, animator != null, action == MotionEvent.ACTION_CANCEL, 0f, 0f, 0) == PanZoomCamera.Release.SETTLE) {
          reason = "gesture"
          emitCamera(true)
        }
      }
      return handled || action == MotionEvent.ACTION_DOWN
    }
    when (action) {
      MotionEvent.ACTION_MOVE -> if (!scaling && event.pointerCount == 1) pan(event)
      MotionEvent.ACTION_POINTER_UP -> {
        // The remaining finger continues the pan from where it is.
        val up = event.actionIndex
        val keep = if (up == 0) 1 else 0
        if (keep < event.pointerCount) {
          activePointer = event.getPointerId(keep)
          lastX = event.getX(keep)
          lastY = event.getY(keep)
        }
      }
      MotionEvent.ACTION_UP -> release(event, false)
      MotionEvent.ACTION_CANCEL -> release(event, true)
    }
    return true
  }

  private fun take(event: MotionEvent) {
    taken = true
    taps.drop()
    reason = "gesture"
    parent?.requestDisallowInterceptTouchEvent(true)
    NativeGestureUtil.notifyNativeGestureStarted(this, event)
    // The children (a pressed pin) hear a cancel.
    val cancel = MotionEvent.obtain(event)
    cancel.action = MotionEvent.ACTION_CANCEL
    super.dispatchTouchEvent(cancel)
    cancel.recycle()
  }

  private fun pan(event: MotionEvent) {
    val index = event.findPointerIndex(activePointer).takeIf { it >= 0 } ?: 0
    val x = event.getX(index)
    val y = event.getY(index)
    val dx = dp(x - lastX)
    val dy = dp(y - lastY)
    lastX = x
    lastY = y
    val s = camera.scale
    apply(PanZoomCamera.Camera(PanZoomCamera.clampAxis(camera.x - dx / s, contentWidth, viewW(), s), PanZoomCamera.clampAxis(camera.y - dy / s, contentHeight, viewH(), s), s))
    maybeEmitInFlight()
  }

  private fun release(event: MotionEvent, cancelled: Boolean) {
    NativeGestureUtil.notifyNativeGestureEnded(this, event)
    taken = false
    stoppedFling = false
    val tracker = velocity
    velocity = null
    var vx = 0f
    var vy = 0f
    if (tracker != null && !cancelled && !scaling && animator == null) {
      tracker.computeCurrentVelocity(1000)
      vx = tracker.xVelocity
      vy = tracker.yVelocity
    }
    tracker?.recycle()
    val minFling = ViewConfiguration.get(context).scaledMinimumFlingVelocity
    when (PanZoomCamera.release(true, false, scaling, animator != null, cancelled, vx, vy, minFling)) {
      PanZoomCamera.Release.SETTLE -> {
        reason = "gesture"
        emitCamera(true)
      }
      PanZoomCamera.Release.FLING -> fling(-vx, -vy)
      PanZoomCamera.Release.NONE -> Unit
    }
  }

  // ----- Fling -----

  private fun fling(vx: Float, vy: Float) {
    val s = camera.scale
    // Offsets (px) of the viewport's top-left over the scaled content; a fitting axis does not move.
    val ox = px(camera.x * s - viewW() / 2).toInt()
    val oy = px(camera.y * s - viewH() / 2).toInt()
    val maxX = px(max(0.0, contentWidth * s - viewW())).toInt()
    val maxY = px(max(0.0, contentHeight * s - viewH())).toInt()
    val fitsX = contentWidth * s <= viewW()
    val fitsY = contentHeight * s <= viewH()
    scroller.setFriction(ViewConfiguration.getScrollFriction() * if (fastDeceleration) 3f else 1f)
    scroller.fling(ox, oy, if (fitsX) 0 else vx.toInt(), if (fitsY) 0 else vy.toInt(), if (fitsX) ox else 0, if (fitsX) ox else maxX, if (fitsY) oy else 0, if (fitsY) oy else maxY)
    flinging = true
    postOnAnimation(flingStep)
  }

  private val flingStep: Runnable =
      object : Runnable {
        override fun run() {
          if (!flinging) return
          val more = scroller.computeScrollOffset()
          val s = camera.scale
          apply(PanZoomCamera.Camera((dp(scroller.currX.toFloat()) + viewW() / 2) / s, (dp(scroller.currY.toFloat()) + viewH() / 2) / s, s))
          if (more) {
            maybeEmitInFlight()
            postOnAnimation(this)
          } else {
            flinging = false
            emitCamera(true)
          }
        }
      }

  private fun stopFling() {
    if (!flinging) return
    flinging = false
    scroller.forceFinished(true)
    removeCallbacks(flingStep)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    stopFling()
    val anim = animator
    if (anim != null) {
      // Off-window an animation ends at its end now (onAnimationEnd applies the target and reports it).
      anim.end()
    }
  }

  // ----- Events -----

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  private fun maybeEmitInFlight() {
    if (changeIntervalMs <= 0) return
    val now = SystemClock.uptimeMillis()
    if (now - lastChangeEmit < changeIntervalMs) return
    emitCamera(false)
  }

  /** Revision 2: the camera to Animated's native driver when it changed since the last frame. */
  private fun emitFrame() {
    if (!cameraFramesEnabled || !placed) return
    if (!frameGate.shouldSend(camera)) return
    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    host.eventSink?.onCameraFrame(camera.x, camera.y, camera.scale)
  }

  /** The Java animated nodes manager the frames go to (looked up on the first frame; null: dispatch them). */
  private var frameNodes: NativeAnimatedNodesManager? = null

  /** Revision 3: onTap {x, y (content dp at scale 1), viewX, viewY (dp in the view)}. */
  private fun emitTap(viewX: Double, viewY: Double) {
    val s = camera.scale
    host.eventSink?.onTap(camera.x + (viewX - viewW() / 2) / s, camera.y + (viewY - viewH() / 2) / s, viewX, viewY)
  }

  private fun emitCamera(settled: Boolean) {
    lastChangeEmit = SystemClock.uptimeMillis()
    host.eventSink?.onCameraChange(camera.x, camera.y, camera.scale, settled, reason)
  }

  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  private class CameraEvent(surfaceId: Int, viewId: Int, private val x: Double, private val y: Double, private val scale: Double, private val settled: Boolean, private val reason: String) : Event<CameraEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topCameraChange"

    // In-flight reports coalesce; a settled one never drops.
    override fun canCoalesce(): Boolean = !settled

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("x", x)
          putDouble("y", y)
          putDouble("scale", scale)
          putBoolean("settled", settled)
          putString("reason", reason)
        }
  }

  private class FrameEvent(surfaceId: Int, viewId: Int, private val x: Double, private val y: Double, private val scale: Double) : Event<FrameEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topCameraFrame"

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("x", x)
          putDouble("y", y)
          putDouble("scale", scale)
        }
  }

  private class TapEvent(surfaceId: Int, viewId: Int, private val x: Double, private val y: Double, private val viewX: Double, private val viewY: Double) : Event<TapEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topTap"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("x", x)
          putDouble("y", y)
          putDouble("viewX", viewX)
          putDouble("viewY", viewY)
        }
  }

  private class AnimationEndEvent(surfaceId: Int, viewId: Int, private val animationId: Int, private val finished: Boolean) : Event<AnimationEndEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topCameraAnimationEnd"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putInt("id", animationId)
          putBoolean("finished", finished)
        }
  }
}

/**
 * Revision 3: the surface's taps on GestureDetector (the platform's double-tap timing): a double tap (to zoom) and a
 * single tap confirmed once the double-tap timeout has passed. A confirmed tap is reported only when PanZoomCamera.tapReported
 * allows it: the surface calls `drop()` when it takes the touch (a pan or pinch) or the touch stopped a fling, and a second
 * finger drops it here. The instrumented PanZoomTapsTest drives it with real MotionEvents on the main looper.
 */
internal class PanZoomTaps(context: android.content.Context, private val onDoubleTap: (Float, Float) -> Boolean, private val onTap: (Float, Float) -> Unit) {
  private var taken = false
  private var multiTouch = false
  private val detector =
      GestureDetector(
          context,
          object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent): Boolean = true

            override fun onDoubleTap(e: MotionEvent): Boolean = onDoubleTap(e.x, e.y)

            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
              if (PanZoomCamera.tapReported(taken, multiTouch, false, true)) onTap(e.x, e.y)
              return true
            }
          })

  fun onTouchEvent(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        taken = false
        multiTouch = false
      }
      MotionEvent.ACTION_POINTER_DOWN -> multiTouch = true
    }
    detector.onTouchEvent(event)
  }

  /** The current touch sequence is not a tap (a pan, a pinch, a fling stop). */
  fun drop() {
    taken = true
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept), with the surface's props, commands and direct events.
 *
 * Public: the view manager of the native component `AstryxPanZoomView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxPanZoomViewManager.NAME)
public class AstryxPanZoomViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxPanZoomSurface(context).also { it.host.eventSink = it.ReactEvents() }

  private fun surface(view: ReactViewGroup): AstryxPanZoomSurface? = view as? AstryxPanZoomSurface

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    surface(view)?.host?.didUpdateProps()
  }

  @ReactProp(name = "contentWidth", defaultDouble = 0.0)
  public fun setContentWidth(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.contentWidth = value
  }

  @ReactProp(name = "contentHeight", defaultDouble = 0.0)
  public fun setContentHeight(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.contentHeight = value
  }

  @ReactProp(name = "minScale", defaultDouble = 1.0)
  public fun setMinScale(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.minScale = value
  }

  @ReactProp(name = "maxScale", defaultDouble = 4.0)
  public fun setMaxScale(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.maxScale = value
  }

  @ReactProp(name = "initialX", defaultDouble = -1.0)
  public fun setInitialX(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.initialX = value
  }

  @ReactProp(name = "initialY", defaultDouble = -1.0)
  public fun setInitialY(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.initialY = value
  }

  @ReactProp(name = "initialScale", defaultDouble = 1.0)
  public fun setInitialScale(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.initialScale = value
  }

  @ReactProp(name = "doubleTapScale", defaultDouble = 2.0)
  public fun setDoubleTapScale(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.doubleTapScale = value
  }

  @ReactProp(name = "decelerationRate")
  public fun setDecelerationRate(view: ReactViewGroup, value: String?) {
    surface(view)?.host?.decelerationRate = AstryxPanZoomViewSeamDecelerationRate.fromWire(value)
  }

  @ReactProp(name = "cameraChangeInterval", defaultDouble = 0.0)
  public fun setCameraChangeInterval(view: ReactViewGroup, value: Double) {
    surface(view)?.host?.cameraChangeInterval = value
  }

  @ReactProp(name = "reduceMotion", defaultBoolean = false)
  public fun setReduceMotion(view: ReactViewGroup, value: Boolean) {
    surface(view)?.host?.reduceMotion = value
  }

  @ReactProp(name = "panZoomEnabled", defaultBoolean = true)
  public fun setPanZoomEnabled(view: ReactViewGroup, value: Boolean) {
    surface(view)?.host?.panZoomEnabled = value
  }

  @ReactProp(name = "cameraFramesEnabled", defaultBoolean = false)
  public fun setCameraFramesEnabled(view: ReactViewGroup, value: Boolean) {
    surface(view)?.host?.cameraFramesEnabled = value
  }

  override fun receiveCommand(root: ReactViewGroup, commandId: String, args: ReadableArray?) {
    val view = surface(root)
    when (commandId) {
      "animateTo" -> {
        view?.host?.animateTo(args?.getInt(0) ?: 0, args?.getDouble(1) ?: 0.0, args?.getDouble(2) ?: 0.0, args?.getDouble(3) ?: 1.0, args?.getDouble(4) ?: 300.0, args?.getString(5) ?: "easeInOut")
        return
      }
      "setCamera" -> {
        view?.host?.setCamera(args?.getDouble(0) ?: 0.0, args?.getDouble(1) ?: 0.0, args?.getDouble(2) ?: 1.0)
        return
      }
    }
    super.receiveCommand(root, commandId, args)
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topCameraChange" to mapOf("registrationName" to "onCameraChange"),
        "topCameraAnimationEnd" to mapOf("registrationName" to "onCameraAnimationEnd"),
        "topCameraFrame" to mapOf("registrationName" to "onCameraFrame"),
        "topTap" to mapOf("registrationName" to "onTap"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxPanZoomView"
  }
}
