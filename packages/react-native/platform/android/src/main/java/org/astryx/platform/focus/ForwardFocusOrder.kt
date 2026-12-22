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
// `moveFocus` runs when a key event reaches a window no view of which handled it (`install`; a stack screen installs it
// for its own scroll views), and only when the app set no order itself (`nextFocusForward`, which the window follows).
// Inside a scroll view, Tab and Shift+Tab follow that scroll view's reading order: the next (previous) focusable view
// in it. When the window's next focus is that view, the window moves the focus as before (moveFocus returns false).
// Once the listener has taken a press, Android hands it the press's later events first; it passes each to the focused
// view, so a view that handles Tab itself (a WebView) still gets a held Tab's repeats, and moves the focus itself only
// for a repeat no view handles; otherwise moveFocus moves the focus there itself. Past the scroll view's last focusable
// view (before its first, for Shift+Tab), a next focus that leaves the scroll view is judged the same way in the scroll
// view around it (a carousel in a feed). A next focus that stays inside stays the window's when it comes after the
// focused view (before it, for Shift+Tab): a clipped view the scroll view mounted, such as a carousel's next card.
// Otherwise it goes to the next focusable view below (above) that Fabric finds in a clipped row of a vertical React
// Native scroll view, and to that row's first view in reading order, else to the next focusable view after (before) the
// scroll view in the window's order. Entering a scroll view from outside it (a control before the list, a tab bar or an
// app bar, or a wrap from the window's end), Tab goes to its first view in sight in reading order (on screen and clear
// of the bars drawn over the scroll view, AstryxFocusReveal.inSight: a list mounts rows above what it shows; with none
// in sight, to the view nearest to it) and Shift+Tab to its last mounted view (the last on screen in a list that clips
// its rows), which the focus reveal scrolls into sight unless the scroll view turns focus scrolling off.
//
// Reading order: views are grouped into rows, a view joining a row when its vertical range overlaps the row's first
// view by at least half of the shorter one; rows go by their first view's top edge, and a row by the start edge in the
// scroll view's own layout direction (React Native's, which can differ from the window's).
package org.astryx.platform.focus

import android.view.FocusFinder
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.core.view.ViewCompat
import androidx.core.widget.NestedScrollView
import com.facebook.react.uimanager.ReactClippingViewGroup
import com.facebook.react.views.scroll.ReactScrollViewHelper

internal object ForwardFocusOrder {
  /** A view's frame in window coordinates. */
  data class Frame(val left: Int, val top: Int, val right: Int, val bottom: Int) {
    val height: Int
      get() = bottom - top
  }

  /** Per window root: the views that asked for the key listener, and the listener (one per window). */
  private class Installed(val listener: ViewCompat.OnUnhandledKeyEventListenerCompat, val inScope: (ViewGroup) -> Boolean) {
    val owners = java.util.Collections.newSetFromMap(java.util.WeakHashMap<View, Boolean>())
  }

  private val installed = java.util.WeakHashMap<View, Installed>()

  /**
   * Takes the Tab and Shift+Tab presses that no view in [root]'s window handled (the window would move the focus next),
   * for the scroll views [inScope] accepts, and the context-menu keys (ContextMenuKey). One listener per window,
   * however many [owner]s ask for it (each stack screen in the window); it goes when the last owner calls [uninstall].
   * At the window, not in the screen, so a press from a control outside the screen (a tab bar, an app bar) that enters a
   * scroll view is handled too. A window none of whose views installs it (a dialog or sheet without a stack screen)
   * keeps the platform's order.
   */
  fun install(root: View, owner: View, inScope: (ViewGroup) -> Boolean) {
    val entry =
        installed.getOrPut(root) {
          // The same window path takes the context-menu keys (ContextMenuKey), one state per window.
          val menuKeys = ContextMenuKey.WindowKeys()
          val hold = TabHold()
          val listener =
              ViewCompat.OnUnhandledKeyEventListenerCompat { view, event ->
                if (menuKeys.keepInMenu(view, event)) {
                  // A Tab that closed a menu: the rest of the press (a held Tab's repeats, the release) is this
                  // window's held Tab.
                  if (event.keyCode == KeyEvent.KEYCODE_TAB && event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) hold.held = true
                  true
                } else {
                  ((view as? ViewGroup)?.let { onUnhandledKey(it, event, inScope, hold) } ?: false) || menuKeys.handle(view, event)
                }
              }
          ViewCompat.addOnUnhandledKeyEventListener(root, listener)
          Installed(listener, inScope)
        }
    entry.owners.add(owner)
  }

