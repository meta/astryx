// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxInertView (Android): while `inert`, no view inside it takes keyboard focus.
//
// Android moves keyboard focus (Tab, the arrow keys, a D-pad, switch access) by geometry over every focusable view in
// the window. Transparency, `pointerEvents` and `importantForAccessibility` do not take a view out of that search, so a
// control in a subtree drawn at opacity 0 still gets the focus and the user sees no focused control. The drawn tabs view
// keeps its unselected tabs mounted and laid out that way, and Tab from a control near the top of the selected tab
// walked into the hidden tab beside it.
//
// While inert the view blocks focus for its descendants (AstryxFocusBlock: FOCUS_BLOCK_DESCENDANTS): the focus search
// does not collect them and a request to focus one of them is refused, while each keeps its own focusable state. A
// focus already inside when the view turns inert is cleared, as the web blurs a control in a panel it hides, in touch
// mode too: a text field focused there blurs (its onBlur runs) and the soft keyboard it opened closes. Out of touch
// mode the window then gives the focus to its first focusable view outside the subtree. In touch mode nothing takes it.
// Android 8.1 and older, and Android 9 for an app that targets below API 28, would move it to the window's first
// focusable view (possibly another text field), so up to Android 9 the window's root blocks focus for that one clear,
// as React Native's text input does. A keyboard user leaves a tab from the tab bar or from a button in the tab, so a
// text field inside has already lost the focus when the tab turns inert, but the soft keyboard it opened stays up: when
// the last text field that held the window's focus is inside and no text field holds it now, the view closes the soft
// keyboard too. Not inert, the view takes its descendant focus rule back and is a plain View. Touch and the
// accessibility tree are the caller's props. Emulator evidence only.
package org.astryx.platform.focus

import android.content.Context
import android.view.FocusFinder
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.InputMethodManager
import android.widget.HorizontalScrollView
import android.widget.ScrollView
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
        if (!AstryxFocusBlock.block(this)) closeKeyboardLeftInside()
        editorFocusInside = false
      } else {
        AstryxFocusBlock.unblock(this, activeFocusability)
      }
    }

  /** Whether the last text field that held the window's focus is inside this view (read when it turns inert). */
  private var editorFocusInside = false

  private val focusListener =
      ViewTreeObserver.OnGlobalFocusChangeListener { _, newFocus ->
        if (newFocus != null && newFocus.onCheckIsTextEditor()) editorFocusInside = isInside(newFocus)
      }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnGlobalFocusChangeListener(focusListener)
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnGlobalFocusChangeListener(focusListener)
    super.onDetachedFromWindow()
  }

  private fun isInside(view: View): Boolean {
    var parent = view.parent
    while (parent != null) {
      if (parent === this) return true
      parent = parent.parent
    }
    return false
  }

  /**
   * A text field inside lost the focus (a keyboard user moved to the tab bar, or to a button in the tab that switches
   * tabs) and left its soft keyboard up: closes it, unless a text field holds the focus now.
   */
  private fun closeKeyboardLeftInside() {
    if (!editorFocusInside) return
    if (rootView.findFocus()?.onCheckIsTextEditor() == true) return
    val token = windowToken ?: return
    (context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager)?.hideSoftInputFromWindow(token, 0)
  }

  /**
   * A focus search from a view inside this one. React Native's scroll view answers a search that leaves it with a view
   * from Fabric's tree, which does not know a blocked subtree, so it can offer a control in an inert view (a parked List
   * row). That view refuses the focus and the key would move nothing. Such a result is replaced by the search one level
   * above the scroll view that offered it: the window's next focus outside it (the control above the list, or the next
   * one after it). An outer scroll view (a page around the list) can offer the same view again, so the search goes on
   * above each one in turn. If no search above gives a view that takes the focus, the window's own focus finder, which
   * skips blocked subtrees, picks the next focus.
   */
  override fun focusSearch(focused: View?, direction: Int): View? {
    var next = super.focusSearch(focused, direction)
    var below: View = this
    while (next != null && AstryxFocusBlock.isBlocked(next)) {
      val scroller = scrollerAround(below, next) ?: break
      next = scroller.parent?.focusSearch(focused, direction)
      below = scroller
    }
    if (next == null || !AstryxFocusBlock.isBlocked(next)) return next
    val root = rootView as? ViewGroup ?: return null
    return FocusFinder.getInstance().findNextFocus(root, focused, direction)
  }

  /** The nearest scroll view above [from] that also holds [view]. */
  private fun scrollerAround(from: View, view: View): ViewGroup? {
    var at = from.parent
    while (at is ViewGroup) {
      if ((at is ScrollView || at is HorizontalScrollView) && isDescendant(view, at)) return at
      at = at.parent
    }
    return null
  }

  private fun isDescendant(view: View, group: ViewGroup): Boolean {
    var at = view.parent
    while (at != null) {
      if (at === group) return true
      at = at.parent
    }
    return false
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
