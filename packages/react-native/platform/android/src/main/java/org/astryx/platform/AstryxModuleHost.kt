// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. What a module's engine-neutral work (the Astryx*Work classes: the work behind each
// module's native seam interface) asks of the engine that hosts it, with no engine type in sight: the application's
// context, the runtime it serves (its identity and storage namespace), the activity to present over, a runtime
// permission prompt and the Preview boundary's capability check. React Native's is AstryxReactModuleHost (one per React
// Native runtime, over its ReactApplicationContext); another engine implements it over its own runtime. The iOS
// counterpart is ios/AstryxEngineHooks.h.
//
// Lifecycle stays with the engine: a work object that cares has plain methods (`onHostResume`, `invalidate`) its
// engine calls when its runtime resumes or goes away.
package org.astryx.platform

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import org.astryx.platform.storage.StorageSpace

/** Shows the system's runtime permission prompt for `permissions` and calls `onResult` with the answer. */
internal fun interface AstryxPermissionPrompter {
  fun request(permissions: Array<String>, requestCode: Int, onResult: AstryxPermissionResult)
}

/** A runtime permission prompt's answer: true when `requestCode` was this request's and it is handled. */
internal fun interface AstryxPermissionResult {
  fun onResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray): Boolean
}

internal interface AstryxModuleHost {
  /** The application's context (never an activity's: a module outlives any one activity). */
  val context: Context

  /**
   * The runtime this module instance serves, compared by identity only: a table that every runtime's modules share
   * (players by id) keys by it, so one runtime never reaches another's entries.
   */
  val runtime: Any

  /**
   * The storage namespace of that runtime (StorageSpace): `app` for the app's own runtime, `preview-<hash>` for a
   * Preview project, `unbound-<hash>` for a runtime nobody registered (every storage call answers `no-namespace`).
   */
  val namespace: String

  /** Where the runtime's bundle was loaded from (a file path or URL), or null when the engine does not know. */
  val bundleUrl: String?
    get() = null

  /** The activity the runtime shows in now, or null (background, between activities, a Preview project's runtime). */
  val currentActivity: Activity?

  /**
   * The activity holding the calling surface `rootTag` (a request record's `rootTag`; null or unknown: the current
   * activity). UI thread.
   */
  fun surfaceActivity(rootTag: Double?): Activity? = currentActivity

  /**
   * What shows the system's runtime permission prompt over the current activity (captured now), or null when there is
   * no activity that can ask (the caller answers `no-activity`). The prompter is called on the UI thread.
   */
  fun permissionPrompter(): AstryxPermissionPrompter? = null

  /**
   * Before the work does something under `capability` for this runtime: exactly one of `proceed` or `deny` runs, once.
   * The app's own runtime always proceeds; another runtime is decided by the engine's Preview policy. With none, a
   * runtime that is not the app's is refused (`blocked`): an engine that runs Preview projects answers for them.
   */
  fun checkCapability(capability: PreviewCapability, proceed: () -> Unit, deny: (PreviewDenial) -> Unit, request: ConsentRequest = ConsentRequest(), ask: Boolean = true) {
    if (isApp) proceed() else deny(PreviewDenial.BLOCKED)
  }

  /**
   * Empties the runtime's network caches (the HTTP cache its requests use, and its image memory and disk caches), off the
   * main thread, then calls `done(httpCleared, imagesCleared)` once. An engine with no such caches answers (false, false).
   */
  fun clearNetworkCaches(done: (httpCleared: Boolean, imagesCleared: Boolean) -> Unit) {
    done(false, false)
  }

  /**
   * The engine's own entries for AstryxPlatformInfo's `compat` (H11's self-check): name, whether it holds in this binary,
   * and what it is. None by default.
   */
  val compatChecks: List<Triple<String, Boolean, String>>
    get() = emptyList()

  /** Whether this runtime is the app's own (not a Preview project's, not an unregistered one). */
  val isApp: Boolean
    get() = namespace == StorageSpace.APP

}

/** The main (UI) thread, without an engine: what a work object posts its view and activity work to. */
internal object AstryxMainThread {
  private val handler by lazy { Handler(Looper.getMainLooper()) }

  /** Posts `block` to the main thread's queue (always queued, even from the main thread, as React Native's UiThreadUtil does). */
  fun post(block: () -> Unit) {
    handler.post(block)
  }

  /** Posts `block` to run after `delayMs`. */
  fun postDelayed(delayMs: Long, block: () -> Unit) {
    handler.postDelayed(block, delayMs)
  }

  /** Whether the caller is on the main thread. */
  fun isMain(): Boolean = Looper.getMainLooper() == Looper.myLooper()
}
