// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Android tabs host's view managers (the views are AstryxTabsHostView.kt and
// AstryxTabScreenView.kt): AstryxTabsHost, AstryxTabScreen, AstryxTabAccessory — the names, props and events of the
// codegen specs (src/specs/navigation). Each view adopts its generated native seam (<Name>Host); the managers write each
// changed prop through it, call didUpdateProps after the transaction, and give the view an event sink that sends React
// Native's events (colours keep the views' Android colour setters, so resource colours resolve as before). Not registered yet (work in progress: AstryxPlatformNavigationPackage.kt says why
// and how). Props arrive through
// @ReactProp (Fabric's interop path), so an older binary ignores a prop a newer JavaScript sends. Never recycled: a
// reused view would keep another navigator's tabs, state wrapper or selection.
package org.astryx.platform.navigation.tabs

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import org.astryx.platform.navigation.ReactNavigationEngine
import org.astryx.platform.seam.AstryxTabAccessoryEvents
import org.astryx.platform.seam.AstryxTabAccessorySeamPlacementEventPlacement
import org.astryx.platform.seam.AstryxTabScreenEvents
import org.astryx.platform.seam.AstryxTabScreenSeamInsetsEventInsets
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarIcon
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarRepeatedPressBehavior
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarRole
import org.astryx.platform.seam.AstryxTabsHostEvents
import org.astryx.platform.seam.AstryxTabsHostSeamColorScheme
import org.astryx.platform.seam.AstryxTabsHostSeamTabBarControllerMode
import org.astryx.platform.seam.AstryxTabsHostSeamTabBarMinimizeBehavior
import android.view.View
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

internal object AstryxTabsViewManagers {
  fun specs(): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxTabsHostManager() },
          ModuleSpec.viewManagerSpec { AstryxTabScreenManager() },
          ModuleSpec.viewManagerSpec { AstryxTabAccessoryManager() },
      )
}

internal class AstryxTabsHostManager : ViewGroupManager<AstryxTabsHostView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxTabsHostView =
      AstryxTabsHostView(reactContext, ReactNavigationEngine(reactContext)).also { it.eventSink = TabsHostEvents(it, reactContext) }

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: AstryxTabsHostView): AstryxTabsHostView? = null

  // React's children are the tab screens and the accessory; the host places them in its own containers.
  override fun addView(parent: AstryxTabsHostView, child: View, index: Int) = parent.addReactChild(child, index)

  override fun getChildCount(parent: AstryxTabsHostView): Int = parent.reactChildren.size

  override fun getChildAt(parent: AstryxTabsHostView, index: Int): View? = parent.reactChildren.getOrNull(index)

  override fun removeViewAt(parent: AstryxTabsHostView, index: Int) = parent.removeReactChildAt(index)

  override fun removeAllViews(parent: AstryxTabsHostView) {
    while (parent.reactChildren.isNotEmpty()) parent.removeReactChildAt(parent.reactChildren.size - 1)
  }

  /** React lays the screens and the accessory out (their shadow nodes' sizes follow the host's areas). */
  override fun needsCustomLayoutForChildren(): Boolean = false

  @ReactProp(name = "navigatorKey")
  fun setNavigatorKey(view: AstryxTabsHostView, value: String?) {
    view.navigatorKey = value
  }

  @ReactProp(name = "selectedRouteKey")
  fun setSelectedRouteKey(view: AstryxTabsHostView, value: String?) {
    view.selectedRouteKey = value
  }

  @ReactProp(name = "selectionNonce", defaultInt = 0)
  fun setSelectionNonce(view: AstryxTabsHostView, value: Int) {
    view.selectionNonce = value
  }

  @ReactProp(name = "tabBarMinimizeBehavior")
  fun setTabBarMinimizeBehavior(view: AstryxTabsHostView, value: String?) {
    view.tabBarMinimizeBehavior = AstryxTabsHostSeamTabBarMinimizeBehavior.fromWire(value)
  }

  @ReactProp(name = "tabBarControllerMode")
  fun setTabBarControllerMode(view: AstryxTabsHostView, value: String?) {
    view.tabBarControllerMode = AstryxTabsHostSeamTabBarControllerMode.fromWire(value)
  }

  @ReactProp(name = "colorScheme")
  fun setColorScheme(view: AstryxTabsHostView, value: String?) {
    view.colorScheme = AstryxTabsHostSeamColorScheme.fromWire(value)
  }

  @ReactProp(name = "tabBarHidden", defaultBoolean = false)
  fun setTabBarHidden(view: AstryxTabsHostView, value: Boolean) {
    view.tabBarHidden = value
  }

  @ReactProp(name = "tabBarActiveTintColor", customType = "Color")
  fun setTabBarActiveTintColor(view: AstryxTabsHostView, value: Int?) {
    view.activeTint = value
  }

  @ReactProp(name = "tabBarInactiveTintColor", customType = "Color")
  fun setTabBarInactiveTintColor(view: AstryxTabsHostView, value: Int?) {
    view.inactiveTint = value
  }

  // Revision 5 (Android): the bar's surface and the selected indicator's colour (null: Material's).
  @ReactProp(name = "tabBarBackgroundColor", customType = "Color")
  fun setTabBarBackgroundColor(view: AstryxTabsHostView, value: Int?) {
    view.barBackground = value
  }

  @ReactProp(name = "tabBarActiveIndicatorColor", customType = "Color")
  fun setTabBarActiveIndicatorColor(view: AstryxTabsHostView, value: Int?) {
    view.indicatorColor = value
  }

  override fun onAfterUpdateTransaction(view: AstryxTabsHostView) {
    super.onAfterUpdateTransaction(view)
    // The key and the nonce arrive as separate props: a requested selection is applied once per transaction.
    view.didUpdateProps()
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      mutableMapOf(
          "topTabSelect" to mapOf("registrationName" to "onTabSelect"),
          "topTabLongPress" to mapOf("registrationName" to "onTabLongPress"),
      )

  companion object {
    const val NAME = "AstryxTabsHost"
  }
}

