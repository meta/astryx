// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabScreenView (Android): one tab of the tabs host (the specs in src/specs/navigation are the contract). The host
// does not lay it out: it keeps it in its content area (the selected tab VISIBLE, the others GONE — mounted, never shown,
// so a background tab's stack never takes system back) and Fabric lays it out at its shadow node's size, which this view
// keeps equal to the host's content area through the StateWrapper (`{width, height}` in dp; the shared C++ node,
// common/cpp/AstryxNavigation/AstryxTabShadowNodes.h). A stack-less tab reports `onScreenInsetsChange` (its size and the
// system bars with the host's bar, rail and accessory folded in: what `useScreenInsets()` returns there); a tab whose
// only child is a stack host gets the same insets as WindowInsets, so the stack needs nothing tabs-specific.
// The tab's props become its destination on the bar or rail (or its row in the More list).
package org.astryx.platform.navigation.tabs

import android.content.Context
import org.astryx.platform.seam.AstryxSeamColor
import org.astryx.platform.seam.AstryxTabAccessoryEvents
import org.astryx.platform.seam.AstryxTabAccessoryHost
import org.astryx.platform.seam.AstryxTabAccessorySeamPlacementEventPlacement
import org.astryx.platform.seam.AstryxTabScreenEvents
import org.astryx.platform.seam.AstryxTabScreenHost
import org.astryx.platform.seam.AstryxTabScreenSeamInsetsEventInsets
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarIcon
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarRepeatedPressBehavior
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarRole
import org.astryx.platform.seam.AstryxTabScreenSeamVerticalBarBehavior
import android.view.View
import android.view.ViewGroup
import com.facebook.react.bridge.Arguments
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.view.ReactViewGroup
import org.astryx.platform.navigation.AstryxNestedStackObserver
import org.astryx.platform.navigation.AstryxScreenAppearanceObserver
import org.astryx.platform.navigation.AstryxTabReselectTarget
import org.astryx.platform.navigation.NavigationIcon
import org.astryx.platform.navigation.StateFeedbackGate
import org.astryx.platform.navigation.stack.AstryxStackHostView
import org.astryx.platform.navigation.stack.ScreenAppearance
import org.astryx.platform.scroll.AstryxScrollSample
import org.astryx.platform.scroll.AstryxScrollTarget
import kotlin.math.abs

public class AstryxTabScreenView(context: Context) : ReactViewGroup(context), AstryxTabScreenHost {
  /**
   * An unselected tab is GONE but keeps the frame React gave it, and React Native's touch targeting ignores visibility:
   * without this, a tab later in the list took every touch meant for the selected one. Hidden, it and its subtree are no
   * touch target.
   */
  override var pointerEvents: PointerEvents
    get() = if (isShown) super.pointerEvents else PointerEvents.NONE
    set(value) {
      super.pointerEvents = value
    }

