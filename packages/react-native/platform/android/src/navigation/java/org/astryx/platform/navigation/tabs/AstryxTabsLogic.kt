// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Android tabs host's decisions as pure functions (the contract is the specs in src/specs/navigation), so the JVM tests
// (src/navigation/test) cover them without a device: what a tap does, what a re-select does, which tabs the bar shows
// and which go behind "More", when hide-on-scroll hides the bar, the insets a tab's content gets, and a badge's text.
// The rules mirror the iOS host's (ios/navigation/AstryxTabsHostView.mm: AstryxTabTapDecide, AstryxTabReselectDecide).
package org.astryx.platform.navigation.tabs

import kotlin.math.max

/** What a tap on a tab (or a pick in the More list) does. */
internal enum class TabTap {
  /** Another tab: selected natively, reported `{reselected: false}`. */
  SELECT,
  /** The selected tab again: reported `{reselected: true}`, then the re-select action. */
  RESELECT,
  /** `tabBarSelectionEnabled: false`: not selected, still reported `{reselected: false}` (the router emits tabPress). */
  REFUSE,
}

/** What a re-select does after it is reported. */
internal enum class TabReselect {
  NOTHING,
  /** The tab's stack is deeper than its root and its host's `popToRootEnabled` allows it. */
  POP_TO_ROOT,
  /** Deeper, but a route above the root guards removal: the stack reports onBackPrevented `reselect`. */
  PREVENTED,
  /** At the root, or no stack: the tab's scroll target scrolls to the top. */
  SCROLL_TO_TOP,
}

/** How the host lays out its destinations. */
internal enum class TabBarKind {
  /** Material 3 NavigationBarView at the bottom (compact windows). */
  BAR,
  /** Material 3 NavigationRailView at the start edge (windows at least [AstryxTabsLogic.RAIL_MIN_WIDTH_DP] wide). */
  RAIL,
}

/** What the bar takes on a configuration or scheme change (AstryxTabsLogic.refreshOnConfiguration). */
internal enum class TabBarRefresh {
  NONE,
  /** The same bar takes the new scheme's colours in place (it stays attached, laid out and selected). */
  RECOLOR,
  /** A new bar (a font size change: the labels' text size is set when the bar is built). */
  REBUILD,
}

/**
 * Which tabs get a destination of their own and whether a "More" destination lists the rest (never refuse
 * or drop a tab; UIKit's More-tab model). [direct] is the number of tabs, in order, shown directly.
 */
internal data class TabOverflowPlan(val direct: Int, val hasMore: Boolean) {
  /** The destinations on the bar or rail. */
  val destinations: Int
    get() = direct + if (hasMore) 1 else 0

  /** Whether the tab at [index] (in tab order) is behind More. */
  fun isOverflow(index: Int): Boolean = hasMore && index >= direct
}

/** How the bar's labels size: Material's `labelFontScalingEnabled` and `labelMaxLines` (AstryxTabsLogic.barLabels). */
internal data class TabBarLabels(val fontScaling: Boolean, val maxLines: Int)

/** Insets in dp, edge order as the contract's event (`{top, right, bottom, left}`). */
internal data class TabInsets(val top: Float, val right: Float, val bottom: Float, val left: Float)

internal object AstryxTabsLogic {
  /**
   * The visibility a tab screen view takes when someone sets [requested]: the host's choice wins. Fabric's mounting
   * (SurfaceMountingManager.updateLayout) sets a React view VISIBLE on every layout update of a displayed node, which
   * re-showed an unselected tab over the selected one (taps then reached the wrong tab); a tab the host hides stays GONE.
   * A shown tab keeps what it is given (INVISIBLE for React's `display: none`).
   */
  fun tabVisibility(shownByHost: Boolean, requested: Int): Int = if (shownByHost) requested else android.view.View.GONE