internal class AstryxTabScreenManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxTabScreenView(context).also { it.eventSink = TabScreenEvents(it, context) }

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  private fun ReactViewGroup.screen(): AstryxTabScreenView? = this as? AstryxTabScreenView

  @ReactProp(name = "routeKey")
  fun setRouteKey(view: ReactViewGroup, value: String?) {
    view.screen()?.routeKey = value
  }

  @ReactProp(name = "scrollViewNativeID")
  fun setScrollViewNativeID(view: ReactViewGroup, value: String?) {
    view.screen()?.scrollViewNativeID = value
  }

  @ReactProp(name = "title")
  fun setTitle(view: ReactViewGroup, value: String?) {
    view.screen()?.title = value
  }

  @ReactProp(name = "tabBarLabel")
  fun setTabBarLabel(view: ReactViewGroup, value: String?) {
    view.screen()?.tabBarLabel = value
  }

  @ReactProp(name = "tabBarIcon")
  fun setTabBarIcon(view: ReactViewGroup, value: ReadableMap?) {
    view.screen()?.tabBarIcon = value?.let { iconRecord(it) }
  }

  @ReactProp(name = "tabBarBadge")
  fun setTabBarBadge(view: ReactViewGroup, value: String?) {
    view.screen()?.tabBarBadge = value
  }

  // Revision 7: the badge's colours (processed colours; null clears back to Material's).
  @ReactProp(name = "tabBarBadgeColor", customType = "Color")
  fun setTabBarBadgeColor(view: ReactViewGroup, value: Int?) {
    view.screen()?.badgeColor = value
  }

  @ReactProp(name = "tabBarBadgeTextColor", customType = "Color")
  fun setTabBarBadgeTextColor(view: ReactViewGroup, value: Int?) {
    view.screen()?.badgeTextColor = value
  }

  @ReactProp(name = "tabBarAccessibilityLabel")
  fun setTabBarAccessibilityLabel(view: ReactViewGroup, value: String?) {
    view.screen()?.tabBarAccessibilityLabel = value
  }

  @ReactProp(name = "tabBarButtonTestID")
  fun setTabBarButtonTestID(view: ReactViewGroup, value: String?) {
    view.screen()?.tabBarButtonTestID = value
  }

  @ReactProp(name = "tabBarRole")
  fun setTabBarRole(view: ReactViewGroup, value: String?) {
    view.screen()?.tabBarRole = AstryxTabScreenSeamTabBarRole.fromWire(value)
  }

  @ReactProp(name = "tabBarSelectionEnabled", defaultBoolean = true)
  fun setTabBarSelectionEnabled(view: ReactViewGroup, value: Boolean) {
    view.screen()?.tabBarSelectionEnabled = value
  }

  @ReactProp(name = "tabBarRepeatedPressBehavior")
  fun setTabBarRepeatedPressBehavior(view: ReactViewGroup, value: String?) {
    view.screen()?.tabBarRepeatedPressBehavior = AstryxTabScreenSeamTabBarRepeatedPressBehavior.fromWire(value)
  }

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    view.screen()?.didUpdateProps()
  }

  override fun updateState(view: ReactViewGroup, props: ReactStylesDiffMap?, stateWrapper: StateWrapper?): Any? {
    view.screen()?.setStateWrapper(stateWrapper)
    return null
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    base["topScreenInsetsChange"] = mapOf("registrationName" to "onScreenInsetsChange")
    return base
  }

  companion object {
    const val NAME = "AstryxTabScreen"
  }
}

