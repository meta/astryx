// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGestureOwnerView (Android): the touch frame of an Astryx component that owns some drag directions (a vertical
// Slider owns up and down, a horizontal one left and right), the twin of ios/AstryxGestureOwnerView.mm for what Android
// needs: what encloses the frame leaves it a drag it owns. Android has no back swipe to hold back (predictive back is a
// system gesture), so it has nothing else to do.
//
// - The native interaction primitives (drag-and-snap, swipe row, zoomable pager) ask GestureOwners.claims before they
//   intercept a drag: an owner inside them that the touch went down on and that owns the drag's direction keeps it. That
//   is decided by the primitive at its own claim, from the same touch, so no event ordering is involved.
// - Enclosing scroll views (a vertical Slider in a sheet's list) intercept on their own and see every move before the
//   frame does, so the frame stops them with requestDisallowInterceptTouchEvent: at touch-down when it owns both
//   directions of an axis that an enclosing scroll view scrolls along (the one case decided before the first move), else
//   at its first move past the slop when that move is in a direction it owns (before the scroll view's own slop, as a
//   rule). Disallowing stops every enclosing interceptor for that touch, so a drag along the other axis that starts on a
//   whole-axis owner inside such a scroll view (a horizontal drag on a vertical Slider in a sheet inside a horizontal
//   pager) stays on the owner; React Native's root views still see the touch (they ignore the request).
// - releasesScroll (a frame around a horizontal scroller, iOS's back-swipe release) is a plain view here.
// - ownsEdge (a control that can be dragged at the screen edge: a Resizable handle, a Slider) owning a horizontal
//   direction excludes the view's bounds from the system back gesture (View.setSystemGestureExclusionRects, API 29+).
//   The system applies them only inside its gesture insets at the left and right edges and honours at most 200 dp of
//   exclusion per edge (the rest still goes back). Other owners leave the back gesture alone: it only starts at an edge,
//   where the platform rule is that it wins.
package org.astryx.platform.gestures

import android.graphics.Rect
import android.os.Build
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import java.lang.ref.WeakReference
import kotlin.math.abs
import kotlin.math.hypot
import org.astryx.platform.seam.AstryxGestureOwnerViewHost
import org.astryx.platform.seam.AstryxGestureOwnerViewSeamBackGesture
import org.astryx.platform.seam.AstryxGestureOwnerViewSeamStrategy

/**
 * The gesture owners the current touch went down on, for the native interaction primitives to ask (main thread). A touch
 * is told apart by its down time, so a new touch forgets the previous one's owners.
 */
// Public: the controls package's gesture primitives (swipe row, drag snap, zoom pager) read it across modules.
internal object GestureOwners {
  const val LEFT = 1
  const val RIGHT = 2
  const val UP = 4
  const val DOWN = 8

  private var downTime = Long.MIN_VALUE
  private val owners = ArrayList<WeakReference<AstryxGestureOwnerView>>()

  /** The direction of a drag (dp, + right, + down): its dominant axis, as iOS's AstryxDirectionOf. */
  fun directionOf(dx: Double, dy: Double): Int =
      if (abs(dx) >= abs(dy)) (if (dx >= 0) RIGHT else LEFT) else (if (dy >= 0) DOWN else UP)

  fun noteDown(owner: AstryxGestureOwnerView, event: MotionEvent) {
    if (event.downTime != downTime) {
      downTime = event.downTime
      owners.clear()
    }
    owners.add(WeakReference(owner))
  }

  /**
   * Whether the touch that went down at `touchDownTime` went down on an owner inside `container` (`container` excluded)
   * that owns the drag (dx, dy): then `container` leaves the drag to it.
   */
  fun claims(container: View, touchDownTime: Long, dx: Double, dy: Double): Boolean {
    if (touchDownTime != downTime) return false
    val direction = directionOf(dx, dy)
    return owners.any { reference ->
      val owner = reference.get()
      owner != null && owner !== container && owner.ownsDirection(direction) && owner.isInside(container)
    }
  }
}

