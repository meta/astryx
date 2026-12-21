// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFocusBlock (Android): takes a view group's subtree out of keyboard focus and gives it back. Android moves keyboard
// focus (Tab, the arrow keys, a D-pad, switch access) by geometry over every focusable view in the window; transparency,
// a translation, `pointerEvents` and `importantForAccessibility` do not take a view out of that search. Blocking focus
// for the descendants (FOCUS_BLOCK_DESCENDANTS) does: the search does not collect them and a request to focus one of
// them is refused, while each keeps its own focusable state. A focus already inside is cleared, as the web blurs a
// control in a panel it hides, in touch mode too: a text field focused there blurs and the soft keyboard it opened
// closes. Out of touch mode the window then gives the focus to its first focusable view outside the subtree; in touch
// mode nothing takes it. Android 8.1 and older, and Android 9 for an app that targets below API 28, would move it to the
// window's first focusable view (possibly another text field), so up to Android 9 the window's root blocks focus for
// that one clear, as React Native's text input does. Used by AstryxInertView and the tabs host's slid-away bar.
package org.astryx.platform.focus

import android.content.Context
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager

internal object AstryxFocusBlock {
  /**
   * Blocks focus for [group]'s descendants and clears a focus held inside (see the file comment). Returns whether it
   * closed the soft keyboard of a text field that held the focus. [group]'s earlier descendant focus rule is the
   * caller's to keep and give back with [unblock].
   */
  fun block(group: ViewGroup): Boolean {
    group.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
    return releaseFocusInside(group)
  }

  /** Whether a view group above [view] blocks focus for its descendants, so [view] cannot take the focus. */
  fun isBlocked(view: View): Boolean {
    var parent = view.parent
    while (parent is ViewGroup) {
      if (parent.descendantFocusability == ViewGroup.FOCUS_BLOCK_DESCENDANTS) return true
      parent = parent.parent
    }
    return false
  }

  /** Gives [group]'s descendants focus again, with the rule it had before [block]. */
  fun unblock(group: ViewGroup, focusability: Int) {
    group.descendantFocusability = focusability
  }

  private fun releaseFocusInside(group: ViewGroup): Boolean {
    val focused = group.findFocus()?.takeIf { it !== group } ?: return false
    val editor = focused.onCheckIsTextEditor()
    val token = focused.windowToken
    val root = group.rootView as? ViewGroup
    if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P && group.isInTouchMode && root != null && root !== group) {
      val rootFocusability = root.descendantFocusability
      root.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
      focused.clearFocus()
      root.descendantFocusability = rootFocusability
    } else {
      focused.clearFocus()
    }
    if (editor && token != null) {
      (group.context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager)?.hideSoftInputFromWindow(token, 0)
      return true
    }
    return false
  }
}
