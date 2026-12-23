// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragItem (Android): React Native's component of a view the person can lift and drag, behind the library's
// platform/gestures/dragDrop seam (docs/architecture/drag-and-drop.md; the iOS twin is ios/dragdrop/AstryxDragItem.mm).
// The work lives in AstryxDragItemController (AstryxDragItemController.kt, no React Native type); this view hands it
// every touch and its detach, cancels React Native's touch when it lifts, and turns its events into direct events.
//
// a11y-alternative: React Native's accessibilityActions prop — BaseViewManager installs the accessibility delegate that
// exposes them to TalkBack, so the library component passes the actions that run what the gesture runs
// (docs/architecture/gesture-accessibility.md).
package org.astryx.platform.dragdrop

import android.view.MotionEvent
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxDragItemEvents
import org.astryx.platform.seam.AstryxDragItemHost

/** Public: the view `AstryxDragItemManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxDragItemView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  /** The engine-neutral seam (org.astryx.platform.seam): the React-free controller that does the item's work. */
  internal val host: AstryxDragItemHost = AstryxDragItemController(this) { press -> NativeGestureUtil.notifyNativeGestureStarted(this, press) }

  private val controller: AstryxDragItemController
    get() = host as AstryxDragItemController

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxDragItemEvents {
    override fun onDragItemLift() = emit(SimpleEvent(surfaceId(), id, "topDragItemLift"))

    override fun onDragItemStart() = emit(SimpleEvent(surfaceId(), id, "topDragItemStart"))

    override fun onDragItemEnd(operation: String, dropped: Boolean) = emit(EndEvent(surfaceId(), id, operation, dropped))
  }

  // Every touch passes here once (whichever child takes it): the lift timer watches them without taking any.
  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    controller.onTouch(event)
    return super.dispatchTouchEvent(event)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    controller.onDetached()
  }

  private fun surfaceId(): Int = UIManagerHelper.getSurfaceId(this)

  private fun emit(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(event)
  }

  private class SimpleEvent(surfaceId: Int, viewId: Int, private val name: String) : Event<SimpleEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = Arguments.createMap()
  }

  private class EndEvent(surfaceId: Int, viewId: Int, private val operation: String, private val dropped: Boolean) : Event<EndEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topDragItemEnd"

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putString("operation", operation)
          putBoolean("dropped", dropped)
        }
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept), with the item's props and direct events.
 *
 * Public: the view manager of the native component `AstryxDragItem`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxDragItemManager.NAME)
public class AstryxDragItemManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxDragItemView(context).also { it.host.eventSink = it.ReactEvents() }

  private fun item(view: ReactViewGroup): AstryxDragItemView? = view as? AstryxDragItemView

  @ReactProp(name = "dragEnabled", defaultBoolean = true)
  public fun setDragEnabled(view: ReactViewGroup, value: Boolean) {
    item(view)?.host?.dragEnabled = value
  }

  @ReactProp(name = "itemId")
  public fun setItemId(view: ReactViewGroup, value: String?) {
    item(view)?.host?.itemId = value
  }

  @ReactProp(name = "itemType")
  public fun setItemType(view: ReactViewGroup, value: String?) {
    item(view)?.host?.itemType = value
  }

  @ReactProp(name = "itemText")
  public fun setItemText(view: ReactViewGroup, value: String?) {
    item(view)?.host?.itemText = value
  }

  @ReactProp(name = "crossApp", defaultBoolean = false)
  public fun setCrossApp(view: ReactViewGroup, value: Boolean) {
    item(view)?.host?.crossApp = value
  }

  @ReactProp(name = "previewCornerRadius", defaultDouble = 0.0)
  public fun setPreviewCornerRadius(view: ReactViewGroup, value: Double) {
    item(view)?.host?.previewCornerRadius = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(
        "topDragItemLift" to mapOf("registrationName" to "onDragItemLift"),
        "topDragItemStart" to mapOf("registrationName" to "onDragItemStart"),
        "topDragItemEnd" to mapOf("registrationName" to "onDragItemEnd"),
    )).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxDragItem"
  }
}
