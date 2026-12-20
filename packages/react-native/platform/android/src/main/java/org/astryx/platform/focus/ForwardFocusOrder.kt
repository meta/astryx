// Copyright (c) Meta Platforms, Inc. and affiliates.

// Tab and Shift+Tab in reading order inside a scroll view (Android), out of touch mode: a hardware keyboard, or switch
// access set to Tab.
//
// The window orders Tab by sibling position: ViewGroup.addFocusables sorts a group's children into rows (a child whose
// top is above the bottom of the row so far joins that row) and each row by its start edge. React Native mounts the
// children of a view that only draws a background (a list item's root view with a fill) beside that view, in the
// view's parent. The background view then spans the whole item, every control of the item joins its row, and the
// window orders them by their start edges alone: from the item's last control in that order (a menu button at the end
// of the item's top row), Tab leaves the item before its bottom row. React Native's scroll views add a second rule:
// when the window's next focus lies outside the scroll view, they ask Fabric for a focusable view inside it, so Tab can
// reach a row the scroll view clipped (`removeClippedSubviews`, which a FlatList sets by default); Fabric's rule for Tab
// (FocusOrderingHelper, FocusForward) takes the topmost view that is below the focused one or to its end side at any
// height. In a feed post the two together send Tab from the menu button back to the post's photo: the focus cycles in
// the post and never leaves it.
//
// `moveFocus` runs when a key event reaches a host view (a stack screen) and no view under it handled it. Inside a
// scroll view, Tab and Shift+Tab follow that scroll view's reading order: the next (previous) focusable view in it.
// When the window's next focus is that view, the window moves the focus as before (moveFocus returns false); otherwise
// moveFocus moves the focus there itself. Past the scroll view's last focusable view (before its first, for Shift+Tab),
// a next focus that leaves the scroll view is judged the same way in the scroll view around it (a carousel in a feed),
// and outside every scroll view it stays the window's. A next focus that stays inside goes, instead, to the next
// focusable view below (above) that Fabric finds in a clipped row of a vertical React Native scroll view, else to the
// next focusable view after (before) the scroll view in the window's order.
//
// Reading order: views are grouped into rows, a view joining a row when its vertical range overlaps the row's first
// view by at least half of the shorter one; rows go by their first view's top edge, and a row by the start edge (left
// in a left-to-right layout).
package org.astryx.platform.focus

import android.view.FocusFinder
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.core.widget.NestedScrollView
import com.facebook.react.uimanager.ReactClippingViewGroup
import com.facebook.react.views.scroll.ReactScrollViewHelper

internal object ForwardFocusOrder {
  /** A view's frame in window coordinates. */
  data class Frame(val left: Int, val top: Int, val right: Int, val bottom: Int) {
    val height: Int
      get() = bottom - top
  }

  /** The focus direction of a Tab (FOCUS_FORWARD) or Shift+Tab (FOCUS_BACKWARD) press; 0 for any other event. */
  fun direction(event: KeyEvent): Int {
    if (event.keyCode != KeyEvent.KEYCODE_TAB || event.action != KeyEvent.ACTION_DOWN) return 0
    return when {
      event.hasNoModifiers() -> View.FOCUS_FORWARD
      event.hasModifiers(KeyEvent.META_SHIFT_ON) -> View.FOCUS_BACKWARD
      else -> 0
    }
  }

  /**
   * Moves the focus for an unhandled Tab or Shift+Tab under [host] when the window's next focus goes against reading
   * order inside a scroll view. Returns true when it moved the focus (the key is consumed), false when the window should
   * move it as usual.
   */
  fun moveFocus(host: ViewGroup, event: KeyEvent): Boolean {
    val direction = direction(event)
    if (direction == 0) return false
    val focused = host.findFocus()?.takeIf { it !== host } ?: return false
    val next = focused.focusSearch(direction) ?: return false
    val rtl = host.layoutDirection == View.LAYOUT_DIRECTION_RTL
    for (scroller in scrollersAround(focused)) {
      val order = orderIn(scroller, direction, rtl)
      val at = order.indexOf(focused)
      if (at < 0) continue
      val inOrder = order.getOrNull(if (direction == View.FOCUS_FORWARD) at + 1 else at - 1)
      if (inOrder != null) return inOrder !== next && inOrder.requestFocus(direction)
      // Past this scroll view's last focusable view: a next focus that leaves it is judged one scroll view out.
      if (!isInside(next, scroller)) continue
      clippedBeyond(scroller, focused, direction)?.let { entered ->
        if (!entered.requestFocus(direction)) return false
        firstInEnteredRow(scroller, focused, entered, direction, rtl)?.requestFocus(direction)
        return true
      }
      return outside(scroller, direction)?.requestFocus(direction) ?: false
    }
    return false
  }

