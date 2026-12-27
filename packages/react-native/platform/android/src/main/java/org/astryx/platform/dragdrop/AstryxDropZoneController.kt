// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDropZoneController (Android): the drop zone's work, free of any engine (React Native's AstryxDropZoneView in
// AstryxDropZone.kt drives it). A view that receives dragged items, behind the library's platform/gestures/dragDrop seam
// (docs/architecture/drag-and-drop.md). The iOS twin is ios/dragdrop/AstryxDropZone.mm.
//
// - An OnDragListener. On ACTION_DRAG_STARTED the zone answers whether it takes the drag: a drag item's payload
//   (the local state) of an accepted type (`acceptTypes`, empty: any), or, with `acceptsText`, a drag from elsewhere
//   whose description has text/plain. Android then routes the drag's locations to the innermost interested view under
//   it, so nested zones behave as on iOS.
// - Locations (dp, the zone's own top-left): onDropZoneEnter on the first location after ACTION_DRAG_ENTERED,
//   onDropZoneMove on later locations that changed (and on auto-scroll frames), onDropZoneLeave on ACTION_DRAG_EXITED,
//   onDropZonePerform on ACTION_DROP with the item (in the app) or the clip's text (another app; `itemId` empty, with
//   DragAndDropPermissions requested for the drop: `requestDropPermissions`, else the view's activity). The zone records `dropOperation` in the payload for the item's end.
// - Auto-scroll (`autoScrollEdge` > 0): while the drag is over the zone, a Choreographer frame callback scrolls the
//   nearest scrollable ancestor on each axis toward an edge the drag is within `autoScrollEdge` dp of (its visible
//   bounds), faster nearer the edge (the library's autoScrollStep: up to 18 dp per 60 Hz frame).
// - Engine-neutral: the controller adopts the generated AstryxDropZoneHost and works on any Android view (it installs
//   the view's drag listener); the engine passes the view's detach (`onDetached`).
package org.astryx.platform.dragdrop

import android.app.Activity
import android.content.ClipDescription
import android.content.Context
import android.content.ContextWrapper
import android.view.Choreographer
import android.view.DragEvent
import android.view.View
import android.view.ViewGroup
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import org.astryx.platform.seam.AstryxDropZoneEvents
import org.astryx.platform.seam.AstryxDropZoneHost
import org.astryx.platform.seam.AstryxDropZoneSeamDropOperation

/** The library's autoScrollStep (platform/gestures/dragDrop.ts), in dp per 60 Hz frame, signed and clamped. */
internal fun autoScrollStep(position: Double, extent: Double, offset: Double, maxOffset: Double, edge: Double): Double {
  val maxStep = 18.0
  if (edge <= 0 || extent <= 0) return 0.0
  val band = min(edge, extent / 2)
  var step = 0.0
  if (position < band) step = -maxStep * min(1.0, (band - position) / band)
  else if (position > extent - band) step = maxStep * min(1.0, (position - (extent - band)) / band)
  return when {
    step < 0 -> max(step, -offset)
    step > 0 -> min(step, max(0.0, maxOffset - offset))
    else -> 0.0
  }
}

/** The activity a context belongs to, through its wrappers; null for none. */
private fun activityOf(context: Context): Activity? {
  var current: Context? = context
  while (current is ContextWrapper) {
    if (current is Activity) return current
    current = current.baseContext
  }
  return null
}

/**
 * Public: the drop zone's React-free work behind the generated seam (AstryxDropZoneHost) — the class another engine binds
 * to its own view. `requestDropPermissions` asks for a drop from another app's permissions (React Native's: its current
 * activity); null: the view's activity.
 */