  /** [owner] no longer needs the listener on [root]'s window; with no owner left, the listener is removed. */
  fun uninstall(root: View, owner: View) {
    val entry = installed[root] ?: return
    entry.owners.remove(owner)
    if (entry.owners.isNotEmpty()) return
    ViewCompat.removeOnUnhandledKeyEventListener(root, entry.listener)
    installed.remove(root)
  }

  /** Whether this window's listener took the Tab press being held, whose later events Android hands it first. */
  private class TabHold {
    var held = false
  }

  /**
   * The listener's work. Once it takes a key, Android hands it every later event of that key first, before any view,
   * and counts each one handled. So for the press it took, each later event (a held Tab's repeat, the release) goes to
   * the focused view first, as it would without the listener: a view that handles Tab itself (a WebView) gets it and
   * keeps the focus. A repeat the focused view does not handle moves the focus here, by reading order inside a scroll
   * view, else as the window would.
   */
  private fun onUnhandledKey(root: ViewGroup, event: KeyEvent, inScope: (ViewGroup) -> Boolean, hold: TabHold): Boolean {
    if (event.keyCode == KeyEvent.KEYCODE_TAB && event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) hold.held = false
    if (event.keyCode == KeyEvent.KEYCODE_TAB && hold.held && (event.action == KeyEvent.ACTION_UP || event.repeatCount > 0)) {
      val focused = root.findFocus()
      if (event.action == KeyEvent.ACTION_UP) {
        hold.held = false
        focused?.dispatchKeyEvent(event)
        return true
      }
      if (focused?.dispatchKeyEvent(event) == true || moveFocus(root, event, inScope)) return true
      val direction = direction(event)
      if (direction != 0) focused?.focusSearch(direction)?.requestFocus(direction)
      return true
    }
    if (!moveFocus(root, event, inScope)) return false
    if (event.keyCode == KeyEvent.KEYCODE_TAB && event.action == KeyEvent.ACTION_DOWN) hold.held = true
    return true
  }

  /**
   * Moves the focus one step from [root]'s focused view in [direction] (FOCUS_FORWARD for Tab, FOCUS_BACKWARD for
   * Shift+Tab), as an unhandled Tab there would: by reading order inside a scroll view, else as the window would. Used
   * after a Tab that closed a key-opened menu (ContextMenuKey). True when the focus moved.
   */
  fun tab(root: View, direction: Int): Boolean {
    val group = root as? ViewGroup ?: return false
    val inScope = installed[root]?.inScope ?: { _: ViewGroup -> true }
    val meta = if (direction == View.FOCUS_BACKWARD) KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON else 0
    val event = KeyEvent(0L, 0L, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, 0, meta)
    if (moveFocus(group, event, inScope)) return true
    val focused = group.findFocus() ?: return false
    return focused.focusSearch(direction)?.requestFocus(direction) == true
  }

