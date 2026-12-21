// Copyright (c) Meta Platforms, Inc. and affiliates.

// Keyboard focus (Tab, the arrow keys, a D-pad, switch access) keeps the focused view in sight.
//
// React Native's scroll views scroll a focused descendant into their own frame in requestChildFocus, as Android's do,
// with two gaps. A horizontal scroll view that snaps (snapToInterval or snapToOffsets, which React Native's ScrollView
// turns into paging on Android) never scrolls for focus, so Tab walked onto cards off screen in a snapping carousel. And
// a screen's scroll view lies under what is drawn over it: in an edge-to-edge window (API 35 and later, or an app that
// opts in) the system bars, a display cutout and the soft keyboard, and in the window itself a header, a tab bar or a
// bar docked over the content (its content is padded so the first and last rows can clear them). The frame includes
// them, so a row the focus reached could stop under the navigation bar or the tab bar: in the frame, out of sight.
//
// After each focus change out of touch mode, every scroll view around the focused view (innermost first, so a carousel
// inside a screen scrolls before the screen) is asked for the view's rectangle grown by the part of that scroll view
// that is covered, through the scroll view's own requestChildRectangleOnScreen: its own rules apply (React Native's
// `scrollsChildToFocus` false still turns it off, a scroll stops at the content's end), and the view ends fully inside
// the uncovered part. A view the scroll view already shows there does not move. Covered means: the window's system
// bar, display cutout and soft keyboard insets, and at the top and bottom, a view drawn over the scroll view that draws
// something (a background, or a view that is not a group), is shown and opaque at all, spans at least half the scroll
// view's width and less than half its height, and lies across the focused view's columns: a header, a tab bar, a docked player. A small floating
// control does not count, as Android leaves a focused row under a floating button. A snapping carousel's offset after
// such a scroll is where the card shows, not a snap point; the next drag snaps. Touch focus (a tapped text field) is
// left to the window's own soft-keyboard handling.
//
// Installed on every activity's window from process start (AstryxActivities). Also installed on every React Native
// Modal's window as React Native reports it (AstryxBack: ReactContext.onExtraWindowCreate), and on any window a stack or
// tabs host is attached to. A dialog the app opens itself, outside React Native's Modal and with neither host, is not
// covered. Emulator evidence only.
package org.astryx.platform.focus

import android.app.Activity
import android.graphics.Rect
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.widget.NestedScrollView

internal object AstryxFocusReveal {
  /** The roots with the listener on, so a window gets it once. */
  private val installed = java.util.Collections.newSetFromMap(java.util.WeakHashMap<View, Boolean>())

  private val listener =
      ViewTreeObserver.OnGlobalFocusChangeListener { _, newFocus -> if (newFocus != null) reveal(newFocus) }

  /** Watches [activity]'s window once its decor view exists (an activity's onCreate made it); idempotent. */
  fun install(activity: Activity) {
    val decor = activity.window?.peekDecorView() ?: return
    install(decor)
  }

  /** Watches the window [root] belongs to (its root view); idempotent. */
  fun install(root: View) {
    if (!installed.add(root)) return
    root.viewTreeObserver.addOnGlobalFocusChangeListener(listener)
  }

  /** The part of [root]'s window no system bar, display cutout or soft keyboard covers, in window coordinates. */
  internal fun uncovered(root: View): Rect? {
    val insets = ViewCompat.getRootWindowInsets(root) ?: return null
    val covered = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
    val band = Rect(covered.left, covered.top, root.width - covered.right, root.height - covered.bottom)
    return band.takeIf { it.width() > 0 && it.height() > 0 }
  }

  /**
   * The part of [scroller]'s frame (window coordinates) in sight: not under the window's system bars, display cutout or
   * soft keyboard, nor under a bar drawn over it (a header, a tab bar, a docked player; see the file comment) across its
   * whole width. Null when nothing of it is in sight.
   */
  internal fun inSight(scroller: ViewGroup): Rect? {
    if (!scroller.isAttachedToWindow || scroller.width == 0 || scroller.height == 0) return null
    val at = IntArray(2)
    scroller.getLocationInWindow(at)
    val frame = Rect(at[0], at[1], at[0] + scroller.width, at[1] + scroller.height)
    val chrome = drawnOver(scroller, frame, frame.left until frame.right)
    val sight = Rect(frame.left, frame.top + chrome.top, frame.right, frame.bottom - chrome.bottom)
    uncovered(scroller.rootView)?.let { band -> if (!sight.intersect(band)) return null }
    return sight.takeIf { it.width() > 0 && it.height() > 0 }
  }

