// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. One Android stack screen (the navigation host contract): the React view of an
// `AstryxStackScreen`, its native container (the view its fragment shows: the React subtree plus the screen's Material 3
// app bar on top) and its fragment.
//
// - Size and insets: the screen's shared C++ shadow node (common/cpp/AstryxNavigation) is root-kind with
//   `{width, height, insets}` as state, so the React subtree lays out at the container's size; the container reports
//   its size and safe area (dp) through the StateWrapper at every layout and insets change (Android: next commit; the
//   first frame uses the host's estimate) and as `onScreenInsetsChange`. The safe area is the window insets that reach
//   the host (system bars and display cutout; a tabs host folds its bar into them) clipped to the host's frame, plus the
//   app bar when it shows: content extends under the bar, as on iOS (`edgesForExtendedLayout = all`).
// - Window origin: the state also carries the screen view's window origin (`contentOffset`; below a shown opaque small
//   bar the container lays the screen out the bar's height down, which Yoga does not know). The node is a measuring root,
//   so Fabric adds it to measureInWindow inside the screen, which then reads window coordinates as on iOS.
// - The container lays the React view out at its own size (React Native skips layout for children of a custom-layout
//   parent such as the host; the shadow node's state carries the same size, so Yoga lays its children out to match).
// - Header slots among React's children go to the app bar (the view manager routes them); the rest is the content.
// - The container is the transition group the fragment transitions move, and carries the screen title as its
//   accessibility pane title (TalkBack announces the screen change).
//
// Emulator evidence only; not a device, accessibility or support claim.
package org.astryx.platform.navigation.stack

import org.astryx.platform.focus.ContextMenuKey
import org.astryx.platform.seam.AstryxSeamColor
import org.astryx.platform.seam.AstryxStackScreenEvents
import org.astryx.platform.seam.AstryxStackScreenHost
import org.astryx.platform.seam.AstryxStackScreenSeamAnimation
import org.astryx.platform.seam.AstryxStackScreenSeamAnimationTypeForReplace
import org.astryx.platform.seam.AstryxStackScreenSeamAppearance
import org.astryx.platform.seam.AstryxStackScreenSeamBackPreview
import org.astryx.platform.seam.AstryxStackScreenSeamHeaderBackButtonDisplayMode
import org.astryx.platform.seam.AstryxStackScreenSeamHeaderSearchBarOptions
import org.astryx.platform.seam.AstryxStackScreenSeamHeaderStyle
import org.astryx.platform.seam.AstryxStackScreenSeamInsetsEventInsets
import org.astryx.platform.seam.AstryxStackScreenSeamScrollEdgeEffects
import org.astryx.platform.seam.AstryxStackScreenSeamStackBarItem
import org.astryx.platform.seam.AstryxStackScreenSeamStackTitleStyle
import org.astryx.platform.seam.AstryxStackScreenSeamStatusBarAnimation
import org.astryx.platform.seam.AstryxStackScreenSeamStatusBarStyle
import org.astryx.platform.seam.AstryxStackScreenSeamVerticalBarBehavior
import org.astryx.platform.seam.AstryxStackScreenSeamVerticalBarCompression
import android.content.Context
import android.os.Bundle
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import androidx.core.view.ViewCompat
import androidx.fragment.app.Fragment
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.view.ReactViewGroup
import org.astryx.platform.focus.ForwardFocusOrder
import org.astryx.platform.navigation.StateFeedbackGate
import org.astryx.platform.safeArea.SafeAreaEdges
import org.astryx.platform.safeArea.SafeAreaFrame
import org.astryx.platform.safeArea.SafeAreaMath
import org.astryx.platform.safeArea.SafeAreaWindow
import org.astryx.platform.scroll.AstryxScrollTarget
import org.astryx.platform.scroll.AstryxScrollTargets

public class AstryxStackScreenView(context: Context) : ReactViewGroup(context), AstryxStackScreenHost {
  /** The host it is mounted in (React's parent), or null between unmount and delete. */
  internal var host: AstryxStackHostView? = null
  internal var options = ScreenOptions()
    private set

  /** The back stack name of this screen's fragment entries (unique per screen view). */
  /**
   * The screen's fragment tag in the stack. A screen React mounted anew for a route the stack already shows takes over the
   * old one's tag with its fragment (AstryxStackHostView.adoptRemountedScreens).
   */
  internal var stackTag: String = "astryx-screen-${nextId++}"
    private set

  internal fun adoptStackTag(tag: String) {
    stackTag = tag
  }
  internal var fragment: AstryxStackScreenFragment? = null
  /** The FragmentManager popped it (system back, predictive back, the back arrow) and the router was told. */
  internal var nativelyPopped = false
  internal var dismissReported = false

  private var stateWrapper: StateWrapper? = null
  private var lastState: ScreenMetrics? = null
  private var lastEvent: ScreenMetrics? = null
  private var seed: ScreenMetrics? = null

