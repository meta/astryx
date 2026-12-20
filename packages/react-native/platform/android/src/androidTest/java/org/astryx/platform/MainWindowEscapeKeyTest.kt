// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: Escape in an activity's main window, adopted as the AstryxBack module adopts the shell's activity when its
// host resumes (here a test activity, adopted directly).
// Real key events go through the window (the input dispatcher, its view tree, the activity's own key handling and then
// the window's unhandled-key listeners) with the window out of touch mode, as a hardware keyboard leaves it. JavaScript's
// word on the root back gate (AstryxRootBack) says whether a stack screen can go back or a back consumer is open, and an
// enabled callback on the activity's dispatcher stands for the root gate's (it stays on below Android 12): one Escape
// reaches it once. With a React Native Modal's dialog open, Escape closes only the dialog. At the root (JavaScript said
// nothing takes back) Escape is left alone even with the callback on, and the activity stays. A focused view, or the
// activity's own onKeyDown, that takes Escape keeps it. Runs on an
// emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through `am instrument`.
package org.astryx.platform

import android.content.Intent
import android.os.SystemClock
import android.view.KeyEvent
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import androidx.activity.ComponentDialog
import androidx.activity.OnBackPressedCallback
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.bridge.BridgeReactContext
import org.astryx.platform.app.AstryxRootBack
import org.astryx.platform.web.AstryxWebTestActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class MainWindowEscapeKeyTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var callback: OnBackPressedCallback
  private var reactContext: BridgeReactContext? = null
  private var module: AstryxBackModule? = null
  private var dialog: ComponentDialog? = null
  private var field: EditText? = null

  /** What reached the activity's dispatcher (a stack's pop), the dialog's owner, and a field's own Escape handler. */
  private var pops = 0
  private var closes = 0
  private var fieldEscapes = 0

  @Before
  fun setUp() {
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      val content = FrameLayout(activity)
      val edit = EditText(activity)
      edit.setOnKeyListener { _, keyCode, event ->
        if (keyCode == KeyEvent.KEYCODE_ESCAPE && edit.tag == HANDLES_ESCAPE) {
          if (event.action == KeyEvent.ACTION_UP) fieldEscapes++
          true
        } else {
          false
        }
      }
      content.addView(edit, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
      activity.setContentView(content)
      field = edit
      callback =
          object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
              pops++
            }
          }
      activity.onBackPressedDispatcher.addCallback(activity, callback)
      // A React Native context reports the Modal windows (AstryxBack adopts each); the main window is adopted directly.
      val context = BridgeReactContext(activity)
      module = AstryxBackModule(context)
      reactContext = context
      AstryxDialogBack.adoptMainWindow(activity)
    }
    instrumentation.waitForIdleSync()
    setJsCanConsumeBack(true)
    // A hardware keyboard's session: the window out of touch mode.
    instrumentation.setInTouchMode(false)
    instrumentation.waitForIdleSync()
    awaitFocus { activity.window.decorView.hasWindowFocus() }
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync {
      dialog?.dismiss()
      AstryxRootBack.apply(activity, null)
      module?.invalidate()
      activity.finish()
    }
    instrumentation.waitForIdleSync()
    AstryxBackOrder.clearForTesting()
    AstryxDialogBack.clearForTesting()
    instrumentation.setInTouchMode(true)
  }

  /** JavaScript's word on the root back gate, as AstryxBack applies it to the current activity. */
  private fun setJsCanConsumeBack(value: Boolean) {
    instrumentation.runOnMainSync { AstryxRootBack.apply(activity, value) }
    instrumentation.waitForIdleSync()
  }

  private fun awaitFocus(check: () -> Boolean) {
    val deadline = SystemClock.uptimeMillis() + 5000
    var focused = false
    while (!focused && SystemClock.uptimeMillis() < deadline) {
      instrumentation.runOnMainSync { focused = check() }
      if (!focused) SystemClock.sleep(50)
    }
    assertTrue("the window has the input focus", focused)
  }

  /** One press of [keyCode] (down then up) through the input dispatcher, then time for every path it starts to finish. */
  private fun press(keyCode: Int) {
    instrumentation.sendKeyDownUpSync(keyCode)
    instrumentation.waitForIdleSync()
    SystemClock.sleep(500)
    instrumentation.waitForIdleSync()
  }

  @Test
  fun escapeOnAStackScreenThatCanGoBackIsOnePressToTheActivitysDispatcher() {
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("pops for one Escape", 1, pops)
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("pops for two Escapes", 2, pops)
  }

  @Test
  fun escapeWithAModalOpenClosesOnlyTheModal() {
    instrumentation.runOnMainSync {
      val modal = ComponentDialog(activity, android.R.style.Theme_Material_NoActionBar_Fullscreen)
      modal.setContentView(FrameLayout(activity))
      modal.onBackPressedDispatcher.addCallback(
          modal,
          object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
              closes++
            }
          },
      )
      modal.show()
      dialog = modal
      // As React Native reports a Modal's window after its show.
      reactContext?.onExtraWindowCreate(requireNotNull(modal.window))
    }
    instrumentation.waitForIdleSync()
    awaitFocus { dialog?.window?.decorView?.hasWindowFocus() == true }
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("the Modal's closes for one Escape", 1, closes)
    assertEquals("pops for one Escape with the Modal open", 0, pops)
  }

  @Test
  fun escapeAtTheRootIsLeftAloneAndTheActivityStays() {
    // JavaScript says nothing takes back; the callback stays on, as the root gate's does below Android 12.
    setJsCanConsumeBack(false)
    press(KeyEvent.KEYCODE_ESCAPE)
    var finishing = true
    instrumentation.runOnMainSync { finishing = activity.isFinishing }
    assertFalse("the activity stays", finishing)
    assertEquals("pops at the root", 0, pops)
  }

  @Test
  fun aFocusedFieldThatHandlesEscapeKeepsIt() {
    instrumentation.runOnMainSync {
      field?.tag = HANDLES_ESCAPE
      field?.requestFocus()
    }
    instrumentation.waitForIdleSync()
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("the field's Escape presses", 1, fieldEscapes)
    assertEquals("pops while the field handles Escape", 0, pops)
  }

  @Test
  fun anActivityWhoseOnKeyDownTakesEscapeKeepsIt() {
    var activityEscapes = 0
    activity.onKeyDownHook = { keyCode, _ -> keyCode == KeyEvent.KEYCODE_ESCAPE }
    activity.onKeyUpHook = { keyCode, _ ->
      if (keyCode == KeyEvent.KEYCODE_ESCAPE) activityEscapes++
      keyCode == KeyEvent.KEYCODE_ESCAPE
    }
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("the activity's onKeyUp Escapes", 1, activityEscapes)
    assertEquals("pops while the activity handles Escape", 0, pops)
  }

  private companion object {
    const val HANDLES_ESCAPE = "handles-escape"
  }
}
