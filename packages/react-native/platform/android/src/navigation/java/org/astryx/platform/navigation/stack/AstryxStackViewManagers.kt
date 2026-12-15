// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Android view managers of the navigation capability's stack host (the host
// contract): the same codegen components as iOS (`AstryxStackHost`, `AstryxStackScreen`; src/specs/navigation) with the
// same props and events. The views adopt their generated native seam (<Name>Host): the managers write each changed prop
// through it, call didUpdateProps after the transaction, and give each view an event sink that sends React Native's
// events. Colours keep the screen's Android colour path (resolved here, resource colours included).
// Registered by AstryxPlatformNavigationPackage. Never recycled: a reused host or screen would keep another subtree's
// fragments and state.
package org.astryx.platform.navigation.stack

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import org.astryx.platform.navigation.ReactNavigationEngine
import org.astryx.platform.seam.AstryxStackHostEvents
import org.astryx.platform.seam.AstryxStackHostSeamColorScheme
import org.astryx.platform.seam.AstryxStackHostSeamStackBackPreventedEventSource
import org.astryx.platform.seam.AstryxStackHostSeamStackPopStartEventSource
import org.astryx.platform.seam.AstryxStackScreenEvents
import org.astryx.platform.seam.AstryxStackScreenSeamAnimation
import org.astryx.platform.seam.AstryxStackScreenSeamAnimationTypeForReplace
import org.astryx.platform.seam.AstryxStackScreenSeamAppearance
import org.astryx.platform.seam.AstryxStackScreenSeamBackPreview
import org.astryx.platform.seam.AstryxStackScreenSeamHeaderBackButtonDisplayMode
import org.astryx.platform.seam.AstryxStackScreenSeamInsetsEventInsets
import org.astryx.platform.seam.AstryxStackScreenSeamStackBarItem
import org.astryx.platform.seam.AstryxStackScreenSeamStatusBarStyle
import android.util.Log
import android.view.View
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.ColorPropConverter
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

/** The stack host's view managers, for AstryxPlatformNavigationPackage. */
internal object AstryxStackViewManagers {
  fun specs(): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxStackHostManager() },
          ModuleSpec.viewManagerSpec { AstryxStackScreenManager() },
          ModuleSpec.viewManagerSpec { AstryxHeaderSlotManager() },
      )
}

internal class AstryxStackHostManager : ViewGroupManager<AstryxStackHostView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxStackHostView =
      AstryxStackHostView(reactContext, ReactNavigationEngine(reactContext)).also { it.eventSink = StackHostEvents(it) }

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: AstryxStackHostView): AstryxStackHostView? = null

  override fun onDropViewInstance(view: AstryxStackHostView) {
    view.drop()
    super.onDropViewInstance(view)
  }

  // React's children are the screens; the host keeps them in its list (each enters the FragmentManager as a fragment).
  override fun addView(parent: AstryxStackHostView, child: View, index: Int) {
    if (child !is AstryxStackScreenView) {
      Log.e(TAG, "only AstryxStackScreen children are supported; got ${child.javaClass.simpleName}")
      return
    }
    parent.addScreen(child, index)
  }

  override fun getChildCount(parent: AstryxStackHostView): Int = parent.screens.size

  override fun getChildAt(parent: AstryxStackHostView, index: Int): View? = parent.screenAt(index)

  override fun removeViewAt(parent: AstryxStackHostView, index: Int) = parent.removeScreenAt(index)

  override fun needsCustomLayoutForChildren(): Boolean = true

  @ReactProp(name = "navigatorKey")
  fun setNavigatorKey(view: AstryxStackHostView, value: String?) {
    view.navigatorKey = value
  }

  @ReactProp(name = "canPop", defaultBoolean = false)
  fun setCanPop(view: AstryxStackHostView, value: Boolean) {
    view.canPop = value
  }

  /** iOS's pop recognizers; on Android back follows `backEnabled` (system back and predictive back are one input). */
  @ReactProp(name = "swipeEnabled", defaultBoolean = false)
  fun setSwipeEnabled(view: AstryxStackHostView, value: Boolean) {
    view.swipeEnabled = value
  }

  @ReactProp(name = "backEnabled", defaultBoolean = false)
  fun setBackEnabled(view: AstryxStackHostView, value: Boolean) {
    view.backEnabled = value
  }

  @ReactProp(name = "popToRootEnabled", defaultBoolean = false)
  fun setPopToRootEnabled(view: AstryxStackHostView, value: Boolean) {
    view.popToRootEnabled = value
  }

  @ReactProp(name = "colorScheme")
  fun setColorScheme(view: AstryxStackHostView, value: String?) {
    view.colorScheme = AstryxStackHostSeamColorScheme.fromWire(value)
  }

  @ReactProp(name = "estimatedWidth", defaultFloat = 0f)
  fun setEstimatedWidth(view: AstryxStackHostView, value: Float) {
    view.estimatedWidth = value.toDouble()
  }

  @ReactProp(name = "estimatedHeight", defaultFloat = 0f)
  fun setEstimatedHeight(view: AstryxStackHostView, value: Float) {
    view.estimatedHeight = value.toDouble()
  }

  override fun onAfterUpdateTransaction(view: AstryxStackHostView) {
    super.onAfterUpdateTransaction(view)
    view.didUpdateProps()
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      (super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()).apply {
        put(AstryxStackHostView.EVENT_WILL_SHOW, mapOf("registrationName" to "onWillShow"))
        put(AstryxStackHostView.EVENT_DID_SHOW, mapOf("registrationName" to "onDidShow"))
        put(AstryxStackHostView.EVENT_GESTURE_CANCEL, mapOf("registrationName" to "onGestureCancel"))
        put(AstryxStackHostView.EVENT_POP_START, mapOf("registrationName" to "onPopStart"))
        put(AstryxStackHostView.EVENT_NATIVE_POP, mapOf("registrationName" to "onNativePop"))
        put(AstryxStackHostView.EVENT_SCREEN_DISMISSED, mapOf("registrationName" to "onScreenDismissed"))
        put(AstryxStackHostView.EVENT_BACK_PREVENTED, mapOf("registrationName" to "onBackPrevented"))
      }

  companion object {
    const val NAME = "AstryxStackHost"
    private const val TAG = "AstryxStackHost"
  }
}