  /** The view its fragment shows (created on first use, kept for the screen's life: fragments come and go). */
  internal val container: AstryxScreenContainer by lazy {
    containerCreated = true
    AstryxScreenContainer(context, this, effectiveScheme())
  }

  /** The scheme this screen's bar and background take: its own `appearance`, else the host's `colorScheme`. */
  internal fun effectiveScheme(hostScheme: String = host?.schemeName ?: "unspecified"): String = ScreenAppearance.schemeFor(options.appearance, hostScheme)

  /**
   * React's children in React's order: header slots (AstryxHeaderSlot) live in the app bar, everything else is this
   * view's own child (the screen's content). The view manager maps React's indices through this list.
   */
  internal val reactChildren = ArrayList<View>()
  internal var titleStyle: TitleStyle? = null
  internal var largeTitleStyle: TitleStyle? = null

  /** The screen's scroll target: the app bar's large title collapses and lifts with it. */
  private val scrollTarget =
      AstryxScrollTarget(this, { sample ->
        container.appBar.scrolled(sample.offsetY)
        scheduleSnap()
      }) { view -> container.appBar.scrolled(view?.scrollY ?: 0) }

  // ---- Large title snapping: never at rest part-way collapsed ----------------------------------------------------
  private var fingerDown = false
  /** The offset when the settle was scheduled: a different one at run time means the content still moves (a fling's tail). */
  private var snapScheduledAt = Int.MIN_VALUE
  private val snapLargeTitle = Runnable {
    if (fingerDown) return@Runnable
    val view = scrollTarget.view ?: return@Runnable
    val now = AstryxScrollTargets.offsetOf(view)
    if (now != snapScheduledAt) {
      // Still moving (a slow fling tail sends samples far apart): wait for it to stop instead of cutting it short.
      snapScheduledAt = now
      postDelayed(snapLargeTitleRef, SNAP_DELAY_MS)
      return@Runnable
    }
    val target = CollapsePlan.snapTarget(AstryxScrollTargets.offsetOf(view), container.appBar.collapseRange, AstryxScrollTargets.maxScrollOf(view))
    if (target != null) AstryxScrollTargets.scrollToY(view, target)
  }

  /** The content stopped (no scroll for SNAP_DELAY_MS, the finger up): snap a part-way collapsed large title. */
  private fun scheduleSnap() {
    if (container.appBar.collapseRange <= 0) return
    removeCallbacks(snapLargeTitle)
    snapScheduledAt = scrollTarget.view?.let { AstryxScrollTargets.offsetOf(it) } ?: Int.MIN_VALUE
    postDelayed(snapLargeTitle, SNAP_DELAY_MS)
  }

