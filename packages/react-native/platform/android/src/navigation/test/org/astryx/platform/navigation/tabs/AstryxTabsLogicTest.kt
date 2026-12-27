// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.tabs

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxTabsLogicTest {
  @Test
  fun anUnselectedTabStaysGoneWhateverTheMountingSets() {
    // Fabric's updateLayout sets VISIBLE on each layout update of a displayed node: a hidden tab stays GONE.
    assertEquals(android.view.View.GONE, AstryxTabsLogic.tabVisibility(shownByHost = false, requested = android.view.View.VISIBLE))
    assertEquals(android.view.View.GONE, AstryxTabsLogic.tabVisibility(shownByHost = false, requested = android.view.View.INVISIBLE))
    // The selected tab takes what it is given (VISIBLE, or INVISIBLE for React's display: none).
    assertEquals(android.view.View.VISIBLE, AstryxTabsLogic.tabVisibility(shownByHost = true, requested = android.view.View.VISIBLE))
    assertEquals(android.view.View.INVISIBLE, AstryxTabsLogic.tabVisibility(shownByHost = true, requested = android.view.View.INVISIBLE))
  }

  @Test
  fun aHiddenBarTakesNoJsTouchesAndAShownOneOwnsItsFrame() {
    // React Native's targeting ignores visibility: the GONE bar keeps its frame on top of the content.
    assertEquals(com.facebook.react.uimanager.PointerEvents.NONE, AstryxTabsLogic.navPointerEvents(shown = false))
    // Shown: box-none would let a touch fall through the bar's non-React items to the content under it.
    assertEquals(com.facebook.react.uimanager.PointerEvents.AUTO, AstryxTabsLogic.navPointerEvents(shown = true))
  }

  @Test
  fun tapOnAnotherTabSelects() {
    assertEquals(TabTap.SELECT, AstryxTabsLogic.tapDecide(isSelected = false, selectionEnabled = true))
  }

  @Test
  fun tapOnARefusingTabIsReportedNotSelected() {
    assertEquals(TabTap.REFUSE, AstryxTabsLogic.tapDecide(isSelected = false, selectionEnabled = false))
  }

  @Test
  fun tapOnTheSelectedTabIsAReselectEvenWhenSelectionIsOff() {
    assertEquals(TabTap.RESELECT, AstryxTabsLogic.tapDecide(isSelected = true, selectionEnabled = true))
    assertEquals(TabTap.RESELECT, AstryxTabsLogic.tapDecide(isSelected = true, selectionEnabled = false))
  }

  @Test
  fun reselectPopsADeepStackWhenAllowed() {
    assertEquals(TabReselect.POP_TO_ROOT, AstryxTabsLogic.reselectDecide(false, stackDepth = 3, popToRootEnabled = true, transitioning = false))
  }

  @Test
  fun reselectOnAGuardedStackIsPrevented() {
    assertEquals(TabReselect.PREVENTED, AstryxTabsLogic.reselectDecide(false, stackDepth = 2, popToRootEnabled = false, transitioning = false))
  }

  @Test
  fun reselectAtTheRootOrWithoutAStackScrollsToTop() {
    assertEquals(TabReselect.SCROLL_TO_TOP, AstryxTabsLogic.reselectDecide(false, stackDepth = 1, popToRootEnabled = true, transitioning = false))
    assertEquals(TabReselect.SCROLL_TO_TOP, AstryxTabsLogic.reselectDecide(false, stackDepth = 0, popToRootEnabled = false, transitioning = false))
  }

  @Test
  fun repeatedPressNoneSuppressesBoth() {
    assertEquals(TabReselect.NOTHING, AstryxTabsLogic.reselectDecide(true, stackDepth = 3, popToRootEnabled = true, transitioning = false))
    assertEquals(TabReselect.NOTHING, AstryxTabsLogic.reselectDecide(true, stackDepth = 0, popToRootEnabled = false, transitioning = false))
  }

  @Test
  fun reselectMidTransitionDoesNothing() {
    assertEquals(TabReselect.NOTHING, AstryxTabsLogic.reselectDecide(false, stackDepth = 2, popToRootEnabled = true, transitioning = true))
  }

  @Test
  fun barOnCompactRailFromSixHundredDp() {
    assertEquals(TabBarKind.BAR, AstryxTabsLogic.barKind(411f, "automatic"))
    assertEquals(TabBarKind.BAR, AstryxTabsLogic.barKind(599.9f, null))
    assertEquals(TabBarKind.RAIL, AstryxTabsLogic.barKind(600f, "automatic"))
    assertEquals(TabBarKind.RAIL, AstryxTabsLogic.barKind(914f, "automatic"))
  }

  @Test
  fun controllerModeForcesBarOrRail() {
    assertEquals(TabBarKind.BAR, AstryxTabsLogic.barKind(914f, "tabBar"))
    assertEquals(TabBarKind.RAIL, AstryxTabsLogic.barKind(360f, "tabSidebar"))
  }

  @Test
  fun upToFiveTabsAllOnTheBar() {
    for (count in 0..5) assertEquals(TabOverflowPlan(count, false), AstryxTabsLogic.overflowPlan(count, TabBarKind.BAR))
  }

  @Test
  fun sixTabsOnTheBarAreFourAndMore() {
    val plan = AstryxTabsLogic.overflowPlan(6, TabBarKind.BAR)
    assertEquals(TabOverflowPlan(4, true), plan)
    assertEquals(5, plan.destinations)
    assertFalse(plan.isOverflow(3))
    assertTrue(plan.isOverflow(4))
    assertTrue(plan.isOverflow(5))
  }

  @Test
  fun manyTabsAreNeverDropped() {
    // Every tab is reachable: shown directly or listed under More.
    for (count in 6..40) {
      val plan = AstryxTabsLogic.overflowPlan(count, TabBarKind.BAR)
      assertEquals(4, plan.direct)
      assertEquals(count, plan.direct + (0 until count).count { plan.isOverflow(it) })
    }
  }

  @Test
  fun railShowsSevenThenSixAndMore() {
    assertEquals(TabOverflowPlan(7, false), AstryxTabsLogic.overflowPlan(7, TabBarKind.RAIL))
    assertEquals(TabOverflowPlan(6, true), AstryxTabsLogic.overflowPlan(8, TabBarKind.RAIL))
    assertEquals(TabOverflowPlan(6, false), AstryxTabsLogic.overflowPlan(6, TabBarKind.RAIL))
  }

  @Test
  fun badgeTextEmptyMeansNoneAndLongTextIsKept() {
    assertNull(AstryxTabsLogic.badgeText(null))
    assertNull(AstryxTabsLogic.badgeText(""))
    assertEquals("3", AstryxTabsLogic.badgeText("3"))
    assertEquals("1234567 new", AstryxTabsLogic.badgeText("1234567 new"))
  }

  private val system = TabInsets(top = 24f, right = 0f, bottom = 48f, left = 0f)

  @Test
  fun barInsetsFoldTheBarAndAccessory() {
    // The bar's measured height already includes the navigation-bar inset it pads itself by.
    assertEquals(TabInsets(24f, 0f, 128f, 0f), AstryxTabsLogic.contentInsets(system, TabBarKind.BAR, false, 128f, 0f, false))
    assertEquals(TabInsets(24f, 0f, 176f, 0f), AstryxTabsLogic.contentInsets(system, TabBarKind.BAR, false, 128f, 48f, false))
  }

  @Test
  fun hiddenBarLeavesTheSystemInsetAndAccessory() {
    assertEquals(TabInsets(24f, 0f, 48f, 0f), AstryxTabsLogic.contentInsets(system, TabBarKind.BAR, true, 128f, 0f, false))
    assertEquals(TabInsets(24f, 0f, 96f, 0f), AstryxTabsLogic.contentInsets(system, TabBarKind.BAR, true, 128f, 48f, false))
  }

  @Test
  fun barShorterThanTheSystemInsetKeepsTheSystemInset() {
    assertEquals(TabInsets(24f, 0f, 48f, 0f), AstryxTabsLogic.contentInsets(system, TabBarKind.BAR, false, 0f, 0f, false))
  }

  @Test
  fun railTakesTheStartEdge() {
    val landscape = TabInsets(top = 24f, right = 48f, bottom = 0f, left = 32f)
    assertEquals(TabInsets(24f, 48f, 0f, 0f), AstryxTabsLogic.contentInsets(landscape, TabBarKind.RAIL, false, 0f, 0f, false))
    assertEquals(TabInsets(24f, 48f, 48f, 0f), AstryxTabsLogic.contentInsets(landscape, TabBarKind.RAIL, false, 0f, 48f, false))
    assertEquals(TabInsets(24f, 0f, 0f, 32f), AstryxTabsLogic.contentInsets(landscape, TabBarKind.RAIL, false, 0f, 0f, true))
    assertEquals(landscape, AstryxTabsLogic.contentInsets(landscape, TabBarKind.RAIL, true, 0f, 0f, false))
  }

  @Test
  fun labelsFollowTheSystemFontSizeAndWrapLikeMaterialsExpressiveBar() {
    // Material 1.14's NavigationBarView pins label text to its unscaled size unless labelFontScalingEnabled is set
    // (constructor default false; setTextAppearanceWithoutFontScaling), and keeps one line (labelMaxLines default 1).
    // Material's own scaling bar, Widget.Material3Expressive.BottomNavigationView / NavigationRailView, sets
    // labelFontScalingEnabled = true and labelMaxLines = 999: labels grow with the font size and wrap; the bar grows.
    assertEquals(TabBarLabels(fontScaling = true, maxLines = 999), AstryxTabsLogic.barLabels())
  }

  @Test
  fun labelWordsSplitAtSpacesAndAfterHyphensOrSlashes() {
    assertEquals(listOf("Components"), AstryxTabsLogic.labelWords("Components"))
    assertEquals(listOf("Saved", "places"), AstryxTabsLogic.labelWords("  Saved   places "))
    assertEquals(listOf("Sign-", "in", "A/", "B"), AstryxTabsLogic.labelWords("Sign-in A/B"))
    assertEquals(listOf("Trailing-"), AstryxTabsLogic.labelWords("Trailing-"))
    assertEquals(emptyList<String>(), AstryxTabsLogic.labelWords(""))
  }

  @Test
  fun aLabelWordWiderThanItsDestinationStepsDownUntilItFitsNeverBelowTheDefaultSize() {
    // Font scale 2.0: "Components" at 66 px is 300 px wide in a 240 px destination: 66 × 240 / 300 = 52.8 px.
    assertEquals(52.5f, AstryxTabsLogic.labelFitTextSize(naturalPx = 66f, defaultPx = 33f, longestWordPx = 300f, availablePx = 240f), 0f)
    // Never below the default size: a word too wide even there keeps the default size.
    assertEquals(33f, AstryxTabsLogic.labelFitTextSize(naturalPx = 66f, defaultPx = 33f, longestWordPx = 900f, availablePx = 240f), 0f)
    // A word that fits: unchanged.
    assertEquals(66f, AstryxTabsLogic.labelFitTextSize(naturalPx = 66f, defaultPx = 33f, longestWordPx = 200f, availablePx = 240f), 0f)
    // At (or below) the default size nothing changes, whatever the width.
    assertEquals(33f, AstryxTabsLogic.labelFitTextSize(naturalPx = 33f, defaultPx = 33f, longestWordPx = 300f, availablePx = 240f), 0f)
    assertEquals(30f, AstryxTabsLogic.labelFitTextSize(naturalPx = 30f, defaultPx = 33f, longestWordPx = 300f, availablePx = 240f), 0f)
    // Not laid out yet (no width): unchanged.
    assertEquals(66f, AstryxTabsLogic.labelFitTextSize(naturalPx = 66f, defaultPx = 33f, longestWordPx = 300f, availablePx = 0f), 0f)
    // The fitted size again (the next layout): stable, the word now fits.
    val fitted = AstryxTabsLogic.labelFitTextSize(66f, 33f, 300f, 240f)
    assertTrue(300f * fitted / 66f <= 240f)
  }

  @Test
  fun aFontSizeChangeRebuildsTheBarWhateverTheScheme() {
    val day = android.content.res.Configuration.UI_MODE_NIGHT_NO
    val night = android.content.res.Configuration.UI_MODE_NIGHT_YES
    // Handled in place (`fontScale` in configChanges): the labels' text size was set when the bar was built.
    assertTrue(AstryxTabsLogic.rebuildsOnConfiguration(day, day, 1f, 2f, followsSystemScheme = true))
    assertTrue(AstryxTabsLogic.rebuildsOnConfiguration(day, day, 2f, 1f, followsSystemScheme = false))
    // A night switch rebuilds only a bar that follows the system scheme (a forced light/dark bar keeps its colours).
    assertTrue(AstryxTabsLogic.rebuildsOnConfiguration(day, night, 1f, 1f, followsSystemScheme = true))
    assertFalse(AstryxTabsLogic.rebuildsOnConfiguration(day, night, 1f, 1f, followsSystemScheme = false))
    // Nothing that changes the bar: no rebuild.
    assertFalse(AstryxTabsLogic.rebuildsOnConfiguration(day, day, 1.3f, 1.3f, followsSystemScheme = true))
  }

  // A light/dark switch recolours the same bar: a re-created bar vanishes for 2–10 frames and fades back in on every
  // switch (Android, API 36, 16/16 switches). Only a font size change builds a new bar.
  @Test
  fun aLightDarkSwitchRecoloursTheBarInPlace() {
    val day = android.content.res.Configuration.UI_MODE_NIGHT_NO
    val night = android.content.res.Configuration.UI_MODE_NIGHT_YES
    assertEquals(TabBarRefresh.RECOLOR, AstryxTabsLogic.refreshOnConfiguration(day, night, 1f, 1f, followsSystemScheme = true))
    assertEquals(TabBarRefresh.RECOLOR, AstryxTabsLogic.refreshOnConfiguration(night, day, 2f, 2f, followsSystemScheme = true))
    assertEquals(TabBarRefresh.NONE, AstryxTabsLogic.refreshOnConfiguration(day, night, 1f, 1f, followsSystemScheme = false))
    assertEquals(TabBarRefresh.REBUILD, AstryxTabsLogic.refreshOnConfiguration(day, day, 1f, 2f, followsSystemScheme = true))
    // A font size change with a switch in the same change: one new bar (built in the new mode).
    assertEquals(TabBarRefresh.REBUILD, AstryxTabsLogic.refreshOnConfiguration(day, night, 1f, 2f, followsSystemScheme = true))
    assertEquals(TabBarRefresh.NONE, AstryxTabsLogic.refreshOnConfiguration(day, day, 1.3f, 1.3f, followsSystemScheme = true))
    // The colorScheme prop: a new scheme recolours, the same one does nothing.
    assertEquals(TabBarRefresh.RECOLOR, AstryxTabsLogic.refreshOnScheme("unspecified", "dark"))
    assertEquals(TabBarRefresh.RECOLOR, AstryxTabsLogic.refreshOnScheme("dark", "light"))
    assertEquals(TabBarRefresh.NONE, AstryxTabsLogic.refreshOnScheme("dark", "dark"))
  }

  // A light/dark switch sends every tab's props again (the theme's icons and colours): the destinations are refreshed in
  // place while the menu's item ids stay the same; clearing the menu re-created every item view and the icons, labels and
  // indicator vanished for 2–8 frames on each switch (API 36 emulator, 15 of 16 switches).
  @Test
  fun destinationsRefreshInPlaceWhileTheTabSetStays() {
    val four = AstryxTabsLogic.destinationIds(TabOverflowPlan(4, false), 1, 99)
    assertEquals(listOf(1, 2, 3, 4), four)
    val overflow = AstryxTabsLogic.destinationIds(TabOverflowPlan(4, true), 1, 99)
    assertEquals(listOf(1, 2, 3, 4, 99), overflow)
    // The same tabs (a theme switch, a label, icon or badge change): in place.
    assertTrue(AstryxTabsLogic.menuUpdatesInPlace(four, four))
    assertTrue(AstryxTabsLogic.menuUpdatesInPlace(overflow, overflow))
    // A tab added or removed, or the More plan changing: built again.
    assertFalse(AstryxTabsLogic.menuUpdatesInPlace(four, listOf(1, 2, 3)))
    assertFalse(AstryxTabsLogic.menuUpdatesInPlace(four, overflow))
    // A new (empty) menu: built.
    assertFalse(AstryxTabsLogic.menuUpdatesInPlace(emptyList(), four))
    assertFalse(AstryxTabsLogic.menuUpdatesInPlace(emptyList(), emptyList()))
  }

  // A 0° → 180° turn keeps the window's size: the cut-out moves to the bottom edge and the bar's bottom padding grows
  // (63 → 136 px on pixel_7 with gesture navigation; 126 → 136 px with 3-button). Without a new measure the bar kept its
  // old height and clipped its labels at the new padding, so a padding change lays the bar or rail out again.
  @Test
  fun aNavPaddingChangeLaysTheBarOutAgain() {
    assertTrue(AstryxTabsLogic.navPaddingChanged(EdgesPx(0, 0, 0, 63), EdgesPx(0, 0, 0, 136)))
    assertTrue(AstryxTabsLogic.navPaddingChanged(EdgesPx(0, 0, 0, 136), EdgesPx(0, 0, 0, 63)))
    assertTrue(AstryxTabsLogic.navPaddingChanged(EdgesPx(0, 0, 0, 126), EdgesPx(0, 0, 0, 136)))
    // The rail's start padding moving to the other edge (90° → 270°).
    assertTrue(AstryxTabsLogic.navPaddingChanged(EdgesPx(136, 74, 0, 63), EdgesPx(0, 74, 0, 63)))
    // A repeated dispatch of the same insets: no extra pass.
    assertFalse(AstryxTabsLogic.navPaddingChanged(EdgesPx(0, 0, 0, 63), EdgesPx(0, 0, 0, 63)))
  }

  @Test
  fun aDockedImeTakesTheBarOnceItsShowSettlesAndGivesItBackAsItsHideStarts() {
    // A show's start (the IME rising over the bar): the bar stays; it goes when the show ends.
    assertFalse(AstryxTabsLogic.imeCoversBarAfter(current = false, imeBottomPx = 840, settled = false))
    assertTrue(AstryxTabsLogic.imeCoversBarAfter(current = false, imeBottomPx = 840, settled = true))
    // The IME changes height while up (the suggestion strip): still covered.
    assertTrue(AstryxTabsLogic.imeCoversBarAfter(current = true, imeBottomPx = 960, settled = false))
    assertTrue(AstryxTabsLogic.imeCoversBarAfter(current = true, imeBottomPx = 960, settled = true))
    // A hide's start (end state: no IME): the bar is back before the IME uncovers it.
    assertFalse(AstryxTabsLogic.imeCoversBarAfter(current = true, imeBottomPx = 0, settled = false))
    assertFalse(AstryxTabsLogic.imeCoversBarAfter(current = true, imeBottomPx = 0, settled = true))
  }

  @Test
  fun aHardwareKeyboardWithNoOnScreenImeKeepsTheBar() {
    // No bottom IME inset (a hardware keyboard with the on-screen IME off, or a floating IME) never covers the bar.
    assertFalse(AstryxTabsLogic.imeCoversBarAfter(current = false, imeBottomPx = 0, settled = true))
    assertFalse(AstryxTabsLogic.imeRemovesBar(TabBarKind.BAR, imeCoversBar = false))
  }

  @Test
  fun aDockedImeRemovesTheBarButNotTheRailAndTheContentInsetsDropTheBar() {
    assertTrue(AstryxTabsLogic.imeRemovesBar(TabBarKind.BAR, imeCoversBar = true))
    assertFalse(AstryxTabsLogic.imeRemovesBar(TabBarKind.RAIL, imeCoversBar = true))
    // The IME-up layout: the bar (and its accessory) out, the content keeps only the system inset at the bottom.
    val system = TabInsets(24f, 0f, 48f, 0f)
    assertEquals(TabInsets(24f, 0f, 48f, 0f), AstryxTabsLogic.contentInsets(system, TabBarKind.BAR, true, 128f, 0f, false))
  }

  @Test
  fun aDockedImeRemovesTheAccessoryBesideTheRailTooAndTheContentInsetsDropIt() {
    // The rail stays, but the bottom accessory docks at the window's bottom edge, under the IME: it leaves with the IME.
    assertFalse(AstryxTabsLogic.imeRemovesBar(TabBarKind.RAIL, imeCoversBar = true))
    assertTrue(AstryxTabsLogic.imeRemovesAccessory(imeCoversBar = true))
    assertFalse(AstryxTabsLogic.imeRemovesAccessory(imeCoversBar = false))
    val system = TabInsets(24f, 0f, 48f, 0f)
    val withAccessory = AstryxTabsLogic.contentInsets(system, TabBarKind.RAIL, false, 0f, 56f, false)
    val imeUp = AstryxTabsLogic.contentInsets(system, TabBarKind.RAIL, false, 0f, 0f, false)
    assertEquals(48f + 56f, withAccessory.bottom)
    // The IME-up layout beside the rail: only the system inset at the bottom; the rail's side is unchanged.
    assertEquals(48f, imeUp.bottom)
    assertEquals(withAccessory.left, imeUp.left)
    assertEquals(withAccessory.right, imeUp.right)
  }

}

