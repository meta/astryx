// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScreenCapture (Android only): JavaScript holds FLAG_SECURE on the app's window for as long as a restricted body
// shows — no screenshots, no screen recording, a blank recents thumbnail. Ref-counted and process-wide
// (AstryxScreenCaptureHolds): the flag is set with the first hold and cleared with the last, across React Native
// runtimes and activity re-creation (the count is re-applied to the activity that resumes, through
// AstryxActivities.onResumed); a flag the app set itself before the first hold is left alone (AstryxSecureWindow's
// rule, shared with the web view's `preventsCapture`, so both kinds of hold count on one flag per window).
//
// Synchronous: `hold` applies the flag on the UI thread before it returns where it safely can. Off the UI thread the
// caller waits for the UI thread up to APPLY_BOUND_MS (never a deadlock: on the UI thread itself it applies directly);
// when the UI thread did not get to it within the bound the hold is counted all the same, the flag follows when the
// UI thread runs the posted apply, and the result says `applied: false` (logged). Android takes the recents snapshot
// at pause, possibly before a JavaScript cover draws: the flag, set before the body's first frame, is what keeps a
// restricted body out of it.
//
// Holds are kept per module instance (per React Native runtime) in a ledger: a runtime that goes away (a reload, a
// host restart after an error, a bundle swap — its JavaScript cleanups never ran) takes its holds with it in
// invalidate(), so the flag never sticks to the window for the life of the process; one runtime's stray release never
// lowers another's holds. Other windows: React Native's Modal (the library's sheets, dialogs, menus and drawers on
// Android) is a Dialog with a window of its own; React Native copies the activity's FLAG_SECURE into a modal it shows,
// and a modal already up when the first hold comes gets the flag here (coverDialogWindows), cleared again with the last
// release when the activity's flag was ours.
//
// A Preview project's runtime: `isSupported` false in its constants and `not-allowed` from the methods (the host app's
// window is the app's, not a project's; a project's web view keeps `preventsCapture`).
package org.astryx.platform.screenCapture

import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.astryx.platform.AstryxActivities
import org.astryx.platform.AstryxSecureWindow
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxScreenCaptureSpec
import org.astryx.platform.booleanOrNull
import org.astryx.platform.seam.AstryxScreenCaptureSeamRequest
import org.astryx.platform.seam.AstryxScreenCaptureSeamResult
import org.astryx.platform.seam.AstryxScreenCaptureModule as ScreenCaptureSeam

/** Public: the React Native module `AstryxScreenCapture`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxScreenCaptureModule(reactContext: ReactApplicationContext) : NativeAstryxScreenCaptureSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxScreenCaptureWork): this runtime's capture holds. */
  private val work = AstryxScreenCaptureWork(AstryxReactModuleHost(reactContext))

  /** The engine-neutral seam (the generated `AstryxScreenCaptureModule` interface). */
  internal val seam: ScreenCaptureSeam = work

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxScreenCapture.ts).
  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    return mapOf("version" to constants.version.toInt(), "isSupported" to (constants.isSupported == true))
  }

  override fun hold(request: ReadableMap?): WritableMap = encode(seam.hold(decode(request)))

  override fun release(request: ReadableMap?): WritableMap = encode(seam.release(decode(request)))

  private fun decode(request: ReadableMap?) = AstryxScreenCaptureSeamRequest(reserved = request?.booleanOrNull("reserved"))

  private fun encode(r: AstryxScreenCaptureSeamResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("reason", r.reason)
        putString("message", r.message)
        putInt("holds", r.holds.toInt())
        putBoolean("applied", r.applied)
      }

  /** The runtime went away: its holds go with it (AstryxScreenCaptureWork.invalidate). */
  override fun invalidate() {
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxScreenCapture"
  }
}

/** The process-wide hold count and the window hold it is applied as. Main thread for `sync`; `change` from any thread. */
internal object AstryxScreenCaptureHolds {
  class Outcome(val holds: Int, val applied: Boolean, val reason: String)

  private val lock = Any()
  private val ledger = AstryxScreenCaptureLedger()
  /** The hold on the current front activity's window, or null. Main thread. */
  private var windowHold: AstryxSecureWindow.Hold? = null
  private var listening = false

  fun count(): Int = synchronized(lock) { ledger.total() }

  /** The runtime `owner` went away: its holds go with it; the window follows on the UI thread (no wait: nobody is asking). */
  fun forget(owner: Any) {
    synchronized(lock) { ledger.forget(owner) }
    UiThreadUtil.runOnUiThread { sync() }
  }