  /** How many owners hold the listener on [root] (0: none installed). For tests. */
  internal fun ownersOn(root: View): Int = installed[root]?.owners?.size ?: 0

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
  fun moveFocus(host: ViewGroup, event: KeyEvent, inScope: (ViewGroup) -> Boolean = { true }): Boolean {
    val direction = direction(event)
    if (direction == 0) return false
    val focused = host.findFocus()?.takeIf { it !== host } ?: return false
    if (hasExplicitOrder(focused, direction)) return false
    val next = focused.focusSearch(direction) ?: return false
    // Kept as React Native's search mounted it: a clipping update below must not detach it again.
    val keep = idsUpTo(next)
    for (scroller in scrollersAround(focused).filter(inScope)) {
      val nextInside = isInside(next, scroller)
      val rtl = scroller.layoutDirection == View.LAYOUT_DIRECTION_RTL
      val order = orderIn(scroller, direction, rtl, keep)
      val at = order.indexOf(focused)
      if (at < 0) continue
      val inOrder = order.getOrNull(if (direction == View.FOCUS_FORWARD) at + 1 else at - 1)
      if (inOrder != null) {
        val target = firstInEnteredRow(scroller, focused, inOrder, direction, rtl)
        return target !== next && target.requestFocus(direction)
      }
      // Past this scroll view's last focusable view: a next focus that leaves it is judged one scroll view out.
      if (!nextInside) continue
      // A next focus inside it that comes after the focused view is a clipped view the scroll view mounted (a carousel's
      // next card): the window moves the focus there.
      if (comesAfter(frame(focused), frame(next), direction, rtl)) return false
      clippedBeyond(scroller, focused, direction)?.let { entered ->
        return firstInEnteredRow(scroller, focused, entered, direction, rtl).requestFocus(direction)
      }
      return outside(scroller, direction)?.requestFocus(direction) ?: false
    }
    // Entering a scroll view from outside it (a control before the list, or a wrap from the window's end): its first
    // view in sight in reading order for Tab, its last mounted view for Shift+Tab.
    val entering = scrollersAround(next).filter(inScope).lastOrNull { !isInside(focused, it) } ?: return false
    val order = orderIn(entering, direction, entering.layoutDirection == View.LAYOUT_DIRECTION_RTL, keep)
    val sight = AstryxFocusReveal.inSight(entering)?.let { Frame(it.left, it.top, it.right, it.bottom) }
    val target = entered(order.map(::frame), sight, direction)?.let { order[it] } ?: return false
    return target !== next && target.requestFocus(direction)
  }

  /**
   * The view a Tab (Shift+Tab) entering a scroll view takes, as an index into [frames] (its focusable views in reading
   * order). Tab takes the first one in [sight], the part of the scroll view on screen and clear of the bars drawn over
   * it: a list mounts rows above what it shows, which the reader scrolled past. In sight: at least half of the view, or
   * half of the sight for a view taller than it. With none in sight, the one nearest to it; with no sight known, the
   * first. Shift+Tab takes the last one: it enters from a control after the list (a tab bar, a floating button, the
   * window's wrap from its first control), and the rows below the sight come next going back. Skipping them leaves them
   * out of the Shift+Tab walk (a watch page's "Up next" list below the screen). In a list that clips its rows, the last
   * mounted one is the last on screen. The focus reveal scrolls the view into sight, unless the scroll view turns
   * focus scrolling off (`scrollsChildToFocus` false).
   */
  fun entered(frames: List<Frame>, sight: Frame?, direction: Int): Int? {
    if (frames.isEmpty()) return null
    if (direction != View.FOCUS_FORWARD) return frames.lastIndex
    if (sight == null) return 0
    fun shown(frame: Frame): Int = minOf(frame.bottom, sight.bottom) - maxOf(frame.top, sight.top)
    fun across(frame: Frame): Boolean = minOf(frame.right, sight.right) > maxOf(frame.left, sight.left)
    val inSight = frames.indices.firstOrNull { i -> across(frames[i]) && shown(frames[i]) > 0 && shown(frames[i]) * 2 >= minOf(frames[i].height, sight.height) }
    if (inSight != null) return inSight
    // Nearest: the least distance between the view and the sight, vertically; the first in reading order on a tie.
    fun distance(frame: Frame): Int = maxOf(sight.top - frame.bottom, frame.top - sight.bottom, 0)
    return frames.indices.minByOrNull { distance(frames[it]) }
  }

