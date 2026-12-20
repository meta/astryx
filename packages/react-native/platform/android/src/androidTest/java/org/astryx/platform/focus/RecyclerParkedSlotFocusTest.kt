// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a List recycler's slots on the main looper, the window out of touch mode (a hardware keyboard, Tab, a
// D-pad or switch access). A parked slot is laid out far above the content (top -1e6) and hidden from assistive
// technology, and keeps the row it last showed, a focusable cell included. Android's focus search ignores position
// and the accessibility tree, so the parked cell was a focus-search result (a Tab stop nobody could see). In
// AstryxInertView with `inert`, as the recycler now renders a parked slot, it is never one; a live slot's cell is.
// Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Intent
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.soloader.SoLoader
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class RecyclerParkedSlotFocusTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private lateinit var content: ReactViewGroup
  private var width = 0
  private var height = 0

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      width = activity.resources.displayMetrics.widthPixels
      height = activity.resources.displayMetrics.heightPixels
      themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      content = ReactViewGroup(themed)
      activity.root.addView(content, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      content.layout(0, 0, width, height)
    }
    instrumentation.setInTouchMode(false)
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  /** A slot showing one row with a focusable cell (a photo cell), laid out at [top] as the recycler places it. */
  private fun slot(view: ReactViewGroup, top: Int, cellId: Int): View {
    view.layout(0, top, width, top + ROW)
    val cell = ReactViewGroup(themed).apply {
      isFocusable = true
      id = cellId
      layout(0, 0, width / 3, ROW)
    }
    view.addView(cell)
    content.addView(view)
    return cell
  }

  private fun focusables(): List<View> {
    var found = emptyList<View>()
    instrumentation.runOnMainSync { found = ArrayList(activity.window.decorView.getFocusables(View.FOCUS_FORWARD)) }
    return found
  }

  @Test
  fun aParkedSlotsCellIsNeverAFocusSearchResult() {
    lateinit var live: View
    lateinit var parked: View
    lateinit var plainParked: View
    instrumentation.runOnMainSync {
      live = slot(ReactViewGroup(themed), 0, LIVE)
      // As the recycler parked a slot before: a plain view far above the content, hidden from assistive technology.
      val before = ReactViewGroup(themed).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS }
      plainParked = slot(before, PARKED_TOP, PLAIN_PARKED)
      // As it parks one now: the same, inside an inert view.
      val inert = AstryxInertView(themed).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS }
      parked = slot(inert, PARKED_TOP, PARKED)
      inert.host.inert = true
    }
    instrumentation.waitForIdleSync()
    val found = focusables()
    assertTrue("a live slot's cell is a focus-search result", live in found)
    assertTrue("a parked slot outside an inert view kept its cell as a focus-search result (the defect)", plainParked in found)
    assertFalse("a parked slot in an inert view offers no focus-search result", parked in found)

    // Tab from the live cell never reaches the inert parked cell.
    instrumentation.runOnMainSync { live.requestFocus() }
    instrumentation.waitForIdleSync()
    repeat(4) {
      instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
      instrumentation.waitForIdleSync()
      var onParked = false
      instrumentation.runOnMainSync { onParked = parked.isFocused }
      assertFalse("Tab never lands on the parked cell", onParked)
    }
  }

  @Test
  fun aSlotTakenOutOfParkingOffersItsCellAgain() {
    lateinit var cell: View
    lateinit var inert: AstryxInertView
    instrumentation.runOnMainSync {
      inert = AstryxInertView(themed)
      cell = slot(inert, PARKED_TOP, PARKED)
      inert.host.inert = true
    }
    instrumentation.waitForIdleSync()
    assertFalse(cell in focusables())
    instrumentation.runOnMainSync {
      inert.host.inert = false
      inert.layout(0, ROW, width, 2 * ROW)
    }
    instrumentation.waitForIdleSync()
    assertTrue("live again, the slot's cell is a focus-search result", cell in focusables())
  }

  private companion object {
    const val ROW = 200
    const val PARKED_TOP = -1_000_000
    const val LIVE = 0x5101
    const val PARKED = 0x5102
    const val PLAIN_PARKED = 0x5103
  }
}
