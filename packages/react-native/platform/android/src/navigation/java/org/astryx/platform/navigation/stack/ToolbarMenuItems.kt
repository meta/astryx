// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. How the app bar puts a trailing item into its toolbar's menu so the toolbar places it
// from the look it ends up with.
//
// The toolbar's menu presenter decides which items get a slot in the bar and which go behind the overflow button when an
// item's placement request changes (setShowAsAction), measuring each item as it is at that moment. An item without its
// icon yet is measured as its title, and a title such as an item's spoken label ("About this template") is wider than
// the bar's item budget, so the item lands in the overflow menu. Setting the icon afterwards does not ask again: the item
// stayed in the overflow menu at cold launch with room to spare beside it. So the icon goes on first and the item asks
// for its slot after it; an icon that arrives later (a mask read from a file) asks again once it is on.
package org.astryx.platform.navigation.stack

import android.graphics.drawable.Drawable
import android.view.Menu
import android.view.MenuItem

internal object ToolbarMenuItems {
  /** One trailing item as the toolbar's menu takes it. */
  class Entry(
      val id: Int,
      val order: Int,
      val title: CharSequence,
      val visible: Boolean,
      val enabled: Boolean,
      val checked: Boolean,
      /** `MenuItem.SHOW_AS_ACTION_ALWAYS` (prominent) or `SHOW_AS_ACTION_IF_ROOM`. */
      val showAsAction: Int,
  )

  /**
   * Adds [entry] to [menu]. [loadIcon] gets the callback for the item's icon (it may call it at once or later, or with
   * null); the item asks for its slot only after an icon that came at once is on, and again when one comes later.
   */
  fun add(menu: Menu, entry: Entry, loadIcon: (onIcon: (Drawable?) -> Unit) -> Unit): MenuItem {
    val item = menu.add(Menu.NONE, entry.id, entry.order, entry.title)
    item.isVisible = entry.visible
    item.isEnabled = entry.enabled
    if (entry.checked) {
      item.isCheckable = true
      item.isChecked = true
    }
    var placed = false
    loadIcon { drawable ->
      // Never for an item a later rebuild replaced.
      if (menu.findItem(entry.id) === item) {
        item.icon = drawable
        if (placed) item.setShowAsAction(entry.showAsAction)
      }
    }
    item.setShowAsAction(entry.showAsAction)
    placed = true
    return item
  }
}
