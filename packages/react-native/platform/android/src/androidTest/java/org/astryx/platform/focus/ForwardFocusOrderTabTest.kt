// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: Tab through a feed post inside a scroll view, mounted as React Native mounts it: the post's root view
// only draws a background, so the post's controls are its siblings in the list's content view, and the background view
// spans the whole post. The window out of touch mode (a hardware keyboard). The window sorts the content view's
// children into rows; the background view puts every control of the post in its row, so Tab went photo, Like, author,
// Comment, Share, More options (by start edge alone). With ForwardFocusOrder installed on the window for the scroll
// views in the test's screen (as a stack screen installs it), Tab goes author, More options, photo, Like, Comment,
// Share, then the control after the list, and Shift+Tab goes back the same way. Tab from a control before the list
// takes the author; Shift+Tab from a control outside the screen (a tab bar) takes Share; Shift+Tab from a list's first
// view leaves the list even when a row below starts further to the start; a list whose layout direction differs from
// the window's (either way) reads each row from its own start edge; a held Tab moves one stop per repeat, and a held
// Tab onto a view that handles Tab itself (a WebView) stays there and that view gets every repeat; an app's own
// `nextFocusForward` link wins. This scroll view is no React Native scroll view, so the search into clipped rows
// (Fabric) is not part of this test: emulator evidence.
// Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Context
import android.content.Intent
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ScrollView
import androidx.test.platform.app.InstrumentationRegistry
import org.astryx.platform.web.AstryxWebTestActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class ForwardFocusOrderTabTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity

  /** The test's screen: ForwardFocusOrder takes the window's unhandled Tab presses for the scroll views in it. */
  private class Host(context: Context) : FrameLayout(context)

  /** A view that handles Tab itself (as a WebView does): it takes every Tab event and counts the repeats and releases. */
  private class TabEater(context: Context) : View(context) {
    var repeats = 0
    var releases = 0

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
      if (event.keyCode != KeyEvent.KEYCODE_TAB) return super.dispatchKeyEvent(event)
      if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount > 0) repeats++
      if (event.action == KeyEvent.ACTION_UP) releases++
      return true
    }
  }

  private companion object {
    const val SCREEN_TAG = "forward-focus-order-test-screen"

    /** The scope a stack screen gives, for the test's screen: it holds nothing, so the window is not kept alive. */
    fun inTestScreen(scroller: ViewGroup): Boolean = generateSequence(scroller.parent) { it.parent }.any { (it as? View)?.tag == SCREEN_TAG }
  }

  private fun guard(post: Mounted) {
    instrumentation.runOnMainSync {
      post.host.tag = SCREEN_TAG
      ForwardFocusOrder.install(activity.window.decorView, activity.root, ::inTestScreen)
    }
  }

  private class Mounted(val host: Host, val bar: View, val before: View, val author: View, val more: View, val photo: View, val like: View, val comment: View, val share: View, val after: View)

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

  private fun mount(withAfter: Boolean = true, moreEatsTab: Boolean = false): Mounted {
    lateinit var mounted: Mounted
    instrumentation.runOnMainSync {
      val context = activity
      fun control(id: Int) = View(context).apply { this.id = id; isFocusable = true }
      val host = Host(context)
      val scroll = ScrollView(context)
      val content = FrameLayout(context)
      fun put(view: View, left: Int, top: Int, width: Int, height: Int) =
          content.addView(view, FrameLayout.LayoutParams(width, height).apply { leftMargin = left; topMargin = top })
      // The post's background view (its root, which only draws a fill), then its controls beside it.
      put(View(context), 0, 0, 1080, 1450)
      val author = control(1).also { put(it, 32, 30, 922, 137) }
      val more = (if (moreEatsTab) TabEater(context).apply { id = 2; isFocusable = true } else control(2)).also { put(it, 965, 30, 94, 95) }
      val photo = control(3).also { put(it, 0, 520, 1080, 810) }
      val like = control(4).also { put(it, 21, 1255, 339, 94) }
      val comment = control(5).also { put(it, 371, 1255, 339, 94) }
      val share = control(6).also { put(it, 842, 1255, 95, 94) }
      scroll.addView(content, ViewGroup.LayoutParams(1080, 1450))
      val before = control(8)
      host.addView(before, FrameLayout.LayoutParams(216, 150))
      host.addView(scroll, FrameLayout.LayoutParams(1080, 1500).apply { topMargin = 200 })
      val after = control(7)
      if (withAfter) host.addView(after, FrameLayout.LayoutParams(216, 150).apply { topMargin = 1750 })
      activity.root.addView(host, FrameLayout.LayoutParams(1080, 1900))
      // A control outside the screen, below it (a tab bar).
      val bar = control(9)
      activity.root.addView(bar, FrameLayout.LayoutParams(216, 150).apply { topMargin = 1950 })
      mounted = Mounted(host, bar, before, author, more, photo, like, comment, share, after)
    }
    instrumentation.waitForIdleSync()
    return mounted
  }

  private fun focus(view: View) {
    var taken = false
    instrumentation.runOnMainSync { taken = view.requestFocus() }
    instrumentation.waitForIdleSync()
    assertTrue("${view.id} takes the focus", taken)
  }

  private fun press(shift: Boolean = false): Int? {
    val meta = if (shift) KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON else 0
    instrumentation.sendKeySync(KeyEvent(0, 0, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, 0, meta))
    instrumentation.sendKeySync(KeyEvent(0, 0, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_TAB, 0, meta))
    instrumentation.waitForIdleSync()
    var id: Int? = null
    instrumentation.runOnMainSync { id = activity.window.decorView.findFocus()?.id }
    return id
  }

  @Test
  fun controlWithoutTheGuardTheWindowReadsThePostByStartEdgeAlone() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    focus(post.photo)
    val walk = (0 until 5).map { press() }
    assertEquals(listOf(post.like.id, post.author.id, post.comment.id, post.share.id, post.more.id), walk)
  }

  @Test
  fun tabReadsThePostInReadingOrderThenLeavesTheList() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    guard(post)
    focus(post.author)
    val walk = (0 until 6).map { press() }
    assertEquals(listOf(post.more.id, post.photo.id, post.like.id, post.comment.id, post.share.id, post.after.id), walk)
  }

  @Test
  fun shiftTabReadsThePostBackwards() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    guard(post)
    focus(post.share)
    val walk = (0 until 5).map { press(shift = true) }
    assertEquals(listOf(post.comment.id, post.like.id, post.photo.id, post.more.id, post.author.id), walk)
  }

  @Test
  fun tabIntoTheListFromAControlBeforeItLandsOnTheFirstViewInReadingOrder() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    guard(post)
    focus(post.before)
    assertEquals("Tab into the list takes the post's author, not its photo", post.author.id, press())
  }

  @Test
  fun anAppsNextFocusForwardLinkWins() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    guard(post)
    instrumentation.runOnMainSync { post.author.nextFocusForwardId = post.share.id }
    focus(post.author)
    assertEquals("Tab follows the app's link", post.share.id, press())
    assertEquals("Shift+Tab follows the link back", post.author.id, press(shift = true))
  }

  @Test
  fun shiftTabFromAControlOutsideTheScreenEntersTheListAtItsLastView() {
    instrumentation.setInTouchMode(false)
    val post = mount(withAfter = false)
    guard(post)
    focus(post.bar)
    val walk = (0 until 3).map { press(shift = true) }
    assertEquals(listOf(post.share.id, post.comment.id, post.like.id), walk)
  }

  /**
   * A scroll view with React Native's rule for Shift+Tab (Fabric's FocusBackward): when the window's previous focus lies
   * outside the scroll view, it takes a focusable view inside whose start edge is before the focused one's, at any
   * height (here, the first such view in the window's order).
   */
  private class FabricLikeScrollView(context: Context) : ScrollView(context) {
    override fun focusSearch(focused: View?, direction: Int): View? {
      val next = super.focusSearch(focused, direction)
      if (focused == null || direction != View.FOCUS_BACKWARD || next == null || generateSequence(next.parent) { it.parent }.any { it === this }) return next
      val from = IntArray(2).also { focused.getLocationInWindow(it) }
      return ArrayList<View>().also { addFocusables(it, direction) }.firstOrNull { it !== focused && IntArray(2).also { at -> it.getLocationInWindow(at) }[0] < from[0] } ?: next
    }
  }

  @Test
  fun shiftTabFromAListsFirstViewLeavesItWhenARowBelowStartsFurtherToTheStart() {
    instrumentation.setInTouchMode(false)
    lateinit var player: View
    lateinit var channel: View
    lateinit var like: View
    lateinit var host: Host
    instrumentation.runOnMainSync {
      val context = activity
      fun control(id: Int) = View(context).apply { this.id = id; isFocusable = true }
      host = Host(context)
      player = control(21)
      host.addView(player, FrameLayout.LayoutParams(1080, 300))
      val scroll = FabricLikeScrollView(context)
      val content = FrameLayout(context)
      // The channel row starts 24 px in; the actions row below it is a horizontal row scrolled so its first child
      // (Like) starts at 0.
      channel = control(22)
      content.addView(channel, FrameLayout.LayoutParams(300, 120).apply { leftMargin = 24 })
      val actions = android.widget.HorizontalScrollView(context)
      val row = android.widget.LinearLayout(context)
      like = control(23)
      row.addView(like, android.widget.LinearLayout.LayoutParams(300, 100))
      row.addView(control(24), android.widget.LinearLayout.LayoutParams(300, 100))
      row.addView(control(25), android.widget.LinearLayout.LayoutParams(300, 100))
      actions.addView(row)
      content.addView(actions, FrameLayout.LayoutParams(1080, 100).apply { topMargin = 150 })
      scroll.addView(content, ViewGroup.LayoutParams(1080, 400))
      host.addView(scroll, FrameLayout.LayoutParams(1080, 600).apply { topMargin = 320 })
      activity.root.addView(host, FrameLayout.LayoutParams(1080, 1000))
    }
    instrumentation.waitForIdleSync()
    focus(channel)
    assertEquals("control: React Native's rule takes Like, below", like.id, press(shift = true))
    instrumentation.runOnMainSync {
      host.tag = SCREEN_TAG
      ForwardFocusOrder.install(activity.window.decorView, activity.root, ::inTestScreen)
    }
    focus(channel)
    assertEquals("with the guard: the view before the scroll view", player.id, press(shift = true))
  }

  @Test
  fun oneListenerPerWindowRemovedWithItsLastOwner() {
    instrumentation.runOnMainSync {
      val decor = activity.window.decorView
      val first = View(activity)
      val second = View(activity)
      val otherRoot = FrameLayout(activity)
      val third = View(activity)
      val inScope: (ViewGroup) -> Boolean = { true }
      ForwardFocusOrder.install(decor, first, inScope)
      ForwardFocusOrder.install(decor, second, inScope)
      assertEquals("two stack screens in one window share one listener", 2, ForwardFocusOrder.ownersOn(decor))
      ForwardFocusOrder.install(otherRoot, third, inScope)
      assertEquals("another window root gets its own", 1, ForwardFocusOrder.ownersOn(otherRoot))
      ForwardFocusOrder.uninstall(decor, first)
      assertEquals("one screen detached: the listener stays for the other", 1, ForwardFocusOrder.ownersOn(decor))
      ForwardFocusOrder.uninstall(decor, second)
      assertEquals("the last screen detached: the listener is gone", 0, ForwardFocusOrder.ownersOn(decor))
      assertEquals(1, ForwardFocusOrder.ownersOn(otherRoot))
      ForwardFocusOrder.uninstall(otherRoot, third)
    }
  }

  /**
   * A list whose layout direction differs from the window's: a row of two controls, then one below. Tab from a control
   * before the list reads the row from the list's own start edge; Shift+Tab reads it back.
   */
  private fun walkARowAgainstTheWindow(windowRtl: Boolean) {
    instrumentation.setInTouchMode(false)
    lateinit var before: View
    lateinit var right: View
    lateinit var left: View
    lateinit var below: View
    instrumentation.runOnMainSync {
      val context = activity
      fun control(id: Int) = View(context).apply { this.id = id; isFocusable = true }
      activity.window.decorView.layoutDirection = if (windowRtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
      val host = Host(context)
      before = control(31)
      host.addView(before, FrameLayout.LayoutParams(216, 150))
      val scroll = ScrollView(context).apply { layoutDirection = if (windowRtl) View.LAYOUT_DIRECTION_LTR else View.LAYOUT_DIRECTION_RTL }
      // The content takes the list's direction, as React Native's views do; the controls sit at fixed left edges.
      val content = FrameLayout(context)
      fun at(left: Int, top: Int, width: Int) = FrameLayout.LayoutParams(width, 120, android.view.Gravity.LEFT or android.view.Gravity.TOP).apply { leftMargin = left; topMargin = top }
      right = control(32)
      content.addView(right, at(700, 0, 300))
      left = control(33)
      content.addView(left, at(0, 0, 300))
      below = control(34)
      content.addView(below, at(0, 200, 1080))
      scroll.addView(content, ViewGroup.LayoutParams(1080, 400))
      host.addView(scroll, FrameLayout.LayoutParams(1080, 600).apply { topMargin = 200 })
      activity.root.addView(host, FrameLayout.LayoutParams(1080, 1000))
      host.tag = SCREEN_TAG
      ForwardFocusOrder.install(activity.window.decorView, activity.root, ::inTestScreen)
    }
    instrumentation.waitForIdleSync()
    // The list's start edge: its right in a right-to-left list (in a left-to-right window), its left otherwise.
    val (start, end) = if (windowRtl) left to right else right to left
    focus(before)
    assertEquals(listOf(start.id, end.id, below.id), (0 until 3).map { press() })
    assertEquals(listOf(end.id, start.id, before.id), (0 until 3).map { press(shift = true) })
  }

  @Test
  fun aRightToLeftListInALeftToRightWindowReadsEachRowFromItsRightEdge() = walkARowAgainstTheWindow(windowRtl = false)

  @Test
  fun aLeftToRightListInARightToLeftWindowReadsEachRowFromItsLeftEdge() = walkARowAgainstTheWindow(windowRtl = true)

  @Test
  fun aHeldTabKeepsMoving() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    guard(post)
    focus(post.author)
    // The first press moves the focus itself (the window's next is not More options); the repeats then come to the
    // listener first. Each of 5 repeats moves on one stop: 6 stops in reading order.
    // A held key's events share the press's down time (sendKeySync stamps a zero one with the current time).
    val down = android.os.SystemClock.uptimeMillis()
    instrumentation.sendKeySync(KeyEvent(down, down, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, 0, 0))
    var ids = ArrayList<Int?>()
    fun focusedId(): Int? { var id: Int? = null; instrumentation.runOnMainSync { id = activity.window.decorView.findFocus()?.id }; return id }
    instrumentation.waitForIdleSync(); ids.add(focusedId())
    for (repeat in 1..5) {
      instrumentation.sendKeySync(KeyEvent(down, android.os.SystemClock.uptimeMillis(), KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, repeat, 0))
      instrumentation.waitForIdleSync(); ids.add(focusedId())
    }
    instrumentation.sendKeySync(KeyEvent(down, android.os.SystemClock.uptimeMillis(), KeyEvent.ACTION_UP, KeyEvent.KEYCODE_TAB, 0, 0))
    instrumentation.waitForIdleSync()
    assertEquals(listOf(post.more.id, post.photo.id, post.like.id, post.comment.id, post.share.id, post.after.id), ids)
  }

  @Test
  fun aHeldTabOntoAViewThatHandlesTabStaysThereAndThatViewGetsTheRepeats() {
    instrumentation.setInTouchMode(false)
    val post = mount(moreEatsTab = true)
    guard(post)
    focus(post.author)
    // The first press is the listener's (the window's next is not More options); More options handles Tab itself.
    val down = android.os.SystemClock.uptimeMillis()
    instrumentation.sendKeySync(KeyEvent(down, down, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, 0, 0))
    instrumentation.waitForIdleSync()
    for (repeat in 1..5) instrumentation.sendKeySync(KeyEvent(down, android.os.SystemClock.uptimeMillis(), KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, repeat, 0))
    instrumentation.sendKeySync(KeyEvent(down, android.os.SystemClock.uptimeMillis(), KeyEvent.ACTION_UP, KeyEvent.KEYCODE_TAB, 0, 0))
    instrumentation.waitForIdleSync()
    var focusedId: Int? = null
    instrumentation.runOnMainSync { focusedId = activity.window.decorView.findFocus()?.id }
    val eater = post.more as TabEater
    assertEquals("the focus stays on the view that handles Tab", post.more.id, focusedId)
    assertEquals("it gets all 5 repeats", 5, eater.repeats)
    assertEquals("and the release", 1, eater.releases)
  }
}