  private val snapLargeTitleRef: Runnable
    get() = snapLargeTitle

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        fingerDown = true
        removeCallbacks(snapLargeTitle)
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        fingerDown = false
        scheduleSnap()
      }
    }
    return super.dispatchTouchEvent(event)
  }

  /** The context-menu keys (the Menu key, Shift+F10) open the focused control's context menu (ContextMenuKey). */
  override fun dispatchKeyEvent(event: KeyEvent): Boolean = super.dispatchKeyEvent(event) || ContextMenuKey.handle(this, event)

  /** The physical index among content children for a child inserted at React index [reactIndex]. */
  internal fun contentIndexFor(reactIndex: Int): Int = reactChildren.take(reactIndex.coerceAtMost(reactChildren.size)).count { it !is AstryxHeaderSlotView }

  /** The window root ForwardFocusOrder was installed on, so a detach removes this screen's claim on it. */
  private var focusOrderRoot: View? = null

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // Tab and Shift+Tab that no view of the window handled: inside a stack screen's scroll view, in that scroll view's
    // reading order (ForwardFocusOrder), also when the press comes from outside the screen (a tab bar, an app bar).
    focusOrderRoot = rootView.also { root -> ForwardFocusOrder.install(root, this) { scroller -> generateSequence(scroller.parent) { it.parent }.any { it is AstryxStackScreenView } } }
    scrollTarget.nativeId = options.scrollViewNativeID.ifEmpty { null }
    scrollTarget.attach()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    focusOrderRoot?.let { ForwardFocusOrder.uninstall(it, this) }
    focusOrderRoot = null
    removeCallbacks(snapLargeTitle)
    scrollTarget.detach()
  }

  /** The host's colorScheme changed: the app bar is recoloured in it (if the container exists; a new one reads the host's). */
  internal fun colorSchemeChanged(scheme: String) {
    if (containerCreated) container.setColorScheme(effectiveScheme(scheme))
  }

  /** The system's light/dark mode changed under an `unspecified` scheme: the app bar is recoloured in it (if it exists). */
  internal fun systemNightChanged() {
    if (containerCreated) container.followSystemNight()
  }

  private var containerCreated = false

  internal fun setBarItems(side: String, items: List<BarItemData>) {
    val bar = container.appBar
    if (side == "left") bar.setItems(items, bar.rightItems) else bar.setItems(bar.leftItems, items)
  }

  internal fun emitBarItemPress(itemId: String) {
    eventSink?.onBarItemPress(route, itemId)
  }

  internal fun emitMenuSelect(barItemId: String, menuItemId: String) {
    eventSink?.onMenuSelect(route, barItemId, menuItemId)
  }

  internal val isActive: Boolean
    get() = options.active

  /** `routeKey` ('' when unset). */
  internal val route: String
    get() = options.routeKey

  // ---- Props (AstryxStackScreenHost) ------------------------------------------------------------------------------------
  // The manager writes each changed prop here. Options the screen applies (ScreenOptions) go through applyProp in the
  // order they arrive; the app bar's items, title styles and title menu apply directly. Props with no Android equivalent
  // (ScreenOptions.UNAVAILABLE) are kept and have no effect.
  override var eventSink: AstryxStackScreenEvents? = null
  override var routeKey: String?
    get() = options.routeKey
    set(value) = applyProp("routeKey", value)
  override var active: Boolean
    get() = options.active
    set(value) = applyProp("active", value)
  override var title: String? = null
    set(value) {
      field = value
      applyProp("title", value)
    }
  override var headerShown: Boolean = true
    set(value) {
      field = value
      applyProp("headerShown", value)
    }
  override var headerTransparent: Boolean = false
    set(value) {
      field = value
      applyProp("headerTransparent", value)
    }
  override var headerLargeTitleEnabled: Boolean = false
    set(value) {
      field = value
      applyProp("headerLargeTitleEnabled", value)
    }
  override var headerLargeTitleInRow: Boolean = false
    set(value) {
      field = value
      applyProp("headerLargeTitleInRow", value)
    }
  override var headerSubtitle: String? = null
    set(value) {
      field = value
      applyProp("headerSubtitle", value)
    }
  override var headerLargeSubtitle: String? = null
  override var headerBackTitle: String? = null
    set(value) {
      field = value
      applyProp("headerBackTitle", value)
    }
  override var hasHeaderBackTitle: Boolean = false
  override var headerBackVisible: Boolean = true
    set(value) {
      field = value
      applyProp("headerBackVisible", value)
    }
  override var headerBackButtonDisplayMode: AstryxStackScreenSeamHeaderBackButtonDisplayMode = AstryxStackScreenSeamHeaderBackButtonDisplayMode.DEFAULT
    set(value) {
      field = value
      applyProp("headerBackButtonDisplayMode", value.wire)
    }
  override var headerBackButtonMenuEnabled: Boolean = true
    set(value) {
      field = value
      applyProp("headerBackButtonMenuEnabled", value)
    }
  /** Colour as 0xRRGGBBAA (the view manager sets the resolved Android colour through applyProp itself). */
  override var headerTintColor: Int?
    get() = options.headerTintColor?.let { AstryxSeamColor.fromArgb(it) }
    set(value) = applyProp("headerTintColor", value?.let { AstryxSeamColor.toArgb(it) })
  override var headerTitleStyle: AstryxStackScreenSeamStackTitleStyle? = null
    set(value) {
      field = value
      titleStyle = value?.let { titleStyleOf(it) }
      container.appBar.setTitleStyles(titleStyle, largeTitleStyle)
    }
  override var headerLargeTitleStyle: AstryxStackScreenSeamStackTitleStyle? = null
    set(value) {
      field = value
      largeTitleStyle = value?.let { titleStyleOf(it) }
      container.appBar.setTitleStyles(titleStyle, largeTitleStyle)
    }
  override var headerShadowVisible: Boolean = true
    set(value) {
      field = value
      applyProp("headerShadowVisible", value)
    }
  /** Colours as 0xRRGGBBAA (the view manager resolves and sets the Android colours through applyProp itself). */
  override var headerStyle: AstryxStackScreenSeamHeaderStyle? = null
    set(value) {
      field = value
      applyProp("headerStyle", value?.backgroundColor?.let { AstryxSeamColor.toArgb(it) })
      applyProp("headerStyle.scrolledBackgroundColor", value?.scrolledBackgroundColor?.let { AstryxSeamColor.toArgb(it) })
      applyProp("headerStyle.scrolledBorderColor", value?.scrolledBorderColor?.let { AstryxSeamColor.toArgb(it) })
    }
  override var headerLeftItems: List<AstryxStackScreenSeamStackBarItem> = emptyList()
    set(value) {
      field = value
      setBarItems("left", value.map { barItemDataOf(it) })
    }
  override var headerRightItems: List<AstryxStackScreenSeamStackBarItem> = emptyList()
    set(value) {
      field = value
      setBarItems("right", value.map { barItemDataOf(it) })
    }
  override var headerTitleMenu: String? = null
    set(value) {
      field = value
      container.appBar.setTitleMenu(value ?: "")
    }
  override var toolbarItems: List<AstryxStackScreenSeamStackBarItem> = emptyList()
    set(value) {
      field = value
      applyProp("toolbarItems", value)
    }
  override var toolbarShown: Boolean = false
  override var toolbarHidesOnScroll: Boolean = false
  override var hidesTabBarWhenPushed: Boolean = false
  override var scrollEdgeEffects: AstryxStackScreenSeamScrollEdgeEffects? = null
  override var gestureEnabled: Boolean = true
    set(value) {
      field = value
      applyProp("gestureEnabled", value)
    }
  override var fullScreenGestureEnabled: Boolean = false
    set(value) {
      field = value
      applyProp("fullScreenGestureEnabled", value)
    }
  override var animationProp: AstryxStackScreenSeamAnimation = AstryxStackScreenSeamAnimation.DEFAULT
    set(value) {
      field = value
      applyProp("animation", value.wire)
    }
  override var animationTypeForReplace: AstryxStackScreenSeamAnimationTypeForReplace = AstryxStackScreenSeamAnimationTypeForReplace.PUSH
    set(value) {
      field = value
      applyProp("animationTypeForReplace", value.wire)
    }
  override var backPreview: AstryxStackScreenSeamBackPreview = AstryxStackScreenSeamBackPreview.DEFAULT
    set(value) {
      field = value
      applyProp("backPreview", value.wire)
    }
  override var appearance: AstryxStackScreenSeamAppearance = AstryxStackScreenSeamAppearance.UNSPECIFIED
    set(value) {
      field = value
      applyProp("appearance", value.wire)
    }
  override var statusBarStyle: AstryxStackScreenSeamStatusBarStyle = AstryxStackScreenSeamStatusBarStyle.AUTO
    set(value) {
      field = value
      applyProp("statusBarStyle", value.wire)
    }
  override var statusBarHidden: Boolean = false
    set(value) {
      field = value
      applyProp("statusBarHidden", value)
    }
  override var statusBarAnimation: AstryxStackScreenSeamStatusBarAnimation = AstryxStackScreenSeamStatusBarAnimation.FADE
  override var autoHideHomeIndicator: Boolean = false
  override var verticalBarBehavior: AstryxStackScreenSeamVerticalBarBehavior = AstryxStackScreenSeamVerticalBarBehavior.AUTOMATIC
  override var verticalBarCompression: AstryxStackScreenSeamVerticalBarCompression = AstryxStackScreenSeamVerticalBarCompression.AUTOMATIC
  /** Applied by the shared C++ shadow node (the screen's layout), not by the view. */
  override var safeAreaEdges: List<String> = emptyList()
  /** Applied by the shared C++ shadow node (the screen's first layout), not by the view. */
  override var estimatedWidth: Double = 0.0
  override var estimatedHeight: Double = 0.0
  override var scrollViewNativeID: String? = null
    set(value) {
      field = value
      applyProp("scrollViewNativeID", value)
    }
  // Header search is drawn by the library on Android (no native search bar in the app bar).
  override var searchActive: Boolean = false
  override var searchRowInset: Double = 0.0
  override var headerSearchBarOptions: AstryxStackScreenSeamHeaderSearchBarOptions? = null

  internal fun applyProp(prop: String, value: Any?) {
    val previous = options
    options = options.with(prop, value)
    if (previous == options) return
    if (previous.scrollViewNativeID != options.scrollViewNativeID) scrollTarget.nativeId = options.scrollViewNativeID.ifEmpty { null }
    if (previous.active != options.active) host?.markDirty()
    container.optionsChanged(previous, options)
    // The screen's own appearance: its bar recolours in place in it, its background follows.
    if (previous.appearance != options.appearance) container.setColorScheme(effectiveScheme())
    host?.screenOptionsChanged(this, previous)
  }

  // Every UPDATE_STATE mount brings a new wrapper (the echo of our own update included): send only on the first one
  // or on a real change (StateFeedbackGate), never on each wrapper.
  private val statePush = StateFeedbackGate<ScreenMetrics> { sent, next -> next.differsFrom(sent) }

  internal fun setStateWrapper(wrapper: StateWrapper?) {
    stateWrapper = wrapper
    if (statePush.wrapperArrived(wrapper != null)) (lastState ?: seed)?.let { pushState(it) }
  }

  /** Until its container lays out, a new screen lays out at the host's size (dp). */
  internal fun seedWithHostSize(widthDp: Float, heightDp: Float) {
    if (lastState != null || widthDp <= 0f || heightDp <= 0f) return
    val metrics = ScreenMetrics(widthDp, heightDp, SafeAreaEdges(0f, 0f, 0f, 0f))
    seed = metrics
    pushState(metrics)
  }

  /** The container measured itself: size, safe area, the bar's bottom and the screen view's window origin, in px. */
  internal fun containerDidLayout(widthPx: Int, heightPx: Int, insetsPx: SafeAreaEdges, topBarBottomPx: Int = 0, originPx: Pair<Int, Int> = 0 to 0) {
    if (widthPx <= 0 || heightPx <= 0) return
    val metrics = ScreenMetrics.fromPx(widthPx, heightPx, insetsPx, topBarBottomPx, originPx) { PixelUtil.toDIPFromPixel(it) }
    pushState(metrics)
    if (lastEvent == null || metrics.eventDiffersFrom(lastEvent)) {
      lastEvent = metrics
      emitInsets(metrics)
    }
  }

  private fun pushState(metrics: ScreenMetrics) {
    val wrapper = stateWrapper ?: run { lastState = metrics; return }
    if (!statePush.offer(metrics)) return
    lastState = metrics
    wrapper.updateState(writable(metrics.stateFields()))
  }

  /** A state payload ([ScreenMetrics.stateFields]: numbers and nested maps) as the WritableMap the StateWrapper takes. */
  private fun writable(fields: Map<String, Any>): WritableMap =
      Arguments.createMap().apply {
        for ((key, value) in fields) {
          when (value) {
            is Number -> putDouble(key, value.toDouble())
            is Map<*, *> -> {
              @Suppress("UNCHECKED_CAST")
              putMap(key, writable(value as Map<String, Any>))
            }
          }
        }
      }

  // ---- The bar's live edge (onBarEdge) ---------------------------------------------------------------------------------
  // The router anchors chrome at the bar's bottom (the header search row, sticky headers: chrome/barEdge) to this value on
  // the native driver. Sent on every change of the edge: at layout, and on each frame of the large title's collapse
  // (AstryxScreenAppBar.scrolled, on the UI thread). Dp in the screen view's coordinates; 0 once a reported bar hides;
  // nothing while no shown bar can be anchored to (a screen whose content lies below an opaque small bar).
  private var lastBarEdgePx: Int? = null

  internal fun reportBarEdge() {
    if (route.isEmpty()) return
    val edge = container.barEdgeInScreenPx() ?: if (lastBarEdgePx != null) 0 else return
    if (edge == lastBarEdgePx) return
    lastBarEdgePx = edge
    eventSink?.onBarEdge(route, PixelUtil.toDIPFromPixel(edge.toFloat()).toDouble())
  }

  private fun emitInsets(metrics: ScreenMetrics) {
    eventSink?.onScreenInsetsChange(
        route,
        metrics.width.toDouble(),
        metrics.height.toDouble(),
        AstryxStackScreenSeamInsetsEventInsets(
            metrics.insets.top.toDouble(), metrics.insets.right.toDouble(), metrics.insets.bottom.toDouble(), metrics.insets.left.toDouble()),
        metrics.topBarBottom.toDouble(),
        // Android has no vertical bars, so the edge is always 'none'.
        "none",
    )
  }

  internal companion object {
    /** How long the content must stay still (finger up) before a part-way collapsed large title snaps. */
    const val SNAP_DELAY_MS = 140L
    const val EVENT_SCREEN_INSETS = "topScreenInsetsChange"
    const val EVENT_BAR_ITEM_PRESS = "topBarItemPress"
    const val EVENT_MENU_SELECT = "topMenuSelect"
    const val EVENT_BAR_EDGE = "topBarEdge"
    private var nextId = 1
  }
}