  /**
   * React Native's touch targeting (TouchTargetHelper in 0.88) for the bar or rail. It walks native views by frame,
   * ignores visibility and treats a non-React view as `auto`. The host keeps the bar as its last child (top of the
   * z-order), and `tabBarHidden` leaves it GONE with its frame intact, so a hidden bar won every JS touch where it had
   * been and the touch went to the host. Hidden: never a target, nor its items (`none`). Shown: `auto`, as usual, so
   * the bar owns its frame and JS content under it gets nothing there (`box-none` let touches fall through the bar,
   * whose items are not React views, to the content under it); its items take their taps natively either way.
   */
  fun navPointerEvents(shown: Boolean): com.facebook.react.uimanager.PointerEvents =
      if (shown) com.facebook.react.uimanager.PointerEvents.AUTO else com.facebook.react.uimanager.PointerEvents.NONE

  /** Material 3's window size classes: medium (600dp) and up get a navigation rail. */
  const val RAIL_MIN_WIDTH_DP = 600f

  /** Bottom bar: Material's guidance is 3–5 destinations; UIKit shows four tabs and More above five. */
  const val BAR_MAX_DESTINATIONS = 5

  /** Rail: Material's collapsed rail shows at most seven destinations (NavigationRailView COLLAPSED_MAX_ITEM_COUNT). */
  const val RAIL_MAX_DESTINATIONS = 7

  fun tapDecide(isSelected: Boolean, selectionEnabled: Boolean): TabTap =
      when {
        isSelected -> TabTap.RESELECT
        selectionEnabled -> TabTap.SELECT
        else -> TabTap.REFUSE
      }

  /**
   * [repeatedPressNone]: the tab's `tabBarRepeatedPressBehavior` is `none` (suppresses both). [stackDepth]: the tab's
   * adopted stack's depth (0 without a stack). [transitioning]: that stack is mid-transition (a pop now is skipped).
   */
  fun reselectDecide(repeatedPressNone: Boolean, stackDepth: Int, popToRootEnabled: Boolean, transitioning: Boolean): TabReselect {
    if (repeatedPressNone) return TabReselect.NOTHING
    if (stackDepth > 1) {
      if (transitioning) return TabReselect.NOTHING
      return if (popToRootEnabled) TabReselect.POP_TO_ROOT else TabReselect.PREVENTED
    }
    return TabReselect.SCROLL_TO_TOP
  }

  fun barKind(widthDp: Float, mode: String?): TabBarKind =
      // `tabBarControllerMode`: `tabBar` keeps the bottom bar on any width; `tabSidebar` asks for the rail on any width
      // (Android's nearest to the iPad sidebar); `automatic` follows the window width.
      when (mode) {
        "tabBar" -> TabBarKind.BAR
        "tabSidebar" -> TabBarKind.RAIL
        else -> if (widthDp >= RAIL_MIN_WIDTH_DP) TabBarKind.RAIL else TabBarKind.BAR
      }

  fun overflowPlan(count: Int, kind: TabBarKind): TabOverflowPlan {
    val limit = if (kind == TabBarKind.RAIL) RAIL_MAX_DESTINATIONS else BAR_MAX_DESTINATIONS
    if (count <= limit) return TabOverflowPlan(max(count, 0), false)
    return TabOverflowPlan(limit - 1, true)
  }

  /** The bar's menu item ids for [plan], in order: one per direct tab ([itemBase] + index), then the More item's. */
  fun destinationIds(plan: TabOverflowPlan, itemBase: Int, moreId: Int): List<Int> =
      (0 until plan.direct).map { itemBase + it } + (if (plan.hasMore) listOf(moreId) else emptyList())

  /**
   * Whether the bar's destinations are refreshed in place: the menu already holds exactly the item ids the new plan
   * needs ([current] and [next] in order), so only titles, icons, descriptions and badges change. Clearing and adding
   * the menu again makes Material re-create every destination's item view: on a light/dark switch (each tab's props
   * arrive again with the new theme) the icons, labels and indicator vanished for 2–8 frames and faded back in. A change
   * of the tab set or of the More plan (a different id list) builds the menu again; an empty menu is built.
   */
  fun menuUpdatesInPlace(current: List<Int>, next: List<Int>): Boolean = current.isNotEmpty() && current == next