  // ---- Props (AstryxTabScreenHost: the manager writes each changed prop here, then calls didUpdateProps) ----------------
  private var key: String = ""
  /** `routeKey` ('' when unset). */
  internal val route: String
    get() = key
  override var routeKey: String?
    get() = key
    set(value) {
      key = value ?: ""
    }
  override var title: String? = null
  override var tabBarLabel: String? = null
  internal var icon: NavigationIcon? = null
  override var tabBarIcon: AstryxTabScreenSeamTabBarIcon? = null
    set(value) {
      field = value
      icon = value?.let { NavigationIcon.of(it) }
    }
  internal var badge: String? = null
  override var tabBarBadge: String?
    get() = badge
    set(value) {
      badge = value
    }
  /** Revision 7: the badge's fill and words (null: Material's error and on-error). */
  internal var badgeColor: Int? = null
  internal var badgeTextColor: Int? = null
  // Colours: the view manager keeps setting the resolved Android colours above; these 0xRRGGBBAA properties are the
  // same colours for an engine that has no Android colour values.
  override var tabBarBadgeColor: Int?
    get() = badgeColor?.let { AstryxSeamColor.fromArgb(it) }
    set(value) {
      badgeColor = value?.let { AstryxSeamColor.toArgb(it) }
    }
  override var tabBarBadgeTextColor: Int?
    get() = badgeTextColor?.let { AstryxSeamColor.fromArgb(it) }
    set(value) {
      badgeTextColor = value?.let { AstryxSeamColor.toArgb(it) }
    }
  internal var accessibilityLabelForTab: String? = null
  override var tabBarAccessibilityLabel: String?
    get() = accessibilityLabelForTab
    set(value) {
      accessibilityLabelForTab = value
    }
  internal var buttonTestID: String? = null
  override var tabBarButtonTestID: String?
    get() = buttonTestID
    set(value) {
      buttonTestID = value
    }
  /** `search` (iOS 18+'s UISearchTab) has no Android equivalent: a search-role tab is a plain destination. */
  override var tabBarRole: AstryxTabScreenSeamTabBarRole = AstryxTabScreenSeamTabBarRole.DEFAULT
  internal var selectionEnabled: Boolean = true
  override var tabBarSelectionEnabled: Boolean
    get() = selectionEnabled
    set(value) {
      selectionEnabled = value
    }
  internal var repeatedPressNone: Boolean = false
  override var tabBarRepeatedPressBehavior: AstryxTabScreenSeamTabBarRepeatedPressBehavior =
      AstryxTabScreenSeamTabBarRepeatedPressBehavior.POP_TO_TOP_THEN_SCROLL_TO_TOP
    set(value) {
      field = value
      repeatedPressNone = value == AstryxTabScreenSeamTabBarRepeatedPressBehavior.NONE
    }
  /** iOS's vertical bars: Android's bar stays horizontal (kept for the record, no effect). */
  override var verticalBarBehavior: AstryxTabScreenSeamVerticalBarBehavior = AstryxTabScreenSeamVerticalBarBehavior.AUTOMATIC
  override var eventSink: AstryxTabScreenEvents? = null

  /** After an update: the host refreshes this tab's destination. */
  override fun didUpdateProps(): Unit = propsDidChange()

  /** The host this screen is in (set by the host when it adopts the screen). */
  internal var host: AstryxTabsHostView? = null

  /** The destination's label: `tabBarLabel` wins over `title` (the router sends `title` = label ?? title ?? name). */
  internal val label: String
    get() = tabBarLabel?.takeIf { it.isNotEmpty() } ?: title ?: key

  /**
   * The tab's own scroll target: hide-on-scroll and re-select to top. A change of resolved view (a stack push or pop, a
   * list mounting later) is reported to the host, which shows a scroll-hidden bar again for the selected tab.
   */
  internal val scrollTarget = AstryxScrollTarget(
      this,
      { sample -> host?.onTabScrolled(this, sample) },
      { _ -> host?.onTabTargetChanged(this) },
  )

  /** The tab's stack finished a push or pop: follow the page it shows now, and show a scroll-hidden bar again. */
  /** This tab's stack's top screen's appearance, as its stack last told it. */
  internal var stackAppearance: String = ScreenAppearance.UNSPECIFIED
    private set

  /** What a nested stack tells this tab (AstryxNestedStackObserver, AstryxScreenAppearanceObserver), answered by it. */
  internal val nestedStackObserver: AstryxNestedStackObserver =
      object : AstryxNestedStackObserver {
        override fun onNestedStackSettled() = this@AstryxTabScreenView.onNestedStackSettled()
      }

  internal val appearanceObserver: AstryxScreenAppearanceObserver =
      object : AstryxScreenAppearanceObserver {
        override fun onNestedStackAppearance(appearance: String) = this@AstryxTabScreenView.onNestedStackAppearance(appearance)
      }

  internal fun onNestedStackAppearance(appearance: String) {
    stackAppearance = appearance
    host?.onTabStackAppearance(this, appearance)
  }

  internal fun onNestedStackSettled() {
    scrollTarget.resolveNow()
    host?.onTabStackSettled(this)
  }

  override var scrollViewNativeID: String?
    get() = scrollTarget.nativeId
    set(value) {
      scrollTarget.nativeId = value
    }

  private var stateWrapper: StateWrapper? = null
  // Every UPDATE_STATE mount brings a new wrapper (the echo of our own update included): send only on the first one or
  // on a real change of half a dp or more (StateFeedbackGate), never on each wrapper.
  private val sizeSender = TabSizeSender()
  private var sentInsets: TabInsets? = null
  private var insetsWidth = -1f
  private var insetsHeight = -1f

