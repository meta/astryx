// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a drawn bottom sheet at a partial stop in a React Native Modal's window, the way the library lays it
// out: the Modal is its own dialog window (React Native reports it: ReactContext.onExtraWindowCreate), the sheet is a
// panel as tall as the window moved down by half of it, and its body is a React Native scroll view that fills the panel,
// so the lower half of the body's frame is below the window's edge. React Native's scroll view scrolls a focused child
// into its own frame only, so Tab moved onto rows below the screen's edge with nothing shown when no reveal watched that
// window (a Modal with no stack or tabs host inside it). AstryxBack now has the reveal watch every Modal window React
// Native reports, so each Tab stop ends fully inside the window's uncovered area. Runs on an emulator:
// `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform.focus

import android.content.Intent
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.ColorDrawable
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.activity.ComponentDialog
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.scroll.ReactScrollView
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.soloader.SoLoader
import org.astryx.platform.AstryxBackModule
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class ModalSheetFocusRevealTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var themed: ThemedReactContext
  private var dialog: ComponentDialog? = null
  private var module: AstryxBackModule? = null

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1) }
  }

  @After
  fun tearDown() {
    instrumentation.setInTouchMode(true)
    instrumentation.runOnMainSync {
      module?.invalidate()
      dialog?.dismiss()
      activity.finish()
    }
    instrumentation.waitForIdleSync()
  }

  private fun windowRect(view: View): Rect {
    val at = IntArray(2)
    view.getLocationInWindow(at)
    return Rect(at[0], at[1], at[0] + view.width, at[1] + view.height)
  }

  /** The dialog window's area no system bar, display cutout or soft keyboard covers, in its window coordinates. */
  private fun uncovered(root: View): Rect {
    val insets = ViewCompat.getRootWindowInsets(root)!!.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
    return Rect(insets.left, insets.top, root.width - insets.right, root.height - insets.bottom)
  }

  private class Sheet(val root: View, val body: ReactScrollView, val rows: List<View>)

  /**
   * Shows a full-window dialog as React Native's Modal does, with a sheet at its half stop: a panel as tall as the window,
   * moved down by half of it, whose body scroll view fills it and holds [count] focusable rows of an eighth of the
   * window each. With [reported], React Native reports the window (onExtraWindowCreate) to AstryxBack.
   */
  private fun showSheet(reported: Boolean, count: Int = 16): Sheet {
    lateinit var sheet: Sheet
    instrumentation.runOnMainSync {
      val content = FrameLayout(activity)
      val modal = ComponentDialog(activity, android.R.style.Theme_Translucent_NoTitleBar)
      modal.setContentView(content)
      modal.window?.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
      modal.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
      modal.show()
      dialog = modal
      if (reported) {
        val reactContext = BridgeReactContext(activity)
        module = AstryxBackModule(reactContext)
        reactContext.onExtraWindowCreate(requireNotNull(modal.window))
      }
    }
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      val root = requireNotNull(dialog?.window).decorView
      val content = root.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as FrameLayout
      val width = content.width
      val height = content.height
      val rowHeight = height / 8
      val panel = ReactViewGroup(themed)
      val body = ReactScrollView(themed)
      // No scroll events: this test has no React instance to send them to.
      body.scrollEventThrottle = 1000
      body.lastScrollDispatchTime = Long.MAX_VALUE
      val inner = ReactViewGroup(themed)
      val rows = (0 until count).map { index ->
        ReactViewGroup(themed).apply {
          isFocusable = true
          tag = "row $index"
          inner.addView(this)
          layout(0, index * rowHeight, width, (index + 1) * rowHeight)
        }
      }
      body.addView(inner)
      panel.addView(body)
      content.addView(panel)
      panel.layout(0, 0, width, height)
      panel.translationY = height / 2f
      body.layout(0, 0, width, height)
      inner.layout(0, 0, width, count * rowHeight)
      sheet = Sheet(root, body, rows)
    }
    instrumentation.waitForIdleSync()
    return sheet
  }

  /** Focuses [sheet]'s first row out of touch mode, then presses Tab [presses] times; returns the focused row's tag. */
  private fun tabFromTheFirstRow(sheet: Sheet, presses: Int): String? {
    instrumentation.setInTouchMode(false)
    // The dialog's window takes input focus a moment after it shows (the previous test's window may still be closing);
    // leaving touch mode reaches it a moment later too, and until then a request to focus a plain view is refused.
    val deadline = System.currentTimeMillis() + 10_000
    var windowFocused = false
    while (!windowFocused && System.currentTimeMillis() < deadline) {
      instrumentation.runOnMainSync { windowFocused = sheet.root.hasWindowFocus() }
      if (!windowFocused) Thread.sleep(50)
    }
    var ready = false
    while (!ready && System.currentTimeMillis() < deadline + 5_000) {
      instrumentation.runOnMainSync { ready = sheet.rows.first().requestFocus() }
      if (!ready) Thread.sleep(50)
    }
    instrumentation.waitForIdleSync()
    repeat(presses) {
      instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
      instrumentation.waitForIdleSync()
    }
    var tag: String? = null
    instrumentation.runOnMainSync { tag = sheet.root.findFocus()?.tag as? String }
    return tag
  }

  @Test
  fun tabInAModalSheetAtItsHalfStopKeepsEveryRowInSight() {
    val sheet = showSheet(reported = true)
    assertEquals("row 0", tabFromTheFirstRow(sheet, 0))
    val hidden = ArrayList<String>()
    for (step in 1..10) {
      instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
      instrumentation.waitForIdleSync()
      instrumentation.runOnMainSync {
        val focused = sheet.root.findFocus()
        assertEquals("stop $step is the next row", "row $step", focused?.tag)
        val rect = windowRect(focused!!)
        val band = uncovered(sheet.root)
        if (!band.contains(rect)) hidden += "${focused.tag} at $rect (uncovered $band)"
      }
    }
    assertTrue("every Tab stop is fully in sight in the Modal's window: $hidden", hidden.isEmpty())
    var scrolled = 0
    instrumentation.runOnMainSync { scrolled = sheet.body.scrollY }
    assertTrue("the body scrolled to follow the focus", scrolled > 0)
  }

  @Test
  fun withoutTheRevealARowBelowTheWindowsEdgeStaysUnseen() {
    // The defect this covers, with no reveal on the Modal's window: what a focus change asks of the body (its
    // requestChildFocus) scrolls a row into the body's own frame only, so a row inside the frame but below the window's
    // edge stays there. Asked directly, so no window focus or touch mode is involved.
    val sheet = showSheet(reported = false)
    instrumentation.runOnMainSync {
      val row = sheet.rows[5]
      sheet.body.requestChildFocus(sheet.body.getChildAt(0), row)
      assertEquals("the body did not scroll", 0, sheet.body.scrollY)
      assertFalse("row 5 is below the window's edge", uncovered(sheet.root).contains(windowRect(row)))
    }
  }
}