  /**
   * How the destinations' labels size: as Material's own font-scaling bar does. Material 1.14's NavigationBarView pins
   * label text to its unscaled size unless `labelFontScalingEnabled` is set (its constructor reads the attribute with
   * default false; NavigationBarItemView.setTextAppearanceWithoutFontScaling sets the TextAppearance's size in px), and
   * keeps one ellipsized line (`labelMaxLines`, default 1). Material's scaling bar and rail
   * (Widget.Material3Expressive.BottomNavigationView / .NavigationRailView, material 1.14.0 res/values) set
   * `labelFontScalingEnabled` true and `labelMaxLines` 999: Label Medium (12 sp) grows with the system font size and
   * wraps rather than truncating; the bar measures to its tallest destination, so it grows with them. Material's values,
   * not a limit of ours.
   */
  fun barLabels(): TabBarLabels = TabBarLabels(fontScaling = true, maxLines = MATERIAL_SCALING_LABEL_MAX_LINES)

  /** Material's `labelMaxLines` on its font-scaling bar and rail (Widget.Material3Expressive.*, material 1.14.0). */
  const val MATERIAL_SCALING_LABEL_MAX_LINES = 999

  /**
   * The words a destination label may break between, for [labelFitTextSize]'s longest word: split at spaces, and after a
   * hyphen or slash (a line may end there, as the library's breaksInsideAWord rule, src/internal/wordBreak.ts, reads it).
   */
  fun labelWords(label: String): List<String> {
    val words = mutableListOf<String>()
    for (part in label.split(Regex("\\s+"))) {
      if (part.isEmpty()) continue
      var start = 0
      for (i in part.indices) {
        if ((part[i] == '-' || part[i] == '/') && i < part.length - 1) {
          words += part.substring(start, i + 1)
          start = i + 1
        }
      }
      words += part.substring(start)
    }
    return words
  }

  /**
   * A destination label's text size (px) so that no word breaks inside itself. Labels grow with the system font size and
   * wrap (barLabels); a word wider than the destination's label width then broke between letters ("Component / s" at
   * font scale 2.0 on a 5-destination bar). Above the default text size the label's type steps down until its longest
   * word fits ([longestWordPx] measured at [naturalPx]; text width scales with size), never below the default size
   * ([defaultPx], the label at font scale 1.0): the library Button's word fit and UIKit's adjustsFontSizeToFitWidth.
   * At or below the default size nothing changes; a word that does not fit even at the default size keeps it. Sizes are
   * rounded down to a half pixel so the measured word stays inside the width.
   */
  fun labelFitTextSize(naturalPx: Float, defaultPx: Float, longestWordPx: Float, availablePx: Float): Float {
    if (naturalPx <= defaultPx || longestWordPx <= availablePx || longestWordPx <= 0f || availablePx <= 0f) return naturalPx
    val fit = kotlin.math.floor(naturalPx * availablePx / longestWordPx * 2f) / 2f
    return fit.coerceIn(defaultPx, naturalPx)
  }

  /**
   * Whether a configuration change rebuilds the bar ([builtNight]/[builtFontScale]: what it was built in). A font size
   * change always does (an activity that handles `fontScale` in place keeps its views: the labels' text size was set when
   * the bar was built, and a forced light/dark context is a snapshot of the configuration it was made from). A night
   * switch does only when the scheme follows the system (a forced light/dark bar keeps its colours).
   */
  fun rebuildsOnConfiguration(builtNight: Int, night: Int, builtFontScale: Float, fontScale: Float, followsSystemScheme: Boolean): Boolean =
      refreshOnConfiguration(builtNight, night, builtFontScale, fontScale, followsSystemScheme) != TabBarRefresh.NONE

