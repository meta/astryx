// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's side of the PDF view: the view manager of the native component
// `AstryxPdfView`
// (props, commands, direct events) over the engine-neutral AstryxPdfView (AstryxPdfView.kt), the runtime's file rule
// for a namespaced runtime, and the seam events turned into the component's direct events.
package org.astryx.platform.pdf

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import org.astryx.platform.network.AstryxProjectNetworking
import org.astryx.platform.seam.AstryxPdfViewEvents
import org.astryx.platform.seam.AstryxPdfViewSeamColorScheme
import org.astryx.platform.seam.AstryxPdfViewSeamDisplayMode
import org.astryx.platform.seam.AstryxPdfViewSeamFit
import org.astryx.platform.storage.StorageNamespace

/**
 * The view manager: the PDF view's props, commands and direct events.
 *
 * Public: the view manager of the native component `AstryxPdfView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxPdfViewManager.NAME)
public class AstryxPdfViewManager : SimpleViewManager<AstryxPdfView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxPdfView =
      AstryxPdfView(context).also { view ->
        view.host.eventSink = ReactPdfEvents(view)
        // A namespaced runtime's view opens only files it may read (network/AstryxProjectNetworking.kt).
        view.mayOpen = { target -> context.reactApplicationContext.let { runtime -> AstryxProjectNetworking.isAllowedLocalUri(runtime, StorageNamespace.of(runtime), target) } }
      }

  override fun onAfterUpdateTransaction(view: AstryxPdfView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  override fun onDropViewInstance(view: AstryxPdfView) {
    super.onDropViewInstance(view)
    view.release()
  }

  override fun setAccessibilityLabel(view: AstryxPdfView, accessibilityLabel: String?) {
    super.setAccessibilityLabel(view, accessibilityLabel)
    view.documentLabel = accessibilityLabel
  }

  // Each changed prop goes through the view's seam host, which applies it as it always did; didUpdateProps loads or relays out.
  @ReactProp(name = "source")
  public fun setSource(view: AstryxPdfView, value: String?) {
    view.host.source = value
  }

  @ReactProp(name = "initialPage", defaultInt = 0)
  public fun setInitialPage(view: AstryxPdfView, value: Int) {
    view.host.initialPage = value
  }

  @ReactProp(name = "fit")
  public fun setFit(view: AstryxPdfView, value: String?) {
    view.host.fit = AstryxPdfViewSeamFit.fromWire(value)
  }

  @ReactProp(name = "displayMode")
  public fun setDisplayMode(view: AstryxPdfView, value: String?) {
    view.host.displayMode = AstryxPdfViewSeamDisplayMode.fromWire(value)
  }

  @ReactProp(name = "maxZoom", defaultDouble = 4.0)
  public fun setMaxZoom(view: AstryxPdfView, value: Double) {
    view.host.maxZoom = value
  }

  @ReactProp(name = "pageGap", defaultDouble = 8.0)
  public fun setPageGap(view: AstryxPdfView, value: Double) {
    view.host.pageGap = value
  }

  /** iOS 16+'s system find bar; Android has none (revision 2): accepted and ignored. */
  @ReactProp(name = "isFindInteractionEnabled", defaultBoolean = true)
  public fun setFindInteractionEnabled(view: AstryxPdfView, value: Boolean) {
    view.host.isFindInteractionEnabled = value
  }

  @ReactProp(name = "colorScheme")
  public fun setColorScheme(view: AstryxPdfView, value: String?) {
    view.host.colorScheme = AstryxPdfViewSeamColorScheme.fromWire(value)
  }

  override fun receiveCommand(view: AstryxPdfView, commandId: String, args: ReadableArray?) {
    when (commandId) {
      "goToPage" -> view.host.goToPage(args?.getInt(0) ?: 0, args?.getBoolean(1) ?: true)
      "resetZoom" -> view.host.resetZoom(args?.getBoolean(0) ?: true)
      // A missing query is the empty one: find answers it `invalid-option` either way.
      "find" -> view.host.find(args?.getInt(0) ?: 0, args?.getString(1) ?: "", args?.getBoolean(2) ?: false)
      "findStep" -> view.host.findStep(args?.getInt(0) ?: 0, args?.getBoolean(1) ?: true)
      "clearFind" -> view.host.clearFind(args?.getInt(0) ?: 0)
      "presentFindNavigator" -> view.host.presentFindNavigator(args?.getInt(0) ?: 0)
      else -> super.receiveCommand(view, commandId, args)
    }
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base +
            mapOf(
                "topPdfLoad" to mapOf("registrationName" to "onPdfLoad"),
                "topPdfPageChange" to mapOf("registrationName" to "onPdfPageChange"),
                "topPdfScaleChange" to mapOf("registrationName" to "onPdfScaleChange"),
                "topPdfError" to mapOf("registrationName" to "onPdfError"),
                "topPdfFindResult" to mapOf("registrationName" to "onPdfFindResult"),
            ))
        .toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxPdfView"
  }
}

/** React Native's side of the view's events: each seam event becomes the component's direct event, same name and payload. */
internal class ReactPdfEvents(private val view: AstryxPdfView) : AstryxPdfViewEvents {
  override fun onPdfLoad(pageCount: Int) = emit("topPdfLoad", Arguments.createMap().apply { putInt("pageCount", pageCount) })

  override fun onPdfPageChange(page: Int, pageCount: Int) =
      emit("topPdfPageChange", Arguments.createMap().apply {
        putInt("page", page)
        putInt("pageCount", pageCount)
      })

  override fun onPdfScaleChange(scale: Double) = emit("topPdfScaleChange", Arguments.createMap().apply { putDouble("scale", scale) })

  override fun onPdfError(reason: String, message: String) =
      emit("topPdfError", Arguments.createMap().apply {
        putString("reason", reason)
        putString("message", message)
      })

  override fun onPdfFindResult(requestId: Int, status: String, reason: String, message: String, query: String, count: Int, index: Int, pageIndex: Int) =
      emit("topPdfFindResult", Arguments.createMap().apply {
        putInt("requestId", requestId)
        putString("status", status)
        putString("reason", reason)
        putString("message", message)
        putString("query", query)
        putInt("count", count)
        putInt("index", index)
        putInt("pageIndex", pageIndex)
      })

  private fun emit(name: String, data: WritableMap) {
    val react = view.context as? ReactContext ?: return
    UIManagerHelper.getEventDispatcher(react)?.dispatchEvent(SimpleEvent(UIManagerHelper.getSurfaceId(view), view.id, name, data))
  }
}

private class SimpleEvent(surfaceId: Int, viewId: Int, private val name: String, private val data: WritableMap) : Event<SimpleEvent>(surfaceId, viewId) {
  override fun getEventName(): String = name

  override fun canCoalesce(): Boolean = false

  override fun getEventData(): WritableMap = data
}