class AstryxBarHideOnScrollTest {
  private fun hider(behavior: String) = AstryxBarHideOnScroll(slopPx = 20).also { it.behavior = behavior }

  @Test
  fun automaticAndNeverNeverHide() {
    for (behavior in listOf("automatic", "never")) {
      val h = hider(behavior)
      assertFalse(h.onScroll(500, 500))
      assertFalse(h.hidden)
    }
  }

  @Test
  fun onScrollDownHidesPastTheSlopAndShowsOnTheWayBack() {
    val h = hider("onScrollDown")
    assertFalse(h.onScroll(10, 10)) // within the slop
    assertTrue(h.onScroll(40, 30))
    assertTrue(h.hidden)
    assertFalse(h.onScroll(30, -10))
    assertTrue(h.onScroll(5, -25))
    assertFalse(h.hidden)
  }

  @Test
  fun directionChangeStartsOver() {
    val h = hider("onScrollDown")
    h.onScroll(15, 15)
    h.onScroll(10, -5) // travel restarts at -5
    assertFalse(h.onScroll(25, 15)) // +15 from the restart: within the slop
    assertTrue(h.onScroll(40, 15))
    assertTrue(h.hidden)
  }

  @Test
  fun onScrollUpIsTheReverse() {
    val h = hider("onScrollUp")
    assertFalse(h.onScroll(400, 400)) // scrolling down shows (already shown)
    assertTrue(h.onScroll(370, -30))
    assertTrue(h.hidden)
    assertTrue(h.onScroll(400, 30))
    assertFalse(h.hidden)
  }