  /**
   * What a configuration change does to the bar: a font size change REBUILDs it (the labels' text size is set when the bar
   * is built); a light/dark switch on a bar that follows the system scheme RECOLORs the bar in place (never removed, added
   * again or re-created: a fresh bar replayed Material's menu transition on its first selection, and the bar vanished for
   * 2–10 frames and faded back in on every switch); anything else, NONE.
   */
  fun refreshOnConfiguration(builtNight: Int, night: Int, builtFontScale: Float, fontScale: Float, followsSystemScheme: Boolean): TabBarRefresh =
      when {
        fontScale != builtFontScale -> TabBarRefresh.REBUILD
        night != builtNight && followsSystemScheme -> TabBarRefresh.RECOLOR
        else -> TabBarRefresh.NONE
      }

  /** A new `colorScheme` prop: the bar takes the new scheme's colours in place (RECOLOR); the same scheme, NONE. */
  fun refreshOnScheme(previous: String, next: String): TabBarRefresh = if (previous == next) TabBarRefresh.NONE else TabBarRefresh.RECOLOR

  /** The badge text, or null for none (`''` or absent = no badge; any other text is shown whole, never truncated). */
  fun badgeText(value: String?): String? = if (value.isNullOrEmpty()) null else value

  /**
   * Whether the bar needs one more laid-out pass after its own: a destination item view took a new size ([current], px
   * widths in order, against [previous] from the last pass). Material 3 sizes each destination's 64 × 32 dp active
   * indicator in a Runnable the item view posts from onSizeChanged (the indicator view is 0 × 0 until then), and React
   * Native runs no layout pass for that request, so the host runs it. Unsized item views (all 0) need none; the same sizes
   * again (that pass itself) end it.
   */
  fun destinationSizesChanged(previous: List<Int>?, current: List<Int>): Boolean = current.any { it > 0 } && current != previous

  /**
   * Whether new insets changed the bar's or the rail's padding ([before] and [after] the host handed them on, px), so
   * the host lays it out again (layoutNavAgain). A 0° → 180° turn keeps the window's size and configuration while the
   * cut-out moves to the bottom edge: the bar's bottom padding grew from the navigation bar's 63 px to the cut-out's
   * 136 px (pixel_7, gesture navigation), and with no new measure the bar kept its old height and clipped its labels
   * at the new padding (about 6 px of text left). The same padding (a repeated dispatch) needs no pass.
   */
  fun navPaddingChanged(before: EdgesPx, after: EdgesPx): Boolean = before != after

  /**
   * Whether a change of a tab's scroll target (a stack push or pop, a list mounted later) shows a scroll-hidden bar
   * again: only the selected tab's (an unselected tab's target goes when it is hidden, and its bar state is not shown).
   */
  fun targetChangeShowsBar(isSelected: Boolean): Boolean = isSelected

  /**
   * Whether the tab's stack settling on a different stack (a push or pop finished) shows a scroll-hidden bar again: only
   * the selected tab's, whatever its scroll target resolves to (a pop back to the root re-attaches the same list).
   */
  fun stackSettleShowsBar(isSelected: Boolean): Boolean = isSelected

  /**
   * Whether a docked on-screen IME covers the bar after an IME change, from [current]: [imeBottomPx] is the IME's bottom
   * inset in the change's end state (0 when it is not visible: hidden, a hardware keyboard with no on-screen IME, a
   * floating IME), [settled] false at an IME animation's start and true at its end or for a change with no animation.
   * The bar goes once a show has settled (the IME has risen over it) and comes back at a hide's start (before the IME
   * uncovers it), so the IME covers the bar's own change both ways.
   */
  fun imeCoversBarAfter(current: Boolean, imeBottomPx: Int, settled: Boolean): Boolean =
      if (imeBottomPx <= 0) false else if (settled) true else current

