// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: keyboard focus (Tab, out of touch mode) moving through React Native scroll views in an edge-to-edge
// window, the way a screen lays them out: a vertical scroll view that fills the window and runs under the system
// navigation bar (its content padded at the bottom so the last row can scroll clear of it), with a tab bar drawn over
// its bottom and a small floating button beside it, and a horizontal row of cards (a carousel) inside it, low on the
// first screen. React Native's scroll views scroll a focused child into their own frame, and that frame includes what
// the system bars and the tab bar cover; a carousel that snaps (React Native turns snapping into paging on Android)
// does not scroll for focus at all. So a row the focus reached could sit under the navigation bar or the tab bar, and a
// card off screen. Every Tab stop here must be fully inside the window's uncovered area (the window less its system
// bar and display cutout insets, and above the tab bar) and inside every scroll view around it; the floating button
// does not count as covering. Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test
// APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Intent
import android.graphics.Rect
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.scroll.ReactHorizontalScrollView
import com.facebook.react.views.scroll.ReactScrollView
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.soloader.SoLoader
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

internal class FocusRevealTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private var width = 0
  private var height = 0
  private var density = 1f

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      width = activity.root.width
      height = activity.root.height
      density = activity.resources.displayMetrics.density
      themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
    }
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  private fun dp(value: Int): Int = (value * density).toInt()

  /** The tab bar drawn over the screen's bottom, when the screen has one. */
  private var tabBar: View? = null

  /** The window's area no system bar, display cutout or tab bar covers, in window coordinates. */
  private fun uncovered(): Rect {
    val insets = ViewCompat.getRootWindowInsets(activity.root)!!.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
    val root = activity.root.rootView
    val band = Rect(insets.left, insets.top, root.width - insets.right, root.height - insets.bottom)
    tabBar?.let { band.bottom = minOf(band.bottom, windowRect(it).top) }
    return band
  }

  private fun windowRect(view: View): Rect {
    val at = IntArray(2)
    view.getLocationInWindow(at)
    return Rect(at[0], at[1], at[0] + view.width, at[1] + view.height)
  }

  /**
   * No scroll events: this test has no React instance to send them to (its context has no event dispatcher), so every
   * scroll event counts as throttled (React Native's own throttle, against a last dispatch in the future).
   */
  private fun quiet(view: ReactScrollView) {
    view.scrollEventThrottle = 1000
    view.lastScrollDispatchTime = Long.MAX_VALUE
  }

  private fun quiet(view: ReactHorizontalScrollView) {
    view.scrollEventThrottle = 1000
    view.lastScrollDispatchTime = Long.MAX_VALUE
  }

  /** A focusable control as React Native mounts it (a ReactViewGroup), laid out as Fabric would. */
  private fun control(tag: String, left: Int, top: Int, right: Int, bottom: Int): ReactViewGroup =
      ReactViewGroup(themed).apply {
        isFocusable = true
        this.tag = tag
        layout(left, top, right, bottom)
      }

  /**
   * A screen: a vertical scroll view filling the window (under the status and navigation bars, as an edge-to-edge
   * screen's is), its content padded by the bars' insets. Rows of [rowHeight] dp; after [carouselAfter] rows, a
   * horizontal row of [cards] cards each 40% of the width, snapping when [snaps] (paging, as React Native sets it for
   * snapToInterval/snapToOffsets on Android). With [withTabBar], a tab bar drawn over the screen's bottom (above the
   * navigation bar, as a floating drawn tab bar is) and a small floating button over the content; with [elevatedBar]
   * the bar's box comes before the scroll view and is drawn over it by its elevation, as a Material bar with elevation
   * is. Returns every focusable in order.
   */
  private fun mountScreen(rows: Int, rowHeight: Int, carouselAfter: Int, cards: Int, snaps: Boolean = false, withTabBar: Boolean = false, elevatedBar: Boolean = false): List<View> {
    val focusables = ArrayList<View>()
    instrumentation.runOnMainSync {
      val band = uncovered()
      val scroll = ReactScrollView(themed).also(::quiet)
      val content = ReactViewGroup(themed)
      scroll.addView(content)
      activity.root.addView(scroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      var y = band.top
      repeat(rows) { index ->
        if (index == carouselAfter) {
          val carouselHeight = dp(120)
          val carousel = ReactHorizontalScrollView(themed).also(::quiet)
          carousel.setPagingEnabled(snaps)
          val track = ReactViewGroup(themed)
          carousel.addView(track)
          val cardWidth = width * 2 / 5
          val gap = dp(12)
          var x = gap
          repeat(cards) { card ->
            val view = control("card-$card", x, 0, x + cardWidth, carouselHeight)
            track.addView(view)
            focusables += view
            x += cardWidth + gap
          }
          track.layout(0, 0, x, carouselHeight)
          content.addView(carousel)
          carousel.layout(0, y, width, y + carouselHeight)
          y += carouselHeight
        }
        val row = control("row-$index", 0, y, width, y + dp(rowHeight))
        content.addView(row)
        focusables += row
        y += dp(rowHeight)
      }
      val barHeight = if (withTabBar) dp(80) else 0
      // The bottom padding a screen's content gets for the bars over it: the last row can scroll clear of them.
      y += height - band.bottom + barHeight
      content.layout(0, 0, width, y)
      scroll.layout(0, 0, width, height)
      if (withTabBar) {
        // Drawn after the scroll view, over its bottom: a bar with a background inside a full-screen container that
        // draws nothing (a floating bar's box), and a 48 dp floating button over the content.
        val overlay = ReactViewGroup(themed)
        val params = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        if (elevatedBar) {
          overlay.elevation = dp(3).toFloat()
          activity.root.addView(overlay, 0, params)
        } else {
          activity.root.addView(overlay, params)
        }
        overlay.layout(0, 0, width, height)
        val bar = ReactViewGroup(themed).apply { setBackgroundColor(0xFFF2F2F2.toInt()) }
        overlay.addView(bar)
        bar.layout(0, band.bottom - barHeight, width, band.bottom)
        tabBar = bar
        val button = ReactViewGroup(themed).apply { setBackgroundColor(0xFF202020.toInt()) }
        overlay.addView(button)
        button.layout(width - dp(64), band.bottom - barHeight - dp(240), width - dp(16), band.bottom - barHeight - dp(192))
      }
    }
    instrumentation.waitForIdleSync()
    return focusables
  }

  /**
   * Tabs from the first focusable as many times as there are focusables, asserting each stop is fully in sight. With
   * [everyStop] each stop is the next focusable in order; else (a snapping carousel, whose cards out of view are no
   * Tab stops on Android, as React Native's paging scroll view lists only its shown cards) each stop is a new one.
   */
  private fun tabThrough(focusables: List<View>, everyStop: Boolean = true) {
    instrumentation.setInTouchMode(false)
    // The activity's window takes input focus a moment after it starts (the previous test's window is still closing).
    val deadline = System.currentTimeMillis() + 5_000
    var windowFocused = false
    while (!windowFocused && System.currentTimeMillis() < deadline) {
      instrumentation.runOnMainSync { windowFocused = activity.hasWindowFocus() }
      if (!windowFocused) Thread.sleep(50)
    }
    // Leaving touch mode reaches the window a moment later; until then a request to focus a plain view is refused.
    var first = false
    while (!first && System.currentTimeMillis() < deadline + 5_000) {
      instrumentation.runOnMainSync { first = focusables.first().requestFocus() }
      if (!first) Thread.sleep(50)
    }
    instrumentation.waitForIdleSync()
    val hidden = ArrayList<String>()
    val seen = LinkedHashSet<Any>()
    var atLast = false
    for (step in focusables.indices) {
      if (atLast) break
      if (step > 0) instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync {
        val focused = activity.root.findFocus()
        assertNotNull("stop $step has a focused view", focused)
        if (everyStop) assertEquals("stop $step is the next control in order", focusables[step].tag, focused!!.tag)
        else assertTrue("stop $step moves on to a new control (${focused!!.tag})", seen.add(focused.tag))
        atLast = focused.tag == focusables.last().tag
        val rect = windowRect(focused)
        val band = uncovered()
        var inSight = band.contains(rect)
        var parent = focused.parent
        while (parent is View) {
          if (parent is ReactScrollView || parent is ReactHorizontalScrollView) inSight = inSight && windowRect(parent).contains(rect)
          parent = parent.parent
        }
        if (!inSight) hidden += "${focused.tag} at $rect (uncovered $band)"
      }
    }
    assertTrue("every Tab stop is fully in sight, none under a system bar or outside its scroll view: $hidden", hidden.isEmpty())
  }

  @Test
  fun tabStopsInAScreenClearTheNavigationBar() {
    val bottomInset = height - uncovered().bottom
    assumeTrue("the window runs under a navigation bar (edge-to-edge, API 35+ or an app that opts in)", bottomInset > 0)
    tabThrough(mountScreen(rows = 30, rowHeight = 56, carouselAfter = Int.MAX_VALUE, cards = 0))
  }

  @Test
  fun tabStopsInAScreenClearATabBarDrawnOverIt() {
    tabThrough(mountScreen(rows = 30, rowHeight = 56, carouselAfter = Int.MAX_VALUE, cards = 0, withTabBar = true))
  }

  @Test
  fun tabStopsInAScreenClearAnElevatedTabBarBeforeIt() {
    tabThrough(mountScreen(rows = 30, rowHeight = 56, carouselAfter = Int.MAX_VALUE, cards = 0, withTabBar = true, elevatedBar = true))
  }

  @Test
  fun tabStopsInACarouselScrollIntoView() {
    // The carousel sits near the bottom of the first screen, its cards running off the trailing edge.
    val rowsAbove = ((uncovered().height() - dp(150)) / dp(56)).coerceAtLeast(1)
    tabThrough(mountScreen(rows = rowsAbove + 6, rowHeight = 56, carouselAfter = rowsAbove, cards = 8))
  }

  @Test
  fun tabStopsInASnappingCarouselScrollIntoView() {
    val rowsAbove = ((uncovered().height() - dp(150) - dp(80)) / dp(56)).coerceAtLeast(1)
    tabThrough(mountScreen(rows = rowsAbove + 6, rowHeight = 56, carouselAfter = rowsAbove, cards = 8, snaps = true, withTabBar = true), everyStop = false)
  }
}
