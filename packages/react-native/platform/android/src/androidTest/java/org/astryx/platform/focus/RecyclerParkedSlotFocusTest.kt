// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a List recycler's slots on the main looper, the window out of touch mode (a hardware keyboard, Tab, a
// D-pad or switch access). A parked slot is laid out far above the content (top -1e6) and hidden from assistive
// technology, and keeps the row it last showed, a focusable cell included. Android's focus search ignores position
// and the accessibility tree, so the parked cell was a focus-search result (a Tab stop nobody could see). In
// AstryxInertView with `inert`, as the recycler now renders a parked slot, it is never one; a live slot's cell is.
// React Native's scroll view answers a search that leaves it with a view from Fabric's tree, which can be the parked
// cell; from a live slot (an AstryxInertView too) the search then goes on outside the list, so Shift+Tab, Up, Tab and
// Down leave the list instead of moving nothing.
// Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ScrollView
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.soloader.SoLoader
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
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
  private fun slot(view: ReactViewGroup, top: Int, cellId: Int, into: ViewGroup = content): View {
    view.layout(0, top, width, top + ROW)
    val cell = ReactViewGroup(themed).apply {
      isFocusable = true
      id = cellId
      layout(0, 0, width / 3, ROW)
    }
    view.addView(cell)
    into.addView(view)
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

  /**
   * As React Native's scroll view searches (ReactScrollView.focusSearch with its clipped-element search on): a window
   * result outside it is replaced by the view Fabric's tree offers inside it, here always [offer].
   */
  private class FabricLikeScrollView(context: Context, val offer: () -> View?) : ScrollView(context) {
    override fun focusSearch(focused: View?, direction: Int): View? {
      val next = super.focusSearch(focused, direction)
      if (next != null && findViewById<View>(next.id) != null) return next
      return offer() ?: next
    }
  }

  private fun focusable(id: Int, top: Int): ReactViewGroup =
      ReactViewGroup(themed).apply {
        isFocusable = true
        this.id = id
        layout(0, top, width / 3, top + ROW)
      }

  /**
   * A control above a list, the list (one live slot and one parked slot holding a cell; with [withHeader] a header
   * holding a control above the slot) and a control after it; with [inPage], the list sits in a page scroll view that
   * answers a leaving search the same way.
   */
  private fun listBetweenControls(liveSlot: ReactViewGroup, inPage: Boolean = false, withHeader: Boolean = false): Map<Int, View> {
    val views = HashMap<Int, View>()
    val inner = ReactViewGroup(themed)
    lateinit var parked: View
    val scroller = FabricLikeScrollView(themed) { parked }
    scroller.addView(inner)
    if (withHeader) views[HEADER] = slot(AstryxInertView(themed), 0, HEADER, into = inner)
    views[LIVE] = slot(liveSlot, if (withHeader) ROW else 0, LIVE, into = inner)
    val parkedSlot = AstryxInertView(themed).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS }
    parked = slot(parkedSlot, PARKED_TOP, PARKED, into = inner)
    parkedSlot.host.inert = true
    views[PARKED] = parked
    views[ABOVE] = focusable(ABOVE, 0).also { content.addView(it) }
    if (inPage) {
      val pageInner = ReactViewGroup(themed)
      val page = FabricLikeScrollView(themed) { parked }
      page.addView(pageInner)
      pageInner.addView(scroller)
      content.addView(page)
      page.layout(0, ROW, width, 4 * ROW)
      pageInner.layout(0, 0, width, 3 * ROW)
      scroller.layout(0, 0, width, 3 * ROW)
    } else {
      content.addView(scroller)
      scroller.layout(0, ROW, width, 4 * ROW)
    }
    inner.layout(0, 0, width, 3 * ROW)
    views[AFTER] = focusable(AFTER, 5 * ROW).also { content.addView(it) }
    return views
  }

  @Test
  fun aSearchThatLeavesTheListFromALiveRowGoesOnOutsideIt() {
    lateinit var views: Map<Int, View>
    instrumentation.runOnMainSync { views = listBetweenControls(AstryxInertView(themed)) }
    instrumentation.waitForIdleSync()
    val live = views.getValue(LIVE)
    instrumentation.runOnMainSync {
      assertSame("Up from the first live row: the control above", views[ABOVE], live.focusSearch(View.FOCUS_UP))
      assertSame("Shift+Tab: the control above", views[ABOVE], live.focusSearch(View.FOCUS_BACKWARD))
      assertSame("Down from the last live row: the control after", views[AFTER], live.focusSearch(View.FOCUS_DOWN))
      assertSame("Tab: the control after", views[AFTER], live.focusSearch(View.FOCUS_FORWARD))
    }
    for ((key, meta, expected) in listOf(
        Triple(KeyEvent.KEYCODE_TAB, KeyEvent.META_SHIFT_ON, ABOVE),
        Triple(KeyEvent.KEYCODE_DPAD_UP, 0, ABOVE),
        Triple(KeyEvent.KEYCODE_TAB, 0, AFTER),
        Triple(KeyEvent.KEYCODE_DPAD_DOWN, 0, AFTER),
    )) {
      instrumentation.runOnMainSync { live.requestFocus() }
      instrumentation.waitForIdleSync()
      press(key, meta)
      var focusedId = 0
      instrumentation.runOnMainSync { focusedId = activity.window.decorView.findFocus()?.id ?: 0 }
      assertEquals("key $key meta $meta from the live row", expected, focusedId)
    }
  }

  @Test
  fun fromTheListsHeaderAndInsideAPageScrollViewTheSearchStillLeavesTheList() {
    for (inPage in listOf(false, true)) {
      lateinit var views: Map<Int, View>
      instrumentation.runOnMainSync {
        content.removeAllViews()
        views = listBetweenControls(AstryxInertView(themed), inPage, withHeader = true)
      }
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync {
        val header = views.getValue(HEADER)
        assertSame("inPage=$inPage: Up from the header", views[ABOVE], header.focusSearch(View.FOCUS_UP))
        assertSame("inPage=$inPage: Shift+Tab from the header", views[ABOVE], header.focusSearch(View.FOCUS_BACKWARD))
        val live = views.getValue(LIVE)
        assertSame("inPage=$inPage: Down from the last live row", views[AFTER], live.focusSearch(View.FOCUS_DOWN))
        assertSame("inPage=$inPage: Up from the live row reaches the header", views[HEADER], live.focusSearch(View.FOCUS_UP))
      }
      for ((key, meta) in listOf(KeyEvent.KEYCODE_TAB to KeyEvent.META_SHIFT_ON, KeyEvent.KEYCODE_DPAD_UP to 0)) {
        instrumentation.runOnMainSync { views.getValue(HEADER).requestFocus() }
        instrumentation.waitForIdleSync()
        press(key, meta)
        var focusedId = 0
        instrumentation.runOnMainSync { focusedId = activity.window.decorView.findFocus()?.id ?: 0 }
        assertEquals("inPage=$inPage key $key meta $meta from the header", ABOVE, focusedId)
      }
    }
  }

  @Test
  fun aPlainLiveSlotGetsTheParkedCellFromTheScrollViewsSearch() {
    // The defect this covers: from a live row in a plain view, the scroll view's search offers the parked cell, which
    // refuses the focus.
    lateinit var views: Map<Int, View>
    instrumentation.runOnMainSync { views = listBetweenControls(ReactViewGroup(themed)) }
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      val live = views.getValue(LIVE)
      live.requestFocus()
      val next = live.focusSearch(View.FOCUS_UP)
      assertSame(views[PARKED], next)
      assertFalse("the parked cell refuses the focus", next!!.requestFocus())
      assertTrue(live.isFocused)
    }
  }

  private fun press(key: Int, meta: Int) {
    val now = SystemClock.uptimeMillis()
    instrumentation.sendKeySync(KeyEvent(now, now, KeyEvent.ACTION_DOWN, key, 0, meta))
    instrumentation.sendKeySync(KeyEvent(now, now, KeyEvent.ACTION_UP, key, 0, meta))
    instrumentation.waitForIdleSync()
  }

  private companion object {
    const val ROW = 200
    const val PARKED_TOP = -1_000_000
    const val LIVE = 0x5101
    const val PARKED = 0x5102
    const val PLAIN_PARKED = 0x5103
    const val ABOVE = 0x5104
    const val AFTER = 0x5105
    const val HEADER = 0x5106
  }
}
