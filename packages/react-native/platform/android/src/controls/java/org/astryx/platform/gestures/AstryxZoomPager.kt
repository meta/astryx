// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxZoomPager (Android): the native zoomable pager behind the library's `gestures` engine (stage 3).
// It ports the library's rules (platform/gestures/zoomPager: pinchAnchor, pinchZoom, zoomSettle, doubleTapZoom, zoomPan,
// zoomGlideStep, pagerDrag/pagerRelease, panPageTurn, verticalRelease), which the drawn pager uses too, so the two paths match.
//
// - A ReactViewGroup whose children are the component's strip and pages (it draws nothing). It owns the strip's x, the
//   current page's zoom (scale, x, y) and the dismiss drag (x, y), in dp, and hands them every frame as an event
//   (`topPagerFrame`) straight to Android's NativeAnimatedNodesManager (DragFrameRoute: the call the Fabric event
//   dispatcher makes for its listeners), so `Animated.attachNativeEvent` maps them and no frame crosses to JavaScript
//   (C++ Animated on: dispatched as before). Milestones (dispatched): index, zoom, dismiss, tap, swipe-up.
// - Touch: the pager owns every drag in it (the viewer is full screen). Past the slop the first gesture is decided
//   (zoomPagerMode): pan when zoomed, page when horizontal, dismiss or swipe-up when vertical (with dismissRight a drag
//   toward the trailing side — right, left under RTL — at 1× is a dismiss too, its progress the larger distance); a second finger starts a
//   pinch (a page drag goes back to its page, a dismiss drag springs back). Once it moves the touch is taken from React
//   Native (NativeGestureUtil, as a scroll view does) and the parent may not intercept. Velocity from VelocityTracker in
//   screen coordinates.
// - Taps: a tap within doubleTapMs and 4 × slop of the last is a double tap (doubleTapZoom); otherwise, after the window,
//   onPagerTap.
// - Motion: a page settle and a zoom change are timed (pageMs, zoomMs; standard easing), a dismiss drag springs back; all
//   on Choreographer frames. A touch-down stops a page settle where it is (interruptible): a page drag continues from
//   there, a touch that ends without one resumes it. A zoomed pan's release glides on with the finger's velocity
//   (ZoomGlide, revision 3: UIScrollView's decay at `decelerationRate`, a spring back past an edge; a touch-down stops
//   it where it is), as direct manipulation it glides under Reduce Motion too. Reduce Motion (prop, or the animator
//   scale at 0): the timed changes jump. RTL
//   (prop): the next page is on the left.
// - Commands: setIndex(index, animated), resetZoom(animated), toggleZoom(x, y), zoomTo(scale, x, y, animated).
// a11y-alternative: React Native's accessibilityActions prop — BaseViewManager installs the accessibility delegate that
// exposes them to TalkBack, so the library component passes the actions that run what the gesture runs
// (docs/architecture/gesture-accessibility.md).
package org.astryx.platform.gestures

import android.os.Handler
import android.os.Looper
import android.provider.Settings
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
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sqrt
import org.astryx.platform.seam.AstryxZoomPagerEvents
import org.astryx.platform.seam.AstryxZoomPagerHost
import org.astryx.platform.seam.AstryxZoomPagerSeamDecelerationRate

private enum class PagerMode { IDLE, UNDECIDED, PAGE, DISMISS, UP, PAN, PINCH }

/** A timed value: from → to over `ms` with standard easing (ease-out cubic), or a jump. */
private class Timed {
  var active = false
  var from = 0.0
  var to = 0.0
  var start = 0L
  var ms = 0.0

  fun begin(current: Double, target: Double, duration: Double) {
    from = current
    to = target
    ms = duration
    start = System.nanoTime()
    active = duration > 0 && abs(target - current) > 0.01
  }

  fun value(now: Long): Double {
    if (!active) return to
    val p = min(1.0, (now - start) / 1e6 / ms)
    if (p >= 1) active = false
    val eased = 1 - (1 - p).pow(3)
    return from + (to - from) * eased
  }
}