public class AstryxDropZoneController(
    private val view: View,
    private val requestDropPermissions: ((DragEvent) -> Unit)? = null,
) : AstryxDropZoneHost {
  override var dropEnabled: Boolean = true
  override var acceptTypes: List<String> = emptyList()
  override var acceptsText: Boolean = false
  override var dropOperation: AstryxDropZoneSeamDropOperation = AstryxDropZoneSeamDropOperation.fromWire("move")
  override var autoScrollEdge: Double = 0.0
  override var eventSink: AstryxDropZoneEvents? = null

  /** Over the zone: the drag's last location (px, local), whether it was reported, and the item. */
  private var over = false
  private var reported = false
  private var lastX = 0f
  private var lastY = 0f
  private var item: AstryxDragPayload? = null
  private var ticking = false
  private var lastFrameNanos = 0L
  private val frame =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          if (!ticking) return
          tick(frameTimeNanos)
          if (ticking) Choreographer.getInstance().postFrameCallback(this)
        }
      }

  init {
    view.setOnDragListener { _, event -> onZoneDrag(event) }
  }

  private fun dp(px: Float): Double = (px / view.resources.displayMetrics.density).toDouble()

  private fun accepts(event: DragEvent): Boolean {
    if (!dropEnabled) return false
    val payload = event.localState as? AstryxDragPayload
    if (payload != null) return acceptTypes.isEmpty() || acceptTypes.contains(payload.itemType)
    val description: ClipDescription = event.clipDescription ?: return false
    return acceptsText && event.localState == null && description.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN)
  }

  private fun onZoneDrag(event: DragEvent): Boolean =
      when (event.action) {
        DragEvent.ACTION_DRAG_STARTED -> accepts(event)
        DragEvent.ACTION_DRAG_ENTERED -> {
          over = true
          reported = false
          item = event.localState as? AstryxDragPayload
          startAutoScroll()
          true
        }
        DragEvent.ACTION_DRAG_LOCATION -> {
          lastX = event.x
          lastY = event.y
          report()
          true
        }
        DragEvent.ACTION_DRAG_EXITED -> {
          leave()
          true
        }
        DragEvent.ACTION_DROP -> {
          perform(event)
          true
        }
        DragEvent.ACTION_DRAG_ENDED -> {
          if (over) leave()
          true
        }
        else -> false
      }

  private fun report(force: Boolean = false) {
    if (!over) return
    val payload = item
    val itemId = payload?.itemId ?: ""
    val itemType = payload?.itemType ?: ""
    if (!reported) {
      reported = true
      lastReportedX = lastX
      lastReportedY = lastY
      eventSink?.onDropZoneEnter(dp(lastX), dp(lastY), itemId, itemType)
      return
    }
    if (!force && abs(lastX - lastReportedX) < 0.5f && abs(lastY - lastReportedY) < 0.5f) return
    lastReportedX = lastX
    lastReportedY = lastY
    eventSink?.onDropZoneMove(dp(lastX), dp(lastY), itemId, itemType)
  }

  private var lastReportedX = 0f
  private var lastReportedY = 0f

  private fun leave() {
    stopAutoScroll()
    val payload = item
    over = false
    reported = false
    item = null
    eventSink?.onDropZoneLeave(payload?.itemId ?: "")
  }

  private fun perform(event: DragEvent) {
    stopAutoScroll()
    over = false
    reported = false
    val payload = event.localState as? AstryxDragPayload
    item = null
    if (payload != null) {
      payload.performedOperation = dropOperation.wire
      eventSink?.onDropZonePerform(dp(event.x), dp(event.y), payload.itemId, payload.itemType, payload.itemText)
      return
    }
    // From another app: the drop's permissions cover reading its data.
    val request = requestDropPermissions
    if (request != null) request(event) else activityOf(view.context)?.requestDragAndDropPermissions(event)
    val clip = event.clipData
    val text = if (clip != null && clip.itemCount > 0) clip.getItemAt(0).coerceToText(view.context)?.toString() ?: "" else ""
    eventSink?.onDropZonePerform(dp(event.x), dp(event.y), "", "", text)
  }

  // ---- Auto-scroll ----------------------------------------------------------------------------------------------

  private fun startAutoScroll() {
    if (autoScrollEdge <= 0 || ticking) return
    ticking = true
    lastFrameNanos = 0L
    Choreographer.getInstance().postFrameCallback(frame)
  }

  private fun stopAutoScroll() {
    ticking = false
    Choreographer.getInstance().removeFrameCallback(frame)
  }

  /** The nearest ancestor that can scroll along the axis (either direction). */
  private fun scrollableAncestor(horizontal: Boolean): View? {
    var v = view.parent as? View
    while (v != null) {
      val scrolls = if (horizontal) v.canScrollHorizontally(1) || v.canScrollHorizontally(-1) else v.canScrollVertically(1) || v.canScrollVertically(-1)
      if (scrolls) return v
      v = v.parent as? View
    }
    return null
  }

  private fun tick(frameTimeNanos: Long) {
    if (!over || !view.isAttachedToWindow) {
      stopAutoScroll()
      return
    }
    val frames = if (lastFrameNanos > 0) min(4.0, (frameTimeNanos - lastFrameNanos) / 16_666_667.0) else 1.0
    lastFrameNanos = frameTimeNanos
    var scrolled = false
    val here = IntArray(2)
    view.getLocationInWindow(here)
    for (horizontal in listOf(false, true)) {
      val scroller = scrollableAncestor(horizontal) ?: continue
      val there = IntArray(2)
      scroller.getLocationInWindow(there)
      // The drag's position in the scroller's visible bounds, in dp.
      val position = if (horizontal) dp(here[0] + lastX - there[0]) else dp(here[1] + lastY - there[1])
      val extent = dp((if (horizontal) scroller.width else scroller.height).toFloat())
      val offset = dp((if (horizontal) scroller.scrollX else scroller.scrollY).toFloat())
      val range = if (scroller is ViewGroup && scroller.childCount > 0) {
        val child = scroller.getChildAt(0)
        dp((if (horizontal) child.width - scroller.width else child.height - scroller.height).toFloat()).coerceAtLeast(0.0)
      } else 0.0
      val step = autoScrollStep(position, extent, offset, range, autoScrollEdge) * frames
      if (abs(step) >= 0.5) {
        val px = (step.toFloat() * view.resources.displayMetrics.density).toInt()
        if (horizontal) scroller.scrollBy(px, 0) else scroller.scrollBy(0, px)
        scrolled = true
      }
    }
    if (scrolled) {
      // The zone moved under a still finger: its local location changed by the scroll.
      val now = IntArray(2)
      view.getLocationInWindow(now)
      lastX -= (now[0] - here[0]).toFloat()
      lastY -= (now[1] - here[1]).toFloat()
      report(force = true)
    }
  }

  /** The zone's view left the window: no drag is over it any more. */
  public fun onDetached() {
    stopAutoScroll()
    over = false
    reported = false
    item = null
  }
}
