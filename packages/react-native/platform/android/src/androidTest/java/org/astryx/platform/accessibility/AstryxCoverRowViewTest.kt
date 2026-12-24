// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a list row that a pinned sticky header covers in part, as the screen's cell renderer mounts it. The row
// holds a post (a view with an accessibility node of its own: a content description) with three buttons, and a plain
// container with a covered badge and a visible link. With the edge set at rest, TalkBack's tree has no covered part:
// the row leaves the badge out of its own accessibility children, and the post's node loses its covered buttons; the
// visible parts stay. The post's own delegate still builds its node, and every delegate goes back when the edge is
// cleared, when the row leaves the window (attached again, it covers again), and when it is prepared for recycling. A row with more views than the limit
// is not covered. Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through
// `am instrument`.
package org.astryx.platform.accessibility

import android.content.Intent
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.PixelUtil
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

internal class AstryxCoverRowViewTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private lateinit var list: ReactViewGroup
  private var width = 0

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      width = activity.resources.displayMetrics.widthPixels
      themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      list = ReactViewGroup(themed)
      activity.root.addView(list, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      list.layout(0, 0, width, 2000)
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  private fun leaf(label: String, top: Int, bottom: Int): ReactViewGroup =
      ReactViewGroup(themed).apply {
        contentDescription = label
        isFocusable = true
        layout(0, top, width, bottom)
      }

  /** A delegate of the post's own (as React Native sets one for a view's accessibility props): counts its node builds. */
  private class Counting : View.AccessibilityDelegate() {
    var builds = 0

    override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
      builds++
      super.onInitializeAccessibilityNodeInfo(host, info)
    }
  }

  private class Row(
      val row: AstryxCoverRowView,
      val post: ReactViewGroup,
      val like: View,
      val reply: View,
      val share: View,
      val badge: View,
      val link: View,
      val own: Counting,
  )

  /** The row (y 0–600 in px): the post (0–400) with Like 0–100, Reply 100–200, Share 300–400; a plain box with a badge 0–80 and a link 500–600. */
  private fun mountRow(): Row {
    lateinit var built: Row
    instrumentation.runOnMainSync {
      val row = AstryxCoverRowView(themed)
      val post = ReactViewGroup(themed).apply { contentDescription = "Post"; layout(0, 0, width, 400) }
      val own = Counting()
      post.accessibilityDelegate = own
      val like = leaf("Like", 0, 100)
      val reply = leaf("Reply", 100, 200)
      val share = leaf("Share", 300, 400)
      post.addView(like)
      post.addView(reply)
      post.addView(share)
      val box = ReactViewGroup(themed).apply { layout(0, 0, width, 600) }
      val badge = leaf("Badge", 0, 80)
      val link = leaf("Link", 500, 600)
      box.addView(badge)
      box.addView(link)
      row.addView(post)
      row.addView(box)
      list.addView(row)
      row.layout(0, 0, width, 600)
      built = Row(row, post, like, reply, share, badge, link, own)
    }
    instrumentation.waitForIdleSync()
    return built
  }

  /** The views the row gives TalkBack as its own accessibility children (through the plain box). */
  private fun rowChildren(row: AstryxCoverRowView): List<View> {
    val out = ArrayList<View>()
    instrumentation.runOnMainSync { row.addChildrenForAccessibility(out) }
    return out
  }

  /** How many node children the post's accessibility node has. */
  private fun postChildCount(post: View): Int {
    var count = 0
    instrumentation.runOnMainSync {
      val info = post.createAccessibilityNodeInfo()
      count = info.childCount
    }
    return count
  }

  private fun dp(px: Int): Double = PixelUtil.toDIPFromPixel(px.toFloat()).toDouble()

  private fun cover(row: AstryxCoverRowView, px: Int) {
    instrumentation.runOnMainSync { row.setCoverBottom(if (px < 0) -1.0 else dp(px)) }
  }

  @Test
  fun aCoveredPartLeavesTheTreeAndAVisiblePartStays() {
    val r = mountRow()
    assertTrue(rowChildren(r.row).containsAll(listOf(r.post, r.badge, r.link)))
    assertEquals(3, postChildCount(r.post))
    // The header's edge at 250 px: Like, Reply and the badge end above it; Share and the link do not.
    cover(r.row, 250)
    val children = rowChildren(r.row)
    assertFalse("the covered badge leaves the row's children", r.badge in children)
    assertTrue("the post and the link stay", children.containsAll(listOf(r.post, r.link)))
    assertEquals("the post's node keeps only Share", 1, postChildCount(r.post))
    assertTrue("the post's own delegate still builds its node", r.own.builds > 0)
  }

  @Test
  fun clearingTheEdgeBringsEverythingBackAndPutsThePostsDelegateBack() {
    val r = mountRow()
    cover(r.row, 250)
    assertEquals(1, postChildCount(r.post))
    cover(r.row, -1)
    assertTrue(rowChildren(r.row).containsAll(listOf(r.post, r.badge, r.link)))
    assertEquals(3, postChildCount(r.post))
    instrumentation.runOnMainSync { assertSame(r.own, r.post.accessibilityDelegate) }
  }

  @Test
  fun leavingTheWindowOrBeingRecycledUndoesTheCover() {
    val r = mountRow()
    cover(r.row, 250)
    instrumentation.runOnMainSync { list.removeView(r.row) }
    instrumentation.runOnMainSync { assertSame("detached: the post's own delegate is back", r.own, r.post.accessibilityDelegate) }
    // Attached again with the same edge, it covers again.
    instrumentation.runOnMainSync {
      list.addView(r.row)
      r.row.layout(0, 0, width, 600)
    }
    instrumentation.waitForIdleSync()
    assertFalse(r.badge in rowChildren(r.row))
    assertEquals(1, postChildCount(r.post))
    val again = mountRow()
    cover(again.row, 250)
    instrumentation.runOnMainSync { AstryxCoverRowViewManager().uncover(again.row) }
    instrumentation.runOnMainSync { assertSame(again.own, again.post.accessibilityDelegate) }
    assertEquals(3, postChildCount(again.post))
  }

  @Test
  fun aRowWithMoreViewsThanTheLimitIsNotCovered() {
    val r = mountRow()
    instrumentation.runOnMainSync {
      val many = ReactViewGroup(themed).apply { layout(0, 500, width, 600) }
      repeat(AstryxCoverRowView.MAX_NODES) { many.addView(ReactViewGroup(themed).apply { layout(0, 0, 10, 10) }) }
      r.row.addView(many)
    }
    cover(r.row, 250)
    var over = false
    instrumentation.runOnMainSync { over = r.row.overLimit }
    assertTrue("the walk stops at the limit", over)
    val children = rowChildren(r.row)
    assertTrue("nothing is covered (row children ${children.map { it.contentDescription }})", children.contains(r.badge))
    assertEquals(3, postChildCount(r.post))
  }
}