/** Public: the view `AstryxGestureOwnerViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxGestureOwnerView(context: ThemedReactContext) : ReactViewGroup(context) {
  /** The directions a drag starting on this view is its own (GestureOwners bits). */
  internal var owns = 0
    set(value) {
      field = value
      updateExclusion()
    }
  internal var releasesScroll = false

  /**
   * The engine-neutral seam (org.astryx.platform.seam): the owned directions and the edge and scroll rules are typed
   * members that write this view's state. The back-gesture rule and the strategy are iOS's (Android's system back is
   * not a view gesture), so they are kept and change nothing here.
   */
  internal val host: AstryxGestureOwnerViewHost =
      object : AstryxGestureOwnerViewHost {
        override var ownsLeft: Boolean
          get() = (owns and GestureOwners.LEFT) != 0
          set(value) {
            owns = if (value) owns or GestureOwners.LEFT else owns and GestureOwners.LEFT.inv()
          }

        override var ownsRight: Boolean
          get() = (owns and GestureOwners.RIGHT) != 0
          set(value) {
            owns = if (value) owns or GestureOwners.RIGHT else owns and GestureOwners.RIGHT.inv()
          }

        override var ownsUp: Boolean
          get() = (owns and GestureOwners.UP) != 0
          set(value) {
            owns = if (value) owns or GestureOwners.UP else owns and GestureOwners.UP.inv()
          }

        override var ownsDown: Boolean
          get() = (owns and GestureOwners.DOWN) != 0
          set(value) {
            owns = if (value) owns or GestureOwners.DOWN else owns and GestureOwners.DOWN.inv()
          }

        override var releasesScroll: Boolean
          get() = this@AstryxGestureOwnerView.releasesScroll
          set(value) {
            this@AstryxGestureOwnerView.releasesScroll = value
          }

        override var ownsEdge: Boolean
          get() = this@AstryxGestureOwnerView.ownsEdge
          set(value) {
            this@AstryxGestureOwnerView.ownsEdge = value
          }

        override var backGesture: AstryxGestureOwnerViewSeamBackGesture = AstryxGestureOwnerViewSeamBackGesture.AUTO
        override var strategy: AstryxGestureOwnerViewSeamStrategy = AstryxGestureOwnerViewSeamStrategy.DELEGATE
      }
  internal var ownsEdge = false
    set(value) {
      field = value
      updateExclusion()
    }

  private var downX = 0f
  private var downY = 0f
  private var decided = false

  internal fun ownsDirection(direction: Int): Boolean = !releasesScroll && (owns and direction) != 0

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    updateExclusion()
  }

  /** ownsEdge with a horizontal direction: the whole view (its own coordinates) is excluded from the back gesture. */
  private fun updateExclusion() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    val excluded = ownsEdge && !releasesScroll && (owns and LEFT_RIGHT) != 0 && width > 0 && height > 0
    systemGestureExclusionRects = if (excluded) listOf(Rect(0, 0, width, height)) else emptyList()
  }

  internal fun isInside(container: View): Boolean {
    var view = parent
    while (view is View) {
      if (view === container) return true
      view = view.parent
    }
    return false
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (owns != 0 && !releasesScroll) track(event)
    return super.dispatchTouchEvent(event)
  }

  private fun track(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        GestureOwners.noteDown(this, event)
        downX = event.rawX
        downY = event.rawY
        decided = false
        if (ownsAxisOfEnclosingScroller()) {
          decided = true
          parent?.requestDisallowInterceptTouchEvent(true)
        }
      }
      MotionEvent.ACTION_MOVE -> {
        if (decided || event.pointerCount > 1) return
        val dx = PixelUtil.toDIPFromPixel(event.rawX - downX).toDouble()
        val dy = PixelUtil.toDIPFromPixel(event.rawY - downY).toDouble()
        if (hypot(dx, dy) < SLOP_DP) return
        decided = true
        if (ownsDirection(GestureOwners.directionOf(dx, dy))) parent?.requestDisallowInterceptTouchEvent(true)
      }
    }
  }

  /** Whether this view owns both directions of an axis that an enclosing view scrolls along (it can scroll either way). */
  private fun ownsAxisOfEnclosingScroller(): Boolean {
    val vertical = (owns and (UP_DOWN)) == UP_DOWN
    val horizontal = (owns and (LEFT_RIGHT)) == LEFT_RIGHT
    if (!vertical && !horizontal) return false
    var view = parent
    while (view is ViewGroup) {
      if (vertical && (view.canScrollVertically(1) || view.canScrollVertically(-1))) return true
      if (horizontal && (view.canScrollHorizontally(1) || view.canScrollHorizontally(-1))) return true
      view = view.parent
    }
    return false
  }

  private companion object {
    /** Travel (dp) after which the view decides a drag it does not own from the start: under a scroll view's touch slop. */
    const val SLOP_DP = 4.0
    const val UP_DOWN = GestureOwners.UP or GestureOwners.DOWN
    const val LEFT_RIGHT = GestureOwners.LEFT or GestureOwners.RIGHT
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept) with the owned directions.
 *
 * Public: the view manager of the native component `AstryxGestureOwnerView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxGestureOwnerViewManager.NAME)
public class AstryxGestureOwnerViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxGestureOwnerView(context)

  private fun owner(view: ReactViewGroup): AstryxGestureOwnerView? = view as? AstryxGestureOwnerView


  @ReactProp(name = "ownsLeft", defaultBoolean = false)
  public fun setOwnsLeft(view: ReactViewGroup, value: Boolean) {
    owner(view)?.host?.ownsLeft = value
  }

  @ReactProp(name = "ownsRight", defaultBoolean = false)
  public fun setOwnsRight(view: ReactViewGroup, value: Boolean) {
    owner(view)?.host?.ownsRight = value
  }

  @ReactProp(name = "ownsUp", defaultBoolean = false)
  public fun setOwnsUp(view: ReactViewGroup, value: Boolean) {
    owner(view)?.host?.ownsUp = value
  }

  @ReactProp(name = "ownsDown", defaultBoolean = false)
  public fun setOwnsDown(view: ReactViewGroup, value: Boolean) {
    owner(view)?.host?.ownsDown = value
  }

  @ReactProp(name = "ownsEdge", defaultBoolean = false)
  public fun setOwnsEdge(view: ReactViewGroup, value: Boolean) {
    owner(view)?.host?.ownsEdge = value
  }

  @ReactProp(name = "releasesScroll", defaultBoolean = false)
  public fun setReleasesScroll(view: ReactViewGroup, value: Boolean) {
    owner(view)?.host?.releasesScroll = value
  }

  /**
   * When the back gesture may begin on a drag that starts here (`always` | `atLeadingEdge` | `never`; `auto` = not
   * declared). Not read on Android yet: `never` is to map to a system-gesture exclusion rect over the view (the system
   * honours at most 200 dp per edge, and unlike iOS it takes the edge too).
   */
  @ReactProp(name = "backGesture")
  public fun setBackGesture(view: ReactViewGroup, value: String?) {
    owner(view)?.host?.backGesture = AstryxGestureOwnerViewSeamBackGesture.fromWire(value)
  }

  /** iOS's retired probe switch (how the pops wait); nothing to switch here. */
  @ReactProp(name = "strategy")
  public fun setStrategy(view: ReactViewGroup, value: String?) {
    owner(view)?.host?.strategy = AstryxGestureOwnerViewSeamStrategy.fromWire(value)
  }

  internal companion object {
    const val NAME = "AstryxGestureOwnerView"
  }
}