/** A screen's size and safe area, dp. */
internal data class ScreenMetrics(
    val width: Float,
    val height: Float,
    val insets: SafeAreaEdges,
    /** The app bar's bottom edge in window coordinates (0 = no bar shown): the event's `topBarBottom` (revision 4). */
    val topBarBottom: Float = 0f,
    /** The React screen view's origin in the window (StackPlan.screenOriginInWindow), dp. */
    val originX: Float = 0f,
    val originY: Float = 0f,
) {
  /** Whether the shared state changes: what the StateFeedbackGate compares (px↔dp rounding is not a change). */
  fun differsFrom(other: ScreenMetrics?): Boolean =
      eventDiffersFrom(other) ||
          kotlin.math.abs(originX - other!!.originX) > 0.5f ||
          kotlin.math.abs(originY - other.originY) > 0.5f

  /** Whether `onScreenInsetsChange`'s fields change (the origin is not one of them). */
  fun eventDiffersFrom(other: ScreenMetrics?): Boolean =
      other == null ||
          kotlin.math.abs(width - other.width) > 0.5f ||
          kotlin.math.abs(height - other.height) > 0.5f ||
          insets.differsFrom(other.insets, 0.5f) ||
          kotlin.math.abs(topBarBottom - other.topBarBottom) > 0.5f

  /**
   * The shadow node's state payload (AstryxStackScreenState.cpp reads it; a number it does not find keeps its previous
   * value, zero at first): `{width, height, insets: {top, right, bottom, left}, contentOffset: {x, y}}`, dp.
   * `contentOffset` is the screen view's window origin: the node is a measuring root, so Fabric adds it to everything
   * measured inside the screen (measureInWindow, measure's page coordinates), which then match where the views are on
   * screen — below an opaque small bar the bar's height down, as the container lays the screen out natively.
   */
  fun stateFields(): Map<String, Any> =
      mapOf(
          "width" to width.toDouble(),
          "height" to height.toDouble(),
          "insets" to mapOf("top" to insets.top.toDouble(), "right" to insets.right.toDouble(), "bottom" to insets.bottom.toDouble(), "left" to insets.left.toDouble()),
          "contentOffset" to mapOf("x" to originX.toDouble(), "y" to originY.toDouble()),
      )

  companion object {
    /** From the container's px values; [toDp] is PixelUtil's conversion (a parameter, so JVM tests pass a density). */
    fun fromPx(widthPx: Int, heightPx: Int, insetsPx: SafeAreaEdges, topBarBottomPx: Int, originPx: Pair<Int, Int>, toDp: (Float) -> Float): ScreenMetrics =
        ScreenMetrics(
            toDp(widthPx.toFloat()),
            toDp(heightPx.toFloat()),
            SafeAreaEdges(toDp(insetsPx.top), toDp(insetsPx.right), toDp(insetsPx.bottom), toDp(insetsPx.left)),
            toDp(topBarBottomPx.toFloat()),
            toDp(originPx.first.toFloat()),
            toDp(originPx.second.toFloat()))
  }
}

