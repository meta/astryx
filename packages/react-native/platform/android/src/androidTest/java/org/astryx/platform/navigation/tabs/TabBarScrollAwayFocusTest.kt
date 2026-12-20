// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the tabs host's hide-on-scroll (`tabBarMinimizeBehavior` `onScrollDown`) and keyboard focus. Android's
// focus search ignores a translation, so a bar slid below the screen kept its tab items as Tab stops nobody could see.
// A real tabs host on the main looper: the selected tab's scroll samples slide the bar away and back; while it is away
// the bar and the accessory offer no focusable view and are out of the accessibility tree, a focus inside is cleared,
// and back on screen both return. Runs on an emulator (needs the `navigation` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.navigation.tabs

import org.astryx.platform.navigation.ReactNavigationEngine
import org.astryx.platform.scroll.AstryxScrollSample
import org.astryx.platform.seam.AstryxTabsHostSeamTabBarMinimizeBehavior
import android.content.Intent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import com.google.android.material.navigation.NavigationBarView
import com.google.android.material.navigationrail.NavigationRailView
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeFalse
import org.junit.Before
import org.junit.Test

internal class TabBarScrollAwayFocusTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var host: AstryxTabsHostView
  private lateinit var screen: AstryxTabScreenView

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.runOnMainSync {
      val themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      host = AstryxTabsHostView(themed, ReactNavigationEngine(themed))
      host.tabBarMinimizeBehavior = AstryxTabsHostSeamTabBarMinimizeBehavior.ON_SCROLL_DOWN
      screen = AstryxTabScreenView(themed)
      screen.routeKey = "feed"
      screen.title = "Feed"
      host.addReactChild(screen, 0)
      val other = AstryxTabScreenView(themed)
      other.routeKey = "groups"
      other.title = "Groups"
      host.addReactChild(other, 1)
      activity.root.addView(host, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }
    instrumentation.setInTouchMode(false)
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
  }

  private fun bar(): NavigationBarView = (0 until host.childCount).map { host.getChildAt(it) }.filterIsInstance<NavigationBarView>().single()

  /** The bar's focusable views (its tab items), as Tab's focus search collects them. */
  private fun barFocusables(): Int {
    var count = 0
    instrumentation.runOnMainSync { count = bar().getFocusables(View.FOCUS_FORWARD).size }
    return count
  }

  private fun scroll(offset: Int, delta: Int) {
    instrumentation.runOnMainSync { host.onTabScrolled(screen, AstryxScrollSample(offset, delta, 5_000, 1_000)) }
    instrumentation.waitForIdleSync()
  }

  private fun barAccessibility(): Int {
    var value = 0
    instrumentation.runOnMainSync { value = bar().importantForAccessibility }
    return value
  }

  @Test
  fun aBarScrolledAwayOffersNoTabStopAndComesBackWithItsStops() {
    var rail = false
    instrumentation.runOnMainSync { rail = bar() is NavigationRailView }
    assumeFalse("a window 600 dp wide or more shows the rail, which never hides", rail)
    val stops = barFocusables()
    assertTrue("the shown bar's tab items are Tab stops", stops >= 2)
    val accessibility = barAccessibility()

    scroll(offset = 400, delta = 400)
    assertEquals("slid away, the bar offers no Tab stop", 0, barFocusables())
    assertEquals("slid away, the bar is out of the accessibility tree", View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS, barAccessibility())

    scroll(offset = 300, delta = -100)
    assertEquals("back on screen, the bar's tab items are Tab stops again", stops, barFocusables())
    assertEquals("back on screen, the bar takes its accessibility setting back", accessibility, barAccessibility())
  }

  @Test
  fun aFocusOnTheBarLeavesItWhenItSlidesAway() {
    var rail = false
    instrumentation.runOnMainSync { rail = bar() is NavigationRailView }
    assumeFalse("a window 600 dp wide or more shows the rail, which never hides", rail)
    var focused = false
    instrumentation.runOnMainSync { focused = bar().getFocusables(View.FOCUS_FORWARD).first().requestFocus() }
    assertTrue("a tab item takes the focus out of touch mode", focused)

    scroll(offset = 400, delta = 400)
    var inside = true
    instrumentation.runOnMainSync { inside = bar().hasFocus() }
    assertFalse("the focus left the bar as it slid away", inside)
  }
}