internal class AstryxTabAccessoryManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxTabAccessoryView(context).also { it.eventSink = TabAccessoryEvents(it, context) }

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  override fun updateState(view: ReactViewGroup, props: ReactStylesDiffMap?, stateWrapper: StateWrapper?): Any? {
    (view as? AstryxTabAccessoryView)?.setStateWrapper(stateWrapper)
    return null
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    base["topTabAccessoryPlacementChange"] = mapOf("registrationName" to "onTabAccessoryPlacementChange")
    return base
  }

  companion object {
    const val NAME = "AstryxTabAccessory"
  }
}

/** A tab's icon object as its record (strings as sent; NavigationIcon.of drops empty ones). */
private fun iconRecord(map: ReadableMap): AstryxTabScreenSeamTabBarIcon {
  fun text(key: String) = if (map.hasKey(key) && !map.isNull(key)) map.getString(key) else null
  return AstryxTabScreenSeamTabBarIcon(sf = text("sf"), glyph = text("glyph"), image = text("image"), scene = text("scene"))
}

private fun dispatch(view: View, reactContext: ThemedReactContext, event: Event<*>) {
  UIManagerHelper.getEventDispatcherForReactTag(reactContext, view.id)?.dispatchEvent(event)
}

/** The tabs host's events as React Native events (`topTabSelect`, `topTabLongPress`). */
private class TabsHostEvents(private val view: AstryxTabsHostView, private val reactContext: ThemedReactContext) : AstryxTabsHostEvents {
  override fun onTabSelect(navigatorKey: String, routeKey: String, reselected: Boolean) =
      dispatch(view, reactContext, TabSelectEvent(reactContext.surfaceId, view.id, navigatorKey, routeKey, reselected))

  override fun onTabLongPress(navigatorKey: String, routeKey: String) =
      dispatch(view, reactContext, TabLongPressEvent(reactContext.surfaceId, view.id, navigatorKey, routeKey))
}

/** A tab screen's events as React Native events (`topScreenInsetsChange`). */
private class TabScreenEvents(private val view: AstryxTabScreenView, private val reactContext: ThemedReactContext) : AstryxTabScreenEvents {
  override fun onScreenInsetsChange(routeKey: String, width: Double, height: Double, insets: AstryxTabScreenSeamInsetsEventInsets, verticalBarEdge: String) =
      dispatch(view, reactContext, ScreenInsetsEvent(reactContext.surfaceId, view.id, routeKey, width, height, insets, verticalBarEdge))
}

/** The accessory's events as React Native events (`topTabAccessoryPlacementChange`). */
private class TabAccessoryEvents(private val view: AstryxTabAccessoryView, private val reactContext: ThemedReactContext) : AstryxTabAccessoryEvents {
  override fun onTabAccessoryPlacementChange(placement: AstryxTabAccessorySeamPlacementEventPlacement) =
      dispatch(view, reactContext, PlacementEvent(reactContext.surfaceId, view.id, placement.wire))
}

private class TabSelectEvent(surfaceId: Int, viewId: Int, private val navigatorKey: String, private val routeKey: String, private val reselected: Boolean) :
    Event<TabSelectEvent>(surfaceId, viewId) {
  override fun getEventName(): String = "topTabSelect"

  override fun canCoalesce(): Boolean = false

  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("navigatorKey", navigatorKey)
        putString("routeKey", routeKey)
        putBoolean("reselected", reselected)
      }
}

private class TabLongPressEvent(surfaceId: Int, viewId: Int, private val navigatorKey: String, private val routeKey: String) :
    Event<TabLongPressEvent>(surfaceId, viewId) {
  override fun getEventName(): String = "topTabLongPress"

  override fun canCoalesce(): Boolean = false

  override fun getEventData(): WritableMap =
      Arguments.createMap().apply {
        putString("navigatorKey", navigatorKey)
        putString("routeKey", routeKey)
      }
}

private class ScreenInsetsEvent(
    surfaceId: Int,
    viewId: Int,
    private val routeKey: String,
    private val width: Double,
    private val height: Double,
    private val insets: AstryxTabScreenSeamInsetsEventInsets,
    private val verticalBarEdge: String,
) : Event<ScreenInsetsEvent>(surfaceId, viewId) {
  override fun getEventName(): String = "topScreenInsetsChange"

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
        putString("verticalBarEdge", verticalBarEdge)
      }
}

private class PlacementEvent(surfaceId: Int, viewId: Int, private val placement: String) : Event<PlacementEvent>(surfaceId, viewId) {
  override fun getEventName(): String = "topTabAccessoryPlacementChange"

  override fun getEventData(): WritableMap = Arguments.createMap().apply { putString("placement", placement) }
}