/**
 * The view a screen's fragment shows: the screen's React view (laid out by Fabric) and its app bar (laid out here, on
 * top). Measures the safe area for its screen on every layout and insets dispatch.
 */
internal class AstryxScreenContainer(context: Context, internal val screen: AstryxStackScreenView, private var colorScheme: String) : ViewGroup(context) {
  // React Native lays out none of this: the FragmentContainerView it lives in is a native child of the host, and a
  // layout request from here may stop at an ancestor that already has one pending. So every request lays the container
  // out itself, at its parent's size, on the next frame (one pass per frame).
  private var layoutPosted = false

  private fun layoutSelf() {
    layoutPosted = false
    val parentView = parent as? View ?: return
    if (parentView.width <= 0 || parentView.height <= 0) return
    measure(MeasureSpec.makeMeasureSpec(parentView.width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(parentView.height, MeasureSpec.EXACTLY))
    layout(0, 0, parentView.width, parentView.height)
  }

  internal val appBar = AstryxScreenAppBar(context, this, colorScheme)
  private var dispatchedInsets: SafeAreaEdges? = null
  private val location = IntArray(2)

  init {
    isTransitionGroup = true
    clipChildren = false
    addView(appBar, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    applyAppearanceBackground()
    ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets ->
      dispatchedInsets = SafeAreaWindow.insets(insets)
      remeasureSafeArea()
      insets
    }
    applyOptions(screen.options)
  }

  /** The app bar takes [scheme]'s colours in place (AstryxScreenAppBar.recolor: the same bar, never a new one). */
  internal fun setColorScheme(scheme: String) {
    if (scheme != colorScheme) {
      colorScheme = scheme
      appBar.recolor(scheme)
    }
    applyAppearanceBackground()
  }

  /** The system mode changed under an `unspecified` scheme: the app bar takes the new mode's colours in place. */
  internal fun followSystemNight() {
    appBar.recolor(colorScheme)
    applyAppearanceBackground()
  }

  /**
   * A screen with its own appearance brings the window background of that appearance behind its content
   * (Material's colorBackground in its scheme), so the page under its React content, and every frame of a transition, is
   * in its mode rather than the window's. Without one the container stays transparent (the window's, as usual).
   */
  private fun applyAppearanceBackground() {
    if (screen.options.appearance == ScreenAppearance.UNSPECIFIED) {
      if (background != null) background = null
      return
    }
    val themed = AppBarColors.materialContext(context, colorScheme)
    val attributes = themed.obtainStyledAttributes(intArrayOf(android.R.attr.colorBackground))
    try {
      setBackgroundColor(attributes.getColor(0, 0))
    } finally {
      attributes.recycle()
    }
  }

  /**
   * While set (a screen just brought on top, out of touch mode, until it has its initial focus: AstryxStackHostView.focusNewTop),
   * a view in this screen that becomes focusable does not take the window's focus: the window offers it to the first view
   * that does, which in a screen still mounting is anywhere down its list. [onHeldFocusOffer] hears each held offer.
   */
  internal var holdsFocusOffers = false
  internal var onHeldFocusOffer: (() -> Unit)? = null

  override fun focusableViewAvailable(v: View) {
    if (holdsFocusOffers) {
      onHeldFocusOffer?.invoke()
      return
    }
    super.focusableViewAvailable(v)
  }

  /** Puts the React screen view in (index 0, under the app bar); idempotent. */
  internal fun adoptScreenView() {
    if (screen.parent === this) return
    (screen.parent as? ViewGroup)?.let {
      it.endViewTransition(screen)
      it.removeView(screen)
    }
    addView(screen, 0, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    requestLayout()
  }

  internal fun optionsChanged(previous: ScreenOptions, next: ScreenOptions) {
    applyOptions(next)
    if (previous.headerShown != next.headerShown || previous.headerTransparent != next.headerTransparent) requestLayout()
  }

  private fun applyOptions(options: ScreenOptions) {
    // TalkBack announces the screen by its title when the fragment's view appears.
    ViewCompat.setAccessibilityPaneTitle(this, options.title.ifEmpty { null })
    appBar.apply(options)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    ViewCompat.requestApplyInsets(this)
    requestLayout()
  }

  override fun requestLayout() {
    super.requestLayout()
    // A fresh Runnable each time (a property would still be null when View's constructor already asks for a layout).
    if (!layoutPosted) {
      layoutPosted = true
      post { layoutSelf() }
    }
  }

  /**
   * Whether the screen's content starts below the app bar: a shown, opaque small bar (what apps written for Android
   * expect). A transparent or hidden bar leaves the content under it, and so does a large title (iOS's large-title model:
   * the content lies under the expanded bar, its top inset is the expanded bar, and the bar collapses over it as it
   * scrolls; laid out below, a bottom-pinned control would sit past the visible bottom while the title is expanded). A
   * large title in the row (headerLargeTitleInRow) is a small bar: the content starts below it.
   */
  private val contentBelowBar: Boolean
    get() = screen.options.headerShown && !screen.options.headerTransparent && !screen.options.collapsingLargeTitle

  /** The screen's height: below the bar, the container less the bar; otherwise the container's. */
  private fun contentHeight(height: Int): Int =
      if (contentBelowBar) (height - appBar.measuredHeight).coerceAtLeast(0) else height

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val width = MeasureSpec.getSize(widthMeasureSpec)
    val height = MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(width, height)
    appBar.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.AT_MOST))
    // React Native never lays out a child of a custom-layout parent (the host): the container sizes the screen, the size
    // its shadow node's state carries.
    if (screen.parent === this) screen.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(contentHeight(height), MeasureSpec.EXACTLY))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val width = right - left
    // A hidden bar (headerShown false: GONE) gets no frame. React Native's touch targeting walks native views by frame
    // and ignores visibility, so a GONE bar laid out at its measured height took every tap in the band under it (the
    // screen's own buttons there never pressed).
    layoutAppBar(width)
    layoutScreen(width, bottom - top)
    remeasureSafeArea()
  }

  /**
   * The bar was shown or hidden: its frame follows at once. Its own layout request can stop at this container (already
   * marked when an earlier pass found no size), and React Native runs no pass here, so a bar hidden after the last pass
   * kept its old frame and, React Native's touch targeting ignoring visibility, took every tap in the band under it
   * (seen in an app: a Library screen's Settings and title under a root screen's hidden bar).
   */
  internal fun barVisibilityChanged() {
    if (width > 0) layoutAppBar(width)
    forceLayout()
    if (!layoutPosted) {
      layoutPosted = true
      post { layoutSelf() }
    }
  }

  /** The app bar's frame: its measured height when shown, none when hidden. Every layout of the bar goes through here. */
  private fun layoutAppBar(width: Int) {
    appBar.layout(0, 0, width, StackPlan.barFrameHeight(appBar.visibility == View.VISIBLE, appBar.measuredHeight))
  }

  /** Where the screen view lies inside the container: below a shown opaque small bar, the bar's height down. */
  private val screenTop: Int
    get() = StackPlan.screenTop(contentBelowBar, appBar.measuredHeight)

  private fun layoutScreen(width: Int, height: Int) {
    if (screen.parent !== this) return
    val top = screenTop
    screen.layout(0, top, width, top + contentHeight(height))
  }

  private val barLocation = IntArray(2)

  /**
   * The React screen view's origin in the window, px, from layout positions ([layoutOriginInWindow]: no translation, so a
   * push in flight reads the place it settles at): the container's origin plus [screenTop]. It goes to the shadow node
   * as its `contentOffset`, so measureInWindow inside the screen reads window coordinates.
   */
  private fun screenOriginInWindow(): Pair<Int, Int> {
    if (!isAttachedToWindow) return 0 to screenTop
    return StackPlan.screenOriginInWindow(layoutChain(this), screenTop)
  }

  /** The app bar's bottom edge in window coordinates, px (0 without a shown bar), as laid out (expanded). */
  private fun barBottomInWindow(): Int {
    if (!screen.options.headerShown || !isAttachedToWindow) return 0
    layoutOriginInWindow(appBar, barLocation)
    return (barLocation[1] + appBar.measuredHeight).coerceAtLeast(0)
  }

  /**
   * A view's origin in the window from layout positions only (each ancestor's left/top less its parent's scroll): no
   * translation counts, so a transition running on this screen or on an enclosing one (an outer stack's push animating a
   * nested stack) never leaves a mid-animation value behind until the next layout.
   */
  private fun layoutOriginInWindow(view: View, out: IntArray) {
    val (x, y) = StackPlan.layoutOrigin(layoutChain(view))
    out[0] = x
    out[1] = y
  }

  /** [view] and its ancestors up to the window's root, each as laid out in its parent (StackPlan.layoutOrigin's chain). */
  private fun layoutChain(view: View): List<StackPlan.LaidOut> {
    val chain = ArrayList<StackPlan.LaidOut>()
    var current: View = view
    while (true) {
      val parentView = current.parent as? View
      chain.add(StackPlan.LaidOut(current.left, current.top, parentView?.scrollX ?: 0, parentView?.scrollY ?: 0))
      current = parentView ?: break
    }
    return chain
  }

  /**
   * The large title collapsed by [offset] px: the content lies under it, so nothing moves (the bar collapses over it); the
   * bar's new edge goes to the router (`onBarEdge`), in the same frame.
   */
  @Suppress("UNUSED_PARAMETER")
  internal fun barCollapsed(offset: Int) = screen.reportBarEdge()

  /** The app bar's live bottom edge in the screen view's coordinates, px (StackPlan.barEdgeInScreen; null: none to report). */
  internal fun barEdgeInScreenPx(): Int? =
      StackPlan.barEdgeInScreen(
          barShown = screen.options.headerShown && appBar.visibility == View.VISIBLE,
          contentBelowBar = contentBelowBar,
          barTop = appBar.top,
          barHeight = appBar.height,
          barTranslationY = appBar.translationY,
          screenTop = screenTop,
      )

  /** The window insets reaching the host, clipped to the host's laid-out frame (translations left out: see layoutOriginInWindow). */
  internal fun safeAreaWithinHost(): SafeAreaEdges {
    val window = dispatchedInsets ?: SafeAreaWindow.insets(this) ?: return SafeAreaEdges(0f, 0f, 0f, 0f)
    val frameView = (parent as? View) ?: this
    val root = rootView ?: return window
    if (!isAttachedToWindow || frameView.width == 0 || root.width == 0) return window
    // By layout, not getLocationInWindow: an ancestor may be translated by an enter animation (Showcase presents an app
    // with its route sliding up), and a frame measured mid-flight kept the part still below the window as a bottom
    // inset after the animation ended (remeasureSafeArea runs on layout and insets only).
    layoutOriginInWindow(frameView, location)
    return SafeAreaMath.insetsWithin(window, root.width.toFloat(), root.height.toFloat(), SafeAreaFrame(location[0].toFloat(), location[1].toFloat(), frameView.width.toFloat(), frameView.height.toFloat()))
  }

  /** A tab re-select at the root (the tabs host): the screen's scroll target back to the top. */
  internal fun scrollToTop() {
    val target = AstryxScrollTargets.resolve(screen, screen.options.scrollViewNativeID.ifEmpty { null }) ?: return
    AstryxScrollTargets.scrollToTop(target, animated = true)
  }

  private var remeasuring = false

  internal fun remeasureSafeArea() {
    if (remeasuring || width == 0 || height == 0) return
    remeasuring = true
    try {
      val within = safeAreaWithinHost()
      // The app bar sits under the status bar (edge-to-edge): its top padding is the safe area's top.
      if (appBar.setTopInset(within.top.toInt())) {
        // Measured again with the new padding before its height counts, and the screen placed below it again.
        appBar.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.AT_MOST))
        // A hidden bar keeps no frame here either (this ran after onLayout and gave a GONE bar its full height back: the
        // emulator's root screen of an app kept a 430 px hidden bar over the Library's header).
        layoutAppBar(width)
        if (screen.parent === this) {
          screen.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(contentHeight(height), MeasureSpec.EXACTLY))
          layoutScreen(width, height)
        }
      }
      // Below an opaque small bar nothing covers the content's top; under a transparent bar or a large title the bar does
      // (the expanded bar: the inset stays while the title collapses over the scrolled content); without a bar, the
      // status bar. The bottom, left and right edges are the window's within the host either way.
      val top =
          when {
            contentBelowBar -> 0f
            screen.options.headerShown -> maxOf(within.top, appBar.measuredHeight.toFloat())
            else -> within.top
          }
      screen.containerDidLayout(width, contentHeight(height), SafeAreaEdges(top, within.right, within.bottom, within.left), barBottomInWindow(), screenOriginInWindow())
      screen.reportBarEdge()
    } finally {
      remeasuring = false
    }
  }

}

/**
 * A screen's fragment: a thin shell around the screen's container, created for each time the screen enters the
 * FragmentManager (a reset makes new ones). Restored from saved state without a screen (process death), it shows an
 * empty view until its host fragment removes it (StackRestore).
 */
internal class AstryxStackScreenFragment() : Fragment() {
  internal var screen: AstryxStackScreenView? = null

  override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View {
    val bound = screen ?: return View(inflater.context)
    val view = bound.container
    (view.parent as? ViewGroup)?.let {
      it.endViewTransition(view)
      it.removeView(view)
    }
    view.adoptScreenView()
    return view
  }

  /**
   * The host this fragment's change reports to: through its screen, or — once the screen moved to a newer fragment (its
   * link here is cleared) — through the host fragment it lives under, so a pending transition still hears of it.
   */
  private val reportingHost: AstryxStackHostView?
    get() = screen?.host ?: (parentFragment as? AstryxStackHostFragment)?.host

  override fun onResume() {
    super.onResume()
    reportingHost?.screenFragmentResumed(this)
  }

  override fun onDestroyView() {
    val host = reportingHost
    super.onDestroyView()
    host?.screenFragmentViewDestroyed(this)
  }
}
