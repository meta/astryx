// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Back inside a React Native Modal's window.
//
// React Native's Modal is a ComponentDialog with two back paths: an OnBackPressedCallback on the dialog's dispatcher and
// an OnKeyListener that answers the back key's ACTION_UP with `onRequestClose` (ReactModalHostView, RN 0.88). On API 33+
// the window's OnBackInvoked path delivers a back key to the dispatcher (our stack hosts and the embedder are newer
// there than React Native's callback, so they take it), and the key itself still reaches the dialog's key listener, its
// DOWN and its UP (the R2 emulator runs, API 36): one press both popped a namespaced runtime's page and closed the doc
// site's sheet around it.
//
// `adopt(view)`, once per dialog, gives the dialog a view of ours sits in:
// - a guard callback on its dispatcher, added before ours (so ours stay newer and keep the predictive gesture) and above
//   React Native's: it marks the press (AstryxBackOrder.markHandled) and hands it on to the next callback — React
//   Native's, which requests the close. So every press the dispatcher answers is marked, whoever answers it: ours mark it
//   themselves;
// - a key listener that does what React Native's does, except that a back key whose press the dispatcher already answered
//   (marked at or after the key's down time) is consumed, and one it never saw (no OnBackInvoked path: API 32 and lower,
//   or an app that opted out) goes to the dispatcher — once. Other keys go to the activity as React Native sends them.
//   The back and escape keys' DOWN is consumed: the press is answered on the UP, and Dialog's own key handling must never
//   see it. From API 28 Dialog.onKeyDown cancels a cancelable dialog on the escape key's DOWN (React Native's Modal dialog
//   is one), and React Native's listener lets that DOWN through: a hardware keyboard's Escape removed the whole Modal
//   window with no onRequestClose, so a menu open in a full-screen route closed with the route's window around it
//   (the API 36 emulator runs: an app presented as a full-screen route was gone with its menu), where Back
//   closes only the menu. With the DOWN consumed, Escape is the same press as Back: the UP goes to the dispatcher once,
//   whose newest callback answers it (a stack inside that can go back pops; otherwise React Native's callback sends
//   onRequestClose, and JavaScript closes the topmost layer). The IME never takes Escape, so while the software keyboard
//   shows in the dialog's window, Escape's UP hides it (keeping the focus, as the IME's own back does) and goes no further.
//   A press the software keyboard took is consumed too: while the IME shows in the dialog's window its own back callback
//   (ImeBackAnimationController, the window's newest) hides it and marks nothing of ours, and the key's UP still reaches
//   this listener (API 36: the IME hid, then the UP re-dispatched the press into JavaScript, whose keyboard rule —
//   the frame not yet down there — called Keyboard.dismiss() and blurred the Chat thread composer). The IME counts as
//   having taken the press while the window's insets still show it at the UP, or when it went down at or after the key's
//   down time (a per-dialog layout watch).
// React Native builds a new dialog on some prop changes (its listener and callback come back with it): the stack and
// Embedders adopt again whenever they attach or re-register, and AstryxBackModule adopts every Modal dialog of its runtime
// as React Native reports the window (ReactContext.onExtraWindowCreate, after each dialog's show), so a Modal with no stack
// inside it (a dialog, a sheet, a palette) answers Escape the same way.
//
// The activity's main window has no dialog key handling, so there Escape did nothing on a stack screen while Back went up
// a level (API 36, a hardware keyboard: a catalog page in the app's main window). `MainWindowEscape`, one per activity,
// answers Escape from the activity's own onKeyDown / onKeyUp (AstryxReactActivity calls it), so it hears only an Escape
// no view handled, and an activity subclass whose own onKeyDown handles Escape before calling super keeps it (one that
// calls super first gets this handling). Its outcome is the
// dialog's: the DOWN is consumed and the UP goes to the activity's dispatcher once, or first hides the software keyboard.
// It takes the press only when something in the app answers it: the software keyboard shows, or JavaScript last said it
// can consume a back press at the root (a navigator that can go back, a back consumer such as an open menu, or any
// BackHandler listener, which may still decline: then nothing happens, see EscapeDefaultGate). The
// activity's dispatcher alone cannot say so: below Android 12, and before JavaScript's first word, the root gate's
// callback stays on so that Back reaches JavaScript, which then moves the app to the background. With neither, Escape
// stays unhandled, as before. While it dispatches, `isDispatching` is true, so the activity's back callback knows the
// press is Escape's: `EscapeDefaultGate` then drops React Native's default back (JavaScript took none of the press) for
// that press only, until the press is finished, and a later BackHandler.exitApp() still leaves.
//
// Main thread only. Process-wide state: `adopted`, the dialogs adopted (weak keys) — platform/scripts/host-state.json.
package org.astryx.platform

import android.app.Dialog
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.ComponentDialog
import androidx.activity.OnBackPressedCallback
import androidx.activity.OnBackPressedDispatcher
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.bridge.ReactContext
import java.lang.ref.WeakReference
import org.astryx.platform.app.AstryxImeBack
import java.util.WeakHashMap

