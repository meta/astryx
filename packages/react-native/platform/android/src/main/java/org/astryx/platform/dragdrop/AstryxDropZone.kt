// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDropZone (Android): React Native's component of a view that receives dragged items, behind the library's
// platform/gestures/dragDrop seam (docs/architecture/drag-and-drop.md; the iOS twin is ios/dragdrop/AstryxDropZone.mm).
// The work lives in AstryxDropZoneController (AstryxDropZoneController.kt, no React Native type: the drag listener, the
// accepted drags, the locations and the auto-scroll); this view hands it its detach and React Native's current activity
// for a drop's permissions, and turns its events into direct events.
package org.astryx.platform.dragdrop

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxDropZoneEvents
import org.astryx.platform.seam.AstryxDropZoneHost
import org.astryx.platform.seam.AstryxDropZoneSeamDropOperation

/** Public: the view `AstryxDropZoneManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxDropZoneView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  /** The engine-neutral seam (org.astryx.platform.seam): the React-free controller that does the zone's work. */
  internal val host: AstryxDropZoneHost = AstryxDropZoneController(this) { event -> reactContext.currentActivity?.requestDragAndDropPermissions(event) }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxDropZoneEvents {
    override fun onDropZoneEnter(x: Double, y: Double, itemId: String, itemType: String) =
        emit(LocationEvent(surfaceId(), id, "topDropZoneEnter", x, y, itemId, itemType))

    override fun onDropZoneMove(x: Double, y: Double, itemId: String, itemType: String) =
        emit(LocationEvent(surfaceId(), id, "topDropZoneMove", x, y, itemId, itemType))

    override fun onDropZoneLeave(itemId: String) = emit(LeaveEvent(surfaceId(), id, itemId))

    override fun onDropZonePerform(x: Double, y: Double, itemId: String, itemType: String, text: String) =
        emit(PerformEvent(surfaceId(), id, x, y, itemId, itemType, text))
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    (host as AstryxDropZoneController).onDetached()
  }

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  private fun emit(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  private class LocationEvent(surfaceId: Int, viewId: Int, private val name: String, private val x: Double, private val y: Double, private val itemId: String, private val itemType: String) : Event<LocationEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("x", x)
          putDouble("y", y)
          putString("itemId", itemId)
          putString("itemType", itemType)
        }
  }

  private class LeaveEvent(surfaceId: Int, viewId: Int, private val itemId: String) : Event<LeaveEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDropZoneLeave"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putString("itemId", itemId) }
  }

  private class PerformEvent(surfaceId: Int, viewId: Int, private val x: Double, private val y: Double, private val itemId: String, private val itemType: String, private val text: String) : Event<PerformEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDropZonePerform"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("x", x)
          putDouble("y", y)
          putString("itemId", itemId)
          putString("itemType", itemType)
          putString("text", text)
        }
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept), with the zone's props and direct events.
 *
 * Public: the view manager of the native component `AstryxDropZone`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxDropZoneManager.NAME)
public class AstryxDropZoneManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxDropZoneView(context).also { it.host.eventSink = it.ReactEvents() }

  private fun zone(view: ReactViewGroup): AstryxDropZoneView? = view as? AstryxDropZoneView

  @ReactProp(name = "dropEnabled", defaultBoolean = true)
  public fun setDropEnabled(view: ReactViewGroup, value: Boolean) {
    zone(view)?.host?.dropEnabled = value
  }

  @ReactProp(name = "acceptTypes")
  public fun setAcceptTypes(view: ReactViewGroup, value: ReadableArray?) {
    zone(view)?.host?.acceptTypes = if (value == null) emptyList() else (0 until value.size()).mapNotNull { value.getString(it) }
  }

  @ReactProp(name = "acceptsText", defaultBoolean = false)
  public fun setAcceptsText(view: ReactViewGroup, value: Boolean) {
    zone(view)?.host?.acceptsText = value
  }

  @ReactProp(name = "dropOperation")
  public fun setDropOperation(view: ReactViewGroup, value: String?) {
    zone(view)?.host?.dropOperation = if (value == "copy") AstryxDropZoneSeamDropOperation.COPY else AstryxDropZoneSeamDropOperation.MOVE
  }

  @ReactProp(name = "autoScrollEdge", defaultDouble = 0.0)
  public fun setAutoScrollEdge(view: ReactViewGroup, value: Double) {
    zone(view)?.host?.autoScrollEdge = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topDropZoneEnter" to mapOf("registrationName" to "onDropZoneEnter"),
        "topDropZoneMove" to mapOf("registrationName" to "onDropZoneMove"),
        "topDropZoneLeave" to mapOf("registrationName" to "onDropZoneLeave"),
        "topDropZonePerform" to mapOf("registrationName" to "onDropZonePerform"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxDropZone"
  }
}