  @Test
  fun theTopAlwaysShows() {
    val h = hider("onScrollDown")
    h.onScroll(100, 100)
    assertTrue(h.hidden)
    assertTrue(h.onScroll(0, -3))
    assertFalse(h.hidden)
  }

  // Visual QA (Android builds 86–87, API 36): scroll a pushed page until the bar hides, press Back, and the bar stayed
  // hidden on every tab. The pop re-resolves the tab's scroll target to the root list at offset 0, which sends no scroll
  // sample; the host now resets on the target change of the selected tab, as AstryxTabsHostView.onTabTargetChanged does.
  @Test
  fun aTargetChangeOnTheSelectedTabShowsAScrollHiddenBar() {
    val h = hider("onScrollDown")
    var barHiddenByScroll = false
    fun scroll(offset: Int, delta: Int) {
      if (h.onScroll(offset, delta)) barHiddenByScroll = h.hidden
    }
    fun targetChanged(isSelected: Boolean) {
      if (!AstryxTabsLogic.targetChangeShowsBar(isSelected)) return
      h.reset()
      barHiddenByScroll = false
    }
    scroll(300, 300) // the pushed page scrolls: the bar hides
    assertTrue(barHiddenByScroll)
    targetChanged(isSelected = false) // another tab's target going away changes nothing
    assertTrue(barHiddenByScroll)
    assertTrue(h.hidden)
    targetChanged(isSelected = true) // Back: the root list is the target again
    assertFalse(barHiddenByScroll)
    assertFalse(h.hidden)
    // Hide-on-scroll starts over on the root list: one step within the slop keeps the bar.
    scroll(10, 10)
    assertFalse(barHiddenByScroll)
  }