internal class AstryxStackScreenManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxStackScreenView(context).also { it.eventSink = StackScreenEvents(it) }

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  override fun updateState(view: ReactViewGroup, props: ReactStylesDiffMap?, stateWrapper: StateWrapper?): Any? {
    (view as? AstryxStackScreenView)?.setStateWrapper(stateWrapper)
    return null
  }

  private fun ReactViewGroup.screen(): AstryxStackScreenView? = this as? AstryxStackScreenView

  /** A colour on the screen's Android colour path (ScreenOptions), resolved here. */
  private fun applyColor(view: ReactViewGroup, prop: String, value: Int?) {
    view.screen()?.applyProp(prop, value)
  }

  // React's children: header slots go to the app bar, the rest stay the screen's own (React's indices map through
  // AstryxStackScreenView.reactChildren).
  override fun addView(parent: ReactViewGroup, child: View, index: Int) {
    val screen = parent as? AstryxStackScreenView ?: return super.addView(parent, child, index)
    val physical = screen.contentIndexFor(index)
    screen.reactChildren.add(index.coerceIn(0, screen.reactChildren.size), child)
    if (child is AstryxHeaderSlotView) screen.container.appBar.hostSlot(child) else super.addView(parent, child, physical)
  }

  override fun getChildCount(parent: ReactViewGroup): Int = (parent as? AstryxStackScreenView)?.reactChildren?.size ?: super.getChildCount(parent)

  override fun getChildAt(parent: ReactViewGroup, index: Int): View? =
      if (parent is AstryxStackScreenView) parent.reactChildren.getOrNull(index) else super.getChildAt(parent, index)

  override fun removeViewAt(parent: ReactViewGroup, index: Int) {
    val screen = parent as? AstryxStackScreenView ?: return super.removeViewAt(parent, index)
    if (index !in screen.reactChildren.indices) return
    val physical = screen.contentIndexFor(index)
    val child = screen.reactChildren.removeAt(index)
    if (child is AstryxHeaderSlotView) screen.container.appBar.unhostSlot(child) else super.removeViewAt(parent, physical)
  }

  override fun removeView(parent: ReactViewGroup, view: View) {
    val screen = parent as? AstryxStackScreenView ?: return super.removeView(parent, view)
    val index = screen.reactChildren.indexOf(view)
    if (index >= 0) removeViewAt(parent, index)
  }

  override fun removeAllViews(parent: ReactViewGroup) {
    val screen = parent as? AstryxStackScreenView ?: return super.removeAllViews(parent)
    for (child in screen.reactChildren) if (child is AstryxHeaderSlotView) screen.container.appBar.unhostSlot(child)
    screen.reactChildren.clear()
    super.removeAllViews(parent)
  }

  private fun maps(value: ReadableArray?): List<Map<String, Any?>> =
      value?.toArrayList()?.mapNotNull { entry -> (entry as? Map<*, *>)?.entries?.associate { (k, v) -> k.toString() to v } }.orEmpty()

  private fun barItems(value: ReadableArray?): List<AstryxStackScreenSeamStackBarItem> = maps(value).mapNotNull { barItemRecordOf(it) }

  @ReactProp(name = "headerLeftItems")
  fun setHeaderLeftItems(view: ReactViewGroup, value: ReadableArray?) {
    view.screen()?.headerLeftItems = barItems(value)
  }

  @ReactProp(name = "headerRightItems")
  fun setHeaderRightItems(view: ReactViewGroup, value: ReadableArray?) {
    view.screen()?.headerRightItems = barItems(value)
  }

  @ReactProp(name = "headerTitleStyle")
  fun setHeaderTitleStyle(view: ReactViewGroup, value: ReadableMap?) {
    view.screen()?.headerTitleStyle = value?.toHashMap()?.let { titleStyleRecordOf(it) }
  }

  @ReactProp(name = "headerLargeTitleStyle")
  fun setHeaderLargeTitleStyle(view: ReactViewGroup, value: ReadableMap?) {
    view.screen()?.headerLargeTitleStyle = value?.toHashMap()?.let { titleStyleRecordOf(it) }
  }

  @ReactProp(name = "headerTitleMenu")
  fun setHeaderTitleMenu(view: ReactViewGroup, value: String?) {
    view.screen()?.headerTitleMenu = value
  }

  @ReactProp(name = "routeKey")
  fun setRouteKey(view: ReactViewGroup, value: String?) {
    view.screen()?.routeKey = value
  }

  @ReactProp(name = "active", defaultBoolean = true)
  fun setActive(view: ReactViewGroup, value: Boolean) {
    view.screen()?.active = value
  }

  @ReactProp(name = "title")
  fun setTitle(view: ReactViewGroup, value: String?) {
    view.screen()?.title = value
  }

  @ReactProp(name = "headerShown", defaultBoolean = true)
  fun setHeaderShown(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerShown = value
  }

  @ReactProp(name = "headerTransparent", defaultBoolean = false)
  fun setHeaderTransparent(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerTransparent = value
  }

  @ReactProp(name = "headerLargeTitleEnabled", defaultBoolean = false)
  fun setHeaderLargeTitleEnabled(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerLargeTitleEnabled = value
  }

  @ReactProp(name = "headerLargeTitleInRow", defaultBoolean = false)
  fun setHeaderLargeTitleInRow(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerLargeTitleInRow = value
  }

  @ReactProp(name = "headerSubtitle")
  fun setHeaderSubtitle(view: ReactViewGroup, value: String?) {
    view.screen()?.headerSubtitle = value
  }

  @ReactProp(name = "headerBackVisible", defaultBoolean = true)
  fun setHeaderBackVisible(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerBackVisible = value
  }

  @ReactProp(name = "headerShadowVisible", defaultBoolean = true)
  fun setHeaderShadowVisible(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerShadowVisible = value
  }

  @ReactProp(name = "headerTintColor", customType = "Color")
  fun setHeaderTintColor(view: ReactViewGroup, value: Int?) = applyColor(view, "headerTintColor", value)

  /** `headerStyle {backgroundColor, scrolledBackgroundColor, scrolledBorderColor (revision 18)}`: each colour (a number, or a PlatformColor map) resolved to ARGB here. */
  @ReactProp(name = "headerStyle")
  fun setHeaderStyle(view: ReactViewGroup, value: ReadableMap?) {
    fun colorAt(key: String): Int? =
        if (value == null || !value.hasKey(key) || value.getType(key) == ReadableType.Null) null
        else if (value.getType(key) == ReadableType.Number) value.getDouble(key).toLong().toInt()
        else ColorPropConverter.getColor(value.getDynamic(key).asMap(), view.context)
    applyColor(view, "headerStyle", colorAt("backgroundColor"))
    applyColor(view, "headerStyle.scrolledBackgroundColor", colorAt("scrolledBackgroundColor"))
    applyColor(view, "headerStyle.scrolledBorderColor", colorAt("scrolledBorderColor"))
  }

  @ReactProp(name = "gestureEnabled", defaultBoolean = true)
  fun setGestureEnabled(view: ReactViewGroup, value: Boolean) {
    view.screen()?.gestureEnabled = value
  }

  @ReactProp(name = "animation")
  fun setAnimation(view: ReactViewGroup, value: String?) {
    view.screen()?.animationProp = AstryxStackScreenSeamAnimation.fromWire(value)
  }

  @ReactProp(name = "backPreview")
  fun setBackPreview(view: ReactViewGroup, value: String?) {
    view.screen()?.backPreview = AstryxStackScreenSeamBackPreview.fromWire(value)
  }

  @ReactProp(name = "animationTypeForReplace")
  fun setAnimationTypeForReplace(view: ReactViewGroup, value: String?) {
    view.screen()?.animationTypeForReplace = AstryxStackScreenSeamAnimationTypeForReplace.fromWire(value)
  }

  @ReactProp(name = "appearance")
  fun setAppearance(view: ReactViewGroup, value: String?) {
    view.screen()?.appearance = AstryxStackScreenSeamAppearance.fromWire(value)
  }

  @ReactProp(name = "statusBarStyle")
  fun setStatusBarStyle(view: ReactViewGroup, value: String?) {
    view.screen()?.statusBarStyle = AstryxStackScreenSeamStatusBarStyle.fromWire(value)
  }

  @ReactProp(name = "statusBarHidden", defaultBoolean = false)
  fun setStatusBarHidden(view: ReactViewGroup, value: Boolean) {
    view.screen()?.statusBarHidden = value
  }

  @ReactProp(name = "scrollViewNativeID")
  fun setScrollViewNativeID(view: ReactViewGroup, value: String?) {
    view.screen()?.scrollViewNativeID = value
  }

  // Contract props with no Android equivalent (ScreenOptions.UNAVAILABLE): accepted and ignored, listed for the record.
  @ReactProp(name = "fullScreenGestureEnabled", defaultBoolean = false)
  fun setFullScreenGestureEnabled(view: ReactViewGroup, value: Boolean) {
    view.screen()?.fullScreenGestureEnabled = value
  }

  @ReactProp(name = "headerBackButtonMenuEnabled", defaultBoolean = true)
  fun setHeaderBackButtonMenuEnabled(view: ReactViewGroup, value: Boolean) {
    view.screen()?.headerBackButtonMenuEnabled = value
  }

  @ReactProp(name = "headerBackTitle")
  fun setHeaderBackTitle(view: ReactViewGroup, value: String?) {
    view.screen()?.headerBackTitle = value
  }

  @ReactProp(name = "headerBackButtonDisplayMode")
  fun setHeaderBackButtonDisplayMode(view: ReactViewGroup, value: String?) {
    view.screen()?.headerBackButtonDisplayMode = AstryxStackScreenSeamHeaderBackButtonDisplayMode.fromWire(value)
  }

  @ReactProp(name = "toolbarItems")
  fun setToolbarItems(view: ReactViewGroup, value: ReadableArray?) {
    view.screen()?.toolbarItems = barItems(value)
  }

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    view.screen()?.didUpdateProps()
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      (super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()).apply {
        put(AstryxStackScreenView.EVENT_SCREEN_INSETS, mapOf("registrationName" to "onScreenInsetsChange"))
        put(AstryxStackScreenView.EVENT_BAR_ITEM_PRESS, mapOf("registrationName" to "onBarItemPress"))
        put(AstryxStackScreenView.EVENT_MENU_SELECT, mapOf("registrationName" to "onMenuSelect"))
        put(AstryxStackScreenView.EVENT_BAR_EDGE, mapOf("registrationName" to "onBarEdge"))
      }

  companion object {
    const val NAME = "AstryxStackScreen"
  }
}

