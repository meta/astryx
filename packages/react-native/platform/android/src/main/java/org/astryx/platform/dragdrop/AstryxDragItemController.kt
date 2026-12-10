// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragItemController (Android): the drag item's work, free of any engine (React Native's AstryxDragItemView in
// AstryxDragItem.kt drives it). A view the person can lift and drag, behind the library's platform/gestures/dragDrop seam
// (docs/architecture/drag-and-drop.md). The iOS twin is ios/dragdrop/AstryxDragItem.mm.
//
// - A press held still for the platform's long-press timeout (ViewConfiguration) lifts the item: the drag-start haptic
//   (HapticFeedbackConstants.DRAG_START on API 34+, LONG_PRESS before), the engine's touch cancelled (a press inside
//   does not fire: `cancelEngineTouch`), then View.startDragAndDrop. Movement past the touch slop first cancels the lift, so a scroll or a
//   swipe that starts first wins. Android has no lift phase apart from the drag: onDragItemLift and onDragItemStart come
//   together when the drag starts.
// - The data: a ClipData labelled `astryx-drag` whose description carries `application/x-astryx-drag; type=<itemType>`
//   and the item's text (text/plain) when `itemText` is set; the local state is an AstryxDragPayload (id, type, text),
//   which AstryxDropZone reads. DRAG_FLAG_GLOBAL (and read permission for the text) when `crossApp` and there is text.
// - The shadow: the view drawn into the drag shadow, clipped to `previewCornerRadius`, held where the finger is.
// - The end: the item listens to the drag (it answers ACTION_DRAG_STARTED for its own drag) and reports
//   onDragItemEnd {operation, dropped} on ACTION_DRAG_ENDED: the operation the zone recorded in the payload, else `move`
//   for a drop elsewhere, `cancel` when nothing took it. An item detached during its drag ends then (the zone's
//   operation if one performed the drop, else `cancel`).
// a11y-alternative: the engine's accessibility actions on the item's view (React Native's accessibilityActions prop,
// which BaseViewManager exposes to TalkBack) run what the drag runs (docs/architecture/gesture-accessibility.md).
// - Engine-neutral: the controller adopts the generated AstryxDragItemHost and works on any Android view — the engine
//   passes every touch that reaches its view (`onTouch`, without taking any) and its detach (`onDetached`).
package org.astryx.platform.dragdrop

import android.content.ClipData
import android.content.ClipDescription
import android.graphics.Canvas
import android.graphics.Path
import android.graphics.Point
import android.graphics.RectF
import android.os.Build
import android.view.DragEvent
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import kotlin.math.abs
import org.astryx.platform.seam.AstryxDragItemEvents
import org.astryx.platform.seam.AstryxDragItemHost

/** The drag's local state: what a drop zone reads, and where it records the operation it performed. */
internal class AstryxDragPayload(val itemId: String, val itemType: String, val itemText: String) {
  /** `move` or `copy` once a zone performed the drop; null before. */
  @Volatile var performedOperation: String? = null
}

/** The MIME type a drag item's ClipData carries (its parameter names the item type). */
internal const val ASTRYX_DRAG_MIME = "application/x-astryx-drag"

/**
 * Public: the drag item's React-free work behind the generated seam (AstryxDragItemHost) — the class another engine binds
 * to its own view. `cancelEngineTouch` ends the engine's touch in progress when the lift starts (given the press that
 * began it); null: nothing to cancel.
 */
