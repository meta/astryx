// Copyright (c) Meta Platforms, Inc. and affiliates.

// The context-menu keys (the Menu key, Shift+F10) on a hardware keyboard open the focused control's context menu, as
// they do on the web and in Android's own views; then the menu has the keyboard focus, and the control gets it back when
// the menu closes.
//
// A ContextMenu's trigger carries the named accessibility action `showMenu` (TalkBack's actions list), which opens the
// menu against the trigger. React Native keeps a view's accessibility actions on the view (its `accessibility_actions`
// tag) and answers each one through the view's accessibility delegate, so the key needs no JavaScript of its own: as the
// key goes down, the view with the action (the focused view or its nearest ancestor that has one) performs it, as
// TalkBack would. That press is consumed, its release too, so nothing else acts on them (Android's own Menu key handling,
// a development menu). Any other focus, or a key with other modifiers, is left alone.
//
// Focus: React Native's views have no way for JavaScript to give one the keyboard focus, and the menu draws in a layer
// above the screen, after it in the focus order. So after the action, on each frame until it has drawn (for up to
// MENU_WAIT_MS), the first focusable view that was not in the window before the key takes the focus: the menu's first
// row. The menu is the outermost new view around that row, below a host that is always there (a LayerProvider's layer
// host); a drilled-in sub-menu's rows replace its rows inside it, and a flyout sub-menu the focus enters counts as part
// of it. When the menu closes and the focus was still in it (the window then has no focus, or gives it to its first
// focusable view), the control the key opened it from takes the focus back, if it is still on screen. The window's own
// first pick, as the menu's focused row leaves with the focus, is blocked: the window keeps no focus until then, so no
// other view (a list's first row, whose focus scrolls the list) takes it on the way. Focus that a person moved out of
// the open menu stays where they put it, and the menu then closes without taking it back. Touch mode is left alone.
// Back closes the menu through the back path the menu already listens to, and so does Escape where Escape reaches that
// path: in the generated shell's activity (AstryxDialogBack.MainWindowEscape) and in a Modal's window
// (AstryxDialogBack).
//
// Keys inside the open menu: the menu is a layer in the screen's window, so the window's focus search from its end rows
// finds the screen under it. Up and Down stay in the focused row's level: Up on its first row goes to its last row,
// Down on its last row to its first, as the web menu's arrow keys wrap, and a move between two rows of that level is
// the window's own. Left and Right no longer move the focus out of the menu: a move out stays put, and they open or
// close no sub-menu level. They may enter a flyout this menu opened, which carries the menu's id
// (MENU_LAYER_ID_PREFIX); a toast or another layer never counts. A held arrow repeats the same moves. The rule holds while the menu is open,
// also after the focus left the menu (a touch) and came back. Tab and Shift+Tab on a row close the whole menu, as on
// the web: one Back press per level, so the focus goes back to the control, and then one step on from it in the
// window's Tab order (the control after it for Tab, the one before it for Shift+Tab), as a Tab from the control would.
//
// Installed with ForwardFocusOrder's listener: one per window that holds a stack screen, for the keys no view in the
// window handled, so a Menu key or Shift+F10 that a control (a text field) handles stays with that control. Emulator
// evidence only.
package org.astryx.platform.focus

import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Choreographer
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import com.facebook.react.R
import com.facebook.react.bridge.ReadableArray
import java.lang.ref.WeakReference

internal object ContextMenuKey {
  /** The trigger's named action (src/internal/contextMenuAction.tsx SHOW_MENU_ACTION). */
  const val SHOW_MENU_ACTION: String = "showMenu"

  /** How long after the action the menu may take to draw its first row (it measures its trigger before it draws). */
  const val MENU_WAIT_MS: Long = 1_000

  /**
   * The `nativeID` prefix of a menu's surfaces (src/DropdownMenu/internal/menuLayerOwner.ts MENU_LAYER_ID_PREFIX): a
   * menu and the flyout sub-menus it opens carry the same id, and no other surface carries it.
   */
  const val MENU_LAYER_ID_PREFIX: String = "astryx-menu-layer:"

