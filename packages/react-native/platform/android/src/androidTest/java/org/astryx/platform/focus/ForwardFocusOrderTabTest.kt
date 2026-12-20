// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: Tab through a feed post inside a scroll view, mounted as React Native mounts it: the post's root view
// only draws a background, so the post's controls are its siblings in the list's content view, and the background view
// spans the whole post. The window out of touch mode (a hardware keyboard). The window sorts the content view's
// children into rows; the background view puts every control of the post in its row, so Tab went photo, Like, author,
// Comment, Share, More options (by start edge alone). Under a host that hands unhandled Tab presses to
// ForwardFocusOrder (as a stack screen does), Tab goes author, More options, photo, Like, Comment, Share, then the
// control after the list, and Shift+Tab goes back the same way. This scroll view is no React Native scroll view, so the
// search into clipped rows (Fabric) is not part of this test: emulator evidence.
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

  /** A host that hands unhandled Tab presses to ForwardFocusOrder, as AstryxStackScreenView does. */
  private class Host(context: Context) : FrameLayout(context) {
    var guarded = true

    override fun dispatchKeyEvent(event: KeyEvent): Boolean = super.dispatchKeyEvent(event) || (guarded && ForwardFocusOrder.moveFocus(this, event))
  }

  private class Mounted(val host: Host, val before: View, val author: View, val more: View, val photo: View, val like: View, val comment: View, val share: View, val after: View)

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

  private fun mount(): Mounted {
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
      val more = control(2).also { put(it, 965, 30, 94, 95) }
      val photo = control(3).also { put(it, 0, 520, 1080, 810) }
      val like = control(4).also { put(it, 21, 1255, 339, 94) }
      val comment = control(5).also { put(it, 371, 1255, 339, 94) }
      val share = control(6).also { put(it, 842, 1255, 95, 94) }
      scroll.addView(content, ViewGroup.LayoutParams(1080, 1450))
      val before = control(8)
      host.addView(before, FrameLayout.LayoutParams(216, 150))
      host.addView(scroll, FrameLayout.LayoutParams(1080, 1500).apply { topMargin = 200 })
      val after = control(7)
      host.addView(after, FrameLayout.LayoutParams(216, 150).apply { topMargin = 1750 })
      activity.root.addView(host, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      mounted = Mounted(host, before, author, more, photo, like, comment, share, after)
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
    instrumentation.runOnMainSync { post.host.guarded = false }
    focus(post.photo)
    val walk = (0 until 5).map { press() }
    assertEquals(listOf(post.like.id, post.author.id, post.comment.id, post.share.id, post.more.id), walk)
  }

  @Test
  fun tabReadsThePostInReadingOrderThenLeavesTheList() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    focus(post.author)
    val walk = (0 until 6).map { press() }
    assertEquals(listOf(post.more.id, post.photo.id, post.like.id, post.comment.id, post.share.id, post.after.id), walk)
  }

  @Test
  fun shiftTabReadsThePostBackwards() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    focus(post.share)
    val walk = (0 until 5).map { press(shift = true) }
    assertEquals(listOf(post.comment.id, post.like.id, post.photo.id, post.more.id, post.author.id), walk)
  }

  @Test
  fun tabIntoTheListFromAControlBeforeItLandsOnTheFirstViewInReadingOrder() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    focus(post.before)
    assertEquals("Tab into the list takes the post's author, not its photo", post.author.id, press())
  }

  @Test
  fun anAppsNextFocusForwardLinkWins() {
    instrumentation.setInTouchMode(false)
    val post = mount()
    instrumentation.runOnMainSync { post.author.nextFocusForwardId = post.share.id }
    focus(post.author)
    assertEquals("Tab follows the app's link", post.share.id, press())
    assertEquals("Shift+Tab follows the link back", post.author.id, press(shift = true))
  }
}