public class AstryxDragItemController(
    private val view: View,
    private val cancelEngineTouch: ((MotionEvent) -> Unit)? = null,
) : AstryxDragItemHost {
  override var dragEnabled: Boolean = true
  override var itemId: String? = ""
    set(value) {
      field = value ?: ""
    }
  override var itemType: String? = "item"
    set(value) {
      field = if (value.isNullOrEmpty()) "item" else value
    }
  override var itemText: String? = ""
    set(value) {
      field = value ?: ""
    }
  override var crossApp: Boolean = false
  override var previewCornerRadius: Double = 0.0
  override var eventSink: AstryxDragItemEvents? = null

  private val slop = ViewConfiguration.get(view.context).scaledTouchSlop
  private val longPressMs = ViewConfiguration.getLongPressTimeout().toLong()
  private var downX = 0f
  private var downY = 0f
  private var pending = false
  private var downEvent: MotionEvent? = null
  private var payload: AstryxDragPayload? = null
  private val lift = Runnable { startDrag() }

  init {
    view.setOnDragListener { _, event -> onItemDrag(event) }
  }

  /** Every touch that reaches the item's view, once (whichever child takes it): the lift timer watches without taking. */
  public fun onTouch(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        cancelPending()
        if (!dragEnabled) return
        downX = event.x
        downY = event.y
        downEvent = MotionEvent.obtain(event)
        pending = true
        view.postDelayed(lift, longPressMs)
      }
      MotionEvent.ACTION_MOVE -> if (pending && (abs(event.x - downX) > slop || abs(event.y - downY) > slop)) cancelPending()
      MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> cancelPending()
    }
  }

  /**
   * The item's view left the window. ACTION_DRAG_ENDED never reaches a detached view: a drag whose item leaves the
   * window ends here (as iOS ends it when the view leaves its window), so every lift has an end.
   */
  public fun onDetached() {
    cancelPending()
    val mine = payload ?: return
    payload = null
    val performed = mine.performedOperation
    eventSink?.onDragItemEnd(performed ?: "cancel", performed != null)
  }

  private fun cancelPending() {
    pending = false
    view.removeCallbacks(lift)
    downEvent?.recycle()
    downEvent = null
  }

  private fun startDrag() {
    if (!pending || !dragEnabled || !view.isAttachedToWindow) return
    pending = false
    val press = downEvent
    // The engine's touch ends here (as a scroll view's drag ends it): a press inside does not fire.
    if (press != null) cancelEngineTouch?.invoke(press)
    view.performHapticFeedback(if (Build.VERSION.SDK_INT >= 34) HapticFeedbackConstants.DRAG_START else HapticFeedbackConstants.LONG_PRESS)
    val id = itemId ?: ""
    val type = itemType ?: "item"
    val text = itemText ?: ""
    val data = AstryxDragPayload(id, type, text)
    payload = data
    val mimes = if (text.isNotEmpty()) arrayOf("$ASTRYX_DRAG_MIME; type=$type", ClipDescription.MIMETYPE_TEXT_PLAIN) else arrayOf("$ASTRYX_DRAG_MIME; type=$type")
    val clip = ClipData(ClipDescription("astryx-drag", mimes), ClipData.Item(text.ifEmpty { id }))
    var flags = 0
    if (crossApp && text.isNotEmpty()) flags = View.DRAG_FLAG_GLOBAL or View.DRAG_FLAG_GLOBAL_URI_READ
    val touch = Point(downX.toInt(), downY.toInt())
    cancelPending()
    eventSink?.onDragItemLift()
    val radius = previewCornerRadius.toFloat() * view.resources.displayMetrics.density
    val started = view.startDragAndDrop(clip, Shadow(view, touch, radius), data, flags)
    if (started) {
      eventSink?.onDragItemStart()
    } else {
      payload = null
      eventSink?.onDragItemEnd("cancel", false)
    }
  }

  /** The item's own drag: it takes ACTION_DRAG_STARTED for its payload so it hears ACTION_DRAG_ENDED. */
  private fun onItemDrag(event: DragEvent): Boolean {
    val mine = payload
    return when (event.action) {
      DragEvent.ACTION_DRAG_STARTED -> mine != null && event.localState === mine
      DragEvent.ACTION_DRAG_ENDED -> {
        if (mine != null && (event.localState == null || event.localState === mine)) {
          payload = null
          val performed = mine.performedOperation
          val dropped = event.result
          val operation = if (!dropped) "cancel" else performed ?: "move"
          eventSink?.onDragItemEnd(operation, dropped)
        }
        true
      }
      else -> false
    }
  }

  /** The view drawn into the drag shadow, clipped to the preview's corner radius, held at the finger. */
  private class Shadow(view: View, private val touch: Point, private val radius: Float) : View.DragShadowBuilder(view) {
    override fun onProvideShadowMetrics(outShadowSize: Point, outShadowTouchPoint: Point) {
      val v = view ?: return
      outShadowSize.set(maxOf(1, v.width), maxOf(1, v.height))
      outShadowTouchPoint.set(touch.x.coerceIn(0, maxOf(0, v.width - 1)), touch.y.coerceIn(0, maxOf(0, v.height - 1)))
    }

    override fun onDrawShadow(canvas: Canvas) {
      val v = view ?: return
      if (radius > 0) {
        val path = Path().apply { addRoundRect(RectF(0f, 0f, v.width.toFloat(), v.height.toFloat()), radius, radius, Path.Direction.CW) }
        canvas.clipPath(path)
      }
      v.draw(canvas)
    }
  }
}