  /** The menu id on [view] or the first view under it that carries one, or null. */
  fun menuLayerIdOf(view: View): String? {
    (view.getTag(R.id.view_tag_native_id) as? String)?.takeIf { it.startsWith(MENU_LAYER_ID_PREFIX) }?.let { return it }
    val group = view as? ViewGroup ?: return null
    for (i in 0 until group.childCount) menuLayerIdOf(group.getChildAt(i))?.let { return it }
    return null
  }

  /** Whether [event] is a context-menu key: the Menu key with no modifiers, or Shift+F10. */
  fun isMenuKey(event: KeyEvent): Boolean =
      when (event.keyCode) {
        KeyEvent.KEYCODE_MENU -> event.hasNoModifiers()
        KeyEvent.KEYCODE_F10 -> event.hasModifiers(KeyEvent.META_SHIFT_ON)
        else -> false
      }

  /** The named actions React Native keeps on [view] (its `accessibilityActions`), as name to label. */
  fun actionsOf(view: View): Map<String, String> {
    val actions = view.getTag(R.id.accessibility_actions) as? ReadableArray ?: return emptyMap()
    val out = LinkedHashMap<String, String>()
    for (i in 0 until actions.size()) {
      val action = actions.getMap(i) ?: continue
      if (!action.hasKey("name")) continue
      val name = action.getString("name") ?: continue
      out[name] = if (action.hasKey("label")) action.getString("label") ?: "" else ""
    }
    return out
  }

  /** The view under [root] that answers the context-menu key: the focused view or its nearest ancestor with `showMenu`. */
  fun menuTarget(root: View): View? {
    var view: View? = root.findFocus() ?: return null
    while (view != null) {
      if (SHOW_MENU_ACTION in actionsOf(view)) return view
      if (view === root) return null
      view = view.parent as? View
    }
    return null
  }

  /**
   * The context-menu keys that reach a window with no view handling them (ForwardFocusOrder's one listener per window).
   * As a key goes down (as the web's contextmenu event does) on a focused control with the action, the action runs and
   * the menu takes the focus; that press is consumed, its release too (by then the focus may be in the menu, and a
   * person may let go of Shift before F10). It holds no view: the window root comes with each key.
   */
  class WindowKeys {
    /** The down time of the press that opened a menu here (its release is consumed); NONE when there is none. */
    private var openedAt = NONE

    /** The down time of an arrow or Tab press this kept in the open menu (its later events are consumed); NONE if none. */
    private var keptAt = NONE

    /**
     * An arrow or Tab press with the focus in the open menu (see the file comment): an Up or Down whose next focus lies
     * outside the focused row's level goes to that level's other end, a Left or Right whose next focus is not in the
     * menu stays put, and a Tab or Shift+Tab closes the menu. True when it is consumed. Runs before the window's other key
     * handling (ForwardFocusOrder's Tab order), which would otherwise move the focus out first.
     */
    fun keepInMenu(root: View, event: KeyEvent): Boolean {
      val direction = menuDirection(event)
      if (direction == 0) return false
      // Once a press is taken here, Android hands its repeats and its release to this listener first and counts them
      // handled, so each repeat moves the focus here (as the window would, or to the other end).
      val kept = keptAt != NONE && event.downTime == keptAt
      val tab = direction == View.FOCUS_FORWARD || direction == View.FOCUS_BACKWARD
      // The rest of a held Tab that closed the menu (its repeats and its release) is the window's Tab order's
      // (ForwardFocusOrder's held Tab).
      if (kept && tab) {
        if (event.action == KeyEvent.ACTION_UP) keptAt = NONE
        return false
      }
      if (kept && event.action == KeyEvent.ACTION_UP) {
        keptAt = NONE
        return true
      }
      if (event.action != KeyEvent.ACTION_DOWN) return false
      val focused = root.findFocus()
      val open = openMenus[root]?.get()?.takeIf { it.isOpen() }
      if (focused == null || open == null || !open.holds(focused)) {
        if (kept) focused?.focusSearch(direction)?.requestFocus(direction)
        return kept
      }
      if (tab) {
        // Tab and Shift+Tab on a row close the whole menu, a drilled-in level included, as on the web: the focus goes
        // back to the control it opened from and moves on from there, one step in the window's Tab order.
        keptAt = event.downTime
        open.moveOnAfterClose = direction
        root.post { open.closeAll(focused) }
        return true
      }
      val next = focused.focusSearch(direction)
      val sideways = direction == View.FOCUS_LEFT || direction == View.FOCUS_RIGHT
      // Up and Down stay in the focused row's own level (they wrap there); Left and Right may enter the menu's own open
      // flyout.
      if (next != null && (if (sideways) open.reachesOwnLayer(next) else open.sameLevel(focused, next))) {
        if (kept) next.requestFocus(direction)
        return kept
      }
      if (direction == View.FOCUS_LEFT || direction == View.FOCUS_RIGHT) {
        // Left and Right never take the focus out of the menu (a move into an open flyout beside it is the window's, above).
        keptAt = event.downTime
        return true
      }
      val end = open.otherEnd(focused, direction) ?: return kept
      keptAt = event.downTime
      if (end !== focused) end.requestFocus(direction)
      return true
    }