  // A visual review case: scrolling the tab ROOT hid the bar, a
  // push and Back left it hidden. Fragment transitions end without a layout pass, so the tab's scroll target stayed on
  // the view resolved while the transition ran, and popping back re-attached the very same root list: no target change.
  // The stack's settle now tells the tab screen (AstryxTabsHostView.onTabStackSettled), whatever the target resolves to.
  @Test
  fun aStackSettleOnTheSelectedTabShowsTheBarEvenForTheSameTarget() {
    val h = hider("onScrollDown")
    var barHiddenByScroll = false
    val rootList = Any()
    var target: Any? = rootList
    fun scroll(offset: Int, delta: Int) {
      if (h.onScroll(offset, delta)) barHiddenByScroll = h.hidden
    }
    fun targetResolved(next: Any?, isSelected: Boolean) {
      if (next === target) return // the same view again: AstryxScrollTarget reports no change
      target = next
      if (!AstryxTabsLogic.targetChangeShowsBar(isSelected)) return
      h.reset()
      barHiddenByScroll = false
    }
    fun stackSettled(isSelected: Boolean) {
      if (!AstryxTabsLogic.stackSettleShowsBar(isSelected)) return
      h.reset()
      barHiddenByScroll = false
    }
    scroll(900, 900) // the root list scrolls: the bar hides
    assertTrue(barHiddenByScroll)
    stackSettled(isSelected = false) // another tab's stack changes nothing
    assertTrue(barHiddenByScroll)
    targetResolved(rootList, isSelected = true) // push then Back: the same root list re-attached, no target change
    assertTrue(barHiddenByScroll)
    stackSettled(isSelected = true) // the pop settled: the bar shows, the root list still scrolled
    assertFalse(barHiddenByScroll)
    assertFalse(h.hidden)
    assertTrue(target === rootList)
    // Hide-on-scroll starts over: one step within the slop keeps the bar, a scroll down past it hides it again.
    scroll(910, 10)
    assertFalse(barHiddenByScroll)
    scroll(940, 30)
    assertTrue(barHiddenByScroll)
  }

