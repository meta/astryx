// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the drawn Switch's track (an AstryxGestureOwnerView, mounted through its view manager) focused from a
// hardware keyboard (the window out of touch mode), inside a scrolling page. With the props the Switch gives it on
// Android (`focusable`, src/Switch/Switch.shared.tsx), Space, Enter, numpad Enter and DPAD centre each click it once (React
// Native's click event: the Switch's onClick toggles it) and the page does not scroll; a touch never clicks it (the tap
// layer takes the tap) and a screen reader's activate stays the accessibility action, with no click. Without `focusable`
// (the Switch before) Space scrolls the page by a screen and nothing clicks, as the App's keyboard walk found. Runs on an
// emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.gestures

import android.content.Intent
import android.os.SystemClock
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.bridge.JavaOnlyArray
import com.facebook.react.bridge.JavaOnlyMap
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ReactAccessibilityDelegate
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.soloader.SoLoader
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class SwitchTrackKeyClickTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var manager: AstryxGestureOwnerViewManager
  private lateinit var page: ScrollView
  private lateinit var track: ReactViewGroup
  private var clicks = 0

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  /** A page three screens tall with the track near its top; with [keyboard], the track focused from the keyboard. */
  private fun mount(focusable: Boolean, keyboard: Boolean = true) {
    instrumentation.runOnMainSync {
      manager = AstryxGestureOwnerViewManager()
      val themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      val height = activity.resources.displayMetrics.heightPixels
      page = ScrollView(activity)
      val column = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
      track = manager.createViewInstance(themed)
      // The Switch's props: accessible (a focus stop), the switch's activate action, and on Android `focusable`.
      manager.setAccessible(track, true)
      manager.setAccessibilityActions(track, JavaOnlyArray.of(JavaOnlyMap.of("name", "activate")))
      manager.setFocusable(track, focusable)
      // React Native installs its accessibility delegate after a props update (the activate action lives there).
      ReactAccessibilityDelegate.setDelegate(track, track.isFocusable, track.importantForAccessibility)
      if (focusable) {
        assertTrue("the view manager makes a focusable view clickable", track.isClickable && track.hasOnClickListeners())
        // Counts the clicks the view manager's listener would send to JavaScript (no React instance here).
        track.setOnClickListener { clicks += 1 }
      }
      column.addView(View(activity), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 40))
      column.addView(track, LinearLayout.LayoutParams(160, 96))
      column.addView(View(activity), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 3 * height))
      page.addView(column)
      activity.root.addView(page, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }
    instrumentation.waitForIdleSync()
    if (!keyboard) return
    // A key press leaves touch mode, as a hardware keyboard does; focus then goes to the track as Tab would put it.
    instrumentation.setInTouchMode(false)
    instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_SHIFT_LEFT)
    var focused = false
    for (attempt in 0 until 20) {
      instrumentation.runOnMainSync { focused = !track.isInTouchMode && track.requestFocus() }
      if (focused) break
      SystemClock.sleep(100)
    }
    assertTrue("the track takes keyboard focus", focused)
    instrumentation.waitForIdleSync()
  }

  private fun key(code: Int) {
    instrumentation.sendKeyDownUpSync(code)
    instrumentation.waitForIdleSync()
  }

  /** The page's scroll offset once a page scroll (a smooth scroll) has had time to run. */
  private fun scrollY(): Int {
    var y = 0
    for (attempt in 0 until 10) {
      SystemClock.sleep(100)
      instrumentation.runOnMainSync { y = page.scrollY }
      if (y > 0) break
    }
    return y
  }

  @Test
  fun spaceEnterNumpadEnterAndDpadCentreClickTheFocusedTrackOnceEachAndScrollNothing() {
    mount(focusable = true)
    key(KeyEvent.KEYCODE_SPACE)
    assertEquals("Space clicks once", 1, clicks)
    key(KeyEvent.KEYCODE_ENTER)
    assertEquals("Enter clicks once", 2, clicks)
    key(KeyEvent.KEYCODE_NUMPAD_ENTER)
    key(KeyEvent.KEYCODE_DPAD_CENTER)
    assertEquals("numpad Enter and DPAD centre click once each", 4, clicks)
    assertEquals("the page does not scroll", 0, scrollY())
  }

  @Test
  fun aTouchAndAScreenReadersActivateDoNotClickTheTrack() {
    mount(focusable = true, keyboard = false)
    instrumentation.runOnMainSync {
      val now = SystemClock.uptimeMillis()
      val down = MotionEvent.obtain(now, now, MotionEvent.ACTION_DOWN, 40f, 40f, 0)
      val up = MotionEvent.obtain(now, now + 60, MotionEvent.ACTION_UP, 40f, 40f, 0)
      track.dispatchTouchEvent(down)
      track.dispatchTouchEvent(up)
      down.recycle()
      up.recycle()
    }
    instrumentation.waitForIdleSync()
    assertEquals("a touch is not a click", 0, clicks)
    instrumentation.runOnMainSync {
      // TalkBack reads the node before it acts (that builds React Native's map from the action names), then its double-tap
      // is the click action, which React Native sends as the `activate` action event instead of clicking.
      track.createAccessibilityNodeInfo().recycle()
      assertTrue(track.performAccessibilityAction(AccessibilityNodeInfoCompat.ACTION_CLICK, null))
    }
    instrumentation.waitForIdleSync()
    assertEquals("the screen reader's activate is not a click", 0, clicks)
  }

  @Test
  fun withoutFocusableSpaceScrollsThePageAndNothingClicks() {
    mount(focusable = false)
    key(KeyEvent.KEYCODE_SPACE)
    assertTrue("Space pages the scroll view down (the App's keyboard walk on build 195)", scrollY() > 0)
    assertEquals(0, clicks)
  }
}