  /** Props changed: the host refreshes this tab's destination. */
  internal fun propsDidChange() {
    host?.screenDidChange(this)
  }

  internal fun setStateWrapper(wrapper: StateWrapper?) {
    stateWrapper = wrapper
    if (sizeSender.wrapperArrived(wrapper != null)) host?.screenNeedsMetrics(this)
  }

  /** The content area's size (px): the shadow node's size state, in dp, when it changed by half a dp or more. */
  internal fun updateSize(widthPx: Int, heightPx: Int) {
    val wrapper = stateWrapper ?: return
    if (widthPx <= 0 || heightPx <= 0) return
    val width = PixelUtil.toDIPFromPixel(widthPx.toFloat())
    val height = PixelUtil.toDIPFromPixel(heightPx.toFloat())
    val state = wrapper.stateData
    val currentWidth = state?.takeIf { it.hasKey("width") }?.getDouble("width")?.toFloat()
    val currentHeight = state?.takeIf { it.hasKey("height") }?.getDouble("height")?.toFloat()
    val held = if (currentWidth != null && currentHeight != null) TabSize(currentWidth, currentHeight) else null
    if (!sizeSender.shouldSend(TabSize(width, height), held)) return
    wrapper.updateState(Arguments.createMap().apply {
      putDouble("width", width.toDouble())
      putDouble("height", height.toDouble())
    })
  }

  /** `onScreenInsetsChange` (dp), once per change. */
  internal fun reportInsets(widthPx: Int, heightPx: Int, insets: TabInsets) {
    val width = PixelUtil.toDIPFromPixel(widthPx.toFloat())
    val height = PixelUtil.toDIPFromPixel(heightPx.toFloat())
    if (insets == sentInsets && abs(width - insetsWidth) < 0.5f && abs(height - insetsHeight) < 0.5f) return
    sentInsets = insets
    insetsWidth = width
    insetsHeight = height
    eventSink?.onScreenInsetsChange(
        key,
        width.toDouble(),
        height.toDouble(),
        AstryxTabScreenSeamInsetsEventInsets(insets.top.toDouble(), insets.right.toDouble(), insets.bottom.toDouble(), insets.left.toDouble()),
        // Android has no vertical bars, so the edge is always 'none'.
        "none",
    )
  }

  /**
   * The stack host this tab holds, when it is the screen's only child (through single-child wrappers; Fabric flattens
   * layout-only views, so it is usually the direct child).
   */
  internal fun reselectTarget(): AstryxTabReselectTarget? {
    var node: View = this
    while (node is ViewGroup && node.childCount == 1) {
      val child = node.getChildAt(0)
      if (child is AstryxStackHostView) return child.reselectTarget
      node = child
    }
    return null
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    retagInteraction()
    if (visibility == View.VISIBLE) scrollTarget.attach()
  }

  /**
   * ReactViewGroup re-tags its interaction importance (for clip bounds) from the pointer-events getter whenever a prop
   * such as overflow changes; changed while hidden, it recorded NONE. Shown again, the tag is re-taken.
   */
  private fun retagInteraction() {
    super.pointerEvents = super.pointerEvents
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    scrollTarget.detach()
  }

  /** Whether the host shows this tab (the selected one); see [setVisibility]. Starts shown until the host decides. */
  private var shownByHost = true

  /** The host's choice wins over anyone else's (Fabric re-shows a React view on each layout update). */
  override fun setVisibility(visibility: Int) {
    super.setVisibility(AstryxTabsLogic.tabVisibility(shownByHost, visibility))
  }

  /** The host shows (selected) or hides this tab; only a shown tab follows its scroll target. */
  internal fun setShown(shown: Boolean) {
    shownByHost = shown
    val next = if (shown) View.VISIBLE else View.GONE
    if (visibility != next) visibility = next
    if (shown) retagInteraction()
    if (shown && isAttachedToWindow) scrollTarget.attach() else scrollTarget.detach()
  }
}

