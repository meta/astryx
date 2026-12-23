// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the drawn tabs view's layers on the main looper, the window out of touch mode (a hardware keyboard, Tab,
// a D-pad or switch access). Tab A is shown; tab B is the unselected tab, laid out on top of it at opacity 0 and hidden
// from assistive technology, as the drawn tabs view keeps it. Android moves keyboard focus by geometry over every
// focusable view in the window, so Tab from tab A's top control reached tab B's tiles (a grid right under it). In
// AstryxInertView with `inert`, tab B's tiles never take the focus, a focus held inside leaves when it turns inert (in
// touch mode a focused text field blurs, its soft keyboard closes and no other field takes the focus; left by keyboard
// from the tab bar or a control in the tab, the soft keyboard a field inside left up closes, and a field outside keeps
// its own), TalkBack's tree skips it, and turning it active restores everything. Runs on an emulator:
// `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Context
import android.content.Intent
import android.os.ParcelFileDescriptor
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.soloader.SoLoader
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

internal class InertViewFocusTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private lateinit var container: ReactViewGroup
  private var width = 0
  private var height = 0

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      width = activity.resources.displayMetrics.widthPixels
      height = activity.resources.displayMetrics.heightPixels
      themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      container = ReactViewGroup(themed)
      activity.root.addView(container, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      container.layout(0, 0, width, height)
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync { activity.finish() }
    instrumentation.waitForIdleSync()
  }

  /** A focusable control as React Native mounts it (a ReactViewGroup), laid out as Fabric would. */
  private fun control(id: Int, left: Int, top: Int, right: Int, bottom: Int): ReactViewGroup =
      ReactViewGroup(themed).apply {
        isFocusable = true
        this.id = id
        layout(left, top, right, bottom)
      }

  /** Tab A (shown): its top control at the top, its rows far below it. */
  private class TabA(val layer: ViewGroup, val top: View, val rows: List<View>)

  /** Tab B (unselected): a grid of tiles right under tab A's top control. */
  private class TabB(val layer: ViewGroup, val tiles: List<View>)

  private fun tabA(): TabA {
    val layer = ReactViewGroup(themed)
    layer.layout(0, 0, width, height)
    val top = control(A_TOP, width - 2 * ROW, 0, width - ROW, ROW / 2)
    layer.addView(top)
    val rows = (0 until 3).map { control(A_ROW + it, 0, (5 + it) * ROW, width, (6 + it) * ROW) }
    rows.forEach { layer.addView(it) }
    return TabA(layer, top, rows)
  }

  /** Tab B in [layer]: drawn transparent and hidden from assistive technology, as the drawn tabs view keeps it. */
  private fun tabB(layer: ReactViewGroup): TabB {
    layer.layout(0, 0, width, height)
    layer.alpha = 0f
    layer.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    val tiles =
        (0 until 6).map {
          val column = it % 3
          val row = it / 3
          control(B_TILE + it, column * width / 3, ROW + row * ROW, (column + 1) * width / 3, 2 * ROW + row * ROW)
        }
    tiles.forEach { layer.addView(it) }
    return TabB(layer, tiles)
  }

  /** Mounts tab A and then tab B (the route order: the later tab is drawn on top). */
  private fun mount(a: TabA, b: TabB) {
    instrumentation.runOnMainSync {
      container.addView(a.layer)
      container.addView(b.layer)
    }
    instrumentation.waitForIdleSync()
  }

  private fun focused(): View? {
    var view: View? = null
    instrumentation.runOnMainSync { view = activity.window.decorView.findFocus() }
    return view
  }

  private fun focus(view: View) {
    var taken = false
    instrumentation.runOnMainSync { taken = view.requestFocus() }
    instrumentation.waitForIdleSync()
    assertTrue("${view.id} takes the focus", taken)
  }

  /** Presses Tab [count] times (a hardware keyboard's key event, through the window) and returns each focused view. */
  private fun tabWalk(count: Int): List<View?> =
      (0 until count).map {
        instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
        instrumentation.waitForIdleSync()
        focused()
      }

  /** What TalkBack can reach under the container: the views its accessibility tree gives (React Native's own walk). */
  private fun accessibilityReach(): Set<View> {
    val reached = mutableSetOf<View>()
    fun walk(group: ViewGroup) {
      val children = ArrayList<View>()
      group.addChildrenForAccessibility(children)
      for (child in children) {
        reached.add(child)
        if (child is ViewGroup) walk(child)
      }
    }
    instrumentation.runOnMainSync { walk(container) }
    return reached
  }

  @Test
  fun controlAHiddenTabThatIsOnlyTransparentStillTakesTheTabFocus() {
    // Today's unselected drawn tab before AstryxInertView: opacity 0, no touch, out of the accessibility tree. The
    // harness reproduces the bug: Tab from tab A's top control lands on a hidden tile.
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val b = tabB(ReactViewGroup(themed))
    mount(a, b)
    focus(a.top)
    val walk = tabWalk(4)
    assertTrue("Tab reaches a hidden tile without the inert view (walk ${walk.map { it?.id }})", walk.any { it in b.tiles })
  }

  @Test
  fun tabFromTabATopControlNeverReachesAnInertTab() {
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val inert = AstryxInertView(themed).apply { inert = true }
    val b = tabB(inert)
    mount(a, b)
    focus(a.top)
    val walk = tabWalk(8)
    assertFalse("no Tab lands on the inert tab (walk ${walk.map { it?.id }})", walk.any { it in b.tiles })
    assertTrue("Tab walks tab A's own controls (walk ${walk.map { it?.id }})", walk.any { it in a.rows })
    // A request to focus a tile directly is refused too, and every tile keeps its own focusable state.
    var taken = true
    instrumentation.runOnMainSync { taken = b.tiles.first().requestFocus() }
    assertFalse("an inert tab's tile refuses a focus request", taken)
    b.tiles.forEach { assertTrue("${it.id} stays focusable", it.isFocusable) }
  }

  @Test
  fun aFocusInsideLeavesWhenTheTabTurnsInert() {
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val inert = AstryxInertView(themed)
    val b = tabB(inert)
    mount(a, b)
    focus(b.tiles[4])
    instrumentation.runOnMainSync { inert.inert = true }
    instrumentation.waitForIdleSync()
    val now = focused()
    assertFalse("the focus left the inert tab (now ${now?.id})", now in b.tiles)
    assertNotNull("out of touch mode the window gives the focus to a view outside it", now)
  }

  @Test
  fun inTouchModeAFieldInsideBlursAndNoOtherFieldTakesTheFocus() {
    // A tap or TalkBack selects another tab while a text field in the tab being left has the focus.
    instrumentation.setInTouchMode(true)
    val a = tabA()
    val inert = AstryxInertView(themed)
    val b = tabB(inert)
    lateinit var fieldA: EditText
    lateinit var fieldB: EditText
    instrumentation.runOnMainSync {
      fieldA = EditText(activity)
      fieldA.id = A_FIELD
      fieldA.layout(0, 4 * ROW, width, 5 * ROW)
      a.layer.addView(fieldA)
      fieldB = EditText(activity)
      fieldB.id = B_FIELD
      fieldB.layout(0, 3 * ROW, width, 4 * ROW)
      b.layer.addView(fieldB)
    }
    mount(a, b)
    focus(fieldB)
    instrumentation.runOnMainSync { inert.inert = true }
    instrumentation.waitForIdleSync()
    var focusedB = true
    var focusedA = true
    instrumentation.runOnMainSync {
      focusedB = fieldB.isFocused
      focusedA = fieldA.isFocused
    }
    assertFalse("the field in the inert tab blurs", focusedB)
    assertFalse("no other field takes the focus in touch mode", focusedA)
    val now = focused()
    assertFalse("nothing in the inert tab holds the focus (now ${now?.id})", now === fieldB || now in b.tiles)
  }

  /** Whether the input method window is shown, as the system's input method service reports it (`mInputShown`). */
  private fun imeShown(): Boolean {
    val pfd = instrumentation.uiAutomation.executeShellCommand("dumpsys input_method")
    val text = ParcelFileDescriptor.AutoCloseInputStream(pfd).bufferedReader().use { it.readText() }
    return Regex("mInputShown=(true|false)").find(text)?.groupValues?.get(1) == "true"
  }

  /** Polls [imeShown] until it equals [shown] or [timeoutMs] passes; returns the last reading. */
  private fun awaitIme(shown: Boolean, timeoutMs: Long = 5000): Boolean {
    val deadline = System.currentTimeMillis() + timeoutMs
    var now = imeShown()
    while (now != shown && System.currentTimeMillis() < deadline) {
      Thread.sleep(200)
      instrumentation.waitForIdleSync()
      now = imeShown()
    }
    return now
  }

  @Test
  fun inTouchModeTheSoftKeyboardOfAFieldInsideCloses() {
    // The keyboard a text field in the tab being left opened closes when the tab turns inert.
    instrumentation.setInTouchMode(true)
    val a = tabA()
    val inert = AstryxInertView(themed)
    val b = tabB(inert)
    lateinit var field: EditText
    instrumentation.runOnMainSync {
      field = EditText(activity)
      field.id = B_FIELD
      field.layout(0, 3 * ROW, width, 4 * ROW)
      b.layer.addView(field)
    }
    mount(a, b)
    focus(field)
    instrumentation.runOnMainSync {
      val imm = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
      imm.showSoftInput(field, 0)
    }
    // A device or image with no soft keyboard (a hardware keyboard configured) cannot show one: skip, not fail.
    assumeTrue("the soft keyboard showed for the focused field", awaitIme(shown = true))
    instrumentation.runOnMainSync { inert.inert = true }
    instrumentation.waitForIdleSync()
    assertFalse("the soft keyboard closed when the tab turned inert", awaitIme(shown = false))
  }

  /** Shows the soft keyboard for [field] (focused already); skips the test when this device shows none. */
  private fun showKeyboard(field: EditText) {
    instrumentation.runOnMainSync {
      val imm = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
      imm.showSoftInput(field, 0)
    }
    assumeTrue("the soft keyboard showed for the focused field", awaitIme(shown = true))
  }

  @Test
  fun byKeyboardTheSoftKeyboardOfAFieldInsideClosesWhenTheTabTurnsInert() {
    // A keyboard user leaves a tab whose text field has the keyboard up: Tab to the tab bar (the focus leaves the field),
    // then Enter on another tab.
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val inert = AstryxInertView(themed)
    val b = tabB(inert)
    lateinit var field: EditText
    instrumentation.runOnMainSync {
      field = EditText(activity)
      field.id = B_FIELD
      field.layout(0, 3 * ROW, width, 4 * ROW)
      b.layer.addView(field)
    }
    mount(a, b)
    focus(field)
    showKeyboard(field)
    focus(a.top)
    assertTrue("the keyboard stays up after the focus leaves the field for a control outside", awaitIme(shown = true))
    instrumentation.runOnMainSync { inert.inert = true }
    instrumentation.waitForIdleSync()
    assertFalse("the soft keyboard closed when the tab turned inert", awaitIme(shown = false))
  }

  @Test
  fun byKeyboardFromAControlInsideTheSoftKeyboardOfAFieldInsideCloses() {
    // The keyboard user moved from the field to a button in the same tab that switches tabs, then pressed Enter.
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val inert = AstryxInertView(themed)
    val b = tabB(inert)
    lateinit var field: EditText
    instrumentation.runOnMainSync {
      field = EditText(activity)
      field.id = B_FIELD
      field.layout(0, 3 * ROW, width, 4 * ROW)
      b.layer.addView(field)
    }
    mount(a, b)
    focus(field)
    showKeyboard(field)
    focus(b.tiles.first())
    assertTrue("the keyboard stays up after the focus moves to a control in the tab", awaitIme(shown = true))
    instrumentation.runOnMainSync { inert.inert = true }
    instrumentation.waitForIdleSync()
    assertFalse("the soft keyboard closed when the tab turned inert", awaitIme(shown = false))
    assertFalse("the control in the inert tab lost the focus", focused() in b.tiles)
  }

  @Test
  fun aSoftKeyboardForAFieldOutsideStaysWhenTheTabTurnsInert() {
    // The focus moved from a text field inside to one outside: that field's keyboard is not the tab's to close.
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val inert = AstryxInertView(themed)
    val b = tabB(inert)
    lateinit var fieldA: EditText
    lateinit var fieldB: EditText
    instrumentation.runOnMainSync {
      fieldA = EditText(activity)
      fieldA.id = A_FIELD
      fieldA.layout(0, 4 * ROW, width, 5 * ROW)
      a.layer.addView(fieldA)
      fieldB = EditText(activity)
      fieldB.id = B_FIELD
      fieldB.layout(0, 3 * ROW, width, 4 * ROW)
      b.layer.addView(fieldB)
    }
    mount(a, b)
    focus(fieldB)
    focus(fieldA)
    showKeyboard(fieldA)
    instrumentation.runOnMainSync { inert.inert = true }
    instrumentation.waitForIdleSync()
    assertTrue("the keyboard of the field outside stays up", awaitIme(shown = false, timeoutMs = 1500))
    var focusedA = false
    instrumentation.runOnMainSync { focusedA = fieldA.isFocused }
    assertTrue("the field outside keeps the focus", focusedA)
  }

  @Test
  fun selectingTheTabRestoresItsFocus() {
    instrumentation.setInTouchMode(false)
    val a = tabA()
    val inert = AstryxInertView(themed).apply { inert = true }
    val b = tabB(inert)
    mount(a, b)
    // Selected: the drawn tabs view shows tab B and hides tab A (the roles swap; here only B's rule changes).
    instrumentation.runOnMainSync {
      inert.inert = false
      b.layer.alpha = 1f
      b.layer.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
    }
    instrumentation.waitForIdleSync()
    focus(b.tiles.first())
    assertSame(b.tiles.first(), focused())
    assertEquals(ViewGroup.FOCUS_BEFORE_DESCENDANTS, inert.descendantFocusability)
    assertTrue("TalkBack reaches the selected tab's tiles", accessibilityReach().containsAll(b.tiles))
  }

  @Test
  fun talkBackSkipsTheInertTab() {
    val a = tabA()
    val inert = AstryxInertView(themed).apply { inert = true }
    val b = tabB(inert)
    mount(a, b)
    val reach = accessibilityReach()
    assertTrue("TalkBack reaches tab A's controls", reach.containsAll(a.rows + a.top))
    assertFalse("TalkBack's tree has none of the inert tab's tiles", b.tiles.any { it in reach })
    var important = true
    instrumentation.runOnMainSync { important = b.tiles.any { it.isImportantForAccessibility } }
    assertFalse("no tile of the inert tab is important for accessibility", important)
  }

  private companion object {
    const val ROW = 200
    const val A_TOP = 100
    const val A_ROW = 200
    const val B_TILE = 300
    const val A_FIELD = 400
    const val B_FIELD = 401
  }
}