  private fun scrolls(group: ViewGroup): Boolean = group is ScrollView || group is HorizontalScrollView || group is NestedScrollView

  /**
   * Brings [view] fully into the uncovered part of every scroll view around it (see the file comment). Returns whether
   * a scroll view moved. Out of touch mode only.
   */
  internal fun reveal(view: View): Boolean {
    if (view.isInTouchMode || !view.isAttachedToWindow || view.width == 0 || view.height == 0) return false
    val band = uncovered(view.rootView) ?: return false
    var moved = false
    var child: View = view
    var parent = view.parent
    while (parent is ViewGroup) {
      if (scrolls(parent) && child.parent === parent) moved = revealIn(parent, child, view, band) || moved
      child = parent
      parent = parent.parent
    }
    return moved
  }

  /** [view]'s horizontal extent in window coordinates (left, right). */
  private fun columnsOf(view: View): IntRange {
    val at = IntArray(2)
    view.getLocationInWindow(at)
    return at[0] until at[0] + view.width
  }

  /** How much of [frame] (a scroll view's, window coordinates) is covered at its top and bottom by views drawn over it. */
  internal data class Cover(val top: Int, val bottom: Int)

  /**
   * Splits covering bands (each `top to bottom`, window coordinates) of a frame from [frameTop] to [frameBottom] into its
   * covered top and bottom (see drawnOver): a band whose middle is in the lower half of the frame's part inside the
   * window (from [windowTop] to [windowBottom]) covers from its top to the frame's bottom; else from the frame's top to
   * its bottom. A frame wholly outside the window is split at its own middle.
   */
  internal fun splitCovers(frameTop: Int, frameBottom: Int, windowTop: Int, windowBottom: Int, bands: List<Pair<Int, Int>>): Cover {
    val visibleTop = maxOf(frameTop, windowTop)
    val visibleBottom = minOf(frameBottom, windowBottom)
    val middle = if (visibleTop < visibleBottom) (visibleTop + visibleBottom) / 2 else (frameTop + frameBottom) / 2
    var top = 0
    var bottom = 0
    for ((bandTop, bandBottom) in bands) {
      if ((bandTop + bandBottom) / 2 >= middle) bottom = maxOf(bottom, frameBottom - bandTop)
      else top = maxOf(top, bandBottom - frameTop)
    }
    return Cover(top, bottom)
  }

  /**
   * The top and bottom of [scroller]'s [frame] covered by views drawn over it in its window (see the file comment):
   * the siblings of the scroll view and of each view above it that are drawn over that branch (drawnAbove), searched
   * down to the views that draw. A covering view whose middle is in the lower half of the frame's part inside the window
   * covers from its top to the frame's bottom; else from the frame's top to its bottom. The part inside the window
   * counts because a sheet at a partial stop moves its body's frame partly below the window: the navigation bar's
   * band is then in the upper half of the whole frame.
   */
  private fun drawnOver(scroller: View, frame: Rect, columns: IntRange): Cover {
    val found = ArrayList<Rect>()
    var node: View = scroller
    var parent = node.parent
    while (parent is ViewGroup) {
      val order = drawingOrder(parent)
      val index = order.indexOf(node)
      if (index >= 0) for ((i, sibling) in order.withIndex()) if (sibling !== node && drawnAbove(sibling, i, node, index)) collectCovers(sibling, frame, columns, found)
      node = parent
      parent = parent.parent
    }
    return splitCovers(frame.top, frame.bottom, 0, scroller.rootView.height, found.map { it.top to it.bottom })
  }

