// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxScreenCapture's work behind its native seam (the generated
// AstryxScreenCaptureModule interface), with no engine type: holds FLAG_SECURE on the app's window for as long as a
// restricted body shows. Holds are counted per work object (one per runtime) in the process-wide ledger
// (AstryxScreenCaptureHolds), so a runtime that goes away takes its holds with it (`invalidate`). A runtime that is not
// the app's own (its AstryxModuleHost) answers `not-allowed` and is not supported. The pure rules of the count and the
// ledger are here too (JVM-tested).
package org.astryx.platform.screenCapture

import android.util.Log
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxScreenCaptureSeamConstants
import org.astryx.platform.seam.AstryxScreenCaptureSeamRequest
import org.astryx.platform.seam.AstryxScreenCaptureSeamResult
import org.astryx.platform.seam.AstryxScreenCaptureModule as ScreenCaptureSeam

/** AstryxScreenCapture's work as its native seam: any engine calls it with typed values, and reports its runtime's end. */
internal class AstryxScreenCaptureWork(private val host: AstryxModuleHost) : ScreenCaptureSeam {
  override fun constants(): AstryxScreenCaptureSeamConstants =
      AstryxScreenCaptureSeamConstants(version = MODULE_VERSION.toDouble(), isSupported = host.isApp)

  override fun hold(request: AstryxScreenCaptureSeamRequest): AstryxScreenCaptureSeamResult = change(+1)

  override fun release(request: AstryxScreenCaptureSeamRequest): AstryxScreenCaptureSeamResult = change(-1)

  private fun change(delta: Int): AstryxScreenCaptureSeamResult {
    if (!host.isApp) {
      // `holds: 0`: the app's count is not a project's to read (it would say whether the host shows protected content).
      return result("error", "not-allowed", "A Preview project cannot hold the app's capture block (its web views keep preventsCapture).", 0, applied = false)
    }
    val started = android.os.SystemClock.elapsedRealtimeNanos()
    val outcome = AstryxScreenCaptureHolds.change(this, delta)
    val tookMs = (android.os.SystemClock.elapsedRealtimeNanos() - started) / 1_000_000.0
    val verb = if (delta > 0) "hold" else "release"
    if (outcome.applied) Log.i(TAG, "$verb → ${outcome.holds} holds, applied in ${"%.1f".format(java.util.Locale.ROOT, tookMs)} ms")
    else Log.w(TAG, "$verb → ${outcome.holds} holds, not applied within ${APPLY_BOUND_MS} ms (${outcome.reason.ifEmpty { "the UI thread had not run it" }})")
    return if (outcome.reason == AstryxScreenCaptureRule.NO_WINDOW) {
      result("error", AstryxScreenCaptureRule.NO_WINDOW, "No resumed activity to protect yet: the hold is counted and the flag follows the next activity that resumes.", outcome.holds, applied = false)
    } else {
      result("ok", "", "", outcome.holds, outcome.applied)
    }
  }

  private fun result(status: String, reason: String, message: String, holds: Int, applied: Boolean) =
      AstryxScreenCaptureSeamResult(status = status, reason = reason, message = message, holds = holds.toDouble(), applied = applied)

  /**
   * The runtime went away (a reload, a host restart after an error, a bundle swap): its holds go with it — the caller's
   * cleanups did not run, and a count only the caller can lower would keep the flag on the window until the process died.
   */
  fun invalidate() {
    AstryxScreenCaptureHolds.forget(this)
  }

  internal companion object {
    const val MODULE_VERSION = 1
    private const val TAG = "AstryxScreenCapture"

    /** How long a caller off the UI thread waits for the UI thread to apply the flag (the UI thread's backlog is the only gap). */
    const val APPLY_BOUND_MS = 250L
  }
}

/** The pure rules of the hold count (JVM-tested): what a change does to the count and whether the flag is wanted. */
internal object AstryxScreenCaptureRule {
  const val NO_WINDOW = "no-window"

  /** The count after `delta` more holds: never below zero (a release past zero stays at zero). */
  fun next(count: Int, delta: Int): Int = maxOf(0, count + delta)

  /** Whether the window carries the flag for `count` holds. */
  fun flagWanted(count: Int): Boolean = count > 0

  /** Whether an activity that resumes (re-created or not) gets the flag: the same question — the count outlives the activity. */
  fun reappliesOnResume(count: Int): Boolean = flagWanted(count)

  /**
   * What `sync` does for the activity in front, given the count, whether the current hold is on that activity's window
   * and whether there is an activity at all: `acquire` (take a hold on the front window, releasing one on another window),
   * `keep` (the hold is already on it), `release` (no holds: let the window go), or `none` (nothing to do).
   */
  fun action(count: Int, holdOnFront: Boolean, holdElsewhere: Boolean, hasFront: Boolean): String =
      when {
        !flagWanted(count) -> if (holdOnFront || holdElsewhere) "release" else "none"
        holdOnFront -> "keep"
        hasFront -> "acquire"
        else -> "none"
      }
}

/**
 * The holds by owner (one owner per module instance, i.e. per React Native runtime), so a runtime that goes away takes
 * its holds with it (JVM-tested). An owner's tally never goes below zero: a release past its own holds changes nothing,
 * so one runtime's stray release never cancels another's hold. The process count is the sum.
 */
internal class AstryxScreenCaptureLedger {
  private val tallies = java.util.LinkedHashMap<Any, Int>()

  /** Applies `delta` to `owner`'s tally (floored at zero) and answers the process count. */
  fun change(owner: Any, delta: Int): Int {
    val next = AstryxScreenCaptureRule.next(tallies[owner] ?: 0, delta)
    if (next == 0) tallies.remove(owner) else tallies[owner] = next
    return total()
  }

  /** Drops `owner` and every hold it had; answers the process count. */
  fun forget(owner: Any): Int {
    tallies.remove(owner)
    return total()
  }

  fun tally(owner: Any): Int = tallies[owner] ?: 0

  fun total(): Int = tallies.values.sum()

  fun clear() = tallies.clear()
}
