// Copyright (c) Meta Platforms, Inc. and affiliates.

// The software keyboard's back press, as the IME's own back handles it: the keyboard goes and the focused view keeps its
// focus (an edited search stays edited; the next back reaches the app). Used by AstryxReactActivity's back callback,
// which can be asked before the IME's own callback: the OnBackPressedDispatcher re-registers its window callback as the
// newest when its first callback turns on, which can happen after the keyboard showed (a JavaScript back consumer that
// registers on focus). Hiding through the window's insets controller (InputMethodManager below API 30, in the compat
// controller) never clears focus, unlike React Native's Keyboard.dismiss(), which blurs the focused TextInput.
package org.astryx.platform.app

import android.view.Window
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

internal object AstryxImeBack {
  /** Hides the IME when it is showing on [window] and returns true (the press is the keyboard's); otherwise false. */
  fun hideIfVisible(window: Window?): Boolean {
    val decor = window?.peekDecorView() ?: return false
    val insets = ViewCompat.getRootWindowInsets(decor) ?: return false
    if (!insets.isVisible(WindowInsetsCompat.Type.ime())) return false
    WindowCompat.getInsetsController(window, decor).hide(WindowInsetsCompat.Type.ime())
    return true
  }
}
