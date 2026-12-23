// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a list of rows as React Native mounts them through its view managers, each row a focusable press target
// with a named, non-interactive avatar at its start, and one control after the list (a tab bar's tab), the window out of
// touch mode (a hardware keyboard: Tab). React Native's view manager makes an `accessible` view keyboard-focusable, so an
// avatar mounted `accessible` is a Tab stop of its own: each row takes two stops, and the list's last stop is the small
// avatar at the row's start edge. A React Native scroll view then takes Tab from that avatar back to a control to its
// end side higher up the list, so Tab never leaves the list. The avatar mounts with the props
// src/internal/screenReaderElement.ts gives it on Android 9 and later (`AVATAR_ON_ANDROID`): it is no Tab stop, Tab goes
// from row to row and from the last row to the control after the list, and its accessibility node is
// screenReaderFocusable with its name and takes no input focus. Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through
// `am instrument`.
package org.astryx.platform.focus

import android.content.Intent
import android.os.Build
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ReactAccessibilityDelegate
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import com.facebook.soloader.SoLoader
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

internal class AvatarKeyboardFocusTest {
  /** The view props a named avatar that is not a press target mounts with (src/internal/screenReaderElement.ts). */
  private data class AvatarProps(val accessible: Boolean, val screenReaderFocusable: Boolean)

  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  /** Made after SoLoader.init: React Native's view manager reads its native feature flags when it is constructed. */
  private lateinit var manager: ReactViewManager
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private lateinit var container: ReactViewGroup
  private var width = 0

  private class Mounted(val rows: List<ReactViewGroup>, val avatars: List<ReactViewGroup>, val after: ReactViewGroup)

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    manager = ReactViewManager()
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      width = activity.resources.displayMetrics.widthPixels
      val height = activity.resources.displayMetrics.heightPixels
      themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      container = ReactViewGroup(themed)
      activity.root.addView(container, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      container.layout(0, 0, width, height)
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  /** Three full-width rows (press targets, as a Pressable mounts) with an avatar at the start, then a control below them. */
  private fun mount(avatar: AvatarProps): Mounted {
    val rows = ArrayList<ReactViewGroup>()
    val avatars = ArrayList<ReactViewGroup>()
    lateinit var after: ReactViewGroup
    instrumentation.runOnMainSync {
      val rowHeight = 147
      for (i in 0 until 3) {
        val top = 200 + i * rowHeight
        val row = ReactViewGroup(themed).apply { id = 100 + i }
        manager.setFocusable(row, true)
        manager.setAccessibilityLabel(row, "Person $i")
        manager.setAccessibilityRole(row, "button")
        val face = ReactViewGroup(themed).apply { id = 200 + i }
        manager.setAccessible(face, avatar.accessible)
        manager.setScreenReaderFocusable(face, avatar.screenReaderFocusable)
        manager.setAccessibilityLabel(face, "Person $i")
        manager.setAccessibilityRole(face, "image")
        row.addView(face)
        container.addView(row)
        row.layout(0, top, width, top + rowHeight)
        face.layout(21, 21, 126, 126)
        rows.add(row)
        avatars.add(face)
      }
      after = ReactViewGroup(themed).apply { id = 300 }
      manager.setFocusable(after, true)
      manager.setAccessibilityLabel(after, "Home")
      container.addView(after)
      after.layout(0, 1200, width / 5, 1400)
    }
    instrumentation.waitForIdleSync()
    return Mounted(rows, avatars, after)
  }

  private fun focused(): View? {
    var view: View? = null
    instrumentation.runOnMainSync { view = activity.window.decorView.findFocus() }
    return view
  }

  private fun focus(view: View) {
    var taken = false
    instrumentation.runOnMainSync { taken = view.requestFocus() }
    instrumentation.waitForIdleSync()
    assertTrue("${view.id} takes the focus", taken)
  }

  /** Presses Tab [count] times (a hardware keyboard's key event, through the window) and returns each focused view's id. */
  private fun tabWalk(count: Int): List<Int?> =
      (0 until count).map {
        instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
        instrumentation.waitForIdleSync()
        focused()?.id
      }

  @Test
  fun controlAnAvatarMountedAccessibleIsATabStopOfItsOwn() {
    instrumentation.setInTouchMode(false)
    val list = mount(AvatarProps(accessible = true, screenReaderFocusable = false))
    focus(list.rows[0])
    val walk = tabWalk(2)
    assertEquals("Tab goes from the row to its own avatar (walk $walk)", list.avatars[0].id, walk[0])
  }

  @Test
  fun tabMovesRowToRowAndLeavesTheListAfterTheLastRow() {
    instrumentation.setInTouchMode(false)
    val list = mount(AVATAR_ON_ANDROID)
    list.avatars.forEach { assertFalse("avatar ${it.id} is not keyboard-focusable", it.isFocusable) }
    focus(list.rows[0])
    val walk = tabWalk(3)
    assertEquals("one Tab stop per row, then the control after the list (walk $walk)", listOf(list.rows[1].id, list.rows[2].id, list.after.id), walk)
    assertFalse("no Tab lands on an avatar (walk $walk)", walk.any { id -> list.avatars.any { it.id == id } })
  }

  @Test
  fun theAvatarNodeIsScreenReaderFocusableWithItsName() {
    assumeTrue("screen-reader focusability needs API 28", Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
    val list = mount(AVATAR_ON_ANDROID)
    val face = list.avatars[1]
    var node: AccessibilityNodeInfoCompat? = null
    instrumentation.runOnMainSync { node = AccessibilityNodeInfoCompat.wrap(face.createAccessibilityNodeInfo()) }
    val info = node!!
    assertTrue("the avatar is a screen-reader element", info.isScreenReaderFocusable)
    assertEquals("Person 1", info.contentDescription?.toString())
    var reachable = false
    instrumentation.runOnMainSync { reachable = ReactAccessibilityDelegate.isAccessibilityFocusable(info, face) }
    assertTrue("React Native's accessibility delegate counts the avatar as accessibility-focusable", reachable)
    assertFalse("the avatar takes no input focus", info.isFocusable)
  }

  private companion object {
    val AVATAR_ON_ANDROID = AvatarProps(accessible = false, screenReaderFocusable = true)
  }
}
