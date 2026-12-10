// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: React Native's own JS touch targeting (TouchTargetHelper) over a real tabs host on the main looper. With
// `tabBarHidden`, the bar stays the host's last child, GONE with its frame; React Native 0.88's targeting ignores
// visibility and treats a non-React view as `auto`, so before the bar's guard (AstryxTabsHostView TouchGuardedBar,
// AstryxTabsLogic.navPointerEvents) a touch where the bar had been went to the host and app content drawn there (a
// select toolbar) got nothing. Runs on an emulator (needs the `navigation` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.navigation.tabs

import org.astryx.platform.navigation.ReactNavigationEngine
import android.content.Intent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.TouchTargetHelper
import com.facebook.react.views.view.ReactViewGroup
import com.google.android.material.navigation.NavigationBarView
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class TabBarHiddenTouchTargetTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var host: AstryxTabsHostView
  private lateinit var content: ReactViewGroup

  @Before
  fun setUp() {
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.runOnMainSync {
      val themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      host = AstryxTabsHostView(themed, ReactNavigationEngine(themed))
      host.id = HOST_TAG
      // App content filling the tab area (as a screen's content would, the Gallery's select toolbar at its bottom).
      content = ReactViewGroup(activity)
      content.id = CONTENT_TAG
      host.addReactChild(content, 0)
      activity.root.addView(host, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }
    settle()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
  }

  /** React lays out its views (the host's content slot never moves them): the content fills the host. */
  private fun settle() {
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { content.layout(0, 0, host.width, host.height) }
    instrumentation.waitForIdleSync()
  }

  private fun bar(): NavigationBarView = (0 until host.childCount).map { host.getChildAt(it) }.filterIsInstance<NavigationBarView>().single()

  private fun jsTarget(x: Float, y: Float): Int {
    var tag = 0
    instrumentation.runOnMainSync { tag = TouchTargetHelper.findTargetTagForTouch(x, y, activity.root) }
    return tag
  }

  @Test
  fun aHiddenBarLeavesItsFrameToTheContent() {
    var barTop = 0
    instrumentation.runOnMainSync { barTop = bar().top }
    assertTrue("the bar was laid out at the bottom", barTop in 1 until host.height)
    val x = host.width / 2f
    val y = (barTop + host.height) / 2f // the middle of the bar's frame

    instrumentation.runOnMainSync { host.tabBarHidden = true }
    settle()
    instrumentation.runOnMainSync {
      assertEquals(View.GONE, bar().visibility)
      assertEquals("the hidden bar keeps its frame (the case React Native's targeting walks into)", barTop, bar().top)
    }
    assertEquals("a touch where the hidden bar was goes to the content, not the host", CONTENT_TAG, jsTarget(x, y))
  }

  @Test
  fun aShownBarStillCoversItsFrameAndTheContentKeepsTheRest() {
    var barTop = 0
    instrumentation.runOnMainSync { barTop = bar().top }
    val x = host.width / 2f
    // Above the bar: the content.
    assertEquals(CONTENT_TAG, jsTarget(x, barTop / 2f))
    // On the bar: never the content under it (its destinations are native; React sees the host, as before).
    assertEquals(HOST_TAG, jsTarget(x, (barTop + host.height) / 2f))

    // Hidden, then shown again: the bar takes its frame back.
    instrumentation.runOnMainSync { host.tabBarHidden = true }
    settle()
    instrumentation.runOnMainSync { host.tabBarHidden = false }
    settle()
    instrumentation.runOnMainSync { barTop = bar().top }
    assertEquals(HOST_TAG, jsTarget(x, (barTop + host.height) / 2f))
  }

  private companion object {
    const val HOST_TAG = 7
    const val CONTENT_TAG = 42
  }
}
