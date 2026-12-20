// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabsHostView (Android): Astryx's Android tabs (the specs in src/specs/navigation are the contract; the iOS twin is
// ios/navigation/AstryxTabsHostView.mm and the shared rules are AstryxTabsLogic.kt).
//
// Layout: a content area holding every AstryxTabScreen child (the selected one VISIBLE, the others GONE: mounted, never
// shown) and the destinations — a Material 3 NavigationBarView (BottomNavigationView) at the bottom on compact windows,
// a NavigationRailView at the start edge on windows at least 600dp wide (`tabBarControllerMode`: `tabBar` keeps the bar,
// `tabSidebar` asks for the rail; switched on rotation/resize). On the bar the content extends under it (as on iOS) and
// its insets include the bar; on the rail the content starts after it. The host is a plain ViewGroup (no fragment), so a
// stack host inside a tab attaches its own fragment as anywhere else. React lays the screens and the accessory out
// (their size states follow the content area and the accessory slot); the host lays out only its own views.
//
// Destinations: one per tab in order; above five on the bar (seven on the rail) the first four (six) are shown and a
// "More" destination opens a list of the rest (UIKit's More-tab model: no tab is refused or dropped).
// Label = `tabBarLabel` or `title`, growing with the system font size and wrapping only between words (above the default
// size a label whose longest word is wider than its destination steps its type down until it fits, never below the
// default size: fitLabelWords); icon through the navigation hosts' shared loader (NavigationIcons): `{image}` — for a
// glyph the router sends the theme's own mask — through core's icon cache under the project boundary rule, else `{glyph}`
// as an app drawable, else its (or the label's) first character drawn; `{sf}` is iOS only; `tabBarBadge` = a BadgeDrawable with the text whole ('' = none; a tab
// behind More badges the More destination with a dot); `tabBarAccessibilityLabel` = the destination's content
// description (TalkBack: Material's item semantics — "tab, 2 of 4", selected, the badge read with it).
//
// Selection: `selectedRouteKey` is applied when it (or `selectionNonce`) changes, never on an unrelated update. A tap on
// another tab selects it natively and reports onTabSelect {reselected: false}; on a tab with `tabBarSelectionEnabled:
// false` it keeps the selection and still reports {reselected: false}; on the selected tab it reports {reselected: true},
// then (unless `tabBarRepeatedPressBehavior: 'none'`) asks the tab's stack (AstryxTabReselectTarget) to pop to its root —
// the stack reports onNativePop, or onBackPrevented {source: 'reselect'} when `popToRootEnabled` is off — or scrolls a tab
// at its root (or without a stack) to the top. A long press on a destination reports onTabLongPress and does not select
// (Material's tooltip gives way). Picks in the More list follow the same rules; More list rows have no long press.
//
// Hide-on-scroll (`tabBarMinimizeBehavior` `onScrollDown`/`onScrollUp`; `automatic` = `never` on Android): the selected
// tab's scroll target (core's AstryxScrollTarget, not HideViewOnScrollBehavior) slides the bar and the accessory down
// and back; the content's insets do not change while it slides. Slid away, they leave keyboard focus and the
// accessibility tree, and take both back as they return. The rail never hides. `tabBarHidden` removes the bar.
//
// Insets: the window's system bars and cut-out within the host, with the bar (or rail) and the accessory folded in,
// reach each tab as WindowInsets (a nested stack reads them normally) and, for a stack-less tab, as onScreenInsetsChange.
//
// On-screen keyboard: while a docked IME is up, the bar and the accessory are GONE. They leave touch, the
// accessibility tree and keyboard focus. The content's insets drop them. On iOS the keyboard covers them.
// Under edge-to-edge the window keeps its height with the IME up, so the IME would draw over the bar and take its
// taps. The bar goes when the IME's show animation ends and comes back when its hide starts
// (WindowInsetsAnimationCompat), so the IME covers it through both (AstryxTabsLogic.imeCoversBarAfter); a change
// with no animation applies at once. A hardware keyboard with no on-screen IME, or a floating IME, has no bottom IME
// inset and leaves the bar. The rail stays; an accessory beside it docks at the bottom, under the IME, and leaves as
// with the bar.
//
// Work in progress: built and JVM-tested, not registered (AstryxPlatformNavigationPackage.kt); no device evidence yet,
// so nothing here is a device, accessibility or support claim.
// a11y-alternative: a long-clickable destination gets TalkBack's long-click action (ACTION_LONG_CLICK) by itself, running
// the same onTabLongPress (docs/architecture/gesture-accessibility.md).
package org.astryx.platform.navigation.tabs

import org.astryx.platform.seam.AstryxSeamColor
import org.astryx.platform.seam.AstryxTabsHostEvents
import org.astryx.platform.seam.AstryxTabsHostHost
import org.astryx.platform.seam.AstryxTabsHostSeamColorScheme
import org.astryx.platform.seam.AstryxTabsHostSeamTabBarControllerMode
import org.astryx.platform.seam.AstryxTabsHostSeamTabBarMinimizeBehavior
import android.annotation.SuppressLint
import android.content.Context
import android.content.res.Configuration
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.util.TypedValue
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.PopupMenu
import android.widget.TextView
import androidx.core.graphics.Insets
import androidx.core.view.MenuItemCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.uimanager.PixelUtil
import com.google.android.material.badge.BadgeDrawable
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.color.MaterialColors
import com.google.android.material.navigation.NavigationBarView
import com.google.android.material.navigationrail.NavigationRailView
import org.astryx.platform.R
import org.astryx.platform.appearance.AstryxNightMode
import org.astryx.platform.navigation.NavigationTheme
import org.astryx.platform.navigation.AstryxNavigationEngine
import org.astryx.platform.navigation.NavigationIcons
import org.astryx.platform.navigation.stack.ScreenAppearance
import org.astryx.platform.scroll.AstryxScrollSample
import kotlin.math.max
import kotlin.math.roundToInt

@SuppressLint("ViewConstructor")
public class AstryxTabsHostView(context: Context, internal val engine: AstryxNavigationEngine) : ViewGroup(context), AstryxTabsHostHost {
  // ---- Props (AstryxTabsHostHost: the manager writes each changed prop here, then calls didUpdateProps) -----------------
  private var navKey: String = ""
  override var navigatorKey: String?
    get() = navKey
    set(value) {
      navKey = value ?: ""
    }

  /** `selectedRouteKey`: applied after the update (didUpdateProps), only when it changed. */
  override var selectedRouteKey: String?
    get() = requestedKey
    set(value) = setRequestedKey(value)

  /** `selectionNonce`: a change re-applies `selectedRouteKey` after the update. */
  override var selectionNonce: Int
    get() = requestedNonce
    set(value) = setRequestedNonce(value)

  override var tabBarMinimizeBehavior: AstryxTabsHostSeamTabBarMinimizeBehavior = AstryxTabsHostSeamTabBarMinimizeBehavior.AUTOMATIC
    set(value) {
      field = value
      minimizeBehavior = value.wire
    }

  override var tabBarControllerMode: AstryxTabsHostSeamTabBarControllerMode = AstryxTabsHostSeamTabBarControllerMode.AUTOMATIC
    set(value) {
      field = value
      controllerMode = value.wire
    }

  override var colorScheme: AstryxTabsHostSeamColorScheme = AstryxTabsHostSeamColorScheme.UNSPECIFIED
    set(value) {
      field = value
      schemeName = value.wire
    }

  // Colours: the view manager keeps setting the resolved Android colours below (activeTint …); these 0xRRGGBBAA
  // properties are the same colours for an engine that has no Android colour values.
  override var tabBarActiveTintColor: Int?
    get() = activeTint?.let { AstryxSeamColor.fromArgb(it) }
    set(value) {
      activeTint = value?.let { AstryxSeamColor.toArgb(it) }
    }
  override var tabBarInactiveTintColor: Int?
    get() = inactiveTint?.let { AstryxSeamColor.fromArgb(it) }
    set(value) {
      inactiveTint = value?.let { AstryxSeamColor.toArgb(it) }
    }
  override var tabBarBackgroundColor: Int?
    get() = barBackground?.let { AstryxSeamColor.fromArgb(it) }
    set(value) {
      barBackground = value?.let { AstryxSeamColor.toArgb(it) }
    }
  override var tabBarActiveIndicatorColor: Int?
    get() = indicatorColor?.let { AstryxSeamColor.fromArgb(it) }
    set(value) {
      indicatorColor = value?.let { AstryxSeamColor.toArgb(it) }
    }

  override var eventSink: AstryxTabsHostEvents? = null

  /** After an update: apply a requested selection (the key and the nonce arrive as separate props). */
  override fun didUpdateProps(): Unit = afterProps()

