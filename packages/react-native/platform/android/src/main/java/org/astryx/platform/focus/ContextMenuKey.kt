// Copyright (c) Meta Platforms, Inc. and affiliates.

// The context-menu keys (the Menu key, Shift+F10) on a hardware keyboard open the focused control's context menu, as
// they do on the web and in Android's own views; then the menu has the keyboard focus, and the control gets it back when
// the menu closes.
//
// A ContextMenu's trigger carries the named accessibility action `showMenu` (TalkBack's actions list), which opens the
// menu against the trigger. React Native keeps a view's accessibility actions on the view (its `accessibility_actions`
// tag) and answers each one through the view's accessibility delegate, so the key needs no JavaScript of its own: as the
// key goes down (a person may let go of Shift before F10), the view with the action (the focused view or its nearest
// ancestor that has one) performs it, as TalkBack would. The key is consumed while such a view has the focus, so nothing
// else acts on it; its release usually reaches the menu by then, outside the screen, where nothing acts on it either.
// Any other focus, or a key with other modifiers, is left alone.
//
// Focus: React Native's views have no way for JavaScript to give one the keyboard focus, and the menu draws in a layer
// above the screen, after it in the focus order. So after the action, on each frame until it has drawn (for up to
// MENU_WAIT_MS),
// the first focusable view that was not in the window before the key takes the focus: the menu's first row. When the
// menu closes and the focus was still in it (the window then has no focus, or gives it to its first focusable view),
// the control the key opened it from takes the focus back, if it is still on screen. Focus that a person moved out of
// the open menu stays where they put it. Touch mode is left alone. Escape and Back close the menu through the back
// path the menu already listens to (Escape falls back to Back in Android's key map; in a Modal's window, AstryxDialogBack).
//
// Installed where key events for a screen's content pass: the stack screen (AstryxStackScreenView). Emulator evidence only.
package org.astryx.platform.focus

import android.os.SystemClock
import android.view.Choreographer
import android.view.KeyEvent
import android.view.View
import android.view.ViewTreeObserver
import android.view.accessibility.AccessibilityNodeInfo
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
   * The context-menu key under [root] (a stack screen): as it goes down (as the web's contextmenu event does), the focused
   * control's `showMenu` action runs and the menu takes the focus. Returns true when the key is consumed (a control with
   * the action has the focus).
   */
  fun handle(root: View, event: KeyEvent): Boolean {
    if (!isMenuKey(event)) return false
    val target = menuTarget(root) ?: return false
    if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) open(target)
    return true
  }

  /** Runs [target]'s `showMenu` action through its accessibility delegate, then hands the focus to the menu. */
  fun open(target: View) {
    val label = actionsOf(target)[SHOW_MENU_ACTION] ?: return
    val id = actionId(target, label) ?: return
    val window = target.rootView
    val before = focusablesOf(window).toHashSet()
    if (!target.performAccessibilityAction(id, null)) return
    if (target.isInTouchMode) return
    FocusHandOff(WeakReference(target), WeakReference(window), before).start()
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
      private val window: WeakReference<View>,
      private val before: Set<View>,
  ) : Choreographer.FrameCallback, ViewTreeObserver.OnGlobalFocusChangeListener {
    private val deadline = SystemClock.uptimeMillis() + MENU_WAIT_MS
    private var menu: List<View> = emptyList()

    fun start() = Choreographer.getInstance().postFrameCallback(this)

    override fun doFrame(frameTimeNanos: Long) {
      val root = window.get() ?: return
      val fresh = focusablesOf(root).filter { it !in before }
      if (fresh.isEmpty()) {
        if (SystemClock.uptimeMillis() < deadline) Choreographer.getInstance().postFrameCallback(this)
        return
      }
      menu = fresh
      if (!fresh.first().requestFocus()) return
      root.viewTreeObserver.addOnGlobalFocusChangeListener(this)
    }

    override fun onGlobalFocusChanged(oldFocus: View?, newFocus: View?) {
      if (newFocus != null && newFocus in menu) return
      val root = window.get()
      if (newFocus != null && menu.any { it.isShown }) {
        // Moved out of the open menu by the person: leave it there.
        stop(root)
        return
      }
      if (menu.any { it.isShown && it.isAttachedToWindow }) return
      stop(root)
      val control = target.get() ?: return
      if (control.isAttachedToWindow && control.isShown && !control.isInTouchMode) {
        control.post { control.requestFocus() }
      }
    }

    private fun stop(root: View?) {
      root?.viewTreeObserver?.takeIf { it.isAlive }?.removeOnGlobalFocusChangeListener(this)
    }
  }
}