/** Public: the view `AstryxZoomPagerManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxZoomPagerView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  // Props (dp, dp/ms, ms).
  internal var count = 1
  internal var indexProp = 0
  internal var viewportWidth = 0.0
  internal var viewportHeight = 0.0
  internal var contentWidth = 0.0
  internal var contentHeight = 0.0
  internal var rtl = false
  internal var reduceMotionProp = false
  internal var pagerEnabled = true
  internal var zoomMax = 4.0
  internal var doubleTapZoomScale = 2.5
  internal var pinchSlack = 0.6
  internal var rubber = 0.35
  internal var pageShare = 0.18
  internal var pageFling = 0.45
  internal var dismissDistance = 96.0
  internal var dismissFling = 0.6
  internal var dismissRight = false
  /**
   * A single-image viewer (panRequiresTwoFingers): one finger never pans or pages; only a drag toward the trailing side
   * does anything (the dismissRight close, at any zoom; Android has no system back swipe to hand it to). Two fingers zoom
   * and pan, rubber-banded at the edges, and never hand on to a one-finger pan.
   */
  internal var panRequiresTwoFingers = false
  /** A double-tap at 1× moves the tapped point to the centre (zoom(to:) a box centred on it); default: it stays put. */
  internal var doubleTapCenters = false

  /** panRequiresTwoFingers on a single page. */
  private fun oneFingerOnly(): Boolean = panRequiresTwoFingers && count <= 1

  /** The one-finger rule, in one place: only a drag mostly toward the trailing side (right; left under RTL) does anything. */
  private fun oneFingerCloses(dx: Double, dy: Double): Boolean = abs(dx) > abs(dy) && dx * dir() > 0
  /** The trailing-side release line (dp); 0: dismissDistance. */
  internal var dismissDistanceRight = 0.0
  internal var dismissFlingRight = 0.0
  internal var panPageShare = 0.22
  internal var slop = 8.0
  internal var doubleTapMs = 260.0
  internal var pageMs = 300.0
  internal var zoomMs = 250.0
  /** `decelerationRate` (revision 3): the zoomed pan's release glide keeps this share of its velocity per ms (ZoomGlide). */
  internal var decelerationRate = ZoomGlide.FAST

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this pager's state,
   * `didUpdateProps` applies it once per update, the commands page and zoom; the pager sends its events to `eventSink`.
   */
  internal val host: AstryxZoomPagerHost =
      object : AstryxZoomPagerHost {
        override var count: Int
          get() = this@AstryxZoomPagerView.count
          set(value) {
            this@AstryxZoomPagerView.count = max(1, value)
          }

        override var pagerIndex: Int
          get() = this@AstryxZoomPagerView.indexProp
          set(value) {
            this@AstryxZoomPagerView.indexProp = value
          }

        override var viewportWidth: Double
          get() = this@AstryxZoomPagerView.viewportWidth
          set(value) {
            this@AstryxZoomPagerView.viewportWidth = value
          }

        override var viewportHeight: Double
          get() = this@AstryxZoomPagerView.viewportHeight
          set(value) {
            this@AstryxZoomPagerView.viewportHeight = value
          }

        override var contentWidth: Double
          get() = this@AstryxZoomPagerView.contentWidth
          set(value) {
            this@AstryxZoomPagerView.contentWidth = value
          }

        override var contentHeight: Double
          get() = this@AstryxZoomPagerView.contentHeight
          set(value) {
            this@AstryxZoomPagerView.contentHeight = value
          }

        override var rtl: Boolean
          get() = this@AstryxZoomPagerView.rtl
          set(value) {
            this@AstryxZoomPagerView.rtl = value
          }

        override var reduceMotion: Boolean
          get() = this@AstryxZoomPagerView.reduceMotionProp
          set(value) {
            this@AstryxZoomPagerView.reduceMotionProp = value
          }

        override var pagerEnabled: Boolean
          get() = this@AstryxZoomPagerView.pagerEnabled
          set(value) {
            this@AstryxZoomPagerView.pagerEnabled = value
          }

        override var zoomMax: Double
          get() = this@AstryxZoomPagerView.zoomMax
          set(value) {
            this@AstryxZoomPagerView.zoomMax = value
          }

        override var doubleTapZoom: Double
          get() = this@AstryxZoomPagerView.doubleTapZoomScale
          set(value) {
            this@AstryxZoomPagerView.doubleTapZoomScale = value
          }

        override var pinchSlack: Double
          get() = this@AstryxZoomPagerView.pinchSlack
          set(value) {
            this@AstryxZoomPagerView.pinchSlack = value
          }

        override var rubber: Double
          get() = this@AstryxZoomPagerView.rubber
          set(value) {
            this@AstryxZoomPagerView.rubber = value
          }

        override var pageShare: Double
          get() = this@AstryxZoomPagerView.pageShare
          set(value) {
            this@AstryxZoomPagerView.pageShare = value
          }

        override var pageFling: Double
          get() = this@AstryxZoomPagerView.pageFling
          set(value) {
            this@AstryxZoomPagerView.pageFling = value
          }

        override var dismissDistance: Double
          get() = this@AstryxZoomPagerView.dismissDistance
          set(value) {
            this@AstryxZoomPagerView.dismissDistance = value
          }

        override var dismissFling: Double
          get() = this@AstryxZoomPagerView.dismissFling
          set(value) {
            this@AstryxZoomPagerView.dismissFling = value
          }

        override var dismissRight: Boolean
          get() = this@AstryxZoomPagerView.dismissRight
          set(value) {
            this@AstryxZoomPagerView.dismissRight = value
          }

        override var panRequiresTwoFingers: Boolean
          get() = this@AstryxZoomPagerView.panRequiresTwoFingers
          set(value) {
            this@AstryxZoomPagerView.panRequiresTwoFingers = value
          }

        override var doubleTapCenters: Boolean
          get() = this@AstryxZoomPagerView.doubleTapCenters
          set(value) {
            this@AstryxZoomPagerView.doubleTapCenters = value
          }

        override var dismissDistanceRight: Double
          get() = this@AstryxZoomPagerView.dismissDistanceRight
          set(value) {
            this@AstryxZoomPagerView.dismissDistanceRight = value
          }

        override var dismissFlingRight: Double
          get() = this@AstryxZoomPagerView.dismissFlingRight
          set(value) {
            this@AstryxZoomPagerView.dismissFlingRight = value
          }

        override var panPageShare: Double
          get() = this@AstryxZoomPagerView.panPageShare
          set(value) {
            this@AstryxZoomPagerView.panPageShare = value
          }

        override var slop: Double
          get() = this@AstryxZoomPagerView.slop
          set(value) {
            this@AstryxZoomPagerView.slop = value
          }

        override var doubleTapMs: Double
          get() = this@AstryxZoomPagerView.doubleTapMs
          set(value) {
            this@AstryxZoomPagerView.doubleTapMs = value
          }

        override var pageMs: Double
          get() = this@AstryxZoomPagerView.pageMs
          set(value) {
            this@AstryxZoomPagerView.pageMs = value
          }

        override var zoomMs: Double
          get() = this@AstryxZoomPagerView.zoomMs
          set(value) {
            this@AstryxZoomPagerView.zoomMs = value
          }

        override var decelerationRate: AstryxZoomPagerSeamDecelerationRate
          get() = if (this@AstryxZoomPagerView.decelerationRate == ZoomGlide.NORMAL) AstryxZoomPagerSeamDecelerationRate.NORMAL else AstryxZoomPagerSeamDecelerationRate.FAST
          set(value) {
            this@AstryxZoomPagerView.decelerationRate = ZoomGlide.rate(value.wire)
          }

        override var eventSink: AstryxZoomPagerEvents? = null

        override fun setIndex(index: Int, animated: Boolean) = goTo(index, animated)

        override fun resetZoom(animated: Boolean) = this@AstryxZoomPagerView.resetZoom(animated)

        override fun toggleZoom(x: Double, y: Double) = this@AstryxZoomPagerView.toggleZoom(x, y)

        override fun zoomTo(scale: Double, x: Double, y: Double, animated: Boolean) = this@AstryxZoomPagerView.zoomTo(scale, x, y, animated)

        override fun didUpdateProps() = afterProps()
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxZoomPagerEvents {
    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    override fun onPagerFrame(strip: Double, scale: Double, x: Double, y: Double, dragX: Double, dragY: Double, progress: Double) {
      val event = FrameEvent(surfaceId(), id, strip, scale, x, y, dragX, dragY, progress)
      DragFrameRoute.deliver(event, frameNodes ?: DragFrameRoute.nodesManager(reactContext as ReactContext).also { frameNodes = it }) { dispatch(it) }
    }

    override fun onPagerIndexChange(index: Int) = dispatch(IndexEvent(surfaceId(), id, index))

    override fun onPagerZoom(scale: Double) = dispatch(ZoomEvent(surfaceId(), id, scale))

    override fun onPagerDismiss() = dispatch(EmptyEvent(surfaceId(), id, "topPagerDismiss"))

    override fun onPagerTap() = dispatch(EmptyEvent(surfaceId(), id, "topPagerTap"))

    override fun onPagerSwipeUp() = dispatch(EmptyEvent(surfaceId(), id, "topPagerSwipeUp"))
  }

  // State (dp).
  private var index = 0
  private var seatedIndex = -1
  private var seatedWidth = -1.0
  private var strip = 0.0
  private var zs = 1.0
  private var zx = 0.0
  private var zy = 0.0
  private var dragX = 0.0
  private var dragY = 0.0
  private var dragVX = 0.0
  private var dragVY = 0.0
  // The gesture.
  private var mode = PagerMode.IDLE
  /** The dismiss drag started toward the trailing side (dismissAxisOf), not down. */
  private var dismissTrailing = false
  private var downX = 0f
  private var downY = 0f
  private var stripFrom = 0.0
  private var panX = 0.0
  private var panY = 0.0
  private var pinchS0 = 1.0
  private var pinchSpread0 = 1.0
  private var anchorX = 0.0
  private var anchorY = 0.0
  private var tracker: VelocityTracker? = null
  private var taken = false
  private var lastTapAt = 0L
  private var lastTapX = 0f
  private var lastTapY = 0f
  private val handler = Handler(Looper.getMainLooper())
  private val pendingTap = Runnable { host.eventSink?.onPagerTap() }
  // Motion.
  private val stripAnim = Timed()
  private var stripTarget = 0
  private var stripInterrupted = false
  private val sAnim = Timed()
  private val xAnim = Timed()
  private val yAnim = Timed()
  private var dragSpring = false
  /** The zoomed pan's release glide on each axis (ZoomGlide: UIScrollView's decay, then the edge spring); null: none. */
  private var glideX: ZoomGlide.Axis? = null
  private var glideY: ZoomGlide.Axis? = null
  private var lastFrame = 0L
  private var ticking = false

  private val frameCallback =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          tick()
        }
      }

  private fun dp(px: Float): Double = PixelUtil.toDIPFromPixel(px).toDouble()

  private fun dir(): Double = if (rtl) -1.0 else 1.0

  private fun width(): Double = if (viewportWidth > 0) viewportWidth else dp(width.toFloat())

  private fun height(): Double = if (viewportHeight > 0) viewportHeight else dp(height.toFloat())

  private fun reduceMotion(): Boolean {
    if (reduceMotionProp) return true
    return try {
      Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    } catch (error: Exception) {
      false
    }
  }

  // ----- The rules (zoomPager.ts) -----

  private fun clamp(value: Double, lo: Double, hi: Double) = min(hi, max(lo, value))

  private fun rubberBand(value: Double, lo: Double, hi: Double): Double =
      if (value < lo) lo + (value - lo) * rubber else if (value > hi) hi + (value - hi) * rubber else value

  private fun boundsX(s: Double) = max(0.0, (contentWidth * s - width()) / 2)

  private fun boundsY(s: Double) = max(0.0, (contentHeight * s - height()) / 2)

  private fun stripAt(i: Int) = -i * width() * dir()

  private fun settleTarget(): DoubleArray {
    val s = clamp(zs, 1.0, zoomMax)
    if (s <= 1.001) return doubleArrayOf(1.0, 0.0, 0.0)
    val k = s / zs
    return doubleArrayOf(s, clamp(zx * k, -boundsX(s), boundsX(s)), clamp(zy * k, -boundsY(s), boundsY(s)))
  }

  private fun doubleTapTarget(px: Double, py: Double): DoubleArray {
    if (zs > 1.01) return doubleArrayOf(1.0, 0.0, 0.0)
    val s = doubleTapZoomScale
    val ox = px - width() / 2
    val oy = py - height() / 2
    val k = if (doubleTapCenters) -s else 1 - s
    return doubleArrayOf(s, clamp(ox * k, -boundsX(s), boundsX(s)), clamp(oy * k, -boundsY(s), boundsY(s)))
  }

  /** pagerRelease, from the strip's offset off its rest position (equal to the finger's travel unless interrupted). */
  private fun pageReleaseTarget(vx: Double): Int {
    val dx = strip - stripAt(index)
    val forward = dx * dir() < -width() * pageShare || vx * dir() < -pageFling
    val back = dx * dir() > width() * pageShare || vx * dir() > pageFling
    return (if (forward) index + 1 else if (back) index - 1 else index).coerceIn(0, max(0, count - 1))
  }

  private fun panTurnTarget(): Int? {
    val over = zx - clamp(zx, -boundsX(zs), boundsX(zs))
    if (abs(over) <= width() * panPageShare * rubber) return null
    val target = if (over * dir() > 0) index - 1 else index + 1
    return if (target in 0 until count) target else null
  }

  // ----- Touch -----

  private fun localX(event: MotionEvent, i: Int) = dp(event.getX(i))

  private fun localY(event: MotionEvent, i: Int) = dp(event.getY(i))

  private fun track(event: MotionEvent) {
    val screen = MotionEvent.obtain(event)
    screen.setLocation(event.rawX, event.rawY)
    tracker?.addMovement(screen)
    screen.recycle()
  }

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    if (!pagerEnabled) return false
    handle(event)
    return taken
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (!pagerEnabled) return false
    handle(event)
    return true
  }

  private var lastHandledTime = -1L
  private var lastHandledAction = -1

  private fun handle(event: MotionEvent) {
    // onInterceptTouchEvent and onTouchEvent can both see one event (a down with no child taking it): handle it once.
    // Android reuses MotionEvent objects, so an event is told apart by its time and action, not its identity.
    if (event.eventTime == lastHandledTime && event.action == lastHandledAction) return
    lastHandledTime = event.eventTime
    lastHandledAction = event.action
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> down(event)
      MotionEvent.ACTION_POINTER_DOWN -> if (event.pointerCount >= 2) startPinch(event)
      MotionEvent.ACTION_MOVE -> move(event)
      MotionEvent.ACTION_POINTER_UP -> pointerUp(event)
      MotionEvent.ACTION_UP -> up(event, false)
      MotionEvent.ACTION_CANCEL -> up(event, true)
    }
  }

  private fun take(event: MotionEvent) {
    if (taken) return
    taken = true
    parent?.requestDisallowInterceptTouchEvent(true)
    NativeGestureUtil.notifyNativeGestureStarted(this, event)
  }

  private fun down(event: MotionEvent) {
    mode = PagerMode.UNDECIDED
    taken = false
    downX = event.rawX
    downY = event.rawY
    tracker?.recycle()
    tracker = VelocityTracker.obtain().also { track(event) }
    // Interruptible: a page settle stops where the strip is. The page it was heading to becomes the current one now
    // (onIndexChange), so a drag from here is judged against it — a second flick turns one page further, not to the same
    // page again — and the component mounts that page's neighbours while the finger is down.
    if (stripAnim.active) {
      strip = stripAnim.value(System.nanoTime())
      stripAnim.active = false
      stripInterrupted = true
      commitPendingPage()
    }
    // A touch-down stops a release glide where it is (UIScrollView's): a pan from here starts at the picture's place.
    stopGlide()
    stripFrom = strip
  }

  private fun move(event: MotionEvent) {
    track(event)
    if (event.pointerCount >= 2) {
      if (mode != PagerMode.PINCH) startPinch(event)
      movePinch(event)
      return
    }
    val dx = dp(event.rawX - downX)
    val dy = dp(event.rawY - downY)
    if (mode == PagerMode.UNDECIDED) {
      if (hypot(dx, dy) <= slop) return
      handler.removeCallbacks(pendingTap)
      lastTapAt = 0
      // A gesture owner inside the pager that owns this drag keeps it (the pages themselves take no touches).
      if (GestureOwners.claims(this, event.downTime, dx, dy)) {
        mode = PagerMode.IDLE
        resumeInterrupted()
        return
      }
      if (oneFingerOnly() && !(dismissRight && oneFingerCloses(dx, dy))) {
        // One finger never pans: any drag but the trailing-side close does nothing.
        mode = PagerMode.IDLE
        resumeInterrupted()
        return
      }
      take(event)
      mode =
          when {
            oneFingerOnly() -> PagerMode.DISMISS
            zs > 1.01 -> PagerMode.PAN
            // With dismissRight only on the first page: from a later page a drag toward the trailing side goes back a page.
            abs(dx) > abs(dy) -> if (dismissRight && dx * dir() > 0 && index <= 0) PagerMode.DISMISS else PagerMode.PAGE
            dy > 0 -> PagerMode.DISMISS
            else -> PagerMode.UP
          }
      // dismissAxisOf: the axis is the start's, so a drag that starts down and drifts sideways never closes as a right swipe.
      dismissTrailing = mode == PagerMode.DISMISS && abs(dx) > abs(dy)
      stripInterrupted = false
      if (mode == PagerMode.PAN) {
        panX = zx
        panY = zy
      }
      stopZoomAnimation()
    }
    when (mode) {
      PagerMode.PAGE -> {
        // pagerDrag (from where an interrupted settle left the strip): rubber-banded past the first and last page.
        val first = stripAt(0)
        val last = stripAt(max(0, count - 1))
        val lo = min(first, last)
        val hi = max(first, last)
        strip = rubberBand(stripFrom + dx, lo, hi)
        emitFrame()
      }
      PagerMode.DISMISS -> {
        if (!reduceMotion()) {
          // dismissDrag: down follows (up rubber-banded); with dismissRight the trailing side follows, the leading one is banded.
          dragX = if (!dismissRight || dx * dir() > 0) dx else dx * rubber
          dragY = if (dy > 0) dy else dy * rubber
          emitFrame()
        }
      }
      PagerMode.PAN -> {
        zx = rubberBand(panX + dx, -boundsX(zs), boundsX(zs))
        zy = rubberBand(panY + dy, -boundsY(zs), boundsY(zs))
        emitFrame()
      }
      else -> Unit
    }
  }

  private fun startPinch(event: MotionEvent) {
    take(event)
    handler.removeCallbacks(pendingTap)
    lastTapAt = 0
    // A second finger after a page drag or a dismiss drag puts them back first.
    if (mode == PagerMode.PAGE) goTo(index, false)
    if (mode == PagerMode.DISMISS) springDragBack()
    stopZoomAnimation()
    mode = PagerMode.PINCH
    val mx = (localX(event, 0) + localX(event, 1)) / 2
    val my = (localY(event, 0) + localY(event, 1)) / 2
    pinchSpread0 = max(1.0, hypot(localX(event, 0) - localX(event, 1), localY(event, 0) - localY(event, 1)))
    pinchS0 = zs
    // pinchAnchor.
    anchorX = (mx - width() / 2 - zx) / zs
    anchorY = (my - height() / 2 - zy) / zs
  }

  private fun movePinch(event: MotionEvent) {
    val mx = (localX(event, 0) + localX(event, 1)) / 2
    val my = (localY(event, 0) + localY(event, 1)) / 2
    val spread = hypot(localX(event, 0) - localX(event, 1), localY(event, 0) - localY(event, 1))
    // pinchZoom.
    zs = clamp(pinchS0 * spread / max(1.0, pinchSpread0), 1 - pinchSlack / 2, zoomMax + pinchSlack * 2)
    zx = mx - width() / 2 - anchorX * zs
    zy = my - height() / 2 - anchorY * zs
    if (panRequiresTwoFingers) {
      // The two-finger pan: past the zoomed page's edges the image resists; the release settles.
      val s = max(zs, 1.0)
      zx = rubberBand(zx, -boundsX(s), boundsX(s))
      zy = rubberBand(zy, -boundsY(s), boundsY(s))
    }
    emitFrame()
  }

  private fun pointerUp(event: MotionEvent) {
    if (mode != PagerMode.PINCH || event.pointerCount > 2) return
    // One finger left: a pan from here when zoomed, else settle now.
    val remaining = if (event.actionIndex == 0) 1 else 0
    if (zs > 1.01 && !panRequiresTwoFingers) {
      mode = PagerMode.PAN
      panX = zx
      panY = zy
      // The remaining finger's screen position: MotionEvent.getRawX(index) is API 29 and the package supports 24, so
      // it is the finger's own position plus the view's offset on screen (pointer 0's raw less its own).
      downX = event.getX(remaining) + (event.rawX - event.getX(0))
      downY = event.getY(remaining) + (event.rawY - event.getY(0))
    } else {
      mode = PagerMode.IDLE
      settleZoom()
    }
  }

  private fun up(event: MotionEvent, cancelled: Boolean) {
    val t = tracker
    t?.computeCurrentVelocity(1) // px/ms
    val vx = dp(t?.xVelocity ?: 0f)
    val vy = dp(t?.yVelocity ?: 0f)
    t?.recycle()
    tracker = null
    val was = mode
    mode = PagerMode.IDLE
    if (taken) NativeGestureUtil.notifyNativeGestureEnded(this, event)
    taken = false
    if (cancelled) {
      when (was) {
        PagerMode.PAGE -> goTo(index, true)
        PagerMode.DISMISS -> springDragBack()
        PagerMode.PAN, PagerMode.PINCH -> settleZoom()
        else -> resumeInterrupted()
      }
      return
    }
    val dx = dp(event.rawX - downX)
    val dy = dp(event.rawY - downY)
    when (was) {
      PagerMode.UNDECIDED -> {
        resumeInterrupted()
        tap(event)
      }
      PagerMode.PAGE -> goTo(pageReleaseTarget(vx), true)
      PagerMode.DISMISS -> {
        // dismissRelease on the drag's axis: a downward start closes past the line or flung down (verticalRelease); a start toward the
        // trailing side (dismissRight) closes past dismissDistanceRight or flung that way, the trailing travel (or speed)
        // still dominant at release.
        val close =
            if (dismissTrailing) {
              val lineRight = if (dismissDistanceRight > 0) dismissDistanceRight else dismissDistance
              val flingRight = if (dismissFlingRight > 0) dismissFlingRight else dismissFling
              val along = dx * dir()
              val speed = vx * dir()
              (along > lineRight && along > abs(dy)) || (speed > flingRight && speed > abs(vy))
            } else {
              dy > dismissDistance || vy > dismissFling
            }
        if (close) host.eventSink?.onPagerDismiss() else springDragBack()
      }
      PagerMode.UP -> if (-dy > dismissDistance / 2 || vy < -dismissFling) host.eventSink?.onPagerSwipeUp()
      PagerMode.PAN -> {
        val target = panTurnTarget()
        when {
          target != null -> goTo(target, true)
          // A pinch handed on to this pan may have left the scale past its limits: that settles as before.
          zs < 1.0 || zs > zoomMax -> settleZoom()
          else -> glide(vx, vy)
        }
      }
      PagerMode.PINCH -> settleZoom()
      else -> Unit
    }
  }

  /** The zoomed pan's release (revision 3): it glides on with the finger's velocity and springs back past an edge. */
  private fun glide(vx: Double, vy: Double) {
    host.eventSink?.onPagerZoom(zs)
    stopZoomAnimation()
    glideX = ZoomGlide.start(zx, vx, boundsX(zs), rubber)
    glideY = ZoomGlide.start(zy, vy, boundsY(zs), rubber)
    startTicking()
  }

  private fun stopGlide() {
    glideX = null
    glideY = null
  }

  /** An interrupted settle's page becomes the current one (finishPage's bookkeeping, the strip left where it is). */
  private fun commitPendingPage() {
    if (stripTarget == index) return
    index = stripTarget
    seatedIndex = stripTarget
    stopZoomAnimation()
    zs = 1.0
    zx = 0.0
    zy = 0.0
    emitFrame()
    host.eventSink?.onPagerIndexChange(stripTarget)
  }

  private fun resumeInterrupted() {
    if (!stripInterrupted) return
    stripInterrupted = false
    goTo(stripTarget, true)
  }

  private fun tap(event: MotionEvent) {
    val now = System.nanoTime()
    val near = hypot(dp(event.rawX - lastTapX), dp(event.rawY - lastTapY)) < slop * 4
    if (lastTapAt != 0L && (now - lastTapAt) / 1e6 < doubleTapMs && near) {
      handler.removeCallbacks(pendingTap)
      lastTapAt = 0
      val target = doubleTapTarget(localX(event, 0), localY(event, 0))
      zoomTo(target[0], target[1], target[2], true)
      return
    }
    lastTapAt = now
    lastTapX = event.rawX
    lastTapY = event.rawY
    handler.removeCallbacks(pendingTap)
    handler.postDelayed(pendingTap, doubleTapMs.toLong())
  }

  // ----- Motion -----

  internal fun goTo(target: Int, animated: Boolean) {
    val next = target.coerceIn(0, max(0, count - 1))
    stripTarget = next
    stripInterrupted = false
    if (!animated || reduceMotion()) {
      strip = stripAt(next)
      stripAnim.active = false
      finishPage()
      return
    }
    stripAnim.begin(strip, stripAt(next), pageMs)
    if (!stripAnim.active) {
      strip = stripAt(next)
      finishPage()
      return
    }
    startTicking()
  }

  private fun finishPage() {
    val next = stripTarget
    if (next != index) {
      index = next
      seatedIndex = next
      // A new page starts at 1×.
      stopZoomAnimation()
      zs = 1.0
      zx = 0.0
      zy = 0.0
      emitFrame()
      host.eventSink?.onPagerIndexChange(next)
    } else emitFrame()
  }

  private fun settleZoom() {
    val target = settleTarget()
    zoomTo(target[0], target[1], target[2], true)
  }

  internal fun zoomTo(s: Double, x: Double, y: Double, animated: Boolean) {
    host.eventSink?.onPagerZoom(s)
    if (!animated || reduceMotion()) {
      stopZoomAnimation()
      zs = s
      zx = x
      zy = y
      emitFrame()
      return
    }
    stopGlide()
    sAnim.begin(zs, s, zoomMs)
    xAnim.begin(zx, x, zoomMs)
    yAnim.begin(zy, y, zoomMs)
    if (!sAnim.active && !xAnim.active && !yAnim.active) {
      zs = s
      zx = x
      zy = y
      emitFrame()
      return
    }
    startTicking()
  }

  internal fun resetZoom(animated: Boolean) = zoomTo(1.0, 0.0, 0.0, animated)

  internal fun toggleZoom(x: Double, y: Double) {
    val target = doubleTapTarget(x, y)
    zoomTo(target[0], target[1], target[2], true)
  }

  private fun stopZoomAnimation() {
    sAnim.active = false
    xAnim.active = false
    yAnim.active = false
    stopGlide()
  }

  private fun springDragBack() {
    if (reduceMotion()) {
      dragX = 0.0
      dragY = 0.0
      dragSpring = false
      emitFrame()
      return
    }
    dragVX = 0.0
    dragVY = 0.0
    dragSpring = true
    startTicking()
  }

  private fun startTicking() {
    if (ticking) return
    ticking = true
    lastFrame = System.nanoTime()
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  private fun tick() {
    ticking = false
    val now = System.nanoTime()
    val dt = min(0.05, (now - lastFrame) / 1e9)
    lastFrame = now
    var running = false
    if (stripAnim.active) {
      strip = stripAnim.value(now)
      if (!stripAnim.active) finishPage() else running = true
    }
    if (sAnim.active || xAnim.active || yAnim.active) {
      zs = sAnim.value(now)
      zx = xAnim.value(now)
      zy = yAnim.value(now)
      running = running || sAnim.active || xAnim.active || yAnim.active
    }
    val gx = glideX
    val gy = glideY
    if (gx != null && gy != null) {
      val nx = ZoomGlide.step(gx, boundsX(zs), decelerationRate, dt * 1000)
      val ny = ZoomGlide.step(gy, boundsY(zs), decelerationRate, dt * 1000)
      zx = nx.x
      zy = ny.x
      if (nx.done && ny.done) stopGlide()
      else {
        glideX = nx
        glideY = ny
        running = true
      }
    }
    if (dragSpring) {
      // A critically damped spring back to 0 (1/240 s substeps).
      val k = 300.0
      val c = 2 * sqrt(k)
      val steps = max(1, (dt * 240).toInt())
      val h = dt / steps
      repeat(steps) {
        dragVX += (-k * dragX - c * dragVX) * h
        dragVY += (-k * dragY - c * dragVY) * h
        dragX += dragVX * h
        dragY += dragVY * h
      }
      if (abs(dragX) < 0.5 && abs(dragY) < 0.5 && abs(dragVX) < 20 && abs(dragVY) < 20) {
        dragX = 0.0
        dragY = 0.0
        dragSpring = false
      } else running = true
    }
    emitFrame()
    if (running) {
      ticking = true
      Choreographer.getInstance().postFrameCallback(frameCallback)
    }
  }

  /** Props applied: an outside index change or a new width re-seats the strip at 1×; a new content size keeps the zoom in bounds. */
  internal fun afterProps() {
    val wanted = indexProp.coerceIn(0, max(0, count - 1))
    if (mode == PagerMode.PAGE || stripAnim.active) return
    if (wanted != seatedIndex || width() != seatedWidth) {
      seatedIndex = wanted
      seatedWidth = width()
      index = wanted
      stripTarget = wanted
      strip = stripAt(wanted)
      stopZoomAnimation()
      zs = 1.0
      zx = 0.0
      zy = 0.0
      dragX = 0.0
      dragY = 0.0
      emitFrame()
    }
  }

  override fun onDetachedFromWindow() {
    handler.removeCallbacks(pendingTap)
    if (ticking) Choreographer.getInstance().removeFrameCallback(frameCallback)
    ticking = false
    // A glide that was running ends now (never resumed from stale state by a later tick), its offset inside the bounds.
    if (glideX != null || glideY != null) {
      stopGlide()
      zx = clamp(zx, -boundsX(zs), boundsX(zs))
      zy = clamp(zy, -boundsY(zs), boundsY(zs))
    }
    tracker?.recycle()
    tracker = null
    super.onDetachedFromWindow()
  }

  // ----- Events -----

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  private fun emitFrame() {
    val h = height()
    // dismissProgressOf: a viewport's height of travel, down or (dismissRight) toward the trailing side.
    val travel = if (dismissRight) max(dragY, dragX * dir()) else dragY
    val progress = if (h > 0) clamp(travel / h, 0.0, 1.0) else 0.0
    // Native driver only, never JavaScript (DragFrameRoute): the frame's one consumer is Animated's native driver.
    host.eventSink?.onPagerFrame(strip, zs, zx, zy, dragX, dragY, progress)
  }

  /** The Java animated nodes manager the frames go to (looked up on the first frame; null: dispatch them). */
  private var frameNodes: NativeAnimatedNodesManager? = null

  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  private class FrameEvent(
      surfaceId: Int,
      viewId: Int,
      private val strip: Double,
      private val scale: Double,
      private val x: Double,
      private val y: Double,
      private val dragX: Double,
      private val dragY: Double,
      private val progress: Double,
  ) : Event<FrameEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topPagerFrame"

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("strip", strip)
          putDouble("scale", scale)
          putDouble("x", x)
          putDouble("y", y)
          putDouble("dragX", dragX)
          putDouble("dragY", dragY)
          putDouble("progress", progress)
        }
  }

  private class IndexEvent(surfaceId: Int, viewId: Int, private val index: Int) : Event<IndexEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topPagerIndexChange"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putInt("index", index) }
  }

  private class ZoomEvent(surfaceId: Int, viewId: Int, private val scale: Double) : Event<ZoomEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topPagerZoom"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putDouble("scale", scale) }
  }

  private class EmptyEvent(surfaceId: Int, viewId: Int, private val name: String) : Event<EmptyEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap()
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept), with the pager's props, commands and direct events.
 *
 * Public: the view manager of the native component `AstryxZoomPager`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxZoomPagerManager.NAME)
