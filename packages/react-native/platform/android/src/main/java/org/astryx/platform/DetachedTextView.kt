// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A TextView host view (the native Button, the selectable text) changed while React
// Native keeps it out of the view tree. Android's TextView.setText on a view that already has a text layout runs
// checkForRelayout, which reads the view's layout params unguarded; a view never added to a parent has none, so the
// change threw a NullPointerException (LayoutParams.width on null) and crashed the app. React Native leaves such views
// unparented in a list that clips its rows (FlatList's removeClippedSubviews on Android: a row outside the viewport is
// created, laid out by Fabric and measured, but only added to its parent once it scrolls into view), so a label change
// in an off-screen row crashed (a "Toggle all" over 100 rows with native Buttons). A parent's addView gives a child
// wrap-content params when it has none, and a clipping parent passes its own when it attaches the child, so giving the
// unparented view wrap-content params first changes nothing for a view in the tree; the text, its relayout and the
// measured size stay current, and the view shows the new text when it attaches.
package org.astryx.platform

import android.view.ViewGroup
import android.widget.TextView

internal object DetachedTextView {
  /**
   * Call before changing `view`'s text (or anything else that runs TextView's relayout check). Gives a view with a text
   * layout and no layout params (unparented by React Native) the wrap-content params a parent's addView would; a view
   * with params, or with no text layout yet (TextView then reads no params), is left as it is.
   */
  fun ensureLayoutParams(view: TextView) {
    if (view.layoutParams == null && view.layout != null) {
      view.layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    }
  }
}