  private var minimizeBehavior: String = "automatic"
    set(value) {
      field = value
      hideOnScroll.behavior = value
      applyHidden(animated = true)
    }
  private var controllerMode: String = "automatic"
    set(value) {
      if (field == value) return
      field = value
      post { updateKind() }
    }
  /** `unspecified` | `light` | `dark`: the bar (or rail), its More menu and the accessory's surface take it. */
  private var schemeName: String = "unspecified"
    set(value) {
      val before = effectiveScheme
      field = NavigationTheme.schemeOf(value)
      if (isNight(effectiveScheme) != isNight(before)) pairingStep(colorPairing.otherSchemeChange())
      applyScheme(before)
    }

  /**
   * The selected tab's stack's top screen's own `appearance`, told by its
   * stack at the moment the stack's chrome takes it (ScreenAppearance): while set, the bar is in it instead of
   * [colorScheme].
   */
  private var screenAppearance = ScreenAppearance.UNSPECIFIED
  private val effectiveScheme: String
    get() = ScreenAppearance.schemeFor(screenAppearance, schemeName)

  /** The bar takes the effective scheme's colours in place when it changed from [before] (recolorNavView). */
  private fun applyScheme(before: String) {
    val next = effectiveScheme
    if (AstryxTabsLogic.refreshOnScheme(before, next) == TabBarRefresh.NONE) return
    builtNight = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    materialContext = NavigationTheme.materialContext(context, next)
    accessorySlot.background = accessorySurface()
    // The same bar takes the new scheme's colours (recolorNavView): no new bar, no layout pass.
    recolorNavView()
  }

  /** Whether [scheme] draws dark (`unspecified`: the system's night mode). */
  private fun isNight(scheme: String): Boolean =
      when (scheme) {
        "dark" -> true
        "light" -> false
        else -> (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
      }

  private fun setScreenAppearance(appearance: String) {
    if (appearance == screenAppearance) return
    val before = effectiveScheme
    screenAppearance = appearance
    // The router's colours for this appearance show with it (held since they came, or awaited: TabColorPairing); an
    // appearance that is the bar's scheme already changes no colour.
    if (isNight(effectiveScheme) != isNight(before)) pairingStep(colorPairing.appearanceMoment())
    applyScheme(before)
  }

  /** [screen]'s stack's chrome took its top screen's [appearance]: the bar follows it for the selected tab. */
  internal fun onTabStackAppearance(screen: AstryxTabScreenView, appearance: String) {
    Log.d(TAG, "tab ${screen.routeKey} stack appearance $appearance (selected ${screen === selected})")
    if (screen === selected) setScreenAppearance(appearance)
  }
  /** The system night bits the bar was built in (an `unspecified` scheme follows the system). */
  private var builtNight: Int = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
  /** The system font scale the bar was built in. */
  private var builtFontScale: Float = context.resources.configuration.fontScale

  // A light/dark switch while the screen stays (uiMode handled by the activity): Material views and the themed context
  // keep the colours they were created with, so with an `unspecified` scheme the bar takes the new mode's colours in
  // place (recolorNavView: its surface, indicator, labels, icons, ripple and badges' default colours, read from a bar
  // made in the new mode). It is never removed or built again for a switch: a new bar vanished for 2–10 frames and faded
  // back in (Material's menu transition on its first selection) on every switch. A font size change handled in place
  // (`fontScale` in configChanges) rebuilds it in any scheme: the labels' text size is set when the bar is built, and a
  // forced scheme's context is a snapshot of the configuration it was made from (AstryxTabsLogic.refreshOnConfiguration).
  // An AppCompat switch (AstryxAppearance.setOverride: AppCompat's default night mode, applied in place) reaches only the
  // activity, never this view's onConfigurationChanged: AstryxNightMode tells the host (nightListener), and the night bits
  // are read from the context's resources (what a new bar reads), not from the configuration passed in.
  override fun onConfigurationChanged(newConfig: Configuration?) {
    super.onConfigurationChanged(newConfig)
    val config = newConfig ?: return
    followConfiguration(config.fontScale)
  }

  private val nightListener = AstryxNightMode.Listener { followConfiguration(builtFontScale) }

  private fun followConfiguration(fontScale: Float) {
    val night = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    val refresh = AstryxTabsLogic.refreshOnConfiguration(builtNight, night, builtFontScale, fontScale, effectiveScheme == "unspecified")
    val nightChanged = builtNight != night
    builtNight = night
    builtFontScale = fontScale
    if (nightChanged) pairingStep(colorPairing.otherSchemeChange())
    if (refresh == TabBarRefresh.NONE) return
    materialContext = NavigationTheme.materialContext(context, effectiveScheme)
    accessorySlot.background = accessorySurface()
    if (refresh == TabBarRefresh.RECOLOR) {
      recolorNavView()
      return
    }
    buildNavView()
    requestMetrics()
    relayout()
  }

  /**
   * The bar (or rail) takes [materialContext]'s colours in place: the ones a bar made there starts with (an unattached
   * probe, never added), then the app's tints and colours over them as on a new bar. The bar stays attached, laid out,
   * with its item views and selection: nothing here removes or re-adds it, rebuilds its menu or lays it out (its size
   * does not change), so Material runs no menu transition and the bar never leaves the screen.
   */
  private fun recolorNavView() {
    val view = navView ?: return
    morePopup?.dismiss() // drawn in the old mode; the next one opens in the new context
    val probe: NavigationBarView = if (kind == TabBarKind.RAIL) TouchGuardedRail(materialContext) else TouchGuardedBar(materialContext)
    // Material's own background (its shape drawable: surface tint, shape, elevation) as the new mode makes it; the app's
    // barBackground still tints over it (applyBarColors, through the view's background tint).
    probe.background?.constantState?.newDrawable(resources)?.mutate()?.let { ViewCompat.setBackground(view, it) }
    defaultIconTints = probe.itemIconTintList
    defaultTextTints = probe.itemTextColor
    defaultIndicatorColor = probe.itemActiveIndicatorColor
    view.itemRippleColor = probe.itemRippleColor
    applyTints()
    applyBarColors()
    applyBadges(view)
    view.invalidate()
    Log.d(TAG, "${kind.name.lowercase()} recoloured in place (${view.width} x ${view.height}, attached ${view.isAttachedToWindow})")
  }

  override var tabBarHidden: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      applyBarVisibility()
      requestMetrics()
      relayout()
    }

  /** A docked on-screen IME covers the bar now (AstryxTabsLogic.imeCoversBarAfter); kept across a bar/rail switch. */
  private var imeDocked = false
  /** An IME animation is running (between its onPrepare and onEnd): its end-state insets dispatch is not applied. */
  private var imeAnimating = false
  /** The IME takes the bar away (the bar kind only: the rail stays). */
  private val imeRemovesBar: Boolean
    get() = AstryxTabsLogic.imeRemovesBar(kind, imeDocked)
  /** The IME takes the docked bottom accessory away (beside the rail too: the accessory docks at the bottom). */
  private val imeRemovesAccessory: Boolean
    get() = AstryxTabsLogic.imeRemovesAccessory(imeDocked)
  /** The bar (or rail) is out of the layout: `tabBarHidden`, or a docked IME covers the bar. */
  private val isBarOut: Boolean
    get() = tabBarHidden || imeRemovesBar

  private fun setImeDocked(value: Boolean) {
    if (imeDocked == value) return
    imeDocked = value
    applyBarVisibility()
    requestMetrics()
    relayout()
  }

  private fun applyBarVisibility() {
    navView?.visibility = if (isBarOut) View.GONE else View.VISIBLE
    accessorySlot.visibility = if (accessory != null && !imeRemovesAccessory) View.VISIBLE else View.GONE
  }

  /** The IME's bottom inset in [insets] (px), 0 while it is not visible. */
  private fun imeBottom(insets: WindowInsetsCompat?): Int =
      if (insets != null && insets.isVisible(IME_TYPE)) insets.getInsets(IME_TYPE).bottom else 0

  /** Follows the IME's show and hide; the tabs' own content (a keyboard dock inside a tab) still gets every callback. */
  private val imeAnimationCallback =
      object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
        override fun onPrepare(animation: WindowInsetsAnimationCompat) {
          if (animation.typeMask and IME_TYPE != 0) imeAnimating = true
        }

        override fun onStart(animation: WindowInsetsAnimationCompat, bounds: WindowInsetsAnimationCompat.BoundsCompat): WindowInsetsAnimationCompat.BoundsCompat {
          if (animation.typeMask and IME_TYPE == 0) return bounds
          imeAnimating = true
          // The root insets carry the animation's end state here: a hide brings the bar back now, a show keeps it.
          setImeDocked(AstryxTabsLogic.imeCoversBarAfter(imeDocked, imeBottom(ViewCompat.getRootWindowInsets(this@AstryxTabsHostView)), settled = false))
          return bounds
        }

        override fun onProgress(insets: WindowInsetsCompat, runningAnimations: MutableList<WindowInsetsAnimationCompat>): WindowInsetsCompat = insets

