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
// MENU_WAIT_MS),
// the first focusable view that was not in the window before the key takes the focus: the menu's first row. The menu is
// the outermost new view around that row (below a host that is always there, such as a LayerProvider's layer host) (a sub-menu's rows replace its rows inside it; when the focused row hides, its first row on
// screen takes the focus). When the menu closes and the focus was still in it (the window then has no focus, or gives it to its first focusable view),
// the control the key opened it from takes the focus back, if it is still on screen. Focus that a person moved out of
// the open menu stays where they put it. Touch mode is left alone. Escape and Back close the menu through the back
// path the menu already listens to (Escape falls back to Back in Android's key map; in a Modal's window, AstryxDialogBack).
//
// Installed with ForwardFocusOrder's listener: one per window that holds a stack screen, for the keys no view in the
// window handled, so a Menu key or Shift+F10 that a control (a text field) handles stays with that control. Emulator
// evidence only.
package org.astryx.platform.focus

import android.os.SystemClock
import android.view.Choreographer
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import com.facebook.react.R
import com.facebook.react.bridge.ReadableArray
import java.lang.ref.WeakReference

internal object ContextMenuKey {
  /** The trigger's named action (src/internal/contextMenuAction.tsx SHOW_MENU_ACTION). */
  const val SHOW_MENU_ACTION: String = "showMenu"

  /** How long after the action the menu may take to draw its first row (it measures its trigger before it draws). */
  const val MENU_WAIT_MS: Long = 1_000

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

  private fun isContextKeyCode(keyCode: Int): Boolean = keyCode == KeyEvent.KEYCODE_MENU || keyCode == KeyEvent.KEYCODE_F10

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
  ) : Choreographer.FrameCallback, ViewTreeObserver.OnGlobalFocusChangeListener {
    private val deadline = SystemClock.uptimeMillis() + MENU_WAIT_MS
    /** The menu's layer: the outermost new view around its first row (a sub-menu's rows replace that row inside it). */
    private var menu: View? = null
    /** The view in the menu that last had the focus (the window may report the old focus as null). */
    private var lastInMenu: WeakReference<View>? = null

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
      menu = layerOf(first, root)
      drop()
      if (!first.requestFocus()) return
      lastInMenu = WeakReference(first)
      root.viewTreeObserver.addOnGlobalFocusChangeListener(this)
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

    override fun onGlobalFocusChanged(oldFocus: View?, newFocus: View?) {
      val layer = menu ?: return
      if (newFocus != null && isInside(newFocus, layer)) {
        lastInMenu = WeakReference(newFocus)
        return
      }
      val root = window.get()
      val open = layer.isAttachedToWindow && layer.isShown
      val rowHid = listOfNotNull(oldFocus, lastInMenu?.get()).any { isInside(it, layer) && !it.isShown }
      val rowGone = listOfNotNull(oldFocus, lastInMenu?.get()).any { !it.isAttachedToWindow }
      if (open && (oldFocus == null || rowHid || rowGone)) {
        // The focus was taken from the menu's row (it hid or went) and the window gave it to its first view: not the
        // person's move. Decided after the mount batch: while the layer shows a row (a sub-menu opened, or the person
        // went back from one), its first row on screen takes the focus; a closing menu removes its rows before its
        // layer, and then only a scroll container is left, so the trigger takes it.
        layer.post {
          val row = if (layer.isAttachedToWindow && layer.isShown) firstShownRow(layer) else null
          if (row == null || !row.requestFocus()) {
            stop(window.get())
            giveBack()
          }
        }
        return
      }
      if (newFocus != null && open) {
        // Moved out of the open menu by the person: leave it there.
        stop(root)
        return
      }
      if (open) return
      stop(root)
      giveBack()
    }

    /** The view focused at the key (else the trigger) takes the focus back, if it is still on screen. */
    private fun giveBack() {
      val control = focusedAtKey.get()?.takeIf { it.isAttachedToWindow && it.isShown } ?: target.get() ?: return
      if (control.isAttachedToWindow && control.isShown && !control.isInTouchMode) {
        control.post { control.requestFocus() }
      }
    }

    private fun stop(root: View?) {
      root?.viewTreeObserver?.takeIf { it.isAlive }?.removeOnGlobalFocusChangeListener(this)
    }
  }

  /** Every view group in [window] (by identity), the window's root included. */
  private fun groupsOf(window: View): Set<View> {
    val out = java.util.Collections.newSetFromMap(java.util.IdentityHashMap<View, Boolean>())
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