    /** A key that reached [root]'s window with no view handling it; true when it is consumed. */
    fun handle(root: View, event: KeyEvent): Boolean {
      if (event.action == KeyEvent.ACTION_UP && openedAt != NONE && event.downTime == openedAt && isContextKeyCode(event.keyCode)) {
        openedAt = NONE
        return true
      }
      if (!isMenuKey(event)) return false
      val target = menuTarget(root) ?: return false
      if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
        openedAt = event.downTime
        open(target)
      }
      return true
    }
  }

  private const val NONE = Long.MIN_VALUE

  /** The most levels a closing Tab presses Back for (the menu and its drilled-in sub-menus). */
  private const val MAX_LEVELS = 8

  /** How long a level may take to go after its Back press (the menu re-renders in JavaScript). */
  private const val LEVEL_WAIT_MS = 1_000L

  /**
   * Closes the open menu [row] is in through the Back path it already listens to: the back dispatcher of [row]'s window
   * (its activity's, or a Modal's dialog's). The open menu's back dismiss is the newest back consumer in JavaScript, so
   * it takes the press.
   */
  private fun closeThroughBack(row: View) {
    if (!row.isAttachedToWindow) return
    row.findViewTreeOnBackPressedDispatcherOwner()?.onBackPressedDispatcher?.onBackPressed()
  }

  /** The focus direction of an arrow, Tab or Shift+Tab press with no other modifier; 0 for any other key. */
  private fun menuDirection(event: KeyEvent): Int =
      when {
        event.keyCode == KeyEvent.KEYCODE_DPAD_UP && event.hasNoModifiers() -> View.FOCUS_UP
        event.keyCode == KeyEvent.KEYCODE_DPAD_DOWN && event.hasNoModifiers() -> View.FOCUS_DOWN
        event.keyCode == KeyEvent.KEYCODE_DPAD_LEFT && event.hasNoModifiers() -> View.FOCUS_LEFT
        event.keyCode == KeyEvent.KEYCODE_DPAD_RIGHT && event.hasNoModifiers() -> View.FOCUS_RIGHT
        event.keyCode == KeyEvent.KEYCODE_TAB && event.hasNoModifiers() -> View.FOCUS_FORWARD
        event.keyCode == KeyEvent.KEYCODE_TAB && event.hasModifiers(KeyEvent.META_SHIFT_ON) -> View.FOCUS_BACKWARD
        else -> 0
      }

  private fun isContextKeyCode(keyCode: Int): Boolean = keyCode == KeyEvent.KEYCODE_MENU || keyCode == KeyEvent.KEYCODE_F10

  /**
   * The open key-opened menu of each window, by its root view: from the menu's first row until it closes (the hand-off
   * stops). The window key state holds no view; this map holds its keys and its hand-offs weakly (a hand-off holds the
   * menu's views, which reach the root).
   */
  private val openMenus = java.util.WeakHashMap<View, WeakReference<FocusHandOff>>()

  /** Runs [target]'s `showMenu` action through its accessibility delegate, then hands the focus to the menu. */
  fun open(target: View) {
    val label = actionsOf(target)[SHOW_MENU_ACTION] ?: return
    val id = actionId(target, label) ?: return
    val window = target.rootView
    // The focus goes back to the view that had it (inside the trigger: a bubble in a message row that carries the action).
    val focused = window.findFocus()?.takeIf { isInside(it, target) }
    val before = focusablesOf(window).toHashSet()
    val groupsBefore = groupsOf(window)
    if (!target.performAccessibilityAction(id, null)) return
    if (target.isInTouchMode) return
    FocusHandOff(WeakReference(target), WeakReference(focused), WeakReference(window), before, groupsBefore).start()
  }

  /** The id the accessibility delegate gave [target]'s action labelled [label] (React Native numbers custom actions). */
  private fun actionId(target: View, label: String): Int? {
    @Suppress("DEPRECATION") // AccessibilityNodeInfo's public constructor is API 30; minSdk is 24.
    val info = AccessibilityNodeInfo.obtain()
    target.onInitializeAccessibilityNodeInfo(info)
    val standard = setOf(AccessibilityNodeInfo.ACTION_CLICK, AccessibilityNodeInfo.ACTION_LONG_CLICK)
    return info.actionList.firstOrNull { it.label?.toString() == label && it.id !in standard }?.id
  }

  /** The window's focusable views, shown ones only, in the window's focus order. */
  fun focusablesOf(window: View): List<View> = window.getFocusables(View.FOCUS_FORWARD).filter { it.isShown }

  /** The focus hand-off for one key-opened menu: into it as it draws, back to [target] as it closes. */
  private class FocusHandOff(
      private val target: WeakReference<View>,
      /** The view inside [target] that had the focus at the key, which takes it back; else [target]. */
      private val focusedAtKey: WeakReference<View?>,
      private val window: WeakReference<View>,
      private var before: Set<View>?,
      /** The view groups in the window before the key (dropped once the menu's layer is known). */
      private var groupsBefore: Set<View>?,
  ) : Choreographer.FrameCallback, ViewTreeObserver.OnGlobalFocusChangeListener, View.OnAttachStateChangeListener {
    private val deadline = SystemClock.uptimeMillis() + MENU_WAIT_MS
    /**
     * The menu's layers: the outermost new view around its first row (a drilled-in sub-menu's rows replace that row
     * inside it), then each layer the same host gains while the menu is open that the focus enters (a flyout sub-menu).
     */
    private val layers = ArrayList<View>()
    /** The host the menu's layer opened in, and the views it held when the menu drew. */
    private var host: ViewGroup? = null
    private var hostBefore: Set<View> = emptySet()
    /** The view in the menu that last had the focus (the window may report the old focus as null). */
    private var lastInMenu: WeakReference<View>? = null
    /** The person moved the focus out of the open menu (and it has not come back): closing then gives nothing back. */
    private var movedOut = false
    /** The id the menu's surfaces carry ([MENU_LAYER_ID_PREFIX]); its flyouts carry the same one. */
    private var menuId: String? = null
    /**
     * FOCUS_FORWARD or FOCUS_BACKWARD while a Tab or Shift+Tab closes the menu: the control that takes the focus back
     * passes it on one step in that direction, as a Tab from it would. 0 for any other close (Back, Escape, a pick), and
     * again once the Tab's close stops with the menu still open (closeAll).
     */
    var moveOnAfterClose = 0
    /** The rows a sub-menu opened from, newest last: one of them takes the focus back when its sub-menu goes. */
    private val openedFrom = ArrayList<WeakReference<View>>()

    fun start() = Choreographer.getInstance().postFrameCallback(this)

    override fun doFrame(frameTimeNanos: Long) {
      val root = window.get() ?: return
      val seen = before ?: return
      val fresh = focusablesOf(root).filter { it !in seen }
      if (fresh.isEmpty()) {
        if (SystemClock.uptimeMillis() < deadline) Choreographer.getInstance().postFrameCallback(this) else drop()
        return
      }
      val first = fresh.first()
      val layer = layerOf(first, root)
      layers.add(layer)
      menuId = menuLayerIdOf(layer)
      host = layer.parent as? ViewGroup
      // The host's other views now came before the menu or with it (a dismiss shield); a flyout comes later.
      hostBefore = host?.let { h -> (0 until h.childCount).map { h.getChildAt(it) }.filterTo(identitySet()) { it !== layer } }.orEmpty()
      drop()
      if (!first.requestFocus()) return
      inMenu(first)
      root.viewTreeObserver.addOnGlobalFocusChangeListener(this)
      openMenus[root] = WeakReference(this)
    }

    /**
     * The outermost new ancestor of [row]: the highest view above it that was not in the window before the key (the
     * menu's own container, below a host that is always mounted, such as a LayerProvider's layer host).
     */
    private fun layerOf(row: View, root: View): View {
      val existing = groupsBefore ?: return row
      var layer = row
      while (true) {
        val parent = layer.parent as? ViewGroup ?: return layer
        if (parent === root || parent in existing) return layer
        layer = parent
      }
    }

    /** The views from before the key are needed only until the menu is found. */
    private fun drop() {
      before = null
      groupsBefore = null
    }

    /** The menu layer [view] is in: a layer already known, or a new view the host gained while the menu is open. */
    private fun layerHolding(view: View): View? {
      layers.firstOrNull { isInside(view, it) }?.let { return it }
      val layer = newLayerOf(view) ?: return null
      layers.add(layer)
      return layer
    }

    /** The view the host gained while the menu is open that [view] is in (a flyout sub-menu), or null. */
    private fun newLayerOf(view: View): View? {
      val h = host ?: return null
      var child: View = view
      while (true) {
        val parent = child.parent as? View ?: return null
        if (parent === h) break
        child = parent
      }
      return if (child in hostBefore) null else child
    }

    /** Whether [next] is in the same layer of the menu as [focused] (one menu level). */
    fun sameLevel(focused: View, next: View): Boolean {
      val layer = layers.firstOrNull { isInside(focused, it) } ?: return false
      return isInside(next, layer)
    }

    /**
     * Whether a Left or Right move to [next] stays in the menu: a known layer, or a layer the host gained while the menu
     * is open that this menu opened (a flyout sub-menu: it carries the menu's id). A toast or another popover never
     * counts, wherever it lies.
     */
    fun reachesOwnLayer(next: View): Boolean {
      if (holds(next)) return true
      val id = menuId ?: layers.firstOrNull()?.let { menuLayerIdOf(it) }?.also { menuId = it } ?: return false
      val layer = newLayerOf(next) ?: return false
      return menuLayerIdOf(layer) == id
    }

    private fun shown(view: View) = view.isAttachedToWindow && view.isShown

    /** Whether the menu has drawn and a layer of it is on screen. */
    fun isOpen(): Boolean = layers.any { shown(it) }

    /**
     * Closes the whole menu from [row]: one Back press per level, through the Back path the menu listens to (a
     * drilled-in level's Back goes up one level). After each press, once [row]'s level went and the menu is still open,
     * the next level's row gets the next press. A press that changes nothing within [LEVEL_WAIT_MS] ends it, so no
     * press reaches past the menu.
     */
    fun closeAll(row: View, pressesLeft: Int = MAX_LEVELS) {
      if (!isOpen()) {
        // Closed before the first press (another close): this Tab did not close it.
        if (pressesLeft == MAX_LEVELS) moveOnAfterClose = 0
        return
      }
      if (pressesLeft == 0 || !row.isAttachedToWindow) {
        stopShort()
        return
      }
      closeThroughBack(row)
      val deadline = SystemClock.uptimeMillis() + LEVEL_WAIT_MS
      Choreographer.getInstance().postFrameCallback(
          object : Choreographer.FrameCallback {
            override fun doFrame(frameTimeNanos: Long) {
              if (!isOpen()) return
              if (!row.isAttachedToWindow || !row.isShown) {
                val next = window.get()?.findFocus()?.takeIf { holds(it) && it !== row } ?: layers.asReversed().filter { shown(it) }.firstNotNullOfOrNull { firstShownRow(it) }
                if (next != null) closeAll(next, pressesLeft - 1) else stopShort()
                return
              }
              if (SystemClock.uptimeMillis() < deadline) Choreographer.getInstance().postFrameCallback(this) else stopShort()
            }
          })
    }

    /** The Tab's close stopped with the menu still open: a later close (Escape, Back, a pick) gives the focus back only. */
    private fun stopShort() {
      moveOnAfterClose = 0
    }

    /** Whether [view] is in a layer of the open menu. */
    fun holds(view: View): Boolean = layers.any { isInside(view, it) }

    /**
     * The row at the other end of [focused]'s layer for a move in [direction]: its first row for Down and Tab, its last
     * for Up and Shift+Tab (rows on screen, in the window's focus order; a scroll container is not a row).
     */
    fun otherEnd(focused: View, direction: Int): View? {
      val layer = layers.firstOrNull { isInside(focused, it) } ?: return null
      val rows = layer.getFocusables(View.FOCUS_FORWARD).filter { it.isShown && it !is ScrollView && it !is HorizontalScrollView }
      return if (direction == View.FOCUS_DOWN || direction == View.FOCUS_FORWARD) rows.firstOrNull() else rows.lastOrNull()
    }

    /** The window root's own descendant focusability while a leaving layer's fallback is blocked; null if none is. */
    private var blockedFocusability: Int? = null

    /** The menu's row with the focus, watched for leaving the window (a closing menu removes its rows first). */
    private var watchedRow: View? = null

    private fun inMenu(row: View) {
      lastInMenu = WeakReference(row)
      if (watchedRow === row) return
      watchedRow?.removeOnAttachStateChangeListener(this)
      row.addOnAttachStateChangeListener(this)
      watchedRow = row
    }

    override fun onViewAttachedToWindow(view: View) = Unit

    /**
     * The menu's focused row leaves the window (its menu or its level closes) while it holds the focus. Android then gives the focus to the window's first
     * focusable view, before this hand-off hears of it: often a row of a list, whose focus scrolls the list and tells
     * its owner a row was focused (a chat list stopped following and moved). So that first pick is blocked: the window
     * keeps no focus until the hand-off gives it back (to the row a sub-menu opened from, or to the control).
     */
    override fun onViewDetachedFromWindow(view: View) {
      val root = window.get() as? ViewGroup ?: return
      if (view !== watchedRow || view.isInTouchMode) return
      val focus = root.findFocus()
      if (focus != null && focus !== view) return
      if (blockedFocusability == null) {
        blockedFocusability = root.descendantFocusability
        root.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
        // Released by the focus-cleared event that follows; this is the backstop for any path without one (the window
        // itself going away). On the main looper, not the root: a detached root runs no posted work.
        mainHandler.post { unblockFallback() }
      }
    }

    private fun unblockFallback() {
      val before = blockedFocusability ?: return
      blockedFocusability = null
      (window.get() as? ViewGroup)?.descendantFocusability = before
    }

    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onGlobalFocusChanged(oldFocus: View?, newFocus: View?) {
      unblockFallback()
      if (layers.isEmpty()) return
      // The menu closed while the focus was outside it (no focus change then): this hand-off ends here, before a later
      // surface in the same host could be taken for it.
      if (movedOut && layers.none { shown(it) }) {
        stop(window.get())
        return
      }
      if (newFocus != null) {
        val into = layerHolding(newFocus)
        if (into != null) {
          // Into a flyout sub-menu (another layer) from a row: that row takes the focus back when the flyout goes.
          val from = oldFocus ?: lastInMenu?.get()
          if (from != null && layers.firstOrNull { isInside(from, it) }.let { it != null && it !== into }) openedFrom.add(WeakReference(from))
          inMenu(newFocus)
          movedOut = false
          return
        }
      }
      val root = window.get()
      val open = layers.any { shown(it) }
      val last = lastInMenu?.get()
      val rowHid = listOfNotNull(oldFocus, last).any { row -> layers.any { isInside(row, it) } && row.isAttachedToWindow && !row.isShown }
      val rowGone = listOfNotNull(oldFocus, last).any { !it.isAttachedToWindow }
      if (open && (oldFocus == null || rowHid || rowGone)) {
        // The focus was taken from the menu's row (it hid or went) and the window gave it to its first view: not the
        // person's move. A row that hid opened a drilled-in sub-menu: it takes the focus back when that level goes.
        // Decided after the mount batch: while a layer shows a row, the row a gone sub-menu opened from takes the
        // focus, else the newest layer's first row on screen; a closing menu removes its rows before its layers, and
        // then only scroll containers are left, so the trigger takes it.
        if (last != null && last.isAttachedToWindow && !last.isShown) openedFrom.add(WeakReference(last))
        root?.post {
          // A Tab's close may have closed the whole menu, and given the focus back, before this runs.
          if (ended) return@post
          val row = nextRow()
          if (row == null || !row.requestFocus()) {
            stop(window.get())
            giveBack()
          }
        }
        return
      }
      if (newFocus != null && open) {
        // Moved out of the open menu by the person: leave it there. The hand-off stays while the menu is open, so the
        // keys at the menu's ends still wrap when the focus comes back into it.
        movedOut = true
        return
      }
      if (open) return
      stop(root)
      if (!movedOut) giveBack()
    }

    /**
     * The view focused at the key (else the trigger) takes the focus back, if it is still on screen. After a Tab or
     * Shift+Tab close it passes the focus on one step, through the window's Tab order (ForwardFocusOrder.tab).
     */
    private fun giveBack() {
      val control = focusedAtKey.get()?.takeIf { it.isAttachedToWindow && it.isShown } ?: target.get() ?: return
      val moveOn = moveOnAfterClose
      moveOnAfterClose = 0
      if (control.isAttachedToWindow && control.isShown && !control.isInTouchMode) {
        control.post {
          if (control.requestFocus() && moveOn != 0) ForwardFocusOrder.tab(control.rootView, moveOn)
        }
      }
    }

    /** The row to focus while the menu stays open: the newest row a sub-menu opened from, else a layer's first row. */
    private fun nextRow(): View? {
      openedFrom.removeAll { it.get()?.isAttachedToWindow != true }
      openedFrom.lastOrNull { it.get()?.let(::shown) == true }?.get()?.let { row ->
        openedFrom.removeAll { it.get() === row }
        return row
      }
      return layers.asReversed().filter { shown(it) }.firstNotNullOfOrNull { firstShownRow(it) }
    }

    /** Whether this hand-off has ended (the menu closed and the focus went back, or was left where the person put it). */
    private var ended = false

    private fun stop(root: View?) {
      ended = true
      watchedRow?.removeOnAttachStateChangeListener(this)
      watchedRow = null
      unblockFallback()
      root?.viewTreeObserver?.takeIf { it.isAlive }?.removeOnGlobalFocusChangeListener(this)
      (root ?: window.get())?.let { if (openMenus[it]?.get() === this) openMenus.remove(it) }
      layers.clear()
      openedFrom.clear()
      host = null
      hostBefore = emptySet()
    }
  }

  private fun identitySet(): MutableSet<View> = java.util.Collections.newSetFromMap(java.util.IdentityHashMap<View, Boolean>())

  /** Every view group in [window] (by identity), the window's root included. */
  private fun groupsOf(window: View): Set<View> {
    val out = identitySet()
    val stack = ArrayDeque<View>().apply { add(window) }
    while (stack.isNotEmpty()) {
      val view = stack.removeLast()
      if (view !is ViewGroup) continue
      out.add(view)
      for (i in 0 until view.childCount) stack.add(view.getChildAt(i))
    }
    return out
  }

  /** The first focusable row on screen inside [layer], in the window's focus order (a scroll container is not a row). */
  private fun firstShownRow(layer: View): View? =
      layer.getFocusables(View.FOCUS_FORWARD).firstOrNull { it.isShown && it !is ScrollView && it !is HorizontalScrollView }

  /** Whether [view] is [ancestor] or inside it. */
  private fun isInside(view: View, ancestor: View): Boolean {
    var current: View? = view
    while (current != null) {
      if (current === ancestor) return true
      current = current.parent as? View
    }
    return false
  }
}