  /** Whether a docked IME takes the bar away: the bar kind only; the rail keeps its place at the start edge. */
  fun imeRemovesBar(kind: TabBarKind, imeCoversBar: Boolean): Boolean = imeCoversBar && kind == TabBarKind.BAR

  /** Whether a docked IME takes the docked bottom accessory away: with the bar and with the rail (it docks at the bottom). */
  fun imeRemovesAccessory(imeCoversBar: Boolean): Boolean = imeCoversBar

  /**
   * The insets a tab's content gets (dp): the system bars and cut-out within the host ([system]), with the host's own
   * chrome folded in — on the bottom bar, the bar (its measured height already includes the navigation-bar inset it
   * pads itself by) plus the docked accessory; on the rail, the content starts after the rail (no start inset for it)
   * and only the accessory adds to the bottom. A hidden bar (`tabBarHidden`) adds nothing. Hide-on-scroll does not
   * change the insets (the content does not jump while the bar slides).
   */
  fun contentInsets(system: TabInsets, kind: TabBarKind, barHidden: Boolean, barHeightDp: Float, accessoryHeightDp: Float, isRtl: Boolean): TabInsets {
    if (kind == TabBarKind.RAIL) {
      val bottom = system.bottom + accessoryHeightDp
      // The rail takes the start edge and is padded for that edge's system inset (railPadding); the content area begins
      // after it and takes the far edge's inset.
      return if (barHidden) {
        TabInsets(system.top, system.right, bottom, system.left)
      } else if (isRtl) {
        TabInsets(system.top, 0f, bottom, system.left)
      } else {
        TabInsets(system.top, system.right, bottom, 0f)
      }
    }
    val chrome = if (barHidden) system.bottom + accessoryHeightDp else max(barHeightDp, system.bottom) + accessoryHeightDp
    return TabInsets(system.top, system.right, chrome, system.left)
  }

  /**
   * The padding (px) the rail draws inside its frame for the system bars and cut-out within the host ([system], px):
   * its start edge's inset (the left in LTR, the right in RTL) plus the top and bottom ones; never the far edge's, which
   * the content area takes (contentInsets). The host sets it from its current insets on every pass, not Material's own
   * insets listener, which runs only when insets are dispatched: after a 180° turn, ROTATION_90 → ROTATION_270, none
   * reached the host or the rail, so the rail kept the old edge's start padding and the content stayed offset by it
   * (the host now takes the window manager's insets after a turn: RotationInsetsCheck).
   */
  fun railPadding(system: EdgesPx, isRtl: Boolean): RailPadding =
      RailPadding(start = if (isRtl) system.right else system.left, top = system.top, end = 0, bottom = system.bottom)

  /**
   * Where the rail and the content area go across a host [width] px wide (px): the rail at the start edge ([railWidth]
   * px, its padding included; the right edge in RTL), the content beside it on the other side. A hidden rail
   * ([railWidth] 0) leaves the content the whole width.
   */
  fun railFrames(width: Int, railWidth: Int, isRtl: Boolean): RailFrames =
      if (isRtl) RailFrames(width - railWidth, width, 0, width - railWidth) else RailFrames(0, railWidth, railWidth, width)
}

/** Edges in px, screen order (left, top, right, bottom). */
internal data class EdgesPx(val left: Int, val top: Int, val right: Int, val bottom: Int)

/** The rail's own padding in px, relative (start/end follow the layout direction). */
internal data class RailPadding(val start: Int, val top: Int, val end: Int, val bottom: Int)

/** The rail's and the content area's horizontal frames in px (left inclusive, right exclusive). */
internal data class RailFrames(val railLeft: Int, val railRight: Int, val contentLeft: Int, val contentRight: Int)