  // At the list top (offset 0, or below it in a pull or overscroll) a hidden bar always shows, with or without travel.
  @Test
  fun aSampleAtTheTopWhileHiddenShowsTheBar() {
    for (behavior in listOf("onScrollDown", "onScrollUp")) {
      val h = hider(behavior)
      if (behavior == "onScrollDown") h.onScroll(500, 500) else { h.onScroll(500, 500); h.onScroll(400, -100) }
      assertTrue(behavior, h.hidden)
      assertTrue(behavior, h.onScroll(0, 0))
      assertFalse(behavior, h.hidden)
    }
    val pulled = hider("onScrollDown")
    pulled.onScroll(500, 500)
    assertTrue(pulled.hidden)
    assertTrue(pulled.onScroll(-40, -540)) // an overscroll past the top
    assertFalse(pulled.hidden)
    assertFalse(pulled.onScroll(-10, 30)) // still above the top: stays shown even scrolling "down"
    assertFalse(pulled.hidden)
  }

  @Test
  fun switchingToNeverShowsAndResetShows() {
    val h = hider("onScrollDown")
    h.onScroll(100, 100)
    h.behavior = "never"
    assertFalse(h.hidden)
    h.behavior = "onScrollDown"
    h.onScroll(200, 100)
    assertTrue(h.hidden)
    h.reset()
    assertFalse(h.hidden)
  }
  // Material 3 sizes a destination's 64 × 32 dp active indicator in a Runnable its item view posts from onSizeChanged
  // (the indicator view is 0 × 0 until then); React Native runs no layout pass for it, so the host lays the bar out once
  // more after a destination's size changes. Without it the indicator kept its 0 × 0 centre position and drew from the
  // icon's middle, clipped by the content column: a small square (Android full-screen Notes feed, API 36).
  @Test
  fun aDestinationSizeChangeNeedsASecondBarPass() {
    // First real sizes (from none, or from 0 × 0 item views): another pass.
    assertTrue(AstryxTabsLogic.destinationSizesChanged(null, listOf(442, 442)))
    assertTrue(AstryxTabsLogic.destinationSizesChanged(listOf(0, 0), listOf(442, 442)))
    // A resize, a destination added or removed: another pass.
    assertTrue(AstryxTabsLogic.destinationSizesChanged(listOf(442, 442), listOf(294, 294, 294)))
    assertTrue(AstryxTabsLogic.destinationSizesChanged(listOf(442, 442), listOf(500, 384)))
    // The same sizes (the second pass itself): none, so the passes end.
    assertFalse(AstryxTabsLogic.destinationSizesChanged(listOf(442, 442), listOf(442, 442)))
    // Unsized item views (no layout yet) or no destinations: nothing to size.
    assertFalse(AstryxTabsLogic.destinationSizesChanged(null, listOf(0, 0)))
    assertFalse(AstryxTabsLogic.destinationSizesChanged(null, emptyList()))
  }

}