internal object AstryxDialogBack {
  private const val TAG = "AstryxDialogBack"
  private val adopted = WeakHashMap<Dialog, Boolean>()

  /** What the key listener does with one key event (JVM-tested). */
  enum class KeyOutcome {
    /** Consumed: a back or escape key's DOWN, or a press the dispatcher (or the IME) already answered. */
    CONSUMED,
    /** To the dialog's dispatcher: its newest callback answers the press. */
    DISPATCHER,
    /** To the activity's onKeyUp, as React Native sends every other key. */
    ACTIVITY,
    /** Hide the software keyboard and consume: an escape key's press while it shows (the IME's own back does this). */
    HIDE_IME,
    /** Not ours: the dialog's own handling continues (another key's DOWN). */
    PASS,
  }

  /**
   * [isBackKey]: the back or escape key; [handledAt]: when the dispatcher last answered a back (uptime ms, or null);
   * [imeShown]: the software keyboard shows in the dialog's window at the key's UP; [imeHiddenAt]: when it last went
   * down there (uptime ms, or null). A press the IME took (shown now, or hidden since the key's down) is consumed. The
   * back or escape key's DOWN is consumed too: Dialog.onKeyDown would cancel the dialog on the escape key's. [isEscape]:
   * the escape key, which the IME never takes: while the IME shows, its press hides it as the IME's own back does, so
   * Escape is the same press as Back there too (the next one closes the layer).
   */
  fun outcome(isBackKey: Boolean, isUp: Boolean, downTime: Long, handledAt: Long?, imeShown: Boolean = false, imeHiddenAt: Long? = null, isEscape: Boolean = false): KeyOutcome =
      when {
        !isBackKey -> if (isUp) KeyOutcome.ACTIVITY else KeyOutcome.PASS
        !isUp -> KeyOutcome.CONSUMED
        handledAt != null && handledAt >= downTime -> KeyOutcome.CONSUMED
        isEscape -> if (imeShown) KeyOutcome.HIDE_IME else KeyOutcome.DISPATCHER
        imeShown || (imeHiddenAt != null && imeHiddenAt >= downTime) -> KeyOutcome.CONSUMED
        else -> KeyOutcome.DISPATCHER
      }

  /**
   * An escape key the activity's main window left unhandled (JVM-tested). Its DOWN is consumed when something answers
   * the press ([imeShown], or [canConsumeBack]: JavaScript last said it can consume a back press at the root), else
   * passed. Its UP is ours only for the press whose DOWN we consumed ([pressDown], that DOWN's down time), and then has
   * the dialog's escape outcome: HIDE_IME, DISPATCHER, or CONSUMED for a press the dispatcher already answered.
   */
  fun mainWindowOutcome(isUp: Boolean, downTime: Long, pressDown: Long?, imeShown: Boolean, canConsumeBack: Boolean, handledAt: Long?): KeyOutcome =
      when {
        !isUp -> if (imeShown || canConsumeBack) KeyOutcome.CONSUMED else KeyOutcome.PASS
        pressDown != downTime -> KeyOutcome.PASS
        else -> outcome(isBackKey = true, isUp = true, downTime = downTime, handledAt = handledAt, imeShown = imeShown, isEscape = true)
      }

  /**
   * Escape in [activity]'s main window, called from its onKeyDown / onKeyUp (after every view). [canConsumeBack]:
   * whether JavaScript last said it can consume a back press at the root. One per activity; main thread.
   */
  internal class MainWindowEscape(private val activity: ComponentActivity, private val canConsumeBack: () -> Boolean) {
    /** The down time of the escape press whose DOWN this window consumed, until its UP. */
    private var pressDown: Long? = null

    /** True only while this window hands one Escape press to the activity's dispatcher. */
    var isDispatching: Boolean = false
      private set

    /** Answers [event] when it is an escape key this window takes; false for every other key. */
    fun onKey(event: KeyEvent): Boolean {
      if (event.keyCode != KeyEvent.KEYCODE_ESCAPE) return false
      val isUp = event.action == KeyEvent.ACTION_UP
      val result = mainWindowOutcome(isUp, event.downTime, pressDown, imeShown(activity.window?.peekDecorView()), canConsumeBack(), AstryxBackOrder.handledAt())
      if (!isUp && event.repeatCount == 0) pressDown = if (result == KeyOutcome.CONSUMED) event.downTime else null
      if (isUp && result != KeyOutcome.PASS) pressDown = null
      if (event.repeatCount == 0) Log.d(TAG, "main window escape ${if (isUp) "up" else "down"}: $result")
      return when (result) {
        KeyOutcome.CONSUMED -> true
        KeyOutcome.DISPATCHER -> {
          // JavaScript can have withdrawn its word since the DOWN (its stack popped by a touch): then nothing answers.
          val dispatcher = activity.onBackPressedDispatcher
          if (canConsumeBack() && dispatcher.hasEnabledCallbacks()) {
            isDispatching = true
            try {
              dispatcher.onBackPressed()
            } finally {
              isDispatching = false
            }
          }
          true
        }
        KeyOutcome.HIDE_IME -> {
          AstryxImeBack.hideIfVisible(activity.window)
          true
        }
        KeyOutcome.ACTIVITY,
        KeyOutcome.PASS -> false
      }
    }
  }

