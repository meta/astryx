// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSelectableTextManager: React Native's view manager of the native component `AstryxSelectableText`
// (AstryxSelectableText.kt does the work, free of any engine). It creates the view with React Native's faces
// (ReactTypefaceUtils), sets its props through the seam host, runs its command and turns its events into the
// component's direct events.
package org.astryx.platform.selectableText

import android.content.res.AssetManager
import android.graphics.Typeface
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.facebook.react.views.text.ReactTypefaceUtils
import org.astryx.platform.seam.AstryxSelectableTextEvents
import org.astryx.platform.seam.AstryxSelectableTextSeamColorScheme

/** React Native's faces: the ones a React Native Text gets for the same family, weight and style. */
internal object ReactTypefaces : AstryxTypefaceResolver {
  override fun resolve(family: String?, weight: String?, style: String?, assets: AssetManager): Typeface =
      ReactTypefaceUtils.applyStyles(null, ReactTypefaceUtils.parseFontStyle(style), ReactTypefaceUtils.parseFontWeight(weight), family, assets)
}

/** The events sink React Native's manager installs: each event becomes the component's direct event. */
internal class AstryxSelectableTextReactEvents(private val view: AstryxSelectableText) : AstryxSelectableTextEvents {
  override fun onSelectableTextSelectionChange(start: Int, end: Int) =
      emit("topSelectableTextSelectionChange") {
        Arguments.createMap().apply {
          putInt("start", start)
          putInt("end", end)
        }
      }

  override fun onSelectableTextLinkPress(href: String, blockIndex: Int) =
      emit("topSelectableTextLinkPress") {
        Arguments.createMap().apply {
          putString("href", href)
          putInt("blockIndex", blockIndex)
        }
      }

  override fun onSelectableTextContentSizeChange(width: Double, height: Double) =
      emit("topSelectableTextContentSizeChange") {
        Arguments.createMap().apply {
          putDouble("width", width)
          putDouble("height", height)
        }
      }

  // The same dispatcher lookup as the package's other views (pdf/AstryxPdfView.kt).
  @Suppress("DEPRECATION")
  /** Dispatches `name` with the map `data` builds, in a React host only (the map is native: never built outside one, as in the device tests). */
  private fun emit(name: String, data: () -> WritableMap) {
    val react = view.context as? ReactContext ?: return
    UIManagerHelper.getEventDispatcher(react)?.dispatchEvent(SimpleEvent(UIManagerHelper.getSurfaceId(view), view.id, name, data()))
  }

  private class SimpleEvent(surfaceId: Int, viewId: Int, private val name: String, private val data: WritableMap) : Event<SimpleEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = data
  }
}

/** Public: the view manager of the native component `AstryxSelectableText`, created by name through the package; its contract is the component spec. */
public class AstryxSelectableTextManager : SimpleViewManager<AstryxSelectableText>() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxSelectableText =
      AstryxSelectableText(context).also {
        it.typefaces = ReactTypefaces
        it.host.eventSink = AstryxSelectableTextReactEvents(it)
      }

  override fun onAfterUpdateTransaction(view: AstryxSelectableText) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  @ReactProp(name = "content")
  public fun setContent(view: AstryxSelectableText, value: String?) {
    view.host.content = value
  }

  @ReactProp(name = "isSelectable", defaultBoolean = true)
  public fun setIsSelectable(view: AstryxSelectableText, value: Boolean) {
    view.host.isSelectable = value
  }

  @ReactProp(name = "selectionColor", customType = "Color")
  public fun setSelectionColor(view: AstryxSelectableText, value: Int?) {
    view.selectionColor = value
  }

  @ReactProp(name = "colorScheme")
  public fun setColorScheme(view: AstryxSelectableText, value: String?) {
    view.host.colorScheme = AstryxSelectableTextSeamColorScheme.fromWire(value ?: "system")
  }

  @ReactProp(name = "allowFontScaling", defaultBoolean = true)
  public fun setAllowsFontScaling(view: AstryxSelectableText, value: Boolean) {
    view.host.allowFontScaling = value
  }

  @ReactProp(name = "maxFontSizeMultiplier", defaultDouble = 0.0)
  public fun setMaxFontSizeMultiplier(view: AstryxSelectableText, value: Double) {
    view.host.maxFontSizeMultiplier = value
  }

  /** The view's revision for `AstryxSelectableText.version()` (the spec's version history). */
  override fun getExportedViewConstants(): MutableMap<String, Any> = mutableMapOf("version" to 1)

  override fun receiveCommand(view: AstryxSelectableText, commandId: String, args: ReadableArray?) {
    when (commandId) {
      "setSelection" -> view.host.setSelection(args?.getInt(0) ?: 0, args?.getInt(1) ?: 0)
      else -> super.receiveCommand(view, commandId, args)
    }
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base +
            mapOf(
                "topSelectableTextSelectionChange" to mapOf("registrationName" to "onSelectableTextSelectionChange"),
                "topSelectableTextLinkPress" to mapOf("registrationName" to "onSelectableTextLinkPress"),
                "topSelectableTextContentSizeChange" to mapOf("registrationName" to "onSelectableTextContentSizeChange"),
            ))
        .toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxSelectableText"
  }
}