        override fun onEnd(animation: WindowInsetsAnimationCompat) {
          if (animation.typeMask and IME_TYPE == 0) return
          imeAnimating = false
          setImeDocked(AstryxTabsLogic.imeCoversBarAfter(imeDocked, imeBottom(ViewCompat.getRootWindowInsets(this@AstryxTabsHostView)), settled = true))
        }
      }
  internal var activeTint: Int? = null
    set(value) {
      field = value
      onBarColorsChanged()
    }
  internal var inactiveTint: Int? = null
    set(value) {
      field = value
      onBarColorsChanged()
    }
  /** Revision 5: the bar's surface (the theme's, so it follows light/dark with the app); null: Material's. */
  internal var barBackground: Int? = null
    set(value) {
      field = value
      onBarColorsChanged()
    }
  /** Revision 5: the selected destination's indicator pill; null: Material's. */
  internal var indicatorColor: Int? = null
    set(value) {
      field = value
      onBarColorsChanged()
    }

  // ---- The router's colours, paired with the bar's scheme moment (TabColorPairing) -------------------------------------
  /** The router's bar colours as one set (null entries: Material's). */
  private data class BarColors(val active: Int?, val inactive: Int?, val background: Int?, val indicator: Int?)

  private val noBarColors = BarColors(null, null, null, null)
  private val latestBarColors: BarColors
    get() = BarColors(activeTint, inactiveTint, barBackground, indicatorColor)
  /**
   * The colours the bar shows now: the latest, the previous set while held, or while a moment waits for the router's
   * the set last shown in the bar's new scheme (a native back returns to the screen those were sent for), else none
   * (Material's).
   */
  private var shownBarColors = noBarColors
  /** The router's colours last shown in each scheme, by night (what a moment shows until the router's arrive). */
  private val lastShownByNight = HashMap<Boolean, BarColors>()
  private val colorPairing = TabColorPairing()
  private var colorsChangePosted = false
  /** One evaluation per prop transaction (each colour prop has its own setter). */
  private val colorsChangedRunnable = Runnable {
    colorsChangePosted = false
    pairingStep(colorPairing.colorsChanged(onScreen = isAttachedToWindow && navView != null))
  }
  private val holdExpiredRunnable = Runnable { pairingStep(colorPairing.holdExpired()) }
  private val awaitExpiredRunnable = Runnable { pairingStep(colorPairing.awaitExpired()) }

  private fun onBarColorsChanged() {
    if (!isAttachedToWindow || navView == null) {
      // Not on screen yet (the first props): shown as they come.
      pairingStep(colorPairing.colorsChanged(onScreen = false))
      return
    }
    if (colorsChangePosted) return
    colorsChangePosted = true
    post(colorsChangedRunnable)
  }

  private fun pairingStep(step: TabColorPairing.Step) {
    when (step.timer) {
      TabColorPairing.Timer.KEEP -> Unit
      TabColorPairing.Timer.NONE -> {
        removeCallbacks(holdExpiredRunnable)
        removeCallbacks(awaitExpiredRunnable)
      }
      TabColorPairing.Timer.HOLD -> {
        removeCallbacks(holdExpiredRunnable)
        postDelayed(holdExpiredRunnable, TabColorPairing.HOLD_MS)
      }
      TabColorPairing.Timer.AWAIT -> {
        removeCallbacks(awaitExpiredRunnable)
        postDelayed(awaitExpiredRunnable, TabColorPairing.AWAIT_MS)
      }
    }
    val next =
        when (step.shown) {
          TabColorPairing.Shown.LATEST -> latestBarColors
          TabColorPairing.Shown.PREVIOUS -> shownBarColors
          TabColorPairing.Shown.LAST_IN_SCHEME -> lastShownByNight[isNight(effectiveScheme)] ?: noBarColors
        }
    if (next == shownBarColors && step.shown != TabColorPairing.Shown.LATEST) return
    shownBarColors = next
    if (step.shown == TabColorPairing.Shown.LATEST) lastShownByNight[isNight(effectiveScheme)] = next
    applyTints()
    applyBarColors()
  }

  private var requestedKey: String? = null
  private var requestedNonce = 0
  private var selectionPending = false

  // ---- Children -------------------------------------------------------------------------------------------------------
  /** React's children in React's order (screens and the accessory), for the manager's child bookkeeping. */
  internal val reactChildren = ArrayList<View>()
  private val screens: List<AstryxTabScreenView>
    get() = reactChildren.filterIsInstance<AstryxTabScreenView>()
  private val accessory: AstryxTabAccessoryView?
    get() = reactChildren.firstOrNull { it is AstryxTabAccessoryView } as AstryxTabAccessoryView?

  /** Material views need a Material theme (the app's may be AppCompat's), in the host's colorScheme. */
  private var materialContext: Context = NavigationTheme.materialContext(context, "unspecified")
  private val content = PassiveLayout(context)
  private val accessorySlot = PassiveLayout(context)
  private var navView: NavigationBarView? = null
  private var kind = TabBarKind.BAR
  private var plan = TabOverflowPlan(0, false)
  private var selected: AstryxTabScreenView? = null
  private val hideOnScroll = AstryxBarHideOnScroll(dpToPx(8f))
  private var barHiddenByScroll = false
  private var rawInsets: WindowInsetsCompat? = null
  private var suppressListener = false
  private var morePopup: PopupMenu? = null
  /**
   * The icon each direct destination shows (by item id), so an in-place refresh sets only icons that changed. Declared
   * above init: init builds the bar and its menu (buildNavView → rebuildMenu), and a property declared below it is still
   * null then.
   */
  private val menuIcons = HashMap<Int, Pair<org.astryx.platform.navigation.NavigationIcon?, String>>()

  init {
    clipChildren = false
    addView(content)
    accessorySlot.visibility = View.GONE
    accessorySlot.background = accessorySurface()
    addView(accessorySlot)
    buildNavView()
  }

  private fun accessorySurface(): ColorDrawable =
      ColorDrawable(MaterialColors.getColor(materialContext, com.google.android.material.R.attr.colorSurfaceContainer, Color.LTGRAY))

  // ---- React children -------------------------------------------------------------------------------------------------
  internal fun addReactChild(child: View, index: Int) {
    reactChildren.add(index.coerceIn(0, reactChildren.size), child)
    when (child) {
      is AstryxTabScreenView -> {
        child.host = this
        child.setShown(false)
        content.addView(child)
      }
      is AstryxTabAccessoryView -> {
        child.host = this
        accessorySlot.addView(child)
        accessorySlot.visibility = if (imeRemovesAccessory) View.GONE else View.VISIBLE
        child.retagInteraction()
      }
      else -> content.addView(child) // not part of the contract; kept mounted so Fabric's bookkeeping holds
    }
    childrenDidChange()
  }

  internal fun removeReactChildAt(index: Int) {
    if (index !in reactChildren.indices) return
    val child = reactChildren.removeAt(index)
    (child.parent as? ViewGroup)?.removeView(child)
    when (child) {
      is AstryxTabScreenView -> {
        child.host = null
        child.scrollTarget.detach()
        if (selected === child) selected = null
      }
      is AstryxTabAccessoryView -> {
        child.host = null
        if (accessory == null) accessorySlot.visibility = View.GONE
      }
    }
    childrenDidChange()
  }

  private fun childrenDidChange() {
    rebuildMenu()
    if (selected == null || selectionPending) applyRequestedSelection(force = selected == null)
    requestMetrics()
    relayout()
  }

  // ---- Props from the manager -----------------------------------------------------------------------------------------
  /** `selectedRouteKey`: applied (after the transaction) only when it changed. */
  internal fun setRequestedKey(key: String?) {
    if (key == requestedKey) return
    requestedKey = key
    selectionPending = true
  }

  /** `selectionNonce`: a change re-applies `selectedRouteKey` (the router did not follow a native selection). */
  internal fun setRequestedNonce(nonce: Int) {
    if (nonce == requestedNonce) return
    requestedNonce = nonce
    selectionPending = true
  }

  /** After a props transaction: apply a requested selection (only when the key or the nonce changed). */
  internal fun afterProps() {
    if (selectionPending) applyRequestedSelection(force = false)
  }

  private fun applyRequestedSelection(force: Boolean) {
    val all = screens
    val target = all.firstOrNull { it.routeKey == requestedKey } ?: if (force || selected == null) (selected?.takeIf { it in all } ?: all.firstOrNull()) else null
    if (target == null) return
    if (all.any { it.routeKey == requestedKey }) selectionPending = false
    select(target)
  }

  internal fun screenDidChange(screen: AstryxTabScreenView) {
    // A label, icon, badge or accessibility change: refresh the destinations (cheap: a handful of menu items).
    rebuildMenu()
    if (selectionPending) applyRequestedSelection(force = false)
  }

  internal fun screenNeedsMetrics(screen: AstryxTabScreenView) = requestMetrics()

  // ---- Destinations ---------------------------------------------------------------------------------------------------
  private fun buildNavView() {
    navView?.let { removeView(it) }
    morePopup?.dismiss()
    val view: NavigationBarView = if (kind == TabBarKind.RAIL) TouchGuardedRail(materialContext) else TouchGuardedBar(materialContext)
    view.labelVisibilityMode = NavigationBarView.LABEL_VISIBILITY_LABELED
    // Labels follow the system font size as Material's own scaling bar's do (AstryxTabsLogic.barLabels): Material 1.14
    // pins them to 12 px-equivalent Label Medium unless asked.
    val labels = AstryxTabsLogic.barLabels()
    view.setLabelFontScalingEnabled(labels.fontScaling)
    view.setLabelMaxLines(labels.maxLines)
    // This host rebuilds the bar at a new font size (onConfigurationChanged): core's font-scale finish must not rescale it too.
    view.setTag(org.astryx.platform.R.id.astryx_sizes_itself_with_font_scale, true)
    view.visibility = if (isBarOut) View.GONE else View.VISIBLE
    view.setOnItemSelectedListener { item ->
      // A user's tap never checks a destination by itself (a refused tab must stay unchecked): the host decides and
      // checks programmatically (checkSelected, which is the one path that answers true).
      if (suppressListener) return@setOnItemSelectedListener true
      onDestinationTapped(item)
      false
    }
    view.setOnItemReselectedListener { item -> if (!suppressListener) onDestinationTapped(item) }
    navView = view
    addView(view)
    // A new bar: Material's defaults are this view's own (a rebuilt bar in another mode has other defaults).
    defaultIconTints = null
    defaultTextTints = null
    defaultIndicatorColor = view.itemActiveIndicatorColor
    applyTints()
    applyBarColors()
    rebuildMenu()
    rawInsets?.let { ViewCompat.dispatchApplyWindowInsets(view, it) }
  }

  private fun updateKind() {
    if (width <= 0) return
    val next = AstryxTabsLogic.barKind(PixelUtil.toDIPFromPixel(width.toFloat()), controllerMode)
    if (next == kind) return
    kind = next
    barHiddenByScroll = false
    hideOnScroll.reset()
    buildNavView()
    applyBarVisibility()
    requestMetrics()
    relayout()
  }

  private fun rebuildMenu() {
    val view = navView ?: return
    val all = screens
    val nextPlan = AstryxTabsLogic.overflowPlan(all.size, kind)
    val menu = view.menu
    val current = (0 until menu.size()).map { menu.getItem(it).itemId }
    // The same destinations (a light/dark switch sends every tab's props again; a label, icon or badge change): the
    // existing items are updated, so Material keeps their item views (AstryxTabsLogic.menuUpdatesInPlace).
    val inPlace = AstryxTabsLogic.menuUpdatesInPlace(current, AstryxTabsLogic.destinationIds(nextPlan, ITEM_BASE, MORE_ID))
    plan = nextPlan
    suppressListener = true
    // New item views size their indicators again (layoutAgainAfterDestinationSizes).
    if (!inPlace) {
      destinationWidths = null
      menuIcons.clear()
    }
    try {
      if (!inPlace) menu.clear()
      for (index in 0 until plan.direct) {
        val screen = all[index]
        val itemId = ITEM_BASE + index
        val item = if (inPlace) menu.findItem(itemId) else menu.add(Menu.NONE, itemId, index, screen.label).also { it.isCheckable = true }
        if (item == null) continue
        if (inPlace && item.title?.toString() != screen.label) item.title = screen.label
        val iconKey = screen.icon to screen.label
        if (!inPlace || menuIcons[itemId] != iconKey) {
          menuIcons[itemId] = iconKey
          val later: (Drawable) -> Unit = { drawable -> if (menuIcons[itemId] == iconKey) menu.findItem(itemId)?.icon = drawable }
          // In place, an icon that is still loading leaves the current one up until it arrives (no letter in between).
          val now = if (inPlace && screen.icon != null) iconNow(screen, later) else iconFor(screen, later)
          if (now != null) item.icon = now
        }
        MenuItemCompat.setContentDescription(item, screen.accessibilityLabelForTab?.takeIf { it.isNotEmpty() } ?: screen.label)
      }
      if (plan.hasMore && !inPlace) {
        val more = menu.add(Menu.NONE, MORE_ID, plan.direct, context.getString(R.string.astryx_tabs_more))
        more.isCheckable = true
        more.icon = MoreDrawable()
      }
      // Badges after the items exist.
      applyBadges(view)
      checkSelected()
    } finally {
      suppressListener = false
    }
    // Item views exist after the menu presenter ran: long press and test ids go on them then. A rebuilt menu's item views
    // are new and React Native runs no layout pass for them (the bar's own layout request can stop at this host, already
    // marked), so the bar is laid out here at its size; without it the destinations stayed 0×0 (the emulator: the bar
    // emptied when a badge, a label or the accessory changed). An in-place refresh keeps the item views (a new label is
    // measured by the same pass).
    view.post {
      layoutNavViewNow()
      decorateItemViews()
    }
  }

  /**
   * Lays the bar out the way the host's own pass does (measureOwn: the bar's own height on compact windows, its own width
   * as a rail). Forcing it EXACTLY to its current frame instead squeezed the item views: the labels group got half its
   * height and the label TextViews measured 0 px tall, so the bar drew icons only (the emulator: 42 px labels after the
   * host's pass, 0 px after this one).
   */
  private fun layoutNavViewNow() {
    val view = navView ?: return
    if (width <= 0 || height <= 0) return
    forceLayoutTree(view)
    forceLayout()
    measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    layout(left, top, right, bottom)
  }

  private var destinationWidths: List<Int>? = null

  /**
   * Material 3 sizes each destination's 64 × 32 dp active indicator only after the item view's own size changes, in a
   * Runnable the item posts from onSizeChanged (the indicator view is 0 × 0 until then); its layout request reaches no
   * pass here (React Native runs none, and the request stops at an ancestor still marked from this pass). Without another
   * pass the indicator kept its 0 × 0 place at the icon's centre and drew from there, clipped by the item's content column:
   * a small square under the icon (the Android full-screen Notes feed, API 36, where no later pass happened to run). So
   * when a destination's size changes the host lays the bar out once more, posted after the items' own Runnables.
   */
  private fun layoutAgainAfterDestinationSizes(view: NavigationBarView) {
    val widths = (0 until plan.direct).map { view.findViewById<View>(ITEM_BASE + it)?.width ?: 0 } +
        (if (plan.hasMore) listOf(view.findViewById<View>(MORE_ID)?.width ?: 0) else emptyList())
    if (!AstryxTabsLogic.destinationSizesChanged(destinationWidths, widths)) return
    destinationWidths = widths
    post { layoutNavViewNow() }
  }

  /** Each label TextView's size as Material set it (natural) and the size the word fit last applied. */
  private val labelSizes = java.util.WeakHashMap<TextView, FloatArray>()

  /**
   * Above the default text size, a destination label whose longest word is wider than the destination steps its type
   * down until the word fits, never below the default size (AstryxTabsLogic.labelFitTextSize): Material's scaling bar
   * wraps labels and broke such a word between letters ("Component / s", font scale 2.0, five destinations). Runs after
   * each layout of the bar; a size it changes lays the bar out once more (posted), and that pass changes nothing. The
   * label text, the content description and TalkBack's reading stay whole.
   */
  private fun fitLabelWords(view: NavigationBarView) {
    var changed = false
    val ids = (0 until plan.direct).map { ITEM_BASE + it } + (if (plan.hasMore) listOf(MORE_ID) else emptyList())
    for (itemId in ids) {
      val itemView = view.findViewById<View>(itemId) as? ViewGroup ?: continue
      if (itemView.width <= 0) continue
      if (fitItemLabels(itemView, labelViews(itemView))) changed = true
    }
    if (changed) post { layoutNavViewNow() }
  }

  private fun labelViews(group: ViewGroup, into: MutableList<TextView> = mutableListOf()): List<TextView> {
    for (i in 0 until group.childCount) {
      when (val child = group.getChildAt(i)) {
        is TextView -> into += child
        is ViewGroup -> labelViews(child, into)
      }
    }
    return into
  }

  /**
   * One destination's labels (Material's inactive and active TextViews) take one scale, the smallest any of them needs,
   * so the ratio between them that Material's selection animation reads stays as Material set it.
   */
  private fun fitItemLabels(itemView: ViewGroup, labels: List<TextView>): Boolean {
    val naturals = labels.map { label ->
      val current = label.textSize
      val record = labelSizes[label]
      // Material set a size again (a new appearance) when the current size is not the one last applied: that is natural.
      if (record != null && record[1] == current) record[0] else current
    }
    var scale = 1f
    labels.forEachIndexed { index, label ->
      val text = label.text?.toString().orEmpty()
      if (text.isEmpty()) return@forEachIndexed
      val natural = naturals[index]
      val paint = android.text.TextPaint(label.paint).apply { textSize = natural }
      val longest = AstryxTabsLogic.labelWords(text).maxOfOrNull { paint.measureText(it) } ?: 0f
      val target = AstryxTabsLogic.labelFitTextSize(natural, defaultTextPx(natural), longest, labelWidthAvailable(itemView, label).toFloat())
      if (natural > 0f) scale = minOf(scale, target / natural)
    }
    var changed = false
    labels.forEachIndexed { index, label ->
      val target = if (scale >= 1f) naturals[index] else (kotlin.math.floor(naturals[index] * scale * 2f) / 2f).coerceIn(minOf(defaultTextPx(naturals[index]), naturals[index]), naturals[index])
      labelSizes[label] = floatArrayOf(naturals[index], target)
      if (label.textSize != target) {
        label.setTextSize(TypedValue.COMPLEX_UNIT_PX, target)
        changed = true
      }
    }
    return changed
  }

  /** The label's size at font scale 1.0 ([naturalPx] at the current scale; Android 14's non-linear scaling included). */
  private fun defaultTextPx(naturalPx: Float): Float {
    val metrics = resources.displayMetrics
    if (Build.VERSION.SDK_INT >= 34) return TypedValue.deriveDimension(TypedValue.COMPLEX_UNIT_SP, naturalPx, metrics) * metrics.density
    val scale = resources.configuration.fontScale
    return if (scale > 0f) naturalPx / scale else naturalPx
  }

  /** The widest a label's text may draw: the destination's width less the paddings and margins down to the text. */
  private fun labelWidthAvailable(itemView: ViewGroup, label: TextView): Int {
    var available = itemView.width - itemView.paddingLeft - itemView.paddingRight
    var node: View = label
    while (node !== itemView) {
      (node.layoutParams as? ViewGroup.MarginLayoutParams)?.let { available -= it.leftMargin + it.rightMargin }
      val parent = node.parent as? ViewGroup ?: break
      if (parent !== itemView) available -= parent.paddingLeft + parent.paddingRight
      node = parent
    }
    return available - label.totalPaddingLeft - label.totalPaddingRight
  }

  private fun forceLayoutTree(view: View) {
    view.forceLayout()
    if (view is ViewGroup) for (i in 0 until view.childCount) forceLayoutTree(view.getChildAt(i))
  }

  /** Every destination's badge (and the More destination's dot), in [materialContext]'s default colours where unset. */
  private fun applyBadges(view: NavigationBarView) {
    val all = screens
    for (index in 0 until minOf(plan.direct, all.size)) applyBadge(view, ITEM_BASE + index, AstryxTabsLogic.badgeText(all[index].badge), all[index].badgeColor, all[index].badgeTextColor)
    if (plan.hasMore) {
      val anyOverflowBadge = all.drop(plan.direct).any { AstryxTabsLogic.badgeText(it.badge) != null }
      if (anyOverflowBadge) {
        view.getOrCreateBadge(MORE_ID).apply {
          clearText()
          clearNumber()
          setContentDescriptionNumberless(context.getString(R.string.astryx_tabs_more_badge))
        }
      } else view.removeBadge(MORE_ID)
    }
  }

  private fun applyBadge(view: NavigationBarView, itemId: Int, text: String?, fill: Int?, words: Int?) {
    if (text == null) {
      view.removeBadge(itemId)
      return
    }
    view.getOrCreateBadge(itemId).apply {
      // Shown whole: no truncation of the app's text (Material truncates by default).
      maxCharacterCount = BadgeDrawable.BADGE_CONTENT_NOT_TRUNCATED
      setText(text)
      setContentDescriptionForText(context.getString(R.string.astryx_tabs_badge, text))
      // Revision 7: the app's colours, else Material's own (a fresh drawable's error and on-error in this theme; reset,
      // as the drawable is reused).
      // Read per apply (the destinations rebuild, or the bar is recoloured), from the host's current Material context (the
      // bar's own context stays the one it was made in), so a light/dark change picks up the new theme's.
      val defaults = if (fill == null || words == null) BadgeDrawable.create(materialContext) else null
      backgroundColor = fill ?: defaults!!.backgroundColor
      badgeTextColor = words ?: defaults!!.badgeTextColor
    }
  }

  private fun decorateItemViews() {
    val view = navView ?: return
    val all = screens
    for (index in 0 until plan.direct) {
      val screen = all.getOrNull(index) ?: continue
      val itemView = view.findViewById<View>(ITEM_BASE + index) ?: continue
      itemView.setOnLongClickListener {
        eventSink?.onTabLongPress(navKey, screen.route)
        true // handled: no selection, no tooltip
      }
      screen.buttonTestID?.takeIf { it.isNotEmpty() }?.let { itemView.setTag(com.facebook.react.R.id.react_test_id, it) }
    }
  }

  private fun checkSelected() {
    val view = navView ?: return
    val index = screens.indexOf(selected)
    val itemId = when {
      index < 0 -> null
      plan.isOverflow(index) -> MORE_ID
      else -> ITEM_BASE + index
    }
    if (itemId == null) return
    val wasSuppressed = suppressListener
    suppressListener = true
    try {
      // Already the bar's selection (e.g. after a menu rebuild): check the item itself (setSelectedItemId would take
      // Material's re-select path and check nothing).
      if (view.selectedItemId == itemId) view.menu.findItem(itemId)?.isChecked = true else view.selectedItemId = itemId
    } finally {
      suppressListener = wasSuppressed
    }
  }

  private fun onDestinationTapped(item: MenuItem) {
    if (item.itemId == MORE_ID) {
      showMoreList()
      return
    }
    val screen = screens.getOrNull(item.itemId - ITEM_BASE) ?: return
    tap(screen)
  }

  private fun showMoreList() {
    val view = navView ?: return
    val anchor = view.findViewById<View>(MORE_ID) ?: view
    val all = screens
    morePopup?.dismiss()
    val popup = PopupMenu(materialContext, anchor)
    for (index in plan.direct until all.size) {
      val screen = all[index]
      val badge = AstryxTabsLogic.badgeText(screen.badge)
      val row = popup.menu.add(Menu.NONE, ITEM_BASE + index, index, if (badge != null) context.getString(R.string.astryx_tabs_more_row_badge, screen.label, badge) else screen.label)
      row.isCheckable = true
      row.isChecked = screen === selected
      val description = screen.accessibilityLabelForTab?.takeIf { it.isNotEmpty() } ?: screen.label
      MenuItemCompat.setContentDescription(row, if (badge != null) context.getString(R.string.astryx_tabs_more_row_badge, description, badge) else description)
      row.icon = iconFor(screen) { drawable -> popup.menu.findItem(ITEM_BASE + index)?.icon = drawable }
    }
    popup.menu.setGroupCheckable(Menu.NONE, true, true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) popup.setForceShowIcon(true)
    popup.setOnMenuItemClickListener { row ->
      all.getOrNull(row.itemId - ITEM_BASE)?.let { tap(it) }
      true
    }
    popup.setOnDismissListener { if (morePopup === it) morePopup = null }
    morePopup = popup
    popup.show()
  }

  // ---- Selection ------------------------------------------------------------------------------------------------------
  private fun tap(screen: AstryxTabScreenView) {
    when (AstryxTabsLogic.tapDecide(screen === selected, screen.selectionEnabled)) {
      TabTap.SELECT -> {
        select(screen)
        eventSink?.onTabSelect(navKey, screen.route, false)
      }
      TabTap.REFUSE -> {
        checkSelected() // the bar keeps the current tab checked
        eventSink?.onTabSelect(navKey, screen.route, false)
      }
      TabTap.RESELECT -> {
        eventSink?.onTabSelect(navKey, screen.route, true)
        reselect(screen)
      }
    }
  }

  private fun reselect(screen: AstryxTabScreenView) {
    val stack = screen.reselectTarget()
    val action = AstryxTabsLogic.reselectDecide(screen.repeatedPressNone, stack?.depth() ?: 0, stack?.popToRootEnabled() ?: false, stack?.isTransitioning() ?: false)
    when (action) {
      TabReselect.POP_TO_ROOT, TabReselect.PREVENTED -> stack?.popToRootForReselect()
      TabReselect.SCROLL_TO_TOP -> {
        if (stack != null) stack.scrollToTopForReselect() else screen.scrollTarget.scrollToTop(animated = true)
        showBar()
      }
      TabReselect.NOTHING -> Unit
    }
  }

  private fun select(screen: AstryxTabScreenView) {
    if (selected === screen) {
      checkSelected()
      return
    }
    selected = screen
    for (each in screens) each.setShown(each === screen)
    // The newly selected tab's stack top decides the bar's appearance.
    setScreenAppearance(screen.stackAppearance)
    checkSelected()
    hideOnScroll.reset()
    showBar()
    requestMetrics()
  }

  // ---- Hide on scroll -------------------------------------------------------------------------------------------------
  internal fun onTabScrolled(screen: AstryxTabScreenView, sample: AstryxScrollSample) {
    if (screen !== selected || kind != TabBarKind.BAR) return
    // With touch exploration (TalkBack) the bar never hides: slid off-screen it stays focusable (Material's own
    // hide-on-scroll behaviour does the same).
    if (accessibilityManager()?.isTouchExplorationEnabled == true) {
      showBar()
      return
    }
    if (hideOnScroll.onScroll(sample.offsetY, sample.deltaY)) {
      barHiddenByScroll = hideOnScroll.hidden
      applyHidden(animated = true)
    }
  }

  /**
   * The tab's scroll target resolved to another view (a stack push or pop, a list mounted later). For the selected tab
   * hide-on-scroll starts over from shown, as iOS expands the bar after a pop: without it a bar hidden by a pushed page's
   * scroll stayed hidden after Back, where the root list at offset 0 sends no scroll sample, so no tab could be tapped.
   */
  internal fun onTabTargetChanged(screen: AstryxTabScreenView) {
    if (!AstryxTabsLogic.targetChangeShowsBar(isSelected = screen === selected)) return
    hideOnScroll.reset()
    showBar()
  }

  /**
   * The tab's stack settled on a different stack (a push or pop, its transition done). For the selected tab hide-on-scroll
   * starts over from shown, even when the scroll target is the same view as before (popping back to a scrolled root list
   * re-attaches that very list, which is no target change), as iOS expands the bar after a pop.
   */
  internal fun onTabStackSettled(screen: AstryxTabScreenView) {
    if (!AstryxTabsLogic.stackSettleShowsBar(isSelected = screen === selected)) return
    hideOnScroll.reset()
    showBar()
  }

  private fun showBar() {
    if (!barHiddenByScroll) return
    barHiddenByScroll = false
    applyHidden(animated = true)
  }

  private fun applyHidden(animated: Boolean) {
    if (!hideOnScroll.hidden) barHiddenByScroll = false
    val view = navView ?: return
    val away = barHiddenByScroll && kind == TabBarKind.BAR
    val distance = if (away) (view.height + accessorySlot.height).toFloat() else 0f
    for (target in listOf<ViewGroup>(view, accessorySlot)) {
      target.animate().cancel()
      if (animated) target.animate().translationY(distance).setDuration(BAR_SLIDE_MS).start() else target.translationY = distance
      setReachable(target, !away)
    }
  }

  /** Each slid-away view's descendant focus rule and accessibility setting before it left, restored when it is back. */
  private val reachBefore = java.util.WeakHashMap<View, Pair<Int, Int>>()

  /**
   * Slid away by scroll, the bar and the accessory leave keyboard focus and the accessibility tree: Android's focus
   * search ignores a translation, so Tab would stop on a tab item below the screen. A focus inside is cleared (out of
   * touch mode the window gives it to its first focusable view outside). Back on screen they take both back.
   */
  private fun setReachable(target: ViewGroup, reachable: Boolean) {
    if (!reachable) {
      if (reachBefore.containsKey(target)) return
      reachBefore[target] = target.descendantFocusability to target.importantForAccessibility
      target.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
      target.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
      target.findFocus()?.clearFocus()
    } else {
      val (focusability, accessibility) = reachBefore.remove(target) ?: return
      target.descendantFocusability = focusability
      target.importantForAccessibility = accessibility
    }
  }

  // ---- Insets and metrics ---------------------------------------------------------------------------------------------
  override fun dispatchApplyWindowInsets(insets: WindowInsets): WindowInsets {
    val compat = WindowInsetsCompat.toWindowInsetsCompat(insets, this)
    if (Log.isLoggable(TAG, Log.DEBUG) || rotationGate.seen) {
      val before = rawInsets?.getInsets(SYSTEM_TYPES)
      val after = compat.getInsets(SYSTEM_TYPES)
      if (before != after) Log.d(TAG, "insets dispatched: $before -> $after")
    }
    rawInsets = compat
    // An IME change with no animation (an older OS, a height change, rotation) applies at once; during an animation the
    // dispatch carries its end state, which the animation's own start and end apply instead.
    if (!imeAnimating) setImeDocked(AstryxTabsLogic.imeCoversBarAfter(imeDocked, imeBottom(compat), settled = true))
    // The bar pads itself for the insets (Material's own listener) and the rail is padded by the host: a padding change
    // re-measures the bar or rail (layoutNavAgain).
    if (dispatchInsetsToNav(compat)) layoutNavAgain()
    requestMetrics()
    relayout()
    return insets
  }

  /** The rail's insets padding (AstryxTabsLogic.railPadding) from the current insets; true when it changed. */
  private fun applyRailPadding(): Boolean {
    val rail = navView as? TouchGuardedRail ?: return false
    if (kind != TabBarKind.RAIL) return false
    val system = systemInsetsWithinHost()
    val rtl = layoutDirection == View.LAYOUT_DIRECTION_RTL
    val changed = rail.applyInsetsPadding(AstryxTabsLogic.railPadding(EdgesPx(system.left, system.top, system.right, system.bottom), rtl))
    if (changed) Log.d(TAG, "rail padding start ${rail.paddingStart} (system $system)")
    return changed
  }

  /**
   * Hands [insets] to the bar or rail and sets the rail's padding; true when the bar's or the rail's padding changed
   * (AstryxTabsLogic.navPaddingChanged). Material's bar pads itself from the insets it is given (the navigation bar, or
   * after a 0° → 180° turn the cut-out, at the bottom edge); the rail takes the host's padding (applyRailPadding).
   */
  private fun dispatchInsetsToNav(insets: WindowInsetsCompat): Boolean {
    val view = navView ?: return false
    val before = paddingOf(view)
    ViewCompat.dispatchApplyWindowInsets(view, insets)
    applyRailPadding()
    val after = paddingOf(view)
    val changed = AstryxTabsLogic.navPaddingChanged(before, after)
    if (changed) Log.d(TAG, "${kind.name.lowercase()} padding $before -> $after")
    return changed
  }

  private fun paddingOf(view: View) = EdgesPx(view.paddingLeft, view.paddingTop, view.paddingRight, view.paddingBottom)

  private var navLayoutPosted = false

  /**
   * Lays the bar or rail and the host out again after its padding changed, the way a rebuilt menu is (layoutNavViewNow:
   * every view in it marked, then the host measured and laid out). The host's posted relayout alone left it at its old
   * size on the emulator: after a 0° → 180° turn the bar's bottom padding grew from the navigation bar's 63 px to the
   * cut-out's 136 px, but the bar kept its 274 px height (its destinations 211 px tall), so it clipped the labels at its
   * new padding, about 6 px of text left; after a 90° → 270° turn the rail kept its old width the same way.
   */
  private fun layoutNavAgain() {
    forceLayout()
    if (navLayoutPosted) return
    navLayoutPosted = true
    post {
      navLayoutPosted = false
      layoutNavViewNow()
      Log.d(TAG, "${kind.name.lowercase()} laid out again: ${navView?.width} x ${navView?.height} (padding ${navView?.let { paddingOf(it) }})")
    }
  }

  // A 180° turn keeps the window's size and configuration (no onSizeChanged, no onConfigurationChanged) while the cut-out
  // and the navigation bar move to the other edge: on a real rotation change the host asks for insets again and lays
  // itself out (DisplayRotationGate; other display changes, a refresh rate or a brightness, do nothing).
  private val rotationGate = DisplayRotationGate()
  private val displayListener = object : DisplayManager.DisplayListener {
    override fun onDisplayAdded(displayId: Int) = Unit

    override fun onDisplayRemoved(displayId: Int) = Unit

    override fun onDisplayChanged(displayId: Int) {
      val current = display ?: return
      if (displayId != current.displayId || !rotationGate.changed(current.rotation)) return
      Log.d(TAG, "display rotation ${current.rotation}: insets requested; dispatched=${rawInsets?.getInsets(SYSTEM_TYPES)} " +
          "root=${ViewCompat.getRootWindowInsets(this@AstryxTabsHostView)?.getInsets(SYSTEM_TYPES)} " +
          "window=${windowManagerInsets()?.getInsets(SYSTEM_TYPES)}")
      ViewCompat.requestApplyInsets(this@AstryxTabsHostView)
      forceLayout()
      requestMetrics()
      relayout()
      armInsetsCheck()
    }
  }

  // After a turn the host may not be sent new insets at all (RotationInsetsCheck): it reads the window's root insets on
  // the next pre-draws until they differ from the ones it laid out with, then lays out with them once.
  private val insetsCheck = RotationInsetsCheck()
  private val insetsCheckListener = object : ViewTreeObserver.OnPreDrawListener {
    override fun onPreDraw(): Boolean {
      if (!insetsCheck.frame(adoptWindowInsets())) viewTreeObserver.removeOnPreDrawListener(this)
      return true
    }
  }

  private fun armInsetsCheck() {
    if (!insetsCheck.armed) viewTreeObserver.addOnPreDrawListener(insetsCheckListener)
    insetsCheck.arm()
    // The window manager's insets are already the new rotation's when the display reports it: try them at once.
    if (adoptWindowInsets()) {
      insetsCheck.disarm()
      viewTreeObserver.removeOnPreDrawListener(insetsCheckListener)
    }
  }

  /**
   * The window's current insets as the window manager computes them (WindowMetrics, API 30+): the view tree's root insets
   * are the ones last dispatched, so they stay at the old edge too when no dispatch comes; below API 30, those.
   */
  private fun windowManagerInsets(): WindowInsetsCompat? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val manager = (engine.currentActivity ?: context).getSystemService(Context.WINDOW_SERVICE) as? WindowManager
      manager?.currentWindowMetrics?.windowInsets?.let { return WindowInsetsCompat.toWindowInsetsCompat(it, this) }
    }
    return ViewCompat.getRootWindowInsets(this)
  }

  /** The window's current insets in place of the last dispatched ones when the system bars or cut-out differ; true if so. */
  private fun adoptWindowInsets(): Boolean {
    val current = windowManagerInsets() ?: return false
    if (rawInsets?.getInsets(SYSTEM_TYPES) == current.getInsets(SYSTEM_TYPES)) return false
    Log.d(TAG, "window insets ${current.getInsets(SYSTEM_TYPES)} adopted after rotation (were ${rawInsets?.getInsets(SYSTEM_TYPES)})")
    rawInsets = current
    if (dispatchInsetsToNav(current)) layoutNavAgain()
    requestMetrics()
    relayout()
    return true
  }

  private fun displayManager(): DisplayManager? = context.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager

  // TalkBack turned on while the bar is scroll-hidden: the bar comes back (hide-on-scroll is off with touch exploration).
  private val touchExplorationListener =
      android.view.accessibility.AccessibilityManager.TouchExplorationStateChangeListener { enabled -> if (enabled) showBar() }

  private fun accessibilityManager(): android.view.accessibility.AccessibilityManager? =
      context.getSystemService(Context.ACCESSIBILITY_SERVICE) as? android.view.accessibility.AccessibilityManager

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // Keyboard focus stays in sight in this window, a dialog's included (focus/AstryxFocusReveal.kt; idempotent).
    org.astryx.platform.focus.AstryxFocusReveal.install(rootView)
    ViewCompat.setWindowInsetsAnimationCallback(this, imeAnimationCallback)
    ViewCompat.requestApplyInsets(this)
    accessibilityManager()?.addTouchExplorationStateChangeListener(touchExplorationListener)
    display?.let { rotationGate.changed(it.rotation) }
    displayManager()?.registerDisplayListener(displayListener, Handler(Looper.getMainLooper()))
    AstryxNightMode.add(nightListener)
    // A switch while detached (a hidden parent screen): the bar again in the current mode.
    followConfiguration(builtFontScale)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    ViewCompat.setWindowInsetsAnimationCallback(this, null)
    imeAnimating = false
    accessibilityManager()?.removeTouchExplorationStateChangeListener(touchExplorationListener)
    displayManager()?.unregisterDisplayListener(displayListener)
    AstryxNightMode.remove(nightListener)
    rotationGate.reset()
    if (insetsCheck.armed) viewTreeObserver.removeOnPreDrawListener(insetsCheckListener)
    insetsCheck.disarm()
    morePopup?.dismiss()
    // Off screen nothing is paired: the bar shows the router's latest colours when it is back.
    removeCallbacks(colorsChangedRunnable)
    colorsChangePosted = false
    pairingStep(colorPairing.reset())
  }

  private var metricsPosted = false

  /** Recomputes the tabs' sizes and insets after the current layout pass. */
  internal fun requestMetrics() {
    if (metricsPosted) return
    metricsPosted = true
    post {
      metricsPosted = false
      applyMetrics()
    }
  }

  private val location = IntArray(2)

  /** The system bars and cut-out within the host (px), as WindowInsets report them for the window. */
  private fun systemInsetsWithinHost(): Insets {
    val raw = rawInsets ?: return Insets.NONE
    val bars = raw.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
    val root = rootView ?: return bars
    getLocationInWindow(location)
    val left = max(0, bars.left - location[0])
    val top = max(0, bars.top - location[1])
    val right = max(0, bars.right - max(0, root.width - (location[0] + width)))
    val bottom = max(0, bars.bottom - max(0, root.height - (location[1] + height)))
    return Insets.of(left, top, right, bottom)
  }

  private fun applyMetrics() {
    if (width <= 0 || height <= 0) return
    updateKind()
    val system = systemInsetsWithinHost()
    val view = navView
    val barVisible = view != null && !isBarOut
    val barHeight = if (barVisible && kind == TabBarKind.BAR) view!!.height else 0
    val accessoryHeight = if (accessory != null && !imeRemovesAccessory) dpToPx(ACCESSORY_HEIGHT_DP) else 0
    val rtl = layoutDirection == View.LAYOUT_DIRECTION_RTL
    val insetsDp = AstryxTabsLogic.contentInsets(
        TabInsets(dp(system.top), dp(system.right), dp(system.bottom), dp(system.left)),
        kind, !barVisible, dp(barHeight), dp(accessoryHeight), rtl)
    val folded = Insets.of(dpToPx(insetsDp.left), dpToPx(insetsDp.top), dpToPx(insetsDp.right), dpToPx(insetsDp.bottom))
    val contentWidth = content.width.takeIf { it > 0 } ?: width
    val contentHeight = content.height.takeIf { it > 0 } ?: height
    val dispatched = rawInsets?.let {
      WindowInsetsCompat.Builder(it).setInsets(WindowInsetsCompat.Type.systemBars(), folded).build()
    }
    for (screen in screens) {
      screen.updateSize(contentWidth, contentHeight)
      screen.reportInsets(contentWidth, contentHeight, insetsDp)
      dispatched?.let { ViewCompat.dispatchApplyWindowInsets(screen, it) }
    }
    accessory?.updateSize(accessorySlot.width.takeIf { it > 0 } ?: contentWidth, accessoryHeight)
  }

  private fun dp(px: Int): Float = PixelUtil.toDIPFromPixel(px.toFloat())

  // ---- Own layout (React lays out the screens and the accessory) -----------------------------------------------------
  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    post { updateKind() }
    requestMetrics()
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val w = MeasureSpec.getSize(widthMeasureSpec)
    val h = MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(w, h)
    measureOwn(w, h)
  }

  private fun measureOwn(w: Int, h: Int) {
    navView?.let {
      if (kind == TabBarKind.RAIL) {
        applyRailPadding()
        it.measure(MeasureSpec.makeMeasureSpec(w, MeasureSpec.AT_MOST), MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY))
      } else {
        it.measure(MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(h, MeasureSpec.AT_MOST))
      }
    }
  }

  private var lastRailWidth = -1

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    val w = r - l
    val h = b - t
    val view = navView
    val railWidth = if (view != null && kind == TabBarKind.RAIL && !isBarOut) view.measuredWidth else 0
    if (railWidth != lastRailWidth) {
      if (rotationGate.seen) Log.d(TAG, "rail width $railWidth (padding start ${view?.paddingStart})")
      lastRailWidth = railWidth
    }
    val rtl = layoutDirection == View.LAYOUT_DIRECTION_RTL
    val frames = AstryxTabsLogic.railFrames(w, railWidth, rtl)
    val contentLeft = frames.contentLeft
    val contentRight = frames.contentRight
    content.measure(MeasureSpec.makeMeasureSpec(contentRight - contentLeft, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY))
    content.layout(contentLeft, 0, contentRight, h)
    var accessoryBottom = h
    if (view != null && !isBarOut) {
      if (kind == TabBarKind.RAIL) {
        view.layout(frames.railLeft, 0, frames.railRight, h)
        accessoryBottom = h - systemInsetsWithinHost().bottom
      } else {
        view.layout(0, h - view.measuredHeight, w, h)
        accessoryBottom = h - view.measuredHeight
      }
      layoutAgainAfterDestinationSizes(view)
      fitLabelWords(view)
    } else {
      accessoryBottom = h - systemInsetsWithinHost().bottom
    }
    val accessoryHeight = dpToPx(ACCESSORY_HEIGHT_DP)
    accessorySlot.measure(MeasureSpec.makeMeasureSpec(contentRight - contentLeft, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(accessoryHeight, MeasureSpec.EXACTLY))
    accessorySlot.layout(contentLeft, accessoryBottom - accessoryHeight, contentRight, accessoryBottom)
    requestMetrics()
  }

  private var layoutPosted = false

  /**
   * The host's own measure and layout at its current frame (none at 0 × 0: React has not sized it yet, and its first
   * frame lays it out).
   */
  private fun measureAndLayout() {
    if (width <= 0 || height <= 0) return
    measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    layout(left, top, right, bottom)
  }

  /** React Native does not run Android layout passes for native children: the host runs its own. */
  override fun requestLayout() {
    super.requestLayout()
    relayout()
  }

  /**
   * One posted measure and layout of the host (coalesced). The posted pass is a function call, not a Runnable property:
   * the host's init adds the bar (addView → requestLayout → here) before the properties below init are set, and the
   * Runnable property was still null then. That first post queued nothing, and `layoutPosted` (Kotlin writes no
   * initializer for a `false` default, so it stayed true) kept every later relayout from posting: for the host's whole
   * life no posted pass ran. A pass that only this relayout would run never came, e.g. the bar after a 0° → 180° turn,
   * whose bottom padding changed with no other pass to measure it again.
   */
  private fun relayout() {
    if (layoutPosted) return
    layoutPosted = true
    post {
      layoutPosted = false
      measureAndLayout()
    }
  }

  // ---- Tints ----------------------------------------------------------------------------------------------------------
  private var defaultIndicatorColor: ColorStateList? = null

  /**
   * The router's surface, indicator and tints apply in every scheme: while a screen's own appearance is on the bar
   * (screenAppearance) the router sends the colours of that appearance's theme, shown with the bar's scheme moment
   * (shownBarColors, TabColorPairing), so the bar shows the theme's own surface and selection pill in the screen's mode.
   */
  private fun applyBarColors() {
    val view = navView ?: return
    val surface = shownBarColors.background
    // A tint recolours Material's own background (its MaterialShapeDrawable keeps its shape, elevation and handling).
    view.backgroundTintList = if (surface != null) ColorStateList.valueOf(surface) else null
    val indicator = shownBarColors.indicator
    view.itemActiveIndicatorColor = if (indicator != null) ColorStateList.valueOf(indicator) else defaultIndicatorColor
  }

  private var defaultIconTints: ColorStateList? = null
  private var defaultTextTints: ColorStateList? = null

  private fun applyTints() {
    val view = navView ?: return
    if (defaultIconTints == null) defaultIconTints = view.itemIconTintList
    if (defaultTextTints == null) defaultTextTints = view.itemTextColor
    val active = shownBarColors.active
    val inactive = shownBarColors.inactive
    if (active == null && inactive == null) {
      view.itemIconTintList = defaultIconTints
      view.itemTextColor = defaultTextTints
      return
    }
    fun list(defaults: ColorStateList?): ColorStateList {
      val checked = active ?: defaults?.getColorForState(intArrayOf(android.R.attr.state_checked), Color.BLACK) ?: Color.BLACK
      val normal = inactive ?: defaults?.defaultColor ?: Color.GRAY
      return ColorStateList(arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()), intArrayOf(checked, normal))
    }
    view.itemIconTintList = list(defaultIconTints)
    view.itemTextColor = list(defaultTextTints)
  }

  // ---- Icons ----------------------------------------------------------------------------------------------------------
  /**
   * The tab's icon now (cached, bundled, on disk or data:), or later through [later] (a fetch): the navigation hosts'
   * shared loader (NavigationIcons: `image` — on Android the theme's own mask for a glyph — through core's icon cache
   * with the project boundary, else the glyph as an app drawable), else the glyph's (or the label's) first character drawn.
   */
  private fun iconFor(screen: AstryxTabScreenView, later: (Drawable) -> Unit): Drawable =
      iconNow(screen, later) ?: LetterDrawable((screen.icon?.glyph ?: screen.label).take(1).uppercase())

  /** The tab's icon if it loads at once (else null, and [later] gets it when it arrives). */
  private fun iconNow(screen: AstryxTabScreenView, later: (Drawable) -> Unit): Drawable? {
    var now: Drawable? = null
    var sync = true
    NavigationIcons.load(context, screen.icon, dpToPx(24f)) { drawable ->
      if (drawable == null) return@load
      if (sync) now = drawable else later(drawable)
    }
    sync = false
    return now
  }

  /** A container whose children React lays out (it never moves them). */
  /**
   * The content area and the accessory slot. React Native's touch targeting walks native views by frame and ignores
   * visibility: a GONE slot keeping its frame (the accessory band above the bar) took the touches meant for the tab
   * content under it, and a shown one is only a container. So the slot itself is never a target (box-none) and, hidden,
   * neither are its children (none).
   */
  private class PassiveLayout(context: Context) : ViewGroup(context), com.facebook.react.uimanager.ReactPointerEventsView {
    override val pointerEvents: com.facebook.react.uimanager.PointerEvents
      get() = if (isShown) com.facebook.react.uimanager.PointerEvents.BOX_NONE else com.facebook.react.uimanager.PointerEvents.NONE

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) = Unit

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
      setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
    }
  }

  /**
   * The bar and the rail, guarded like the slots above (AstryxTabsLogic.navPointerEvents): `tabBarHidden` leaves the bar
   * GONE with its frame, last in the z-order, and React Native's touch targeting would hand every JS touch there to the
   * host (app content drawn where the bar was got none).
   */
  private class TouchGuardedBar(context: Context) : BottomNavigationView(context), com.facebook.react.uimanager.ReactPointerEventsView {
    override val pointerEvents: com.facebook.react.uimanager.PointerEvents
      get() = AstryxTabsLogic.navPointerEvents(isShown)
  }

  private class TouchGuardedRail(context: Context) : NavigationRailView(context), com.facebook.react.uimanager.ReactPointerEventsView {
    override val pointerEvents: com.facebook.react.uimanager.PointerEvents
      get() = AstryxTabsLogic.navPointerEvents(isShown)

    // The style's own padding; the host adds the insets padding to it (applyInsetsPadding).
    private val baseStart = paddingStart
    private val baseTop = paddingTop
    private val baseEnd = paddingEnd
    private val baseBottom = paddingBottom

    init {
      // The host owns the rail's insets padding (AstryxTabsLogic.railPadding): Material's own listener runs only on a
      // dispatch, and none arrives after a 180° turn. The insets still pass on to the rail's children unchanged.
      ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets -> insets }
    }

    /** Sets the padding for [insets] over the style's; true when it changed (an unchanged one requests nothing). */
    fun applyInsetsPadding(insets: RailPadding): Boolean {
      val start = baseStart + insets.start
      val top = baseTop + insets.top
      val end = baseEnd + insets.end
      val bottom = baseBottom + insets.bottom
      if (start == paddingStart && top == paddingTop && end == paddingEnd && bottom == paddingBottom) return false
      setPaddingRelative(start, top, end, bottom)
      return true
    }
  }

  /** A character drawn as the icon (a glyph without a drawable; the label's initial without an icon). */
  private inner class LetterDrawable(private val text: String) : Drawable() {
    private val size = dpToPx(24f)
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textAlign = Paint.Align.CENTER
      textSize = size * 0.8f
      color = Color.BLACK
      isFakeBoldText = true
    }

    override fun getIntrinsicWidth(): Int = size

    override fun getIntrinsicHeight(): Int = size

    override fun draw(canvas: Canvas) {
      val b = bounds
      val y = b.exactCenterY() - (paint.descent() + paint.ascent()) / 2f
      canvas.drawText(text, b.exactCenterX(), y, paint)
    }

    override fun setAlpha(alpha: Int) {
      paint.alpha = alpha
    }

    override fun setColorFilter(colorFilter: ColorFilter?) {
      paint.colorFilter = colorFilter
    }

    @Deprecated("Deprecated in Java")
    override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
  }

  /** The More destination's icon: three dots (Material's "more horiz"), tinted like the other icons. */
  private inner class MoreDrawable : Drawable() {
    private val size = dpToPx(24f)
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.BLACK }

    override fun getIntrinsicWidth(): Int = size

    override fun getIntrinsicHeight(): Int = size

    override fun draw(canvas: Canvas) {
      val b = bounds
      val radius = b.width() / 12f
      val y = b.exactCenterY()
      for (i in -1..1) canvas.drawCircle(b.exactCenterX() + i * b.width() / 3.6f, y, radius, paint)
    }

    override fun setAlpha(alpha: Int) {
      paint.alpha = alpha
    }

    override fun setColorFilter(colorFilter: ColorFilter?) {
      paint.colorFilter = colorFilter
    }

    @Deprecated("Deprecated in Java")
    override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
  }

  internal companion object {
    private const val TAG = "AstryxTabsHost"
    private const val ITEM_BASE = 1
    private const val MORE_ID = 0x7ab5
    private const val BAR_SLIDE_MS = 180L
    private val SYSTEM_TYPES = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
    private val IME_TYPE = WindowInsetsCompat.Type.ime()

    /** The docked accessory's height (iOS's UITabAccessory height; the iOS < 26 docked view uses the same). */
    const val ACCESSORY_HEIGHT_DP = 48f
  }
}
