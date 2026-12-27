// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the context-menu keys (the Menu key, Shift+F10) on a focused control with React Native's `showMenu`
// accessibility action (a ContextMenu trigger), with ForwardFocusOrder's window listener installed as a stack screen
// installs it (it takes the keys no view handled, ContextMenuKey among them). The control's accessibility delegate stands in for React Native's: it lists the named
// action under a custom id and, when the action runs, mounts a menu with two rows in a layer above the screen (as the
// drawn ContextMenu does, inside a layer host that is always mounted, as a LayerProvider's is). The key's down runs the action, the menu's first row takes the keyboard focus, and when
// the menu closes the control has the focus again. While it is open, Up and Down at its ends wrap inside it (held too), Left and Right stay in it, and Tab or Shift+Tab closes it, a drilled-in level included, through Back, then moves the focus one step on from the control (after it for Tab, before it for Shift+Tab). Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`,
// or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import androidx.activity.OnBackPressedCallback
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.R
import com.facebook.react.bridge.JavaOnlyArray
import com.facebook.react.bridge.JavaOnlyMap
import org.astryx.platform.web.AstryxWebTestActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class ContextMenuKeyTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var screen: LinearLayout
  private lateinit var before: View
  private lateinit var bubble: View
  private lateinit var plain: View
  /** The drawn menu the action mounts over the screen (null while closed). */
  private var menu: ViewGroup? = null
  /** A layer host that is always mounted, as a LayerProvider's is (an app under AstryxAppRoot): the menu opens inside. */
  private lateinit var layerHost: FrameLayout
  private var menuRows: List<View> = emptyList()
  private var actionsRun = 0
  private var backPresses = 0
  /** While true, the menu's Back consumer takes a Back press and changes nothing (a menu whose Back does not close it). */
  private var backChangesNothing = false
  /** A drilled-in level's rows while it is open (they replace the menu's rows inside its layer). */
  private var subRows: List<View> = emptyList()

  /** Up and down keys a view in the window saw (the release of a press that opened the menu must reach none). */
  private val keysSeenByViews = ArrayList<String>()

  @Before
  fun setUp() {
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      screen = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
      fun control(): View = View(activity).apply { isFocusable = true }
      before = control()
      bubble = control()
      plain = control()
      // React Native's props on the bubble: accessibilityActions = [{name: 'showMenu', label: 'Show menu'}].
      bubble.setTag(R.id.accessibility_actions, JavaOnlyArray.of(JavaOnlyMap.of("name", "showMenu", "label", LABEL)))
      bubble.accessibilityDelegate =
          object : View.AccessibilityDelegate() {
            override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
              super.onInitializeAccessibilityNodeInfo(host, info)
              info.addAction(AccessibilityNodeInfo.AccessibilityAction(CUSTOM_ID, LABEL))
            }

            override fun performAccessibilityAction(host: View, action: Int, args: Bundle?): Boolean {
              if (action != CUSTOM_ID) return super.performAccessibilityAction(host, action, args)
              actionsRun += 1
              // JavaScript opens the menu a moment later: a layer above the screen with its rows.
              host.postDelayed({ openMenu() }, 50)
              return true
            }
          }
      for (view in listOf(before, bubble, plain)) screen.addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      activity.root.addView(screen, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      layerHost = FrameLayout(activity)
      activity.root.addView(layerHost, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      ForwardFocusOrder.install(activity.window.decorView, screen) { false }
      // The menu's Back consumer, as the drawn menu's back dismiss is: a Back press closes the open menu.
      activity.onBackPressedDispatcher.addCallback(
          object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
              backPresses += 1
              if (backChangesNothing) return
              // A drilled-in level goes up one level (its rows go, the menu's rows show again), as the drawn menu's
              // Back does; else the menu closes.
              if (subRows.isNotEmpty()) {
                for (row in subRows) menu?.removeView(row)
                subRows = emptyList()
                for (row in menuRows) row.visibility = View.VISIBLE
                return
              }
              menu?.let { layerHost.removeView(it) }
              menu = null
            }
          })
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync {
      ForwardFocusOrder.uninstall(activity.window.decorView, screen)
      activity.finish()
    }
    instrumentation.waitForIdleSync()
  }

  private fun openMenu() {
    val layer = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
    val rows =
        List(2) {
          View(activity).apply {
            isFocusable = true
            setOnKeyListener { _, keyCode, event ->
              keysSeenByViews.add("${KeyEvent.keyCodeToString(keyCode)}:${if (event.action == KeyEvent.ACTION_UP) "up" else "down"}")
              false
            }
          }
        }
    for (row in rows) layer.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
    // React Native's nativeID on the menu's surface: the id its flyouts carry too (src/DropdownMenu/internal/menuLayerOwner).
    layer.setTag(R.id.view_tag_native_id, MENU_LAYER_ID)
    layerHost.addView(layer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 2 * ROW_PX).apply { topMargin = 3 * ROW_PX })
    menu = layer
    menuRows = rows
  }

  private fun waitForClosed(what: String) {
    val deadline = SystemClock.uptimeMillis() + 3_000
    var open = true
    while (open && SystemClock.uptimeMillis() < deadline) {
      instrumentation.runOnMainSync { open = menu != null }
      if (open) SystemClock.sleep(20)
    }
    assertFalse(what, open)
  }

  private fun closeMenu() {
    instrumentation.runOnMainSync {
      menu?.let { layerHost.removeView(it) }
      menu = null
    }
    instrumentation.waitForIdleSync()
  }

  /**
   * Sends [keyCode] (down, then up) with [meta] through the window, as a hardware keyboard does; with [releaseLate] the
   * release comes once the menu has the focus (a key held while the menu opens).
   */
  private fun press(keyCode: Int, meta: Int = 0, releaseLate: Boolean = false) {
    val now = SystemClock.uptimeMillis()
    instrumentation.sendKeySync(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0, meta))
    if (releaseLate) waitForFocus(firstMenuRow(), "the menu's first row has the focus while the key is held")
    instrumentation.sendKeySync(KeyEvent(now, SystemClock.uptimeMillis(), KeyEvent.ACTION_UP, keyCode, 0, meta))
    instrumentation.waitForIdleSync()
  }

  private fun focused(): View? {
    var view: View? = null
    instrumentation.runOnMainSync { view = activity.window.decorView.findFocus() }
    return view
  }

  private fun waitForFocus(expected: View, what: String) {
    val deadline = SystemClock.uptimeMillis() + 3_000
    while (SystemClock.uptimeMillis() < deadline) {
      if (focused() === expected) return
      SystemClock.sleep(20)
    }
    assertSame(what, expected, focused())
  }

  /** The menu's first row once the action's menu has mounted (JavaScript opens it a moment after the key). */
  private fun firstMenuRow(): View {
    val deadline = SystemClock.uptimeMillis() + 3_000
    while (SystemClock.uptimeMillis() < deadline) {
      var row: View? = null
      instrumentation.runOnMainSync { row = if (menu != null) menuRows.first() else null }
      row?.let { return it }
      SystemClock.sleep(20)
    }
    throw AssertionError("the menu opened")
  }

  private fun focusBubble() {
    instrumentation.setInTouchMode(false)
    // The window leaves touch mode asynchronously.
    val deadline = SystemClock.uptimeMillis() + 3_000
    var touch = true
    while (touch && SystemClock.uptimeMillis() < deadline) {
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync { touch = bubble.isInTouchMode }
      if (touch) SystemClock.sleep(20)
    }
    var taken = false
    var state = ""
    instrumentation.runOnMainSync {
      taken = bubble.requestFocus()
      state = "touchMode=${bubble.isInTouchMode} shown=${bubble.isShown} size=${bubble.width}x${bubble.height} focusable=${bubble.isFocusable} attached=${bubble.isAttachedToWindow} windowFocus=${bubble.hasWindowFocus()}"
    }
    instrumentation.waitForIdleSync()
    assertTrue("the bubble takes focus ($state)", taken)
  }

  @Test
  fun theMenuKeyOpensTheFocusedControlsMenuAndTheMenuTakesTheFocus() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    assertEquals("the key ran the showMenu action once", 1, actionsRun)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    assertTrue("the press that opened the menu reached no view of it (got $keysSeenByViews)", keysSeenByViews.isEmpty())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun shiftF10OpensItToo() {
    focusBubble()
    press(KeyEvent.KEYCODE_F10, KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON)
    assertEquals(1, actionsRun)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    assertTrue("the press that opened the menu reached no view of it (got $keysSeenByViews)", keysSeenByViews.isEmpty())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back")
  }

  @Test
  fun aKeyHeldWhileTheMenuOpensReleasesIntoNothing() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU, releaseLate = true)
    assertEquals(1, actionsRun)
    assertTrue("the release reached no view (the focus was in the menu by then; got $keysSeenByViews)", keysSeenByViews.isEmpty())
    assertSame(firstMenuRow(), focused())
  }

  @Test
  fun aSubMenuInsideTheMenuKeepsTheHandOffAndClosingItReturnsTheFocus() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    // A sub-menu replaces the rows inside the menu's layer (display: none, a GONE view, on the old rows; its rows added).
    // Hiding the focused row makes the window give its focus away; the sub-menu's first row gets it.
    lateinit var subRow: View
    instrumentation.runOnMainSync {
      subRow = View(activity).apply { isFocusable = true }
      menu!!.addView(subRow, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      for (row in menuRows) row.visibility = View.GONE
    }
    waitForFocus(subRow, "the sub-menu's first row has the focus after the focused row hid")
    SystemClock.sleep(200)
    assertSame("the sub-menu's row keeps the focus while the menu is open", subRow, focused())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed from its sub-menu")
  }

  @Test
  fun aClosingMenuThatRemovesItsRowsBeforeItsLayerStillGivesTheFocusBack() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    // React Native removes a closing menu's rows before its layer; the window gives the focus to its first view. The
    // layer still holds its scroll view, which can take the focus.
    instrumentation.runOnMainSync {
      menu!!.addView(ScrollView(activity).apply { isFocusable = true }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      for (row in menuRows) menu!!.removeView(row)
    }
    waitForFocus(bubble, "the bubble has the focus back while the closing menu's layer is still there")
    closeMenu()
    SystemClock.sleep(200)
    assertSame("the bubble keeps the focus after the layer went", bubble, focused())
  }

  @Test
  fun goingBackFromASubMenuGivesTheFocusToTheRowItOpenedFrom() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    val opener = menuRows[1]
    instrumentation.runOnMainSync { assertTrue(opener.requestFocus()) }
    lateinit var subRow: View
    instrumentation.runOnMainSync {
      subRow = View(activity).apply { isFocusable = true }
      menu!!.addView(subRow, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      for (row in menuRows) row.visibility = View.GONE
    }
    waitForFocus(subRow, "the sub-menu's first row has the focus")
    // Back from the sub-menu: its level unmounts (its focused row goes) and the menu's own rows show again.
    instrumentation.runOnMainSync {
      menu!!.removeView(subRow)
      for (row in menuRows) row.visibility = View.VISIBLE
    }
    waitForFocus(opener, "the row the sub-menu opened from has the focus again after going back")
    SystemClock.sleep(200)
    assertSame("the focus stays in the open menu", opener, focused())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  /** A flyout sub-menu: its own layer beside the menu in the layer host, with one row; null while closed. */
  private var flyout: ViewGroup? = null

  private fun openFlyout(): View {
    lateinit var row: View
    instrumentation.runOnMainSync {
      val layer = FrameLayout(activity)
      layer.setTag(R.id.view_tag_native_id, MENU_LAYER_ID)
      row = View(activity).apply { isFocusable = true }
      layer.addView(row, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      layerHost.addView(layer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX).apply { topMargin = 6 * ROW_PX })
      flyout = layer
      assertTrue(row.requestFocus())
    }
    instrumentation.waitForIdleSync()
    return row
  }

  @Test
  fun aFlyoutSubMenuIsPartOfTheMenuAndClosingAllGivesTheFocusBack() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    val flyRow = openFlyout()
    SystemClock.sleep(200)
    assertSame("the flyout's row keeps the focus", flyRow, focused())
    // Escape or Back closes the whole menu, the flyout included.
    instrumentation.runOnMainSync {
      flyout?.let { layerHost.removeView(it) }
      flyout = null
      menu?.let { layerHost.removeView(it) }
      menu = null
    }
    waitForFocus(bubble, "the bubble has the focus back after the menu and its flyout closed")
  }

  @Test
  fun aFlyoutThatClosesAloneGivesTheFocusToItsRow() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    val opener = menuRows[1]
    instrumentation.runOnMainSync { assertTrue(opener.requestFocus()) }
    openFlyout()
    instrumentation.runOnMainSync {
      flyout?.let { layerHost.removeView(it) }
      flyout = null
    }
    waitForFocus(opener, "the row the flyout opened from has the focus again")
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun focusMovedOutOfTheOpenMenuStaysWhereThePersonPutIt() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    instrumentation.runOnMainSync { assertTrue(before.requestFocus()) }
    closeMenu()
    SystemClock.sleep(200)
    assertSame("the focus stays on the control the person moved to", before, focused())
  }

  @Test
  fun upAndDownAtTheMenusEndsWrapInsideTheOpenMenu() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    val last = menuRows.last()
    // Up on the first row: the screen's last control is above the menu, and the window would move the focus there.
    press(KeyEvent.KEYCODE_DPAD_UP)
    assertSame("Up on the first row goes to the last row, in the open menu", last, focused())
    press(KeyEvent.KEYCODE_DPAD_DOWN)
    assertSame("Down on the last row goes to the first row", first, focused())
    press(KeyEvent.KEYCODE_DPAD_DOWN)
    assertSame("Down inside the menu is the window's own move", last, focused())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun tabOnARowClosesTheMenuThroughBackAndMovesOnToTheControlAfterTheBubble() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    press(KeyEvent.KEYCODE_TAB)
    waitForClosed("Tab on a row closes the menu")
    assertEquals("the menu closed through one Back press", 1, backPresses)
    waitForFocus(plain, "after Tab closed the menu, the focus moved on from the bubble to the control after it, as on the web")
  }

  @Test
  fun shiftTabOnARowClosesTheMenuAndMovesBackToTheControlBeforeTheBubble() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    instrumentation.runOnMainSync { assertTrue(menuRows.last().requestFocus()) }
    press(KeyEvent.KEYCODE_TAB, KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON)
    waitForClosed("Shift+Tab on a row closes the menu")
    assertEquals("the menu closed through one Back press", 1, backPresses)
    waitForFocus(before, "after Shift+Tab closed the menu, the focus moved back from the bubble to the control before it")
  }

  @Test
  fun aTabCloseThatStopsShortLeavesALaterCloseGivingTheFocusBackOnly() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    // The Tab's Back press changes nothing, so its close stops after the per-level wait with the menu still open.
    backChangesNothing = true
    press(KeyEvent.KEYCODE_TAB)
    SystemClock.sleep(1_500)
    instrumentation.waitForIdleSync()
    assertEquals("the Tab sent one Back press", 1, backPresses)
    assertTrue("the menu is still open", menu != null)
    backChangesNothing = false
    // Then the menu closes another way (Escape, a pick): the focus goes back to the bubble and stays there.
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
    SystemClock.sleep(300)
    instrumentation.waitForIdleSync()
    assertSame("the focus stays on the bubble: the stopped Tab does not move it on", bubble, focused())
  }

  @Test
  fun closingTheMenuGivesTheFocusStraightToTheControlNeverFirstToAnotherView() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    // Every view the focus visits once the menu goes: the window's own pick, then the hand-off's.
    val visited = ArrayList<View>()
    val listener = android.view.ViewTreeObserver.OnGlobalFocusChangeListener { _, newFocus -> if (newFocus != null) visited.add(newFocus) }
    instrumentation.runOnMainSync { activity.window.decorView.viewTreeObserver.addOnGlobalFocusChangeListener(listener) }
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
    instrumentation.runOnMainSync { activity.window.decorView.viewTreeObserver.removeOnGlobalFocusChangeListener(listener) }
    assertFalse("the focus never visits the window's first control on the way back: $visited", visited.any { it === before })
    assertWindowTakesFocus()
  }

  @Test
  fun aWindowThatGoesAwayWithTheMenuOpenIsNotLeftBlockingFocus() {
    // A dialog window (as a React Native Modal is) with a control whose key opens a menu in the dialog's layer host.
    lateinit var dialog: android.app.Dialog
    lateinit var control: View
    lateinit var host: FrameLayout
    var opened = false
    instrumentation.runOnMainSync {
      dialog = android.app.Dialog(activity)
      val content = FrameLayout(activity)
      control = View(activity).apply { isFocusable = true }
      control.setTag(R.id.accessibility_actions, JavaOnlyArray.of(JavaOnlyMap.of("name", "showMenu", "label", LABEL)))
      control.accessibilityDelegate =
          object : View.AccessibilityDelegate() {
            override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
              super.onInitializeAccessibilityNodeInfo(host, info)
              info.addAction(AccessibilityNodeInfo.AccessibilityAction(CUSTOM_ID, LABEL))
            }

            override fun performAccessibilityAction(view: View, action: Int, args: Bundle?): Boolean {
              if (action != CUSTOM_ID) return super.performAccessibilityAction(view, action, args)
              view.postDelayed({
                val layer = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
                repeat(2) { layer.addView(View(activity).apply { isFocusable = true }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX)) }
                host.addView(layer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 2 * ROW_PX).apply { topMargin = 2 * ROW_PX })
                opened = true
              }, 50)
              return true
            }
          }
      content.addView(control, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      host = FrameLayout(activity)
      content.addView(host, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 5 * ROW_PX))
      dialog.setContentView(content)
      dialog.show()
      dialog.window!!.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }
    instrumentation.waitForIdleSync()
    // A navigation key to the dialog's window takes it out of touch mode (a modifier key does not).
    val focusDeadline = SystemClock.uptimeMillis() + 3_000
    var focused = false
    var state = ""
    while (!focused && SystemClock.uptimeMillis() < focusDeadline) {
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync {
        focused = control.hasWindowFocus() && !control.isInTouchMode && control.requestFocus()
        state = "windowFocus=${control.hasWindowFocus()} touchMode=${control.isInTouchMode} size=${control.width}x${control.height}"
      }
      if (!focused) {
        instrumentation.setInTouchMode(false)
        instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_DOWN)
        SystemClock.sleep(50)
      }
    }
    assertTrue("the dialog's control has the focus ($state)", focused)
    // The Menu key in the dialog's window, as the window's key handling passes it on.
    val keys = ContextMenuKey.WindowKeys()
    instrumentation.runOnMainSync {
      val now = SystemClock.uptimeMillis()
      val root = dialog.window!!.decorView
      keys.handle(root, KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MENU, 0))
      keys.handle(root, KeyEvent(now, now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MENU, 0))
    }
    val deadline = SystemClock.uptimeMillis() + 3_000
    var rowFocused = false
    while (!rowFocused && SystemClock.uptimeMillis() < deadline) {
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync { rowFocused = opened && dialog.window!!.decorView.findFocus()?.let { it !== control } == true }
      if (!rowFocused) SystemClock.sleep(20)
    }
    assertTrue("the dialog's menu has the focus", rowFocused)
    // The dialog goes away with the menu's focused row in it: its views leave with no focus change, so no focus-cleared
    // event reaches the hand-off.
    lateinit var root: ViewGroup
    instrumentation.runOnMainSync {
      root = dialog.window!!.decorView as ViewGroup
      dialog.dismiss()
    }
    instrumentation.waitForIdleSync()
    var focusability = 0
    instrumentation.runOnMainSync { focusability = root.descendantFocusability }
    assertEquals("the dialog's root takes focus in its descendants again", ViewGroup.FOCUS_AFTER_DESCENDANTS, focusability)
  }

  /** No menu close leaves the window's root blocking its descendants' focus. */
  private fun assertWindowTakesFocus() {
    instrumentation.waitForIdleSync()
    var focusability = 0
    instrumentation.runOnMainSync { focusability = (activity.window.decorView as ViewGroup).descendantFocusability }
    assertEquals("the window root takes focus in its descendants again", ViewGroup.FOCUS_AFTER_DESCENDANTS, focusability)
  }

  @Test
  fun tabCloseMovesOnPastWhatAPassingFocusWouldHaveShown() {
    // A control that shows after the bubble only once the first control had the focus, as a chat list's scroll-to-latest
    // button shows once a focused older row stopped its following.
    lateinit var shownByPassingFocus: View
    instrumentation.runOnMainSync {
      shownByPassingFocus = View(activity).apply { isFocusable = true; visibility = View.GONE }
      screen.addView(shownByPassingFocus, 2, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
    }
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    // Armed once the menu has the focus: leaving touch mode gave the window's first control the focus before that.
    instrumentation.runOnMainSync {
      before.onFocusChangeListener = View.OnFocusChangeListener { _, has -> if (has) shownByPassingFocus.visibility = View.VISIBLE }
    }
    press(KeyEvent.KEYCODE_TAB)
    waitForClosed("Tab on a row closes the menu")
    waitForFocus(plain, "after Tab closed the menu, the focus moved on from the bubble to the control after it")
    assertEquals("nothing the passing focus would show appeared", View.GONE, shownByPassingFocus.visibility)
    assertWindowTakesFocus()
  }

  @Test
  fun tabInADrilledInSubMenuClosesTheWholeMenuAndMovesOn() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    waitForFocus(firstMenuRow(), "the menu's first row has the focus")
    lateinit var subRow: View
    instrumentation.runOnMainSync {
      subRow = View(activity).apply { isFocusable = true }
      menu!!.addView(subRow, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      subRows = listOf(subRow)
      for (row in menuRows) row.visibility = View.GONE
    }
    waitForFocus(subRow, "the sub-menu's row has the focus")
    press(KeyEvent.KEYCODE_TAB)
    waitForClosed("Tab in the drilled-in sub-menu closes the whole menu")
    assertEquals("one Back press per level: the sub-menu, then the menu", 2, backPresses)
    waitForFocus(plain, "after Tab closed the menu from its sub-menu, the focus moved on to the control after the bubble")
  }

  @Test
  fun rightIntoAnOpenFlyoutBesideTheMenuIsTheWindowsMove() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    // A flyout sub-menu opens beside the first row (a new layer in the host); the keyboard focus stays on the row.
    val flyoutRow = layerBesideFirstRow(first, MENU_LAYER_ID)
    assertSame("the row keeps the focus while the flyout opens", first, focused())
    press(KeyEvent.KEYCODE_DPAD_RIGHT)
    assertSame("Right from the row moves into the open flyout", flyoutRow, focused())
    instrumentation.runOnMainSync {
      flyout?.let { layerHost.removeView(it) }
      flyout = null
    }
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun rightStaysOnTheRowWithAToastBesideIt() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    // A toast raised beside the first row, where a flyout would be: a new layer in the host that this menu did not open.
    val toastRow = layerBesideFirstRow(first, null)
    press(KeyEvent.KEYCODE_DPAD_RIGHT)
    assertSame("Right on the row stays on it, not in the toast", first, focused())
    assertFalse("the toast's row did not take the focus", toastRow.isFocused)
    instrumentation.runOnMainSync {
      flyout?.let { layerHost.removeView(it) }
      flyout = null
    }
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  /** A new layer in the host beside [first] (the menu's rows narrowed to the left half), with [nativeId]; its row. */
  private fun layerBesideFirstRow(first: View, nativeId: String?): View {
    lateinit var flyoutRow: View
    instrumentation.runOnMainSync {
      val layer = FrameLayout(activity)
      if (nativeId != null) layer.setTag(R.id.view_tag_native_id, nativeId)
      flyoutRow = View(activity).apply { isFocusable = true }
      layer.addView(flyoutRow, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      val at = IntArray(2)
      first.getLocationInWindow(at)
      val host = IntArray(2)
      layerHost.getLocationInWindow(host)
      layerHost.addView(
          layer,
          FrameLayout.LayoutParams(layerHost.width / 2, ROW_PX).apply {
            leftMargin = layerHost.width / 2
            topMargin = at[1] - host[1]
          })
      flyout = layer
      // The menu's rows take the left half, so the new layer lies to their right.
      for (row in menuRows) row.layoutParams = (row.layoutParams as LinearLayout.LayoutParams).apply { width = layerHost.width / 2 - 10 }
      menu!!.requestLayout()
    }
    instrumentation.waitForIdleSync()
    return flyoutRow
  }

  @Test
  fun downOnTheLastRowWrapsEvenWithAnOpenFlyoutBelowIt() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    // A flyout layer below the menu (openFlyout's place), not focused.
    instrumentation.runOnMainSync {
      val layer = FrameLayout(activity)
      layer.addView(View(activity).apply { isFocusable = true }, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      layerHost.addView(layer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX).apply { topMargin = 6 * ROW_PX })
      flyout = layer
      assertTrue(menuRows.last().requestFocus())
    }
    instrumentation.waitForIdleSync()
    press(KeyEvent.KEYCODE_DPAD_DOWN)
    assertSame("Down on the last row wraps to the first row, not into the layer below", first, focused())
    instrumentation.runOnMainSync {
      flyout?.let { layerHost.removeView(it) }
      flyout = null
    }
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun upOnTheFirstRowWrapsWithAnUnrelatedLayerAboveIt() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    // A layer that is not the menu's (a toast) raised in the same host above the menu while it is open.
    lateinit var toastRow: View
    instrumentation.runOnMainSync {
      val toast = FrameLayout(activity)
      toastRow = View(activity).apply { isFocusable = true }
      toast.addView(toastRow, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX))
      layerHost.addView(toast, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ROW_PX).apply { topMargin = ROW_PX })
      flyout = toast
    }
    instrumentation.waitForIdleSync()
    press(KeyEvent.KEYCODE_DPAD_UP)
    assertSame("Up on the first row wraps to the last row, not into the toast", menuRows.last(), focused())
    instrumentation.runOnMainSync {
      flyout?.let { layerHost.removeView(it) }
      flyout = null
    }
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun leftAndRightStayInTheOpenMenu() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    press(KeyEvent.KEYCODE_DPAD_LEFT)
    assertSame("Left on a row with nothing of the menu beside it stays", first, focused())
    press(KeyEvent.KEYCODE_DPAD_RIGHT)
    assertSame("Right on a row with nothing of the menu beside it stays", first, focused())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun aHeldArrowKeepsWrappingInsideTheOpenMenu() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    val last = menuRows.last()
    instrumentation.runOnMainSync { assertTrue(last.requestFocus()) }
    // Down held on the last row: the press wraps to the first row, its repeats go on (to the last, then the first).
    val now = SystemClock.uptimeMillis()
    instrumentation.sendKeySync(KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_DPAD_DOWN, 0))
    instrumentation.waitForIdleSync()
    assertSame("Down on the last row goes to the first row", first, focused())
    instrumentation.sendKeySync(KeyEvent(now, SystemClock.uptimeMillis(), KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_DPAD_DOWN, 1))
    instrumentation.waitForIdleSync()
    assertSame("the first repeat moves on to the last row", last, focused())
    instrumentation.sendKeySync(KeyEvent(now, SystemClock.uptimeMillis(), KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_DPAD_DOWN, 2))
    instrumentation.waitForIdleSync()
    assertSame("the second repeat wraps to the first row again", first, focused())
    instrumentation.sendKeySync(KeyEvent(now, SystemClock.uptimeMillis(), KeyEvent.ACTION_UP, KeyEvent.KEYCODE_DPAD_DOWN, 0))
    instrumentation.waitForIdleSync()
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun theEndsStillWrapAfterTheFocusLeftTheOpenMenuAndCameBack() {
    focusBubble()
    press(KeyEvent.KEYCODE_MENU)
    val first = firstMenuRow()
    waitForFocus(first, "the menu's first row has the focus")
    instrumentation.runOnMainSync { assertTrue(before.requestFocus()) }
    instrumentation.runOnMainSync { assertTrue(first.requestFocus()) }
    press(KeyEvent.KEYCODE_DPAD_UP)
    assertSame("Up on the first row still goes to the last row", menuRows.last(), focused())
    closeMenu()
    waitForFocus(bubble, "the bubble has the focus back after the menu closed")
  }

  @Test
  fun otherKeysAndControlsWithoutTheActionAreLeftAlone() {
    focusBubble()
    // F10 alone and the Menu key with Ctrl are not context-menu keys.
    press(KeyEvent.KEYCODE_F10)
    press(KeyEvent.KEYCODE_MENU, KeyEvent.META_CTRL_ON or KeyEvent.META_CTRL_LEFT_ON)
    assertEquals("no action ran", 0, actionsRun)
    // A focused control with no showMenu action: the key is not consumed and nothing opens.
    instrumentation.runOnMainSync { assertTrue(plain.requestFocus()) }
    val keys = ContextMenuKey.WindowKeys()
    val root = activity.window.decorView
    var consumed = true
    instrumentation.runOnMainSync {
      val now = SystemClock.uptimeMillis()
      consumed = keys.handle(root, KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MENU, 0)) ||
          keys.handle(root, KeyEvent(now, now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MENU, 0))
    }
    assertFalse("the key is left to the window", consumed)
    assertEquals(0, actionsRun)
  }

  private companion object {
    const val LABEL = "Show menu"
    /** React Native numbers custom actions from 0x3f000000. */
    const val CUSTOM_ID = 0x3f000001
    const val ROW_PX = 120
    /** The menu's id as React Native sets it (ContextMenuKey.MENU_LAYER_ID_PREFIX plus React's useId). */
    const val MENU_LAYER_ID = "astryx-menu-layer::r1:"
  }
}