private fun dispatch(view: View, event: Event<*>) {
  val reactContext = view.context as? ReactContext ?: return
  val dispatcher = UIManagerHelper.getEventDispatcher(reactContext) ?: return
  dispatcher.dispatchEvent(event)
}

private fun surfaceOf(view: View): Int = (view.context as? ReactContext)?.let { UIManagerHelper.getSurfaceId(it) } ?: -1

/** The stack host's events as React Native events (the payloads the router reads). */
private class StackHostEvents(private val view: AstryxStackHostView) : AstryxStackHostEvents {
  private fun send(name: String, data: WritableMap) = dispatch(view, NamedEvent(surfaceOf(view), view.id, name, data))

  private fun route(navigatorKey: String, routeKey: String) =
      Arguments.createMap().apply {
        putString("navigatorKey", navigatorKey)
        putString("routeKey", routeKey)
      }

  override fun onWillShow(navigatorKey: String, routeKey: String, animated: Boolean) =
      send(AstryxStackHostView.EVENT_WILL_SHOW, route(navigatorKey, routeKey).apply { putBoolean("animated", animated) })

  override fun onDidShow(navigatorKey: String, routeKey: String, animated: Boolean) =
      send(AstryxStackHostView.EVENT_DID_SHOW, route(navigatorKey, routeKey).apply { putBoolean("animated", animated) })