public class AstryxZoomPagerManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxZoomPagerView(context).also { it.host.eventSink = it.ReactEvents() }

  private fun pager(view: ReactViewGroup): AstryxZoomPagerView? = view as? AstryxZoomPagerView

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    pager(view)?.host?.didUpdateProps()
  }

  @ReactProp(name = "count", defaultInt = 1)
  public fun setCount(view: ReactViewGroup, value: Int) {
    pager(view)?.host?.count = value
  }

  @ReactProp(name = "pagerIndex", defaultInt = 0)
  public fun setPagerIndex(view: ReactViewGroup, value: Int) {
    pager(view)?.host?.pagerIndex = value
  }

  @ReactProp(name = "viewportWidth", defaultDouble = 0.0)
  public fun setViewportWidth(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.viewportWidth = value
  }

  @ReactProp(name = "viewportHeight", defaultDouble = 0.0)
  public fun setViewportHeight(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.viewportHeight = value
  }

  @ReactProp(name = "contentWidth", defaultDouble = 0.0)
  public fun setContentWidth(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.contentWidth = value
  }

  @ReactProp(name = "contentHeight", defaultDouble = 0.0)
  public fun setContentHeight(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.contentHeight = value
  }

  @ReactProp(name = "rtl", defaultBoolean = false)
  public fun setRtl(view: ReactViewGroup, value: Boolean) {
    pager(view)?.host?.rtl = value
  }

  @ReactProp(name = "reduceMotion", defaultBoolean = false)
  public fun setReduceMotion(view: ReactViewGroup, value: Boolean) {
    pager(view)?.host?.reduceMotion = value
  }

  @ReactProp(name = "pagerEnabled", defaultBoolean = true)
  public fun setPagerEnabled(view: ReactViewGroup, value: Boolean) {
    pager(view)?.host?.pagerEnabled = value
  }

  @ReactProp(name = "zoomMax", defaultDouble = 4.0)
  public fun setZoomMax(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.zoomMax = value
  }

  @ReactProp(name = "doubleTapZoom", defaultDouble = 2.5)
  public fun setDoubleTapZoom(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.doubleTapZoom = value
  }

  @ReactProp(name = "pinchSlack", defaultDouble = 0.6)
  public fun setPinchSlack(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.pinchSlack = value
  }

  @ReactProp(name = "rubber", defaultDouble = 0.35)
  public fun setRubber(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.rubber = value
  }

  @ReactProp(name = "pageShare", defaultDouble = 0.18)
  public fun setPageShare(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.pageShare = value
  }

  @ReactProp(name = "pageFling", defaultDouble = 0.45)
  public fun setPageFling(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.pageFling = value
  }

  @ReactProp(name = "dismissDistance", defaultDouble = 96.0)
  public fun setDismissDistance(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.dismissDistance = value
  }

  @ReactProp(name = "dismissFling", defaultDouble = 0.6)
  public fun setDismissFling(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.dismissFling = value
  }

  @ReactProp(name = "doubleTapCenters", defaultBoolean = false)
  public fun setDoubleTapCenters(view: ReactViewGroup, value: Boolean) {
    pager(view)?.host?.doubleTapCenters = value
  }

  @ReactProp(name = "panRequiresTwoFingers", defaultBoolean = false)
  public fun setPanRequiresTwoFingers(view: ReactViewGroup, value: Boolean) {
    pager(view)?.host?.panRequiresTwoFingers = value
  }

  @ReactProp(name = "dismissRight", defaultBoolean = false)
  public fun setDismissRight(view: ReactViewGroup, value: Boolean) {
    pager(view)?.host?.dismissRight = value
  }

  @ReactProp(name = "dismissFlingRight", defaultDouble = 0.0)
  public fun setDismissFlingRight(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.dismissFlingRight = value
  }

  @ReactProp(name = "dismissDistanceRight", defaultDouble = 0.0)
  public fun setDismissDistanceRight(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.dismissDistanceRight = value
  }

  @ReactProp(name = "panPageShare", defaultDouble = 0.22)
  public fun setPanPageShare(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.panPageShare = value
  }

  @ReactProp(name = "slop", defaultDouble = 8.0)
  public fun setSlop(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.slop = value
  }

  @ReactProp(name = "doubleTapMs", defaultDouble = 260.0)
  public fun setDoubleTapMs(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.doubleTapMs = value
  }

  @ReactProp(name = "pageMs", defaultDouble = 300.0)
  public fun setPageMs(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.pageMs = value
  }

  @ReactProp(name = "decelerationRate")
  public fun setDecelerationRate(view: ReactViewGroup, value: String?) {
    pager(view)?.host?.decelerationRate = if (value == "normal") AstryxZoomPagerSeamDecelerationRate.NORMAL else AstryxZoomPagerSeamDecelerationRate.FAST
  }

  @ReactProp(name = "zoomMs", defaultDouble = 250.0)
  public fun setZoomMs(view: ReactViewGroup, value: Double) {
    pager(view)?.host?.zoomMs = value
  }

  override fun receiveCommand(root: ReactViewGroup, commandId: String, args: ReadableArray?) {
    val view = pager(root)
    when (commandId) {
      "setIndex" -> {
        view?.host?.setIndex(args?.getInt(0) ?: 0, args?.getBoolean(1) ?: true)
        return
      }
      "resetZoom" -> {
        view?.host?.resetZoom(args?.getBoolean(0) ?: true)
        return
      }
      "toggleZoom" -> {
        view?.host?.toggleZoom(args?.getDouble(0) ?: 0.0, args?.getDouble(1) ?: 0.0)
        return
      }
      "zoomTo" -> {
        view?.host?.zoomTo(args?.getDouble(0) ?: 1.0, args?.getDouble(1) ?: 0.0, args?.getDouble(2) ?: 0.0, args?.getBoolean(3) ?: true)
        return
      }
    }
    super.receiveCommand(root, commandId, args)
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topPagerFrame" to mapOf("registrationName" to "onPagerFrame"),
        "topPagerIndexChange" to mapOf("registrationName" to "onPagerIndexChange"),
        "topPagerZoom" to mapOf("registrationName" to "onPagerZoom"),
        "topPagerDismiss" to mapOf("registrationName" to "onPagerDismiss"),
        "topPagerTap" to mapOf("registrationName" to "onPagerTap"),
        "topPagerSwipeUp" to mapOf("registrationName" to "onPagerSwipeUp"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxZoomPager"
  }
}
