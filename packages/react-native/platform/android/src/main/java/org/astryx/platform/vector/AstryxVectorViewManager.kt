// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's view manager of the native component `AstryxVectorView`: it creates the
// engine-neutral AstryxVectorView (AstryxVectorView.kt), writes the `scene` prop to its seam host, and turns the view's
// `onVectorError` into the component's direct event.
package org.astryx.platform.vector

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import org.astryx.platform.seam.AstryxVectorViewEvents

/** Public: the view manager of the native component `AstryxVectorView`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxVectorViewManager.NAME)
public class AstryxVectorViewManager : SimpleViewManager<AstryxVectorView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxVectorView =
      AstryxVectorView(context).also { it.host.eventSink = ReactVectorEvents(it) }

  @ReactProp(name = "scene")
  public fun setScene(view: AstryxVectorView, value: String?) {
    view.host.scene = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(ERROR_EVENT to mapOf("registrationName" to "onVectorError"))).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxVectorView"
    const val ERROR_EVENT = "topVectorError"
  }
}

/** The events sink React Native's manager installs: each event becomes the component's direct event. */
internal class ReactVectorEvents(private val view: AstryxVectorView) : AstryxVectorViewEvents {
  override fun onVectorError(reason: String, message: String) {
    val react = view.context as? ReactContext ?: return
    val data = Arguments.createMap().apply {
      putString("reason", reason)
      putString("message", message)
    }
    UIManagerHelper.getEventDispatcher(react)?.dispatchEvent(ErrorEvent(UIManagerHelper.getSurfaceId(view), view.id, data))
  }

  private class ErrorEvent(surfaceId: Int, viewId: Int, private val data: WritableMap) : Event<ErrorEvent>(surfaceId, viewId) {
    override fun getEventName(): String = AstryxVectorViewManager.ERROR_EVENT

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = data
  }
}
