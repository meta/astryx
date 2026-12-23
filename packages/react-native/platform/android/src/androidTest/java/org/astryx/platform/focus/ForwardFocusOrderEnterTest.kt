// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: Tab and Shift+Tab entering a list from outside it, as in a chat thread or a watch page. The list mounts
// every row (a FlatList mounts rows beyond what it shows) and is scrolled to the middle: rows above and below the screen
// are mounted, and a header drawn over the list's top covers most of the first row on screen. With ForwardFocusOrder
// installed on the window for the test's screen (as a stack screen installs it), Tab from the header's control takes the
// first row in sight (on screen and clear of the header): the rows above are ones the reader scrolled past. Shift+Tab
// from the control below the list takes the list's last row, below the screen: those rows come next going back, and
// it ends in sight (this plain scroll view scrolls a focused child into view; a React Native one has the focus reveal,
// installed on the window here as the library installs it). Runs on an emulator:
// `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Rect
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import androidx.test.platform.app.InstrumentationRegistry
import org.astryx.platform.web.AstryxWebTestActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class ForwardFocusOrderEnterTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity

  private class Host(context: Context) : FrameLayout(context)

  private companion object {
    const val SCREEN_TAG = "forward-focus-order-enter-test-screen"
    const val ROWS = 12
    const val ROW = 200
    const val LIST_TOP = 200
    const val LIST_HEIGHT = 1000
    const val HEADER = 150

    fun inTestScreen(scroller: ViewGroup): Boolean = generateSequence(scroller.parent) { it.parent }.any { (it as? View)?.tag == SCREEN_TAG }
  }

  private class Mounted(val back: View, val composer: View, val scroll: ScrollView, val rows: List<View>)

  @Before
  fun setUp() {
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

  /** The thread: [ROWS] rows of [ROW] px in a [LIST_HEIGHT] px list, a header drawn over its top, a composer below. */
  private fun mount(guarded: Boolean = true): Mounted {
    lateinit var mounted: Mounted
    instrumentation.runOnMainSync {
      val context = activity
      val host = Host(context).apply { tag = SCREEN_TAG }
      val scroll = ScrollView(context)
      val content = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
      val rows = (0 until ROWS).map { i -> View(context).apply { id = 100 + i; isFocusable = true } }
      for (row in rows) content.addView(row, LinearLayout.LayoutParams(1080, ROW))
      scroll.addView(content, ViewGroup.LayoutParams(1080, ROWS * ROW))
      // The header, before the list in the window's order and drawn over its top (raised, with a fill), holding its own
      // control (Back), as a native stack's translucent header.
      val header = FrameLayout(context).apply { setBackgroundColor(Color.WHITE); elevation = 4f }
      val back = View(context).apply { id = 1; isFocusable = true }
      header.addView(back, FrameLayout.LayoutParams(120, 120))
      host.addView(header, FrameLayout.LayoutParams(1080, HEADER).apply { topMargin = LIST_TOP })
      host.addView(scroll, FrameLayout.LayoutParams(1080, LIST_HEIGHT).apply { topMargin = LIST_TOP })
      val composer = View(context).apply { id = 2; isFocusable = true }
      host.addView(composer, FrameLayout.LayoutParams(600, 120).apply { topMargin = LIST_TOP + LIST_HEIGHT + 20 })
      activity.root.addView(host, FrameLayout.LayoutParams(1080, 1500))
      if (guarded) ForwardFocusOrder.install(activity.window.decorView, activity.root, ::inTestScreen)
      AstryxFocusReveal.install(activity.window.decorView)
      mounted = Mounted(back, composer, scroll, rows)
    }
    instrumentation.waitForIdleSync()
    // To the middle: rows 4 to 8 on screen, row 4 mostly under the header; rows 0 to 3 and 9 to 11 mounted, out of sight.
    instrumentation.runOnMainSync { mounted.scroll.scrollTo(0, 4 * ROW) }
    instrumentation.waitForIdleSync()
    return mounted
  }

  private fun focus(view: View) {
    // The first test of the class can ask before the new window has left touch mode: ask again once it has.
    var taken = false
    for (attempt in 0 until 3) {
      instrumentation.setInTouchMode(false)
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync { taken = view.requestFocus() || view.isFocused }
      instrumentation.waitForIdleSync()
      if (taken) break
    }
    assertTrue("${view.id} takes the focus", taken)
  }

  private fun press(shift: Boolean = false): View? {
    val meta = if (shift) KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON else 0
    instrumentation.sendKeySync(KeyEvent(0, 0, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, 0, meta))
    instrumentation.sendKeySync(KeyEvent(0, 0, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_TAB, 0, meta))
    instrumentation.waitForIdleSync()
    var focused: View? = null
    instrumentation.runOnMainSync { focused = activity.window.decorView.findFocus() }
    return focused
  }

  /** Whether [view] is fully on screen, clear of the header (window coordinates). */
  private fun inSight(view: View): Boolean {
    var shown = false
    instrumentation.runOnMainSync {
      val at = IntArray(2).also { view.getLocationInWindow(it) }
      val frame = Rect(at[0], at[1], at[0] + view.width, at[1] + view.height)
      val list = IntArray(2).also { (view.parent.parent as View).getLocationInWindow(it) }
      val sight = Rect(0, list[1] + HEADER, 1080, list[1] + LIST_HEIGHT)
      shown = sight.contains(frame)
    }
    return shown
  }

  @Test
  fun tabFromTheHeaderTakesTheFirstRowInSight() {
    instrumentation.setInTouchMode(false)
    val thread = mount()
    focus(thread.back)
    val entered = press()
    assertEquals("Tab takes row 5, the first clear of the header, not a mounted row above", thread.rows[5].id, entered?.id)
    assertTrue("the row is in sight", inSight(entered!!))
  }

  @Test
  fun shiftTabFromTheComposerTakesTheListsLastRowAndItEndsInSight() {
    instrumentation.setInTouchMode(false)
    val thread = mount()
    focus(thread.composer)
    val entered = press(shift = true)
    assertEquals("Shift+Tab takes row 11, the list's last row (below the screen), not row 8", thread.rows[11].id, entered?.id)
    assertTrue("the row ends in sight (the scroll view scrolls a focused child into view)", inSight(entered!!))
  }

  @Test
  fun shiftTabThenWalksTheRowsUpInOrder() {
    instrumentation.setInTouchMode(false)
    val thread = mount()
    focus(thread.composer)
    val walk = (0 until 6).map { press(shift = true)?.id }
    assertEquals(listOf(11, 10, 9, 8, 7, 6).map { thread.rows[it].id }, walk)
  }
}