  override fun onGestureCancel(navigatorKey: String, routeKey: String) = send(AstryxStackHostView.EVENT_GESTURE_CANCEL, route(navigatorKey, routeKey))

  override fun onPopStart(navigatorKey: String, routeKey: String, source: AstryxStackHostSeamStackPopStartEventSource) =
      send(AstryxStackHostView.EVENT_POP_START, route(navigatorKey, routeKey).apply { putString("source", source.wire) })

  override fun onNativePop(navigatorKey: String, keys: List<String>) =
      send(
          AstryxStackHostView.EVENT_NATIVE_POP,
          Arguments.createMap().apply {
            putString("navigatorKey", navigatorKey)
            putArray("keys", Arguments.createArray().apply { keys.forEach { pushString(it) } })
          })

  override fun onScreenDismissed(navigatorKey: String, routeKey: String) = send(AstryxStackHostView.EVENT_SCREEN_DISMISSED, route(navigatorKey, routeKey))

  override fun onBackPrevented(navigatorKey: String, routeKey: String, source: AstryxStackHostSeamStackBackPreventedEventSource) =
      send(AstryxStackHostView.EVENT_BACK_PREVENTED, route(navigatorKey, routeKey).apply { putString("source", source.wire) })
}

/** A stack screen's events as React Native events (Android sends no bar-edge or search events: no vertical bars, no native search). */
private class StackScreenEvents(private val view: AstryxStackScreenView) : AstryxStackScreenEvents {
  private fun send(name: String, data: WritableMap) = dispatch(view, NamedEvent(surfaceOf(view), view.id, name, data))