/**
 * The display's rotation as last seen ([android.view.Surface] ROTATION_*). A 180° turn (ROTATION_90 ↔ ROTATION_270, or
 * 0 ↔ 180) keeps the window's size and configuration, so neither onSizeChanged nor onConfigurationChanged runs, while
 * the cut-out and the navigation bar move to the other edge: the host asks for insets again when [changed] says so.
 * The first rotation seen is the baseline (not a change); a repeat of the same rotation is not a change.
 */
internal class DisplayRotationGate {
  private var last: Int? = null

  /** Whether a rotation has been seen since attach. */
  val seen: Boolean
    get() = last != null

  fun changed(rotation: Int): Boolean {
    val previous = last
    last = rotation
    return previous != null && previous != rotation
  }

  fun reset() {
    last = null
  }
}

/**
 * The host's check of the window's current insets after a real rotation change ([DisplayRotationGate]). A 180° turn moves
 * the cut-out and the navigation bar to the other edge, but the host is not sent new insets (the emulator: no window-insets
 * dispatch reached it after ROTATION_90 → ROTATION_270, even after requestApplyInsets, and the view tree's root insets,
 * the ones last dispatched, stayed at the old edge too). So after a turn the host compares the window manager's insets
 * (WindowMetrics) with the ones it laid out with, at once and then on each pre-draw, adopts them on the first check they
 * differ and stops; it stops too after [budget] frames without a difference (a turn that moves nothing). It is armed only
 * by a turn: idle, nothing runs.
 */
internal class RotationInsetsCheck(private val budget: Int = 120) {
  var armed: Boolean = false
    private set
  private var framesLeft = 0

  fun arm() {
    armed = true
    framesLeft = budget
  }

  /** One pre-draw while armed; [insetsChanged]: the root insets differ from the laid-out ones. True to keep checking. */
  fun frame(insetsChanged: Boolean): Boolean {
    if (!armed) return false
    framesLeft -= 1
    if (insetsChanged || framesLeft <= 0) armed = false
    return armed
  }

  fun disarm() {
    armed = false
    framesLeft = 0
  }
}

/**
 * Hide-on-scroll for the bottom bar (`tabBarMinimizeBehavior`), fed by the selected tab's scroll target (AstryxScrollTarget,
 * not HideViewOnScrollBehavior: React Native's scroll views do not nested-scroll reliably). `onScrollDown`: scrolling
 * down by more than [slopPx] hides the bar, scrolling back up by more than [slopPx] shows it; `onScrollUp` the reverse.
 * Reaching the top always shows it. `automatic` and `never` never hide (Material's bottom bar does not hide by default).
 */
internal class AstryxBarHideOnScroll(private val slopPx: Int) {
  var behavior: String = "automatic"
    set(value) {
      if (field == value) return
      field = value
      travel = 0
      if (!hides()) hidden = false
    }

  var hidden: Boolean = false
    private set

  private var travel = 0

  private fun hides(): Boolean = behavior == "onScrollDown" || behavior == "onScrollUp"

  /** A new scroll target (a tab switch, a re-resolve): start from shown, as at the top. */
  fun reset() {
    travel = 0
    hidden = false
  }

  /**
   * One scroll step: [offsetPx] the new vertical offset, [deltaPx] its change (positive = content moved up, i.e.
   * scrolling down). Returns whether [hidden] changed.
   */
  fun onScroll(offsetPx: Int, deltaPx: Int): Boolean {
    val before = hidden
    if (!hides()) {
      hidden = false
      travel = 0
      return before != hidden
    }
    if (offsetPx <= 0) {
      hidden = false
      travel = 0
      return before != hidden
    }
    if (deltaPx == 0) return false
    // Accumulate travel in one direction; a direction change starts over.
    travel = if ((travel > 0 && deltaPx < 0) || (travel < 0 && deltaPx > 0)) deltaPx else travel + deltaPx
    val down = behavior == "onScrollDown"
    if (travel > slopPx) {
      hidden = down
      travel = 0
    } else if (travel < -slopPx) {
      hidden = !down
      travel = 0
    }
    return before != hidden
  }
}