  /**
   * React Native's default back for the main window's Escape press (JVM-tested). React Native calls the default when
   * JavaScript took none of a press, and also for BackHandler.exitApp(), with nothing to tell them apart; so the default
   * is dropped only while an Escape press is unfinished. The activity starts each press it hands on, and finishes it
   * behind the path a default for that press takes (JavaScript's queue, the native modules queue, then the UI thread).
   */
  internal class EscapeDefaultGate {
    private var lastPress = 0L
    private var escapePress: Long? = null

    /** A back press handed on; returns its id. */
    fun pressStarted(isEscape: Boolean): Long {
      lastPress += 1
      escapePress = if (isEscape) lastPress else null
      return lastPress
    }

    /** Press [id] is finished: a later default is not its own. */
    fun pressFinished(id: Long) {
      if (escapePress == id) escapePress = null
    }

    /** Whether the default arriving now answers an unfinished Escape press (it is then dropped, once). */
    fun dropDefault(): Boolean = (escapePress != null).also { escapePress = null }
  }

  /** Whether the software keyboard shows in [view]'s window (its root insets: a nested view's own may be consumed). */
  private fun imeShown(view: View?): Boolean =
      view?.let { ViewCompat.getRootWindowInsets(it)?.isVisible(WindowInsetsCompat.Type.ime()) } == true

  /**
   * The guard: marks every press the dispatcher gives it and hands it on to the next enabled callback (React Native's,
   * always enabled; with none the dispatcher's fallback — the dialog's own cancel — runs, as it would without the guard).
   */
  internal class Guard(private val dispatcher: OnBackPressedDispatcher) : OnBackPressedCallback(true) {
    override fun handleOnBackPressed() {
      AstryxBackOrder.markHandled()
      isEnabled = false
      try {
        dispatcher.onBackPressed()
      } finally {
        isEnabled = true
      }
    }
  }

  /** Adopts the dialog [view] sits in (a React Native Modal's), once per dialog. Call before adding a callback of ours. */
  fun adopt(view: View) {
    val dialog = view.findViewTreeOnBackPressedDispatcherOwner() as? ComponentDialog ?: return
    adoptDialog(dialog, view.context as? ReactContext)
  }

  /**
   * Adopts [dialog] (a React Native Modal's, once per dialog); [reactContext] is the runtime whose activity hears the
   * dialog's other keys, as React Native's listener sends them.
   */
  fun adoptDialog(dialog: ComponentDialog, reactContext: ReactContext?) {
    if (adopted.containsKey(dialog)) return
    adopted[dialog] = true
    // Owned by the dialog's lifecycle, as React Native's is: both re-added on its start, ours after (registration order).
    dialog.onBackPressedDispatcher.addCallback(dialog, Guard(dialog.onBackPressedDispatcher))
    val context = WeakReference(reactContext)
    val held = WeakReference(dialog)
    // The IME in this dialog's window: whether it showed at the last layout, and when it last went down (uptime ms).
    var imeWasShown = false
    var imeHiddenAt: Long? = null
    dialog.window?.decorView?.let { decor ->
      imeWasShown = imeShown(decor)
      decor.viewTreeObserver.addOnGlobalLayoutListener {
        val shown = imeShown(decor)
        if (imeWasShown && !shown) imeHiddenAt = SystemClock.uptimeMillis()
        imeWasShown = shown
      }
    }
    dialog.setOnKeyListener { _, keyCode, event ->
      val isBackKey = keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_ESCAPE
      val isUp = event.action == KeyEvent.ACTION_UP
      val ime = isBackKey && isUp && imeShown(held.get()?.window?.peekDecorView())
      val result = outcome(isBackKey, isUp, event.downTime, AstryxBackOrder.handledAt(), ime, imeHiddenAt, keyCode == KeyEvent.KEYCODE_ESCAPE)
      if (isBackKey) android.util.Log.d(TAG, "back key ${if (event.action == KeyEvent.ACTION_DOWN) "down" else "up"}: $result")
      when (result) {
        KeyOutcome.CONSUMED -> true
        KeyOutcome.DISPATCHER -> {
          held.get()?.onBackPressedDispatcher?.onBackPressed()
          true
        }
        KeyOutcome.ACTIVITY -> context.get()?.currentActivity?.onKeyUp(keyCode, event) ?: false
        KeyOutcome.HIDE_IME -> {
          AstryxImeBack.hideIfVisible(held.get()?.window)
          true
        }
        KeyOutcome.PASS -> false
      }
    }
  }

  /** Test seam (JVM tests only). */
  internal fun clearForTesting() {
    adopted.clear()
  }
}
