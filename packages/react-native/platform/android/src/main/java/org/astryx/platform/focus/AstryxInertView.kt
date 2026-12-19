// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxInertView (Android): while `inert`, no view inside it takes keyboard focus.
//
// Android moves keyboard focus (Tab, the arrow keys, a D-pad, switch access) by geometry over every focusable view in
// the window. Transparency, `pointerEvents` and `importantForAccessibility` do not take a view out of that search, so a
// control in a subtree drawn at opacity 0 still gets the focus and the user sees no focused control. The drawn tabs view
// keeps its unselected tabs mounted and laid out that way, and Tab from a control near the top of the selected tab
// walked into the hidden tab beside it.
//
// While inert the view blocks focus for its descendants (FOCUS_BLOCK_DESCENDANTS): the focus search does not collect
// them and a request to focus one of them is refused, while each keeps its own focusable state. A focus already inside
// when the view turns inert is cleared, as the web blurs a control in a panel it hides, in touch mode too: a text field
// focused there blurs (its onBlur runs) and the soft keyboard it opened closes. Out of touch mode the window then gives
// the focus to its first focusable view outside the subtree. In touch mode nothing takes it. Android 8.1 and older, and
// Android 9 for an app that targets below API 28, would move it to the window's first focusable view (possibly another
// text field), so up to Android 9 the window's root blocks focus for that one clear, as React Native's text input does.
// Not inert, the view takes its descendant focus rule back and is a plain View. Touch and the accessibility tree are
// the caller's props. Emulator evidence only.
package org.astryx.platform.focus

import android.content.Context
import android.os.Build
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxInertViewHost

/** Public: the view `AstryxInertViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxInertView(context: ThemedReactContext) : ReactViewGroup(context) {
  /** The descendant focus rule the view had before it turned inert, restored when it stops. */
  private val activeFocusability = descendantFocusability

  internal var inert = false
    set(value) {
      if (field == value) return
      field = value
      if (value) {
        descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
        releaseFocusInside()
      } else {
        descendantFocusability = activeFocusability
      }
    }

  /** Clears a focus held by a view inside, without handing it to another view in touch mode, and closes the soft keyboard a text field there opened. */
  private fun releaseFocusInside() {
    val focused = findFocus()?.takeIf { it !== this } ?: return
    val editor = focused.onCheckIsTextEditor()
    val token = focused.windowToken
    val root = rootView as? ViewGroup
    if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P && isInTouchMode && root != null && root !== this) {
      val rootFocusability = root.descendantFocusability
      root.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
      focused.clearFocus()
      root.descendantFocusability = rootFocusability
    } else {
      focused.clearFocus()
    }
    if (editor && token != null) {
      (context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager)?.hideSoftInputFromWindow(token, 0)
    }
  }

  /** The engine-neutral seam (org.astryx.platform.seam): `inert` writes this view's state. */
  internal val host: AstryxInertViewHost =
      object : AstryxInertViewHost {
        override var inert: Boolean
          get() = this@AstryxInertView.inert
          set(value) {
            this@AstryxInertView.inert = value
          }
      }
}

/**
 * The view manager: a ReactViewManager (every View prop kept) with `inert`.
 *
 * Public: the view manager of the native component `AstryxInertView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxInertViewManager.NAME)
public class AstryxInertViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxInertView(context)

  @ReactProp(name = "inert", defaultBoolean = false)
  public fun setInert(view: ReactViewGroup, value: Boolean) {
    (view as? AstryxInertView)?.host?.inert = value
  }

  internal companion object {
    const val NAME = "AstryxInertView"
  }
}