  /** Applies `delta` to `owner`'s holds and brings the front window's flag in line with the count, on the UI thread, waiting up to the bound off it. */
  fun change(owner: Any, delta: Int): Outcome {
    val holds = synchronized(lock) { ledger.change(owner, delta) }
    if (Looper.myLooper() == Looper.getMainLooper()) {
      val reason = sync()
      return Outcome(holds, reason.isEmpty(), reason)
    }
    val latch = CountDownLatch(1)
    var reason = ""
    UiThreadUtil.runOnUiThread {
      reason = sync()
      latch.countDown()
    }
    val inTime = runCatching { latch.await(AstryxScreenCaptureWork.APPLY_BOUND_MS, TimeUnit.MILLISECONDS) }.getOrDefault(false)
    return Outcome(holds, inTime && reason.isEmpty(), if (inTime) reason else "")
  }

  /**
   * Brings the front activity's window in line with the count (main thread): "" when the flag agrees with the count on
   * a window, `no-window` when holds are wanted and no activity is resumed (the next resume applies them).
   */
  fun sync(): String {
    listen()
    val holds = count()
    val front = AstryxActivities.front()
    val current = windowHold
    val onFront = current != null && front != null && current.window === front.window
    when (AstryxScreenCaptureRule.action(holds, onFront, current != null && !onFront, front != null)) {
      "release" -> {
        current?.let(AstryxSecureWindow::release)
        windowHold = null
        // The activity's flag gone with the last release (not the app's own): the dialog windows that inherited it go too.
        if (front != null && !AstryxSecureWindow.isSecure(front.window)) coverDialogWindows(front, on = false)
      }
      "acquire" -> {
        current?.let(AstryxSecureWindow::release)
        windowHold = AstryxSecureWindow.acquire(front!!)
        if (windowHold == null) return AstryxScreenCaptureRule.NO_WINDOW
        coverDialogWindows(front, on = true)
      }
      "keep" -> coverDialogWindows(front!!, on = true)
      "none" -> if (AstryxScreenCaptureRule.flagWanted(holds)) return AstryxScreenCaptureRule.NO_WINDOW
    }
    return ""
  }

  /**
   * The other windows of the activity: React Native's Modal (a Dialog each — the library's sheets, dialogs, menus and
   * drawers on Android) lives in its own window, which a screenshot captures while the activity behind it goes black.
   * React Native copies the activity's FLAG_SECURE into a Modal it SHOWS (ReactModalHostView.showOrUpdate), so a modal
   * opened during a hold is covered by it; a modal already up when the first hold comes is covered here, by the same
   * flag on its dialog window, and a modal's flag is cleared with the last release when the activity's was ours (an
   * app-set activity flag stays, and so do the modals that inherited it) — unless a web view's `preventsCapture` inside
   * the modal still holds the dialog window (AstryxSecureWindow.held). The hosts are found in the activity's view tree
   * and in each modal's own dialog tree (ReactModalHostView keeps its dialog public). The reverse order — the module
   * flagged a modal before a web view in it took its hold — makes AstryxSecureWindow record that root as already
   * secure, so the web view's release leaves the flag on that modal until it closes: fails closed, modals are transient.
   */
  private fun coverDialogWindows(activity: android.app.Activity, on: Boolean) {
    val flag = android.view.WindowManager.LayoutParams.FLAG_SECURE
    forEachModalHost(activity.window.decorView) { host ->
      val window = host.dialog?.window ?: return@forEachModalHost
      // A web view with `preventsCapture` inside the modal holds the dialog window's flag through AstryxSecureWindow
      // (the dialog's decor is its root): the last module release leaves that window alone.
      if (!on && AstryxSecureWindow.held(window.decorView)) return@forEachModalHost
      if (on) window.addFlags(flag) else window.clearFlags(flag)
    }
  }

  /** Every React Native modal host under `view`, the hosts inside each modal's own dialog included (a modal opened from a modal). */
  private fun forEachModalHost(view: android.view.View, visit: (com.facebook.react.views.modal.ReactModalHostView) -> Unit) {
    if (view is com.facebook.react.views.modal.ReactModalHostView) {
      visit(view)
      // Its children live in the dialog's root, not under it in this tree: a nested modal's host is in there.
      view.dialog?.window?.decorView?.let { forEachModalHost(it, visit) }
      return
    }
    if (view is android.view.ViewGroup) for (i in 0 until view.childCount) forEachModalHost(view.getChildAt(i), visit)
  }

  /** The re-apply on activity resume (re-creation included): once per process. */
  private fun listen() {
    if (listening) return
    listening = true
    AstryxActivities.onResumed { if (AstryxScreenCaptureRule.reappliesOnResume(count())) sync() }
  }

  /** Tests: back to no holds (the window hold, if any, released). */
  internal fun resetForTesting() {
    synchronized(lock) { ledger.clear() }
    windowHold?.let(AstryxSecureWindow::release)
    windowHold = null
  }
}