  override fun onBarItemPress(routeKey: String, idValue: String) =
      send(
          AstryxStackScreenView.EVENT_BAR_ITEM_PRESS,
          Arguments.createMap().apply {
            putString("routeKey", routeKey)
            putString("id", idValue)
          })

  override fun onMenuSelect(routeKey: String, barItemId: String, menuItemId: String) =
      send(
          AstryxStackScreenView.EVENT_MENU_SELECT,
          Arguments.createMap().apply {
            putString("routeKey", routeKey)
            putString("barItemId", barItemId)
            putString("menuItemId", menuItemId)
          })

  override fun onScreenInsetsChange(
      routeKey: String,
      width: Double,
      height: Double,
      insets: AstryxStackScreenSeamInsetsEventInsets,
      topBarBottom: Double,
      verticalBarEdge: String,
  ) = dispatch(view, ScreenInsetsEvent(surfaceOf(view), view.id, routeKey, width, height, insets, topBarBottom, verticalBarEdge))

  override fun onBarEdge(routeKey: String, barBottom: Double) =
      send(
          AstryxStackScreenView.EVENT_BAR_EDGE,
          Arguments.createMap().apply {
            putString("routeKey", routeKey)
            putDouble("barBottom", barBottom)
          })

  override fun onSearchChange(routeKey: String, text: String) = Unit

  override fun onSearchFocus(routeKey: String) = Unit

  override fun onSearchBlur(routeKey: String) = Unit

  override fun onSearchCancel(routeKey: String) = Unit

  override fun onSearchButtonPress(routeKey: String, text: String) = Unit

  override fun onScopeChange(routeKey: String, index: Int) = Unit
}

private class NamedEvent(surfaceId: Int, viewTag: Int, private val name: String, private val data: WritableMap) : Event<NamedEvent>(surfaceId, viewTag) {
  override fun getEventName(): String = name

  override fun canCoalesce(): Boolean = false

  override fun getEventData(): WritableMap = data
}

/** `topScreenInsetsChange` (coalescing like any event of its name: the latest insets win). */
private class ScreenInsetsEvent(
    surfaceId: Int,
    viewTag: Int,
    private val routeKey: String,
    private val width: Double,
    private val height: Double,
    private val insets: AstryxStackScreenSeamInsetsEventInsets,
    private val topBarBottom: Double,
    private val verticalBarEdge: String,
) : Event<ScreenInsetsEvent>(surfaceId, viewTag) {
  override fun getEventName(): String = AstryxStackScreenView.EVENT_SCREEN_INSETS

  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("routeKey", routeKey)
        putDouble("width", width)
        putDouble("height", height)
        putMap(
            "insets",
            Arguments.createMap().apply {
              putDouble("top", insets.top)
              putDouble("right", insets.right)
              putDouble("bottom", insets.bottom)
              putDouble("left", insets.left)
            })
        putDouble("topBarBottom", topBarBottom)
        putString("verticalBarEdge", verticalBarEdge)
      }
}
