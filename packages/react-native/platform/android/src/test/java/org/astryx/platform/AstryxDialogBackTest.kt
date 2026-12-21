// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import androidx.activity.OnBackPressedCallback
import androidx.activity.OnBackPressedDispatcher
import org.astryx.platform.AstryxDialogBack.KeyOutcome
import org.astryx.platform.app.RootBackGate
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * AstryxDialogBack: a React Native Modal's back key reaches the dialog's dispatcher exactly once. On API 36 the key's
 * DOWN and UP reach the key listener AFTER the OnBackInvoked path gave the press to the dispatcher (the R2 runs), so the
 * listener decides on whether the dispatcher answered this press — marked by our callbacks, or by the guard in front of
 * React Native's own callback — not on whether it saw the DOWN.
 */
class AstryxDialogBackTest {
  @After fun clear() = AstryxBackOrder.clearForTesting()

  private fun up(handledAt: Long?) = AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = handledAt)

  @Test
  fun aPressTheDispatcherAnsweredIsConsumed() {
    assertEquals(KeyOutcome.CONSUMED, up(handledAt = 1040))
    assertEquals(KeyOutcome.CONSUMED, up(handledAt = 1000))
  }

  @Test
  fun aPressTheDispatcherNeverSawGoesToItOnce() {
    // API 32 and lower, or an app that opted out: the key path is the only path.
    assertEquals(KeyOutcome.DISPATCHER, up(handledAt = null))
    // An earlier press's mark does not count for this one.
    assertEquals(KeyOutcome.DISPATCHER, up(handledAt = 900))
  }

  // Measured (API 36, Chat thread in the Showcase's Modal): the IME's own back callback hid the keyboard and marked nothing of
  // ours; the key's UP then went to the dispatcher, into JavaScript, whose keyboard rule (its frame not yet down) called
  // Keyboard.dismiss() and blurred the composer. A press the IME took is the IME's: consumed.
  @Test
  fun aPressTheKeyboardTookIsConsumed() {
    // The UP arrives while the window's insets still show the IME (the hide has not been dispatched yet).
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = null, imeShown = true))
    // The hide was already laid out when the UP arrived: it went down at or after the key's down.
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = null, imeShown = false, imeHiddenAt = 1003))
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = 900, imeShown = false, imeHiddenAt = 1000))
  }

  @Test
  fun aKeyboardThatWentDownBeforeThePressDoesNotTakeIt() {
    // The next Back, the keyboard already down: the press goes to the dispatcher (the field's screen goes back).
    assertEquals(KeyOutcome.DISPATCHER, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 5000, handledAt = null, imeShown = false, imeHiddenAt = 1003))
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = false, downTime = 1000, handledAt = null, imeShown = true))
    assertEquals(KeyOutcome.ACTIVITY, AstryxDialogBack.outcome(isBackKey = false, isUp = true, downTime = 1000, handledAt = null, imeShown = true))
  }

  @Test
  fun otherKeysAreReactNativesBehaviour() {
    assertEquals(KeyOutcome.ACTIVITY, AstryxDialogBack.outcome(isBackKey = false, isUp = true, downTime = 1000, handledAt = null))
    assertEquals(KeyOutcome.PASS, AstryxDialogBack.outcome(isBackKey = false, isUp = false, downTime = 1000, handledAt = null))
  }

  // Measured (API 36, an app presented as a full-screen route, a menu open in it): a hardware keyboard's Escape went down
  // through the listener to Dialog.onKeyDown, which cancels a cancelable dialog on the escape key's DOWN (API 28 and
  // later). The whole window went away with no onRequestClose and its UP never reached the listener. The back and escape
  // keys' DOWN is consumed, so the press is answered on its UP alone, as Back's is.
  @Test
  fun theBackAndEscapeKeysDownIsConsumed() {
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = false, downTime = 1000, handledAt = null))
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = false, downTime = 1000, handledAt = 900))
    // Its UP then goes to the dispatcher once (no OnBackInvoked path answers the escape key).
    assertEquals(KeyOutcome.DISPATCHER, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = null, isEscape = true))
  }

  // The IME takes Back (its own back callback hides it) but never Escape: while the software keyboard shows, Escape's UP
  // hides it as that callback would, and closes nothing; the next Escape closes the layer, as the next Back does.
  @Test
  fun escapeWhileTheKeyboardShowsHidesIt() {
    assertEquals(KeyOutcome.HIDE_IME, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = null, imeShown = true, isEscape = true))
    // The keyboard went down during the press without Escape (the IME took nothing): the press goes to the dispatcher.
    assertEquals(KeyOutcome.DISPATCHER, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = null, imeHiddenAt = 1003, isEscape = true))
    // A press the dispatcher already answered stays consumed.
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 1000, handledAt = 1040, imeShown = true, isEscape = true))
  }

  // The activity's main window: an Escape no view handled is the same press as Back when something answers it, once.
  private fun main(isUp: Boolean, pressDown: Long? = 1000, imeShown: Boolean = false, canConsumeBack: Boolean = true, handledAt: Long? = null) =
      AstryxDialogBack.mainWindowOutcome(isUp, downTime = 1000, pressDown = pressDown, imeShown = imeShown, canConsumeBack = canConsumeBack, handledAt = handledAt)

  @Test
  fun anUnhandledEscapeInTheMainWindowIsOnePressToTheActivitysDispatcher() {
    // The DOWN is consumed (the press is answered on the UP), and the UP of that press goes to the dispatcher.
    assertEquals(KeyOutcome.CONSUMED, main(isUp = false, pressDown = null))
    assertEquals(KeyOutcome.DISPATCHER, main(isUp = true))
    // With the software keyboard up, the UP hides it and goes no further (the next Escape goes back).
    assertEquals(KeyOutcome.CONSUMED, main(isUp = false, pressDown = null, imeShown = true, canConsumeBack = false))
    assertEquals(KeyOutcome.HIDE_IME, main(isUp = true, imeShown = true))
    // A press the dispatcher already answered stays consumed.
    assertEquals(KeyOutcome.CONSUMED, main(isUp = true, handledAt = 1040))
  }

  @Test
  fun anEscapeNothingAnswersInTheMainWindowStaysUnhandled() {
    // At the root (JavaScript said nothing takes back, or said nothing yet) and no keyboard, Escape is not taken: it never
    // leaves the app as Back does, also where the root gate's callback stays on (below Android 12).
    assertEquals(KeyOutcome.PASS, main(isUp = false, pressDown = null, canConsumeBack = false))
    // An UP whose DOWN this window did not consume (a field took it, or it went to another window) is not ours.
    assertEquals(KeyOutcome.PASS, main(isUp = true, pressDown = null))
    assertEquals(KeyOutcome.PASS, main(isUp = true, pressDown = 900))
  }

  // The main window's Escape follows JavaScript's word, not the root gate's callback: below Android 12, and before
  // JavaScript's first word, that callback stays on (Back then reaches JavaScript, which moves the app to the background),
  // and Escape at the root must not.
  @Test
  fun atTheRootEscapeIsLeftAloneBelowAndroid12AndBeforeJavaScriptsFirstWord() {
    for (sdk in listOf(24, 30)) {
      for (word in listOf(null, false)) {
        assertEquals("the gate stays on, API $sdk, word $word", true, RootBackGate.enabled(word, sdk))
        assertEquals("Escape is not taken, API $sdk, word $word", KeyOutcome.PASS, main(isUp = false, pressDown = null, canConsumeBack = word == true))
      }
    }
    // Before JavaScript's first word on any version: the gate is on, Escape is left alone.
    assertEquals(true, RootBackGate.enabled(null, sdk = 36))
    assertEquals(KeyOutcome.PASS, main(isUp = false, pressDown = null, canConsumeBack = false))
    // Once JavaScript says something takes back (a screen that can go back, an open menu), Escape is that press.
    assertEquals(KeyOutcome.CONSUMED, main(isUp = false, pressDown = null, canConsumeBack = true))
    assertEquals(KeyOutcome.DISPATCHER, main(isUp = true, canConsumeBack = true))
  }

  // React Native's default back is dropped only for an unfinished Escape press: a later BackHandler.exitApp() (the same
  // default, with no press attached) still leaves.
  @Test
  fun theDefaultIsDroppedOnlyForAnUnfinishedEscapePress() {
    val gate = AstryxDialogBack.EscapeDefaultGate()
    // JavaScript takes the Escape press (no default), the press finishes, then the app calls exitApp(): it exits.
    gate.pressFinished(gate.pressStarted(isEscape = true))
    assertEquals("exitApp after a taken Escape press", false, gate.dropDefault())
    // JavaScript declines the Escape press: its default arrives before the press finishes and is dropped, once.
    val declined = gate.pressStarted(isEscape = true)
    assertEquals("the declined Escape press's default", true, gate.dropDefault())
    assertEquals("only once", false, gate.dropDefault())
    gate.pressFinished(declined)
    // Back (not Escape) keeps its default.
    val back = gate.pressStarted(isEscape = false)
    assertEquals("Back's default", false, gate.dropDefault())
    gate.pressFinished(back)
    // An earlier press finishing does not clear a later Escape press.
    val first = gate.pressStarted(isEscape = false)
    gate.pressStarted(isEscape = true)
    gate.pressFinished(first)
    assertEquals("the later Escape press is still unfinished", true, gate.dropDefault())
  }

  // When React Native's own dialog callback answers (an app Modal whose stack is at its root, or a namespaced
  // runtime at its root), the press must still be marked, or the key's UP would dispatch it a second time (two
  // onRequestClose). The guard sits between React Native's callback and ours: it marks and hands the press on.
  @Test
  fun theGuardMarksAPressReactNativesCallbackAnswersAndHandsItOn() {
    var now = 1040L
    AstryxBackOrder.clock = { now }
    val dispatcher = OnBackPressedDispatcher(null)
    var closes = 0
    val reactNative = object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        closes++
      }
    }
    dispatcher.addCallback(reactNative)
    dispatcher.addCallback(AstryxDialogBack.Guard(dispatcher))
    var pops = 0
    val stack = object : OnBackPressedCallback(false) {
      override fun handleOnBackPressed() {
        AstryxBackOrder.markHandled()
        pops++
      }
    }
    dispatcher.addCallback(stack)
    // The stack at its root (its callback off): React Native's callback answers, once, and the press is marked.
    dispatcher.onBackPressed()
    assertEquals(1, closes)
    assertEquals(1040L, AstryxBackOrder.handledAt())
    assertEquals(KeyOutcome.CONSUMED, up(AstryxBackOrder.handledAt()))
    // A page pushed (its callback on): the stack answers; React Native's callback does not.
    now = 2040L
    stack.isEnabled = true
    dispatcher.onBackPressed()
    assertEquals(1, pops)
    assertEquals(1, closes)
    assertEquals(KeyOutcome.CONSUMED, AstryxDialogBack.outcome(isBackKey = true, isUp = true, downTime = 2000, handledAt = AstryxBackOrder.handledAt()))
  }

  @Test
  fun ourCallbacksStampThePress() {
    var now = 5000L
    AstryxBackOrder.clock = { now }
    AstryxBackOrder.markHandled()
    assertEquals(5000L, AstryxBackOrder.handledAt())
    now = 6000L
    AstryxBackOrder.markHandled()
    assertEquals(6000L, AstryxBackOrder.handledAt())
  }
}