  /**
   * Whether the app set the order itself: the focused view names its next view (`nextFocusForward`) for Tab, or a
   * focusable view names the focused one as its next for Shift+Tab. The window follows those links; so does this.
   */
  private fun hasExplicitOrder(focused: View, direction: Int): Boolean {
    if (direction == View.FOCUS_FORWARD) return focused.nextFocusForwardId != View.NO_ID
    if (focused.id == View.NO_ID) return false
    val root = focused.rootView as? ViewGroup ?: return false
    return ArrayList<View>().also { root.addFocusables(it, View.FOCUS_FORWARD) }.any { it.nextFocusForwardId == focused.id }
  }

  /** The ids of [view] and its ancestors (those that have one). */
  private fun idsUpTo(view: View): Set<Int> =
      generateSequence(view) { it.parent as? View }.map { it.id }.filter { it != View.NO_ID }.toSet()

  /**
   * [scroller]'s focusable views in reading order. A React Native scroll view that clips its rows updates its clipping
   * first (it does so on scroll events, which it throttles, so a row the last scroll brought into view could still be
   * missing), keeping the views in [keep] mounted.
   */
  private fun orderIn(scroller: ViewGroup, direction: Int, rtl: Boolean, keep: Set<Int>): List<View> {
    (scroller as? ReactClippingViewGroup)?.takeIf { it.removeClippedSubviews }?.updateClippingRect(keep)
    val views = ArrayList<View>().also { scroller.addFocusables(it, direction) }.filter { it.isShown }
    return readingOrder(views.map(::frame), rtl).map { views[it] }
  }

  /**
   * The view of [entered]'s row that comes first in reading order from [from] ([entered] itself when no other does),
   * mounted: the row's start-most view for Tab, its end-most for Shift+Tab. In a React Native scroll view that clips its rows, a row's
   * other views can stay clipped (React Native mounts the children of a view that only draws a background one by one),
   * and Fabric's search below (above) takes the nearest view (a post's More options instead of its author). So the row
   * is walked sideways through Fabric, which mounts each view it finds, while each view is in [entered]'s row.
   */
  private fun firstInEnteredRow(scroller: ViewGroup, from: View, entered: View, direction: Int, rtl: Boolean): View {
    if (scroller !is ReactClippingViewGroup || scroller is HorizontalScrollView) return entered
    val forward = direction == View.FOCUS_FORWARD
    val towardsStart = if (rtl) View.FOCUS_RIGHT else View.FOCUS_LEFT
    val towardsEnd = if (rtl) View.FOCUS_LEFT else View.FOCUS_RIGHT
    val sideways = if (forward) towardsStart else towardsEnd
    val row = frame(entered)
    var at = entered
    var atIds = idsUpTo(entered)
    for (step in 0 until MAX_ROW_STEPS) {
      val found = runCatching { ReactScrollViewHelper.findNextFocusableView(scroller, at, sideways) }.getOrNull() ?: break
      if (found === at || !found.isFocusable || found === from || !sameRow(row, frame(found))) break
      at = found
      atIds = idsUpTo(found)
    }
    // Each search mounts only the view it found and clips the rest again, the view chosen included.
    scroller.updateClippingRect(atIds)
    return at
  }

  private const val MAX_ROW_STEPS = 8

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

  /** Whether [to] comes after [from] in reading order (FOCUS_FORWARD), or before it (FOCUS_BACKWARD). */
  fun comesAfter(from: Frame, to: Frame, direction: Int, rtl: Boolean): Boolean {
    val order = readingOrder(listOf(from, to), rtl)
    return if (direction == View.FOCUS_BACKWARD) order.first() == 1 else order.first() == 0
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
