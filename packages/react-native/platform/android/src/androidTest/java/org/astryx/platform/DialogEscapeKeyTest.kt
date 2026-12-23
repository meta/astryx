// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a React Native Modal's dialog as React Native 0.88 builds it (a ComponentDialog with its back callback on
// the dialog's dispatcher and its key listener answering the back and escape keys' release with onRequestClose), adopted
// by AstryxDialogBack as a stack host inside it adopts it, or as AstryxBack adopts a Modal window React Native reports.
// Real key events go through the window (the input dispatcher, the dialog's key listener, its view tree and Dialog's own
// key handling) with the window out of touch mode, as a hardware keyboard leaves it. One press of Back, and one press of
// Escape, each reach onRequestClose exactly once, and the dialog stays up for its owner to close: Dialog.onKeyDown
// cancels a cancelable dialog on the escape key's DOWN (API 28 and later), which removed the Modal's whole window with no
// onRequestClose. Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`, or the test APK through
// `am instrument`.
package org.astryx.platform

import android.content.Intent
import android.os.SystemClock
import android.view.KeyEvent
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import androidx.activity.ComponentDialog
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.bridge.BridgeReactContext
import org.astryx.platform.web.AstryxWebTestActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

internal class DialogEscapeKeyTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private var dialog: ComponentDialog? = null

  /** What reached the dialog's owner: onRequestClose calls, and the activity's own back callback (it must hear none). */
  private var closes = 0
  private var activityBacks = 0

  @Before
  fun setUp() {
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      activity.onBackPressedDispatcher.addCallback(
          activity,
          object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
              activityBacks++
            }
          },
      )
    }
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync {
      dialog?.dismiss()
      activity.finish()
    }
    instrumentation.waitForIdleSync()
    AstryxBackOrder.clearForTesting()
    instrumentation.setInTouchMode(true)
  }

  private var field: EditText? = null

  /** Shows a dialog as React Native's Modal host view does, then (as a stack host inside it would) adopts it. */
  private fun showModal(adopt: Boolean, withField: Boolean = false) {
    instrumentation.runOnMainSync {
      val content = FrameLayout(activity)
      val inner = FrameLayout(activity)
      content.addView(inner, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      if (withField) {
        val edit = EditText(activity)
        inner.addView(edit, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        field = edit
      }
      val modal = ComponentDialog(activity, android.R.style.Theme_Material_NoActionBar_Fullscreen)
      modal.setContentView(content)
      modal.onBackPressedDispatcher.addCallback(
          modal,
          object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
              closes++
            }
          },
      )
      modal.setOnKeyListener { _, keyCode, event ->
        if (event.action == KeyEvent.ACTION_UP && (keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_ESCAPE)) {
          closes++
          true
        } else {
          false
        }
      }
      modal.show()
      dialog = modal
      if (adopt) AstryxDialogBack.adopt(inner)
    }
    instrumentation.waitForIdleSync()
    // A hardware keyboard's session: the window out of touch mode.
    instrumentation.setInTouchMode(false)
    instrumentation.waitForIdleSync()
    val deadline = SystemClock.uptimeMillis() + 5000
    var focused = false
    while (!focused && SystemClock.uptimeMillis() < deadline) {
      instrumentation.runOnMainSync { focused = dialog?.window?.decorView?.hasWindowFocus() == true }
      if (!focused) SystemClock.sleep(50)
    }
    assertTrue("the dialog's window has the input focus", focused)
  }

  /** One press of [keyCode] (down then up) through the input dispatcher, then time for every path it starts to finish. */
  private fun press(keyCode: Int) {
    instrumentation.sendKeyDownUpSync(keyCode)
    instrumentation.waitForIdleSync()
    SystemClock.sleep(500)
    instrumentation.waitForIdleSync()
  }

  /** Whether the modal's dialog is still up (Dialog's own Escape handling cancels it, taking its window away). */
  private fun isShowing(): Boolean {
    var showing = false
    instrumentation.runOnMainSync { showing = dialog?.isShowing == true }
    return showing
  }

  @Test
  fun escapeInAnAdoptedModalReachesOnRequestCloseOnceAndKeepsTheDialog() {
    showModal(adopt = true)
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("onRequestClose calls for one Escape", 1, closes)
    assertTrue("the dialog stays up until its owner closes it", isShowing())
    assertEquals("the activity under the modal hears nothing", 0, activityBacks)
  }

  @Test
  fun backInAnAdoptedModalReachesOnRequestCloseOnceAndKeepsTheDialog() {
    showModal(adopt = true)
    press(KeyEvent.KEYCODE_BACK)
    assertEquals("onRequestClose calls for one Back", 1, closes)
    assertTrue("the dialog stays up until its owner closes it", isShowing())
    assertEquals("the activity under the modal hears nothing", 0, activityBacks)
  }

  @Test
  fun eachEscapeIsOnePress() {
    showModal(adopt = true)
    press(KeyEvent.KEYCODE_ESCAPE)
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("onRequestClose calls for two Escapes", 2, closes)
    assertTrue("the dialog stays up until its owner closes it", isShowing())
  }

  /** Whether the software keyboard shows in the dialog's window. */
  private fun imeShown(): Boolean {
    var shown = false
    instrumentation.runOnMainSync {
      val decor = dialog?.window?.peekDecorView()
      shown = decor != null && ViewCompat.getRootWindowInsets(decor)?.isVisible(WindowInsetsCompat.Type.ime()) == true
    }
    return shown
  }

  /** Waits up to [ms] for the software keyboard to reach [shown]; returns whether it did. */
  private fun awaitIme(shown: Boolean, ms: Long = 3000): Boolean {
    val deadline = SystemClock.uptimeMillis() + ms
    while (imeShown() != shown && SystemClock.uptimeMillis() < deadline) SystemClock.sleep(50)
    return imeShown() == shown
  }

  // The IME takes Back but never Escape: while the software keyboard shows, Escape hides it (as the IME's own back does)
  // and closes nothing; the next Escape reaches onRequestClose.
  @Test
  fun escapeWhileTheSoftwareKeyboardShowsHidesItFirst() {
    showModal(adopt = true, withField = true)
    instrumentation.runOnMainSync {
      val edit = requireNotNull(field)
      edit.requestFocus()
      WindowCompat.getInsetsController(requireNotNull(dialog?.window), edit).show(WindowInsetsCompat.Type.ime())
    }
    assumeTrue("the software keyboard shows on this device", awaitIme(true))
    press(KeyEvent.KEYCODE_ESCAPE)
    assertTrue("the first Escape hides the software keyboard", awaitIme(false))
    assertEquals("onRequestClose calls for the keyboard's Escape", 0, closes)
    assertTrue("the field keeps the focus", field?.isFocused == true)
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("onRequestClose calls for the next Escape", 1, closes)
    assertTrue("the dialog stays up until its owner closes it", isShowing())
  }

  /** A Modal with no stack inside it: React Native reports its window (onExtraWindowCreate) and AstryxBack adopts it. */
  @Test
  fun aModalWindowReactNativeReportsIsAdoptedByTheBackModule() {
    showModal(adopt = false)
    var module: AstryxBackModule? = null
    instrumentation.runOnMainSync {
      val reactContext = BridgeReactContext(activity)
      module = AstryxBackModule(reactContext)
      reactContext.onExtraWindowCreate(requireNotNull(dialog?.window))
    }
    press(KeyEvent.KEYCODE_ESCAPE)
    assertEquals("onRequestClose calls for one Escape", 1, closes)
    assertTrue("the dialog stays up until its owner closes it", isShowing())
    instrumentation.runOnMainSync { module?.invalidate() }
  }
}