/**
 * AstryxTabAccessoryView (Android): the tabs host's bottom accessory, a docked view above the bar (above the content's
 * bottom edge on the rail): Android has no system equivalent of UITabAccessory. The host places it in its accessory
 * slot (48dp, iOS's UITabAccessory height); Fabric lays it out at its shadow node's size, kept equal to the slot's.
 * Placement is always `expanded` on Android (no inline placement beside a minimized bar), reported once when it is
 * first sized.
 */
public class AstryxTabAccessoryView(context: Context) : ReactViewGroup(context), AstryxTabAccessoryHost {
  /** iOS's chrome hiding over a minimized bar: Android's accessory is always docked expanded (kept, no effect). */
  override var isChromeHidden: Boolean = false
  override var eventSink: AstryxTabAccessoryEvents? = null

  /** Hidden (its slot GONE, keeping its frame), the accessory is no touch target: see [AstryxTabScreenView.pointerEvents]. */
  override var pointerEvents: PointerEvents
    get() = if (isShown) super.pointerEvents else PointerEvents.NONE
    set(value) {
      super.pointerEvents = value
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    retagInteraction()
  }

  /** Shown (its slot visible, or attached), the interaction tag is re-taken: see [AstryxTabScreenView]'s. */
  internal fun retagInteraction() {
    super.pointerEvents = super.pointerEvents
  }

  internal var host: AstryxTabsHostView? = null
  private var stateWrapper: StateWrapper? = null
  // As the tab screen's: send on the first wrapper or a real change, never on each UPDATE_STATE mount's new wrapper.
  private val statePush = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }
  private var placementSent = false

  internal fun setStateWrapper(wrapper: StateWrapper?) {
    stateWrapper = wrapper
    if (statePush.wrapperArrived(wrapper != null)) host?.requestMetrics()
  }

  internal fun updateSize(widthPx: Int, heightPx: Int) {
    val wrapper = stateWrapper ?: return
    if (widthPx <= 0 || heightPx <= 0) return
    val width = PixelUtil.toDIPFromPixel(widthPx.toFloat())
    val height = PixelUtil.toDIPFromPixel(heightPx.toFloat())
    if (statePush.offer(TabSize(width, height))) {
      wrapper.updateState(Arguments.createMap().apply {
        putDouble("width", width.toDouble())
        putDouble("height", height.toDouble())
      })
    }
    if (!placementSent) {
      placementSent = true
      // After the mount item that attaches the view's event emitter (an event dispatched before it is dropped).
      post { eventSink?.onTabAccessoryPlacementChange(AstryxTabAccessorySeamPlacementEventPlacement.EXPANDED) }
    }
  }
}

internal fun dpToPx(dp: Float): Int = PixelUtil.toPixelFromDIP(dp).toInt()

/**
 * When a tab screen sends its content size to its shadow node's state: on the first wrapper and on real changes
 * (StateFeedbackGate). A size the current wrapper's state data shows is skipped only before the first send: after one, the
 * wrapper may be the echo of an older update with a newer one still in flight (Android Gallery: the tabs host's
 * content was briefly 838.5 dp of 914 while the showcase route laid out; the echo of the first 914 dp update arrived after
 * the 838.5 dp send, the full height measured again matched it and was skipped, and the tab kept 838.5 dp — its nested
 * stack and the Select toolbar at its bottom ended 199 px above the window's bottom on about half the launches).
 */
internal class TabSizeSender {
  private val gate = StateFeedbackGate<TabSize> { sent, next -> sent.differsFrom(next) }

  /** A mount delivered the view's wrapper ([present] false: dropped). True: measure and send now (a fresh shadow node). */
  fun wrapperArrived(present: Boolean): Boolean = gate.wrapperArrived(present)

  /** Whether to send [size] now; [held] is the size the current wrapper's state data shows (null: none). */
  fun shouldSend(size: TabSize, held: TabSize?): Boolean {
    if (held != null && !held.differsFrom(size) && gate.alreadyHolds(size)) return false
    return gate.offer(size)
  }
}

/** A tab screen's or accessory's content size (dp), as sent to its shadow node's state. */
internal data class TabSize(val width: Float, val height: Float) {
  /** Half a dp or more on either side (smaller is rounding between px and dp). */
  fun differsFrom(other: TabSize): Boolean = abs(width - other.width) >= 0.5f || abs(height - other.height) >= 0.5f
}
