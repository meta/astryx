// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxBack's work behind its native seam (the generated AstryxBackModule interface),
// with no engine type: whether the runtime can consume a back press at the root now, applied to the current activity
// through the gate it registered (AstryxRootBack). The last value is this instance's (one per runtime, never
// process-wide): applied on every call, again when the engine reports its runtime resumed (`onHostResume`: an activity
// re-created after a configuration change starts with its callback on), and withdrawn (null: the activity's callback
// on) when the runtime goes away (`invalidate`). A runtime that is not the app's own changes nothing: the activity's
// back stays the app's.
package org.astryx.platform

import org.astryx.platform.app.AstryxRootBack
import org.astryx.platform.seam.AstryxBackSeamConstants
import org.astryx.platform.seam.AstryxBackSeamRootBackRequest
import org.astryx.platform.seam.AstryxBackModule as BackSeam

/** AstryxBack's work as its native seam: any engine calls it with typed values, and reports its runtime's resume and end. */
internal class AstryxBackWork(private val host: AstryxModuleHost) : BackSeam {
  /** The runtime's last word (null before the first call). Read and written on the main thread. */
  private var lastValue: Boolean? = null

  override fun constants(): AstryxBackSeamConstants = AstryxBackSeamConstants(version = MODULE_VERSION.toDouble())

  override fun setRootBackEnabled(request: AstryxBackSeamRootBackRequest) {
    // A Preview project's runtime: nothing (the activity's back is the app's).
    if (!host.isApp) return
    val enabled = request.enabled
    AstryxMainThread.post {
      lastValue = enabled
      apply(enabled)
    }
  }

  /** The runtime's host activity resumed: apply the last value to it again. */
  fun onHostResume() {
    AstryxMainThread.post { lastValue?.let { apply(it) } }
  }

  /** The runtime went away (reload, teardown): the activity's callback goes back to sending every press to the engine. */
  fun invalidate() {
    if (lastValue == null) return
    AstryxMainThread.post {
      lastValue = null
      apply(null)
    }
  }

  /**
   * The current activity only, through the gate it registered (AstryxRootBack): in an app with several such activities,
   * one resumed later gets the value from onHostResume (the work keeps the last one).
   */
  private fun apply(value: Boolean?) {
    AstryxRootBack.apply(host.currentActivity, value)
  }

  internal companion object {
    const val MODULE_VERSION = 1
  }
}
