// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import android.graphics.drawable.Drawable
import android.view.Menu
import android.view.MenuItem
import java.lang.reflect.Proxy
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * The order a trailing item reaches the toolbar's menu in: its icon is on before it asks for a slot in the bar, and an
 * icon that comes later asks again. The toolbar's presenter measures an item when it asks; measured without its icon,
 * the template's info button ("About this template") went behind the overflow button at cold launch.
 */
class ToolbarMenuItemsTest {
  /** A menu that records the calls its items get (`<id>:<method>`), with one item per id. */
  private class RecordingMenu {
    val calls = ArrayList<String>()
    val items = HashMap<Int, MenuItem>()
    val menu: Menu =
        Proxy.newProxyInstance(Menu::class.java.classLoader, arrayOf(Menu::class.java)) { _, method, args ->
          when (method.name) {
            "add" -> {
              val id = args!![1] as Int
              calls += "$id:add(order=${args[2]}, title=${args[3]})"
              item(id).also { items[id] = it }
            }
            "findItem" -> items[args!![0] as Int]
            else -> error("unexpected Menu.${method.name}")
          }
        } as Menu

    fun item(id: Int): MenuItem {
      lateinit var self: MenuItem
      self =
          Proxy.newProxyInstance(MenuItem::class.java.classLoader, arrayOf(MenuItem::class.java)) { _, method, args ->
            val argument = args?.firstOrNull()
            calls += if (method.name == "setIcon") "$id:setIcon" else "$id:${method.name}($argument)"
            when (method.returnType) {
              MenuItem::class.java -> self
              Boolean::class.javaPrimitiveType -> false
              Int::class.javaPrimitiveType -> id
              else -> null
            }
          } as MenuItem
      return self
    }
  }

  private fun entry(id: Int, showAsAction: Int = MenuItem.SHOW_AS_ACTION_IF_ROOM, checked: Boolean = false) =
      ToolbarMenuItems.Entry(id = id, order = id, title = "About this template", visible = true, enabled = true, checked = checked, showAsAction = showAsAction)

  @Test
  fun anIconThatComesAtOnceIsOnBeforeTheItemAsksForItsSlot() {
    val recorded = RecordingMenu()
    ToolbarMenuItems.add(recorded.menu, entry(7)) { onIcon -> onIcon(null) }
    assertEquals(
        listOf("7:add(order=7, title=About this template)", "7:setVisible(true)", "7:setEnabled(true)", "7:setIcon", "7:setShowAsAction(${MenuItem.SHOW_AS_ACTION_IF_ROOM})"),
        recorded.calls,
    )
  }

  @Test
  fun anIconThatComesLaterAsksForTheSlotAgainOnceItIsOn() {
    val recorded = RecordingMenu()
    var later: ((Drawable?) -> Unit)? = null
    ToolbarMenuItems.add(recorded.menu, entry(3, MenuItem.SHOW_AS_ACTION_ALWAYS)) { onIcon -> later = onIcon }
    assertEquals("3:setShowAsAction(${MenuItem.SHOW_AS_ACTION_ALWAYS})", recorded.calls.last())
    recorded.calls.clear()
    later!!(null)
    assertEquals(listOf("3:setIcon", "3:setShowAsAction(${MenuItem.SHOW_AS_ACTION_ALWAYS})"), recorded.calls)
  }

  @Test
  fun aLateIconForAnItemARebuildReplacedChangesNothing() {
    val recorded = RecordingMenu()
    var later: ((Drawable?) -> Unit)? = null
    ToolbarMenuItems.add(recorded.menu, entry(5)) { onIcon -> later = onIcon }
    recorded.items[5] = recorded.item(5) // the menu was rebuilt: a new item under the same id
    recorded.calls.clear()
    later!!(null)
    assertEquals(emptyList<String>(), recorded.calls)
  }

  @Test
  fun aSelectedItemIsCheckedBeforeItAsksForItsSlot() {
    val recorded = RecordingMenu()
    ToolbarMenuItems.add(recorded.menu, entry(2, checked = true)) { onIcon -> onIcon(null) }
    assertEquals(listOf("2:setCheckable(true)", "2:setChecked(true)", "2:setIcon", "2:setShowAsAction(${MenuItem.SHOW_AS_ACTION_IF_ROOM})"), recorded.calls.drop(3))
  }
}