  /**
   * Whether [sibling] (at [at] in its group's drawing order) is drawn over [node] (at [nodeAt]): a higher Z (elevation and
   * translation Z: a Material bar with elevation is drawn over the content whatever its index), or the same Z and later.
   */
  private fun drawnAbove(sibling: View, at: Int, node: View, nodeAt: Int): Boolean =
      sibling.z > node.z || (sibling.z == node.z && at > nodeAt)

  /** [group]'s children in the order they are drawn (API 29 and later: the group's own order; before, index order). */
  private fun drawingOrder(group: ViewGroup): List<View> =
      List(group.childCount) { i ->
        val at = if (android.os.Build.VERSION.SDK_INT >= 29) runCatching { group.getChildDrawingOrder(i) }.getOrDefault(i) else i
        group.getChildAt(at.coerceIn(0, group.childCount - 1))
      }

  /** Adds to [found] the window rects of the views under [view] (itself included) that cover [frame] (see drawnOver). */
  private fun collectCovers(view: View, frame: Rect, columns: IntRange, found: MutableList<Rect>) {
    if (view.visibility != View.VISIBLE || view.alpha <= 0.01f || view.width == 0 || view.height == 0) return
    val at = IntArray(2)
    view.getLocationInWindow(at)
    val rect = Rect(at[0], at[1], at[0] + view.width, at[1] + view.height)
    if (!Rect.intersects(rect, frame)) return
    // What draws: a background, or a view that is not a group (text, an image). A group without a background is a
    // container (a full-screen box for a floating bar draws nothing itself): look inside it.
    if (view.background == null && view is ViewGroup) {
      for (child in drawingOrder(view)) collectCovers(child, frame, columns, found)
      return
    }
    val clipped = Rect(rect).apply { intersect(frame) }
    // A bar: at least half the frame wide, less than half of it high (not a side panel), across the focused columns.
    val bar = clipped.width() * 2 >= frame.width() && clipped.height() * 2 < frame.height()
    val acrossColumns = clipped.left <= columns.last && clipped.right > columns.first
    if (bar && acrossColumns) found += clipped
  }

  /** One scroll view: asks [scroller] (whose direct child is [child]) to show [view] clear of what covers it. */
  private fun revealIn(scroller: ViewGroup, child: View, view: View, band: Rect): Boolean {
    val at = IntArray(2)
    scroller.getLocationInWindow(at)
    val frame = Rect(at[0], at[1], at[0] + scroller.width, at[1] + scroller.height)
    val chrome = drawnOver(scroller, frame, columnsOf(view))
    val coverTop = maxOf(band.top - at[1], chrome.top).coerceIn(0, scroller.height)
    val coverBottom = maxOf(at[1] + scroller.height - band.bottom, chrome.bottom).coerceIn(0, scroller.height)
    val coverLeft = (band.left - at[0]).coerceIn(0, scroller.width)
    val coverRight = (at[0] + scroller.width - band.right).coerceIn(0, scroller.width)
    // Nothing of it is in sight on an axis: leave that axis to the scroll view's own rule.
    val vertical = coverTop + coverBottom < scroller.height
    val horizontal = coverLeft + coverRight < scroller.width
    // The view in the scroll view's content coordinates, then in its direct child's (what requestChildRectangleOnScreen takes).
    val rect = Rect(0, 0, view.width, view.height)
    scroller.offsetDescendantRectToMyCoords(view, rect)
    val shown = Rect(scroller.scrollX, scroller.scrollY, scroller.scrollX + scroller.width, scroller.scrollY + scroller.height)
    if (vertical) {
      shown.top += coverTop
      shown.bottom -= coverBottom
    }
    if (horizontal) {
      shown.left += coverLeft
      shown.right -= coverRight
    }
    if (shown.contains(rect)) return false
    if (vertical) {
      rect.top -= coverTop
      rect.bottom += coverBottom
    }
    if (horizontal) {
      rect.left -= coverLeft
      rect.right += coverRight
    }
    rect.offset(-(child.left - child.scrollX), -(child.top - child.scrollY))
    val beforeX = scroller.scrollX
    val beforeY = scroller.scrollY
    scroller.requestChildRectangleOnScreen(child, rect, true)
    return scroller.scrollX != beforeX || scroller.scrollY != beforeY
  }
}
