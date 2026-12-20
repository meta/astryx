// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the stack host on the main looper with real fragments, a scroll view (React Native's is one: it scrolls
// a focused child into sight the same way) and React Native views as rows, the window out of touch mode (a hardware
// keyboard, D-pad, Tab or switch access). A screen still mounting makes its rows focusable after it is in the window (as
// React Native does for a text once its state arrives); a window with nothing focused gives focus to the first view
// that becomes focusable, so a row far down a long list took it and the scroll view scrolled to it. The screen a change
// brings on top takes its initial focus from its own top instead: its list stays at offset 0 and the control nearest its
// top has the focus. Touch mode is unchanged (nothing takes focus), and a pop leaves the revealed screen the focus the
// platform gives it. Tab and Shift+Tab from a pushed screen never land in the screen it covers and reach every row of
// its content (screens without an app bar here), and walk the revealed screen again after a pop. Runs on an emulator
// (needs the `navigation` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.navigation.stack

import android.app.Activity
import android.content.Intent
import android.view.View
import android.view.ViewGroup
import android.widget.ScrollView
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import org.astryx.platform.navigation.AstryxNavigationEngine
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class NewScreenInitialFocusTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var host: AstryxStackHostView
  /** The context React Native gives its views (its scroll view reports scroll events through it). */
  private lateinit var themed: ThemedReactContext
  private var windowWidth = 0
  private var windowHeight = 0
  /** Rows that fill the first screen: its last row ends at the window's bottom edge. */
  private val firstRows: Int
    get() = windowHeight / ROW_PX

  /** The engine a React Native surface gives the host, minus the runtime: the activity, no mount batches (reconcile on post). */
  private inner class TestEngine : AstryxNavigationEngine {
    override val currentActivity: Activity?
      get() = activity

    override val runtime: Any? = this

    override fun storageNamespace(): String = "initial-focus-test"

    override fun observeViewBatches(onBatchEnd: () -> Unit): AutoCloseable? = null
  }

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      // The window's size (the activity's root may not be laid out yet): the host fills it.
      windowWidth = activity.resources.displayMetrics.widthPixels
      windowHeight = activity.resources.displayMetrics.heightPixels
      themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      host = AstryxStackHostView(themed, TestEngine())
      activity.root.addView(host, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  /** A row as React Native mounts it (a ReactViewGroup), laid out as Fabric would; focusable unless [later]. */
  private fun row(index: Int, later: Boolean = false): ReactViewGroup =
      ReactViewGroup(themed).apply {
        isFocusable = !later
        id = ROW_ID_BASE + index
        layout(0, index * ROW_PX, windowWidth, (index + 1) * ROW_PX)
      }

  /** A screen whose content is a column of [rows] focusable rows (no scroll view: it fits or is cut off). */
  private fun plainScreen(route: String, rows: Int): Pair<AstryxStackScreenView, List<View>> {
    val screen = AstryxStackScreenView(themed)
    screen.applyProp("routeKey", route)
    screen.applyProp("headerShown", false)
    val content = ReactViewGroup(themed)
    content.layout(0, 0, windowWidth, windowHeight)
    val made = (0 until rows).map { row(it) }
    made.forEach { content.addView(it) }
    screen.addView(content)
    return screen to made
  }

  /** A feed screen: its header's control (focusable when it mounts), its scroll view and the scroll view's rows. */
  private class Feed(val screen: AstryxStackScreenView, val header: View, val scroll: ScrollView, val rows: List<View>)

  /**
   * A screen whose content is React Native's scroll view over a long column of rows (a feed) under a header drawn over
   * it (after the scroll view in React's order, as a floating app header is): the header's control is focusable when it
   * mounts (unless [headerLater]: content that loads after the screen settles), the rows only once [becomeFocusable] runs.
   */
  private fun feedScreen(route: String, headerLater: Boolean = false, scrollHeight: Int = windowHeight): Feed {
    val screen = AstryxStackScreenView(themed)
    screen.applyProp("routeKey", route)
    screen.applyProp("headerShown", false)
    val scroll = ScrollView(themed)
    val content = ReactViewGroup(themed)
    val made = (0 until FEED_ROWS).map { row(it, later = true) }
    made.forEach { content.addView(it) }
    scroll.addView(content)
    // Laid out as Fabric does: nothing above the scroll view measures or lays it out again.
    content.measure(View.MeasureSpec.makeMeasureSpec(windowWidth, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(FEED_ROWS * ROW_PX, View.MeasureSpec.EXACTLY))
    content.layout(0, 0, windowWidth, FEED_ROWS * ROW_PX)
    scroll.layout(0, 0, windowWidth, scrollHeight)
    screen.addView(scroll)
    val header =
        ReactViewGroup(themed).apply {
          isFocusable = !headerLater
          id = HEADER_ID
          layout(windowWidth - 2 * ROW_PX, 0, windowWidth - ROW_PX, ROW_PX / 2)
        }
    screen.addView(header)
    return Feed(screen, header, scroll, made)
  }

  /** Waits until the host has no change in flight and the main looper is idle (the enter transition has ended). */
  private fun settle() {
    val deadline = System.currentTimeMillis() + SETTLE_MS
    var transitioning = true
    while (System.currentTimeMillis() < deadline) {
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync { transitioning = host.isTransitioning() }
      if (!transitioning) break
      Thread.sleep(50)
    }
    // A few frames more: the first layout of the incoming page and anything posted after it.
    Thread.sleep(300)
    instrumentation.waitForIdleSync()
  }

  /** The feed's rows become focusable, the lowest first (the order a mount batch may bring them in). */
  private fun becomeFocusable(rows: List<View>) {
    instrumentation.runOnMainSync { rows.reversed().forEach { it.isFocusable = true } }
    settle()
  }

  private fun focused(): View? {
    var view: View? = null
    instrumentation.runOnMainSync { view = activity.window.decorView.findFocus() }
    return view
  }

  private fun push(screen: AstryxStackScreenView, index: Int) {
    instrumentation.runOnMainSync { host.addScreen(screen, index) }
    settle()
  }

  /** The router pops [screen] (its `active` goes false), as JavaScript's pop does. */
  private fun pop(screen: AstryxStackScreenView) {
    instrumentation.runOnMainSync {
      screen.applyProp("active", false)
      host.markDirty()
    }
    settle()
  }

  private fun scrollY(scroll: ScrollView): Int {
    var y = 0
    instrumentation.runOnMainSync { y = scroll.scrollY }
    return y
  }

  @Test
  fun aFirstScreenStillMountingOpensAtItsTopOutOfTouchMode() {
    instrumentation.setInTouchMode(false)
    instrumentation.runOnMainSync { activity.window.decorView.findFocus()?.clearFocus() }
    val feed = feedScreen("feed")
    push(feed.screen, 0)
    becomeFocusable(feed.rows)
    assertFeedAtTop(feed)
  }

  @Test
  fun rowsTurningFocusableBeforeTheChangeSettlesTakeNoFocus() {
    instrumentation.setInTouchMode(false)
    instrumentation.runOnMainSync { activity.window.decorView.findFocus()?.clearFocus() }
    val feed = feedScreen("feed")
    instrumentation.runOnMainSync {
      host.addScreen(feed.screen, 0)
      // The push now, then the next mount batch's rows in the same turn: before the change settles.
      host.reconcile()
      feed.rows.reversed().forEach { it.isFocusable = true }
    }
    settle()
    assertFeedAtTop(feed)
  }

  @Test
  fun aPushedScreenStillMountingOpensAtItsTopOutOfTouchMode() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    // Focus far down the first screen (the control that pushes the next one, or wherever Tab left it).
    val low = rows.last()
    instrumentation.runOnMainSync { assertTrue("the low row takes focus", low.requestFocus()) }
    assertSame(low, focused())
    val feed = feedScreen("feed")
    push(feed.screen, 1)
    becomeFocusable(feed.rows)
    assertFeedAtTop(feed)
  }

  @Test
  fun aPushedScreenWhoseControlsAllAppearAfterItSettlesOpensAtItsTop() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    // Nothing in the feed is focusable when its change settles (its content loads later); then the rows, lowest first,
    // and the header's control.
    val feed = feedScreen("feed", headerLater = true)
    push(feed.screen, 1)
    instrumentation.runOnMainSync {
      feed.rows.reversed().forEach { it.isFocusable = true }
      feed.header.isFocusable = true
    }
    settle()
    // The header's control and the first row share the top edge: the start edge picks the row.
    assertFeedAtTop(feed, expected = feed.rows.first())
  }

  @Test
  fun aPushedScreenWhoseControlsAppearOnlyBelowItsFirstScreenfulStaysAtItsTop() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    val feed = feedScreen("feed", headerLater = true)
    push(feed.screen, 1)
    becomeFocusable(feed.rows.drop(firstRows + 2))
    // As a new web page leaves the focus at the document's start: nothing on the feed takes it, and the feed stays put.
    assertEquals("the feed did not scroll", 0, scrollY(feed.scroll))
    val now = focused()
    assertTrue("no row below the first screenful has the focus (got ${now?.id})", now !in feed.rows)
  }

  @Test
  fun focusMovedIntoTheAppBarOfAWaitingScreenStaysThere() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    val feed = feedScreen("feed", headerLater = true)
    push(feed.screen, 1)
    // While the feed waits for its first control, the person moves the focus into its bar: a control beside the screen's
    // view in its container, where the app bar's controls are.
    var bar: View? = null
    instrumentation.runOnMainSync {
      bar =
          ReactViewGroup(themed).apply {
            isFocusable = true
            id = BAR_ID
          }
      feed.screen.container.addView(bar)
      bar!!.layout(0, 0, ROW_PX, ROW_PX / 2)
    }
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { assertTrue("the bar's control takes focus", bar!!.requestFocus()) }
    becomeFocusable(feed.rows)
    instrumentation.runOnMainSync { feed.header.isFocusable = true }
    settle()
    assertSame("the focus stays in the bar", bar, focused())
    assertEquals("the feed did not scroll", 0, scrollY(feed.scroll))
  }

  @Test
  fun focusMovedOutOfAWaitingScreenStaysWhereItWasPut() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    val feed = feedScreen("feed", headerLater = true)
    push(feed.screen, 1)
    // While the feed waits for its first control, the person moves the focus to a control beside the stack (a pane).
    var beside: View? = null
    instrumentation.runOnMainSync {
      beside =
          ReactViewGroup(themed).apply {
            isFocusable = true
            id = BESIDE_ID
          }
      activity.root.addView(beside, FrameLayout.LayoutParams(ROW_PX, ROW_PX))
    }
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { assertTrue("the control beside the stack takes focus", beside!!.requestFocus()) }
    becomeFocusable(feed.rows)
    assertSame("the focus stays where the person put it", beside, focused())
    assertEquals("the feed did not scroll", 0, scrollY(feed.scroll))
  }

  @Test
  fun aFocusedScrollViewBesideTheStackKeepsItsFocus() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    val feed = feedScreen("feed", headerLater = true)
    push(feed.screen, 1)
    // A pane beside the stack: a scroll view with no focusable child (read-only text scrolled with the arrow keys) that
    // the person focuses while the feed waits.
    var pane: ScrollView? = null
    instrumentation.runOnMainSync {
      pane = ScrollView(themed).apply { addView(View(themed), FrameLayout.LayoutParams(ROW_PX, ROW_PX / 2)) }
      activity.root.addView(pane, FrameLayout.LayoutParams(ROW_PX, ROW_PX))
    }
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { assertTrue("the pane takes focus", pane!!.requestFocus()) }
    becomeFocusable(feed.rows)
    instrumentation.runOnMainSync { feed.header.isFocusable = true }
    settle()
    assertSame("the pane keeps its focus", pane, focused())
    assertEquals("the feed did not scroll", 0, scrollY(feed.scroll))
  }

  @Test
  fun aControlWhollyInViewInsideAScaledScreenTakesTheFocus() {
    instrumentation.setInTouchMode(false)
    instrumentation.runOnMainSync { activity.window.decorView.findFocus()?.clearFocus() }
    // The feed's screen is drawn at 90 % (a scale transform on a container): its header's control is still wholly in
    // view, at 90 % of its size.
    val feed = feedScreen("feed")
    instrumentation.runOnMainSync {
      feed.screen.scaleX = 0.9f
      feed.screen.scaleY = 0.9f
    }
    push(feed.screen, 0)
    becomeFocusable(feed.rows)
    assertFeedAtTop(feed)
  }

  @Test
  fun aControlCutOffByTheListsEdgeTakesNoFocusAndTheListStaysAtItsTop() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    // The list ends half way down its last whole row in the window, over a bottom bar: that row is cut off by the list's
    // edge. Like React Native's scroll view, the list clips its rows while it draws (the containers around it clip
    // nothing), so the window's visible rect alone shows the whole row.
    val listBottom = firstRows * ROW_PX - ROW_PX / 2
    val feed = feedScreen("feed", headerLater = true, scrollHeight = listBottom)
    instrumentation.runOnMainSync {
      feed.scroll.clipChildren = false
      val bar = ReactViewGroup(themed)
      feed.screen.addView(bar)
      bar.layout(0, listBottom, windowWidth, windowHeight)
    }
    push(feed.screen, 1)
    val cut = feed.rows[firstRows - 1]
    becomeFocusable(listOf(cut))
    assertEquals("the feed did not scroll", 0, scrollY(feed.scroll))
    assertTrue("the cut-off row has no focus", focused() !== cut)
  }

  @Test
  fun aControlThatComesIntoViewAfterItTurnedFocusableTakesTheFocus() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    instrumentation.runOnMainSync { rows.last().requestFocus() }
    val feed = feedScreen("feed", headerLater = true)
    push(feed.screen, 1)
    // The header's control turns focusable while it is still transparent (fading in), then shows: no new offer comes.
    instrumentation.runOnMainSync {
      feed.header.alpha = 0f
      feed.header.isFocusable = true
    }
    settle()
    assertTrue("a transparent control takes no focus", focused() !== feed.header)
    instrumentation.runOnMainSync { feed.header.alpha = 1f }
    settle()
    assertFeedAtTop(feed)
  }

  @Test
  fun anOuterScreenLeavesANestedStacksNewScreenItsOwnInitialFocus() {
    instrumentation.setInTouchMode(false)
    instrumentation.runOnMainSync { activity.window.decorView.findFocus()?.clearFocus() }
    // An app embedded in this one: the outer stack's screen holds a nested stack, whose first screen has nothing to focus.
    // Both screens wait for a control.
    val outer = AstryxStackScreenView(themed)
    outer.applyProp("routeKey", "outer")
    outer.applyProp("headerShown", false)
    var nested: AstryxStackHostView? = null
    instrumentation.runOnMainSync {
      val content = ReactViewGroup(themed)
      content.layout(0, 0, windowWidth, windowHeight)
      outer.addView(content)
      nested = AstryxStackHostView(themed, TestEngine())
      content.addView(nested)
      nested!!.measure(View.MeasureSpec.makeMeasureSpec(windowWidth, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(windowHeight, View.MeasureSpec.EXACTLY))
      nested!!.layout(0, 0, windowWidth, windowHeight)
    }
    push(outer, 0)
    val (base, _) = plainScreen("base", 0)
    instrumentation.runOnMainSync { nested!!.addScreen(base, 0) }
    settleHost(nested!!)
    org.junit.Assume.assumeTrue("needs animations (the push's transition)", android.animation.ValueAnimator.getDurationScale() > 0f)
    // The nested stack pushes a feed. While its change runs, a row lower in the feed is the only control in view; its top
    // control turns focusable before the change settles. The nested stack gives the feed its focus from its top; the outer
    // screen, settled long before and still waiting, takes nothing of it.
    val feed = feedScreen("feed", headerLater = true)
    val low = feed.rows[3]
    instrumentation.runOnMainSync {
      low.layout(0, 3 * ROW_PX, windowWidth / 2, 4 * ROW_PX)
      low.isFocusable = true
      nested!!.addScreen(feed.screen, 1)
      // The push is a 300 ms shared-axis transition: the feed fades in from about a third of it. Its top control turns
      // focusable two thirds in, while the lower row is already seen and before the push settles.
      nested!!.postDelayed({ feed.header.isFocusable = true }, (TOP_CONTROL_DELAY_MS * android.animation.ValueAnimator.getDurationScale()).toLong())
    }
    settleHost(nested!!)
    settle()
    assertFeedAtTop(feed)
  }

  @Test
  fun anOuterScreenFocusesItsOwnControlWhenANestedStacksNewScreenSettlesWithNone() {
    instrumentation.setInTouchMode(false)
    instrumentation.runOnMainSync { activity.window.decorView.findFocus()?.clearFocus() }
    // An app embedded in this one, beside the outer screen's own bar (a tab bar). Nothing is focusable when the outer
    // screen settles, so it waits.
    val outer = AstryxStackScreenView(themed)
    outer.applyProp("routeKey", "outer")
    outer.applyProp("headerShown", false)
    var nested: AstryxStackHostView? = null
    var bar: View? = null
    instrumentation.runOnMainSync {
      val content = ReactViewGroup(themed)
      content.layout(0, 0, windowWidth, windowHeight)
      outer.addView(content)
      nested = AstryxStackHostView(themed, TestEngine())
      content.addView(nested)
      nested!!.measure(View.MeasureSpec.makeMeasureSpec(windowWidth, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(windowHeight - ROW_PX, View.MeasureSpec.EXACTLY))
      nested!!.layout(0, 0, windowWidth, windowHeight - ROW_PX)
      bar = ReactViewGroup(themed).apply { id = BAR_ID }
      content.addView(bar)
      bar!!.layout(0, windowHeight - ROW_PX, ROW_PX, windowHeight)
    }
    push(outer, 0)
    // The nested stack shows a screen with no control (empty, read-only, a failed load) while the bar turns focusable:
    // the outer screen waits for the nested screen, then, once that settles with nothing to focus, focuses the bar.
    val (empty, _) = plainScreen("empty", 0)
    instrumentation.runOnMainSync {
      nested!!.addScreen(empty, 0)
      nested!!.reconcile()
      bar!!.isFocusable = true
    }
    settleHost(nested!!)
    settle()
    assertSame("the outer screen's own control has the focus (got ${focused()?.id})", bar, focused())
  }

  /** As [settle], for another stack host. */
  private fun settleHost(stack: AstryxStackHostView) {
    val deadline = System.currentTimeMillis() + SETTLE_MS
    var transitioning = true
    while (System.currentTimeMillis() < deadline) {
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync { transitioning = stack.isTransitioning() }
      if (!transitioning) break
      Thread.sleep(20)
    }
    Thread.sleep(300)
    instrumentation.waitForIdleSync()
  }

  private fun assertFeedAtTop(feed: Feed, expected: View = feed.header) {
    val now = focused()
    assertEquals("the feed did not scroll", 0, scrollY(feed.scroll))
    assertSame("the control nearest the new screen's top has the focus (got ${now?.id})", expected, now)
    var top = -1
    instrumentation.runOnMainSync {
      val at = IntArray(2)
      now!!.getLocationInWindow(at)
      top = at[1]
    }
    assertTrue("the focused view is in the first screenful (top $top, height $windowHeight)", top in 0 until windowHeight)
  }

  @Test
  fun aPushedScreenTakesNoFocusInTouchMode() {
    instrumentation.setInTouchMode(true)
    val (first, _) = plainScreen("first", firstRows)
    push(first, 0)
    val feed = feedScreen("feed")
    push(feed.screen, 1)
    becomeFocusable(feed.rows)
    assertNull("touch mode: nothing takes focus", focused())
    assertEquals(0, scrollY(feed.scroll))
  }

  @Test
  fun aPopLeavesTheRevealedScreenThePlatformsFocus() {
    instrumentation.setInTouchMode(false)
    val (first, rows) = plainScreen("first", firstRows)
    push(first, 0)
    val low = rows.last()
    instrumentation.runOnMainSync { low.requestFocus() }
    val feed = feedScreen("feed")
    push(feed.screen, 1)
    becomeFocusable(feed.rows)
    pop(feed.screen)
    // The revealed screen's view comes back with nothing focused in it; the platform's own search from the window's top
    // gives it a row (not necessarily the one the push left), with or without the initial focus of new screens.
    val now = focused()
    assertTrue("after the pop the focus is on the revealed screen (got ${now?.id})", now in rows)
  }

  /**
   * Presses Tab ([direction] FOCUS_FORWARD) or Shift+Tab (FOCUS_BACKWARD) [presses] times from [start], moving the focus
   * as the window's key handling does (a search from the focused view, then a request on its result); the view that has
   * the focus after each press.
   */
  private fun keyboardWalk(start: View, direction: Int, presses: Int): List<View?> {
    val focusAfter = ArrayList<View?>()
    instrumentation.runOnMainSync { start.requestFocus() }
    repeat(presses) {
      instrumentation.runOnMainSync {
        activity.window.decorView.findFocus()?.focusSearch(direction)?.requestFocus(direction)
        focusAfter.add(activity.window.decorView.findFocus())
      }
    }
    return focusAfter
  }

  @Test
  fun tabAndShiftTabNeverReachTheScreenAPushCovers() {
    instrumentation.setInTouchMode(false)
    val (first, firstRowsMade) = plainScreen("first", 4)
    push(first, 0)
    // The control that pushes the next screen has the focus, as a keyboard user leaves it.
    instrumentation.runOnMainSync { assertTrue("a first-screen row takes focus", firstRowsMade.last().requestFocus()) }
    val (second, secondRowsMade) = plainScreen("second", 3)
    push(second, 1)
    val now = focused()
    assertTrue("the pushed screen has the focus (got ${now?.id})", now in secondRowsMade)
    var coveredAttached = true
    instrumentation.runOnMainSync { coveredAttached = firstRowsMade.any { it.isAttachedToWindow } }
    assertTrue("the covered screen's views are out of the window", !coveredAttached)
    // More presses than both screens have stops: each walk wraps or stops, and never lands under the top screen.
    val presses = 3 * (secondRowsMade.size + firstRowsMade.size)
    for ((name, start, direction) in listOf(
        Triple("Tab", secondRowsMade.first(), View.FOCUS_FORWARD),
        Triple("Shift+Tab", secondRowsMade.last(), View.FOCUS_BACKWARD))) {
      val focusAfter = keyboardWalk(start, direction, presses)
      assertTrue("$name leaves the focus only on the top screen (got ${focusAfter.map { it?.id }})", focusAfter.all { it in secondRowsMade })
      assertTrue("$name reaches every row of the top screen", focusAfter.containsAll(secondRowsMade.minus(start)))
    }
  }

  @Test
  fun afterAPopTabWalksTheRevealedScreenAgain() {
    instrumentation.setInTouchMode(false)
    val (first, firstRowsMade) = plainScreen("first", 4)
    push(first, 0)
    instrumentation.runOnMainSync { firstRowsMade.last().requestFocus() }
    val (second, secondRowsMade) = plainScreen("second", 3)
    push(second, 1)
    pop(second)
    val now = focused()
    assertTrue("after the pop the focus is on the revealed screen (got ${now?.id})", now in firstRowsMade)
    val presses = 3 * firstRowsMade.size
    for ((name, start, direction) in listOf(
        Triple("Tab", firstRowsMade.first(), View.FOCUS_FORWARD),
        Triple("Shift+Tab", firstRowsMade.last(), View.FOCUS_BACKWARD))) {
      val focusAfter = keyboardWalk(start, direction, presses)
      assertTrue("$name leaves the focus only on the revealed screen (got ${focusAfter.map { it?.id }})", focusAfter.all { it in firstRowsMade })
      assertTrue("$name reaches every row of the revealed screen", focusAfter.containsAll(firstRowsMade.minus(start)))
    }
  }

  private companion object {
    const val ROW_PX = 200
    const val FEED_ROWS = 40
    const val ROW_ID_BASE = 1000
    const val HEADER_ID = 999
    const val BESIDE_ID = 998
    const val BAR_ID = 997
    const val SETTLE_MS = 5000L
    /** Two thirds into the nested stack's push transition (300 ms at a duration scale of 1), before it settles. */
    const val TOP_CONTROL_DELAY_MS = 200L
  }
}