  /**
   * [scroller]'s focusable views in reading order. A React Native scroll view that clips its rows updates its clipping
   * first: it does so on scroll events, which it throttles, so a row the last scroll brought into view could still be
   * missing.
   */
  private fun orderIn(scroller: ViewGroup, direction: Int, rtl: Boolean): List<View> {
    (scroller as? ReactClippingViewGroup)?.takeIf { it.removeClippedSubviews }?.updateClippingRect()
    val views = ArrayList<View>().also { scroller.addFocusables(it, direction) }.filter { it.isShown }
    return readingOrder(views.map(::frame), rtl).map { views[it] }
  }

  /**
   * After the focus [entered] a clipped row (its scroll view scrolled it into view and mounted it), the view that comes
   * right after [from] in reading order, when that is not [entered]: Fabric's search below takes the nearest view (a
   * menu button at the end of a post's top row), not the row's first (the post's author).
   */
  private fun firstInEnteredRow(scroller: ViewGroup, from: View, entered: View, direction: Int, rtl: Boolean): View? {
    val order = orderIn(scroller, direction, rtl)
    val at = order.indexOf(from)
    val enteredAt = order.indexOf(entered)
    if (at < 0 || enteredAt < 0) return null
    val forward = direction == View.FOCUS_FORWARD
    val first = order.getOrNull(if (forward) at + 1 else at - 1) ?: return null
    val between = if (forward) order.indexOf(first) < enteredAt else order.indexOf(first) > enteredAt
    return first.takeIf { between }
  }

  /**
   * The order of [frames] in reading order: indices into [frames], grouped into rows by vertical overlap with each row's
   * first frame (at least half of the shorter height), rows by top edge, a row by its start edge.
   */
  fun readingOrder(frames: List<Frame>, rtl: Boolean): List<Int> {
    val byTop = frames.indices.sortedWith(compareBy({ frames[it].top }, { frames[it].bottom }))
    val rows = ArrayList<MutableList<Int>>()
    for (index in byTop) {
      val frame = frames[index]
      val row = rows.lastOrNull()?.takeIf { sameRow(frames[it.first()], frame) }
      if (row != null) row.add(index) else rows.add(mutableListOf(index))
    }
    return rows.flatMap { row -> if (rtl) row.sortedByDescending { frames[it].right } else row.sortedBy { frames[it].left } }
  }

  private fun sameRow(anchor: Frame, frame: Frame): Boolean {
    val overlap = minOf(anchor.bottom, frame.bottom) - maxOf(anchor.top, frame.top)
    val shorter = minOf(anchor.height, frame.height)
    return shorter > 0 && overlap * 2 >= shorter
  }

  /** A focusable view below (Tab) or above (Shift+Tab) the focused one in a clipped row, found and mounted by Fabric. */
  private fun clippedBeyond(scroller: ViewGroup, focused: View, direction: Int): View? {
    if (scroller !is ReactClippingViewGroup || scroller is HorizontalScrollView) return null
    val towards = if (direction == View.FOCUS_FORWARD) View.FOCUS_DOWN else View.FOCUS_UP
    val found = runCatching { ReactScrollViewHelper.findNextFocusableView(scroller, focused, towards) }.getOrNull() ?: return null
    if (found === focused || !found.isFocusable) return null
    val from = frame(focused)
    val to = frame(found)
    return found.takeIf { if (direction == View.FOCUS_FORWARD) to.top >= from.bottom else to.bottom <= from.top }
  }

  /** The next focusable view after [scroller] (before it, for Shift+Tab) in the window's order, wrapping. */
  private fun outside(scroller: ViewGroup, direction: Int): View? {
    val root = scroller.rootView as? ViewGroup ?: return null
    val all = ArrayList<View>().also { root.addFocusables(it, direction) }
    if (all.isEmpty()) return null
    val forward = direction == View.FOCUS_FORWARD
    val inside = all.indices.filter { isInside(all[it], scroller) }
    if (inside.isEmpty()) return FocusFinder.getInstance().findNextFocus(root, null, direction)
    val from = if (forward) inside.last() else inside.first()
    for (step in 1 until all.size) {
      val index = Math.floorMod(if (forward) from + step else from - step, all.size)
      if (!isInside(all[index], scroller)) return all[index]
    }
    return null
  }

  /** The scroll views around [view], innermost first (React Native's scroll views are among them). */
  private fun scrollersAround(view: View): List<ViewGroup> =
      generateSequence(view.parent) { it.parent }
          .filterIsInstance<ViewGroup>()
          .filter { it is ScrollView || it is HorizontalScrollView || it is NestedScrollView }
          .toList()

  private fun isInside(view: View, ancestor: ViewGroup): Boolean = generateSequence(view.parent) { it.parent }.any { it === ancestor }

  private fun frame(view: View): Frame {
    val at = IntArray(2)
    view.getLocationInWindow(at)
    return Frame(at[0], at[1], at[0] + view.width, at[1] + view.height)
  }
}
