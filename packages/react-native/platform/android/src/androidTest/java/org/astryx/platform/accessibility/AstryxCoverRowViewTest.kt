// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a list row that a pinned sticky header covers in part, as the screen's cell renderer mounts it inside a
// scroll view. The row holds a post (a view with a node of its own) with three buttons, and a plain box with a covered
// badge and a visible link. With the edge set, the row answers through its own node provider: covered parts are not in
// its tree, the post (it crosses the edge) is a virtual node clipped to its part below the edge whose actions go to the
// post, and the visible parts are in the tree as themselves. Nothing on the post changes, its delegate included. Once
// TalkBack's focus is on a row, the list's rows give nodes back at once but add cover only after a finger touches or
// explores a row; clearing (−2) works at once. A crossing view that scrolls stays as itself; a row covered in full has an empty tree; a row over the limit is
// not covered. Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through
// `am instrument`.
package org.astryx.platform.accessibility

import android.content.Intent
import android.graphics.Rect
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeProvider
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ScrollView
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
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class AstryxCoverRowViewTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private lateinit var content: ReactViewGroup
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
      val list = StillScroll(activity)
      content = ReactViewGroup(themed)
      list.addView(content)
      activity.root.addView(list, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      list.layout(0, 0, width, 2000)
      content.layout(0, 0, width, 4000)
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  /** A scroll view that keeps the layout the test gives its content (React Native views take no measure pass). */
  private class StillScroll(context: android.content.Context) : ScrollView(context) {
    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
      setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
    }

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) = Unit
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

  private class Row(val row: AstryxCoverRowView, val post: ReactViewGroup, val own: Counting, var clicks: Int = 0)

  /** A row at `top` (600 px tall): the post (0–400) with Like 0–100, Reply 100–200, Share 300–400; a plain box with a badge 0–80 and a link 500–600. */
  private fun mountRow(top: Int = 0): Row {
    lateinit var built: Row
    instrumentation.runOnMainSync {
      val row = AstryxCoverRowView(themed)
      val post = ReactViewGroup(themed).apply { contentDescription = "Post"; layout(0, 0, width, 400) }
      val own = Counting()
      post.accessibilityDelegate = own
      post.addView(leaf("Like", 0, 100))
      post.addView(leaf("Reply", 100, 200))
      post.addView(leaf("Share", 300, 400))
      val box = ReactViewGroup(themed).apply { layout(0, 0, width, 600) }
      box.addView(leaf("Badge", 0, 80))
      box.addView(leaf("Link", 500, 600))
      row.addView(post)
      row.addView(box)
      content.addView(row)
      row.layout(0, top, width, top + 600)
      built = Row(row, post, own)
      post.setOnClickListener { built.clicks++ }
    }
    instrumentation.waitForIdleSync()
    return built
  }

  private fun dp(px: Int): Double = PixelUtil.toDIPFromPixel(px.toFloat()).toDouble()

  private fun cover(row: AstryxCoverRowView, px: Int) {
    instrumentation.runOnMainSync { row.setCoverBottom(if (px < 0) px.toDouble() else dp(px)) }
  }

  private fun tree(row: AstryxCoverRowView): String? {
    var out: String? = null
    instrumentation.runOnMainSync { out = row.describeTree() }
    return out
  }

  private fun provider(row: AstryxCoverRowView): AccessibilityNodeProvider? {
    var out: AccessibilityNodeProvider? = null
    instrumentation.runOnMainSync { out = row.accessibilityNodeProvider }
    return out
  }

  private fun touch(row: AstryxCoverRowView) {
    instrumentation.runOnMainSync {
      val now = SystemClock.uptimeMillis()
      val down = MotionEvent.obtain(now, now, MotionEvent.ACTION_DOWN, 10f, 550f, 0)
      row.dispatchTouchEvent(down)
      down.recycle()
    }
  }

  @Test
  fun coveredPartsLeaveACrossingNodeIsClippedAndVisiblePartsStayAsThemselves() {
    val r = mountRow()
    assertNull(tree(r.row))
    assertNull("uncovered: no provider of its own", provider(r.row))
    // The header's edge at 250 px: Like, Reply and the badge end above it; the post crosses it; Share and the link are below.
    cover(r.row, 250)
    assertEquals("v0(Post)[Share],Link", tree(r.row))
    val provider = provider(r.row)
    assertNotNull(provider)
    instrumentation.runOnMainSync {
      val node = provider!!.createAccessibilityNodeInfo(0)!!
      assertEquals("Post", node.contentDescription)
      val bounds = Rect()
      node.getBoundsInScreen(bounds)
      val at = IntArray(2)
      r.row.getLocationOnScreen(at)
      assertEquals("clipped to its part below the edge", at[1] + 250, bounds.top)
      assertTrue(node.actionList.any { it.id == AccessibilityNodeInfo.ACTION_CLICK })
      assertTrue("an action goes to the post", provider.performAction(0, AccessibilityNodeInfo.ACTION_CLICK, null))
      assertEquals(1, r.clicks)
      assertSame("the post's own delegate stays", r.own, r.post.accessibilityDelegate)
    }
    assertTrue("the post's own delegate built the copied node", r.own.builds > 0)
  }

  @Test
  fun aRowCoveredInFullHasAnEmptyTreeAndClearingBringsItAllBack() {
    val r = mountRow()
    cover(r.row, 600)
    assertEquals("", tree(r.row))
    cover(r.row, -1)
    assertNull(tree(r.row))
    assertNull(provider(r.row))
    val out = ArrayList<View>()
    instrumentation.runOnMainSync { r.row.addChildrenForAccessibility(out) }
    assertTrue(out.any { it.contentDescription == "Badge" })
  }

  private fun focus(row: AstryxCoverRowView, virtualId: Int) {
    instrumentation.runOnMainSync {
      val provider = row.accessibilityNodeProvider!!
      provider.performAction(virtualId, AccessibilityNodeInfo.ACTION_CLEAR_ACCESSIBILITY_FOCUS, null)
      assertTrue(provider.performAction(virtualId, AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS, null))
    }
  }

  @Test
  fun whileTalkBackHoldsTheListRowsGiveNodesBackAtOnceAndAddCoverOnlyAfterAFingerTouchesOrExplores() {
    val r = mountRow()
    val other = mountRow(top = 600)
    cover(r.row, 250)
    // TalkBack puts its focus on the clipped post: the hold starts.
    focus(r.row, 0)
    // TalkBack scrolls: the scroll leaves rest (−1), which only gives nodes back, so it applies at once.
    cover(r.row, -1)
    assertNull(tree(r.row))
    // It rests at new edges: they would take nodes away, so both rows wait.
    cover(other.row, 100)
    cover(r.row, 150)
    assertNull(tree(other.row))
    assertNull(tree(r.row))
    // A finger touches a row: every row of the list takes its newest edge.
    touch(other.row)
    // At 150 px Reply crosses the edge (a clipped virtual node of its own); at 100 px it starts at the edge (itself).
    assertEquals("v0(Post)[v1(Reply)[],Share],Link", tree(r.row))
    assertEquals("v0(Post)[Reply,Share],Link", tree(other.row))
    // Held again: an edge higher up covers less, so it applies at once; one lower down waits.
    focus(r.row, 0)
    cover(r.row, 100)
    assertEquals("v0(Post)[Reply,Share],Link", tree(r.row))
    cover(other.row, 250)
    assertEquals("v0(Post)[Reply,Share],Link", tree(other.row))
    // TalkBack's touch exploration (a hover) ends the hold too.
    instrumentation.runOnMainSync {
      val now = SystemClock.uptimeMillis()
      val hover = MotionEvent.obtain(now, now, MotionEvent.ACTION_HOVER_ENTER, 10f, 550f, 0)
      hover.source = android.view.InputDevice.SOURCE_TOUCHSCREEN
      other.row.dispatchGenericMotionEvent(hover)
      hover.recycle()
    }
    assertEquals("v0(Post)[Share],Link", tree(other.row))
  }

  @Test
  fun aRebuiltTreeKeepsTalkBacksFocusOnTheSameViewAndEndsItWhenTheViewIsNoLongerVirtual() {
    val r = mountRow()
    cover(r.row, 150)
    assertEquals("v0(Post)[v1(Reply)[],Share],Link", tree(r.row))
    focus(r.row, 1)
    // Held: an edge higher up applies; Reply still crosses it and keeps its id and the focus.
    cover(r.row, 120)
    assertEquals("v0(Post)[v1(Reply)[],Share],Link", tree(r.row))
    instrumentation.runOnMainSync {
      val provider = r.row.accessibilityNodeProvider!!
      val focused = provider.findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY)!!
      assertEquals("Reply", focused.contentDescription)
      assertTrue(focused.isAccessibilityFocused)
    }
    // At 50 px Like and the badge cross ahead of Reply: they get new ids (ids by walk order would give Like Reply's id
    // and the focus); Reply is below the edge, itself again, so the virtual focus ends.
    cover(r.row, 50)
    assertEquals("v0(Post)[v2(Like)[],Reply,Share],v3(Badge)[],Link", tree(r.row))
    instrumentation.runOnMainSync {
      assertNull(r.row.accessibilityNodeProvider!!.findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY))
    }
  }

  @Test
  fun anUnfocusedScreenClearsAtOnceEvenWhileTalkBackHoldsTheTree() {
    val r = mountRow()
    cover(r.row, 250)
    instrumentation.runOnMainSync {
      r.row.accessibilityNodeProvider!!.performAction(0, AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS, null)
    }
    cover(r.row, -2)
    assertNull(tree(r.row))
    // The hold ends with it: the next edge applies.
    cover(r.row, 250)
    assertEquals("v0(Post)[Share],Link", tree(r.row))
  }

  @Test
  fun aCrossingViewThatScrollsStaysAsItself() {
    val r = mountRow()
    instrumentation.runOnMainSync {
      val carousel = HorizontalScrollView(activity).apply { contentDescription = "Carousel" }
      val strip = ReactViewGroup(themed).apply { layout(0, 0, width * 3, 200) }
      carousel.addView(strip)
      r.row.addView(carousel)
      carousel.layout(0, 150, width, 350)
      strip.layout(0, 0, width * 3, 200)
    }
    cover(r.row, 250)
    assertEquals("v0(Post)[Share],Link,Carousel", tree(r.row))
  }

  @Test
  fun leavingTheWindowOrBeingRecycledUndoesTheCover() {
    val r = mountRow()
    cover(r.row, 250)
    instrumentation.runOnMainSync { content.removeView(r.row) }
    assertNull(tree(r.row))
    instrumentation.runOnMainSync {
      content.addView(r.row)
      r.row.layout(0, 0, width, 600)
    }
    instrumentation.waitForIdleSync()
    assertEquals("attached again, it covers again", "v0(Post)[Share],Link", tree(r.row))
    instrumentation.runOnMainSync { AstryxCoverRowViewManager().uncover(r.row) }
    assertNull(tree(r.row))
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
    assertNull(tree(r.row))
    var over = false
    instrumentation.runOnMainSync { over = r.row.overLimit }
    assertTrue(over)
  }
}
