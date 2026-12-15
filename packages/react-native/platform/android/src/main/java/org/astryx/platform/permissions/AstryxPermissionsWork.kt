// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPermissions' work behind its native seam (the generated AstryxPermissionsModule
// interface), with no engine type: the camera permission's state and its system prompt (shown through the engine's
// permission prompter, AstryxModuleHost), behind the project boundary's `camera` capability. One prompt at a time
// (`busy`); no activity that can ask → `no-activity`; an activity recreated while the prompt is up settles it with the
// state read on resume (the engine calls `onHostResume`). Nothing runs at creation.
//
// `microphone` (named feature `AstryxPermissions.microphone`): android.permission.RECORD_AUDIO with the same states
// (its own "asked before" flag), `hasHardware` PackageManager.FEATURE_MICROPHONE, `not-declared` without the entry (the
// config plugin writes it for the camera capability's `camera.videoAudio`, and when the `microphone` capability is opted
// in). A hosted project's runtime is answered
// `not-allowed`: the microphone is the app's (no consent point, as the audio recorder).
package org.astryx.platform.permissions

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.AstryxPermissionResult
import org.astryx.platform.ProjectCapability
import org.astryx.platform.seam.AstryxPermissionsSeamConstants
import org.astryx.platform.seam.AstryxPermissionsSeamPermissionRequest
import org.astryx.platform.seam.AstryxPermissionsSeamPermissionResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxPermissionsModule as PermissionsSeam

/** A permission this work answers: its manifest entry, the hardware it is for and its "asked before" flag. */
internal enum class AstryxPermissionKind(val wire: String, val permission: String, val feature: String, val askedKey: String) {
  CAMERA("camera", Manifest.permission.CAMERA, PackageManager.FEATURE_CAMERA_ANY, "asked.camera"),
  MICROPHONE("microphone", Manifest.permission.RECORD_AUDIO, PackageManager.FEATURE_MICROPHONE, "asked.microphone");

  companion object {
    fun fromWire(wire: String): AstryxPermissionKind? = values().firstOrNull { it.wire == wire }
  }
}

/** AstryxPermissions' work as its native seam: any engine calls it with typed values, and reports its runtime's resume. */
internal class AstryxPermissionsWork(private val host: AstryxModuleHost) : PermissionsSeam {
  private val context: Context
    get() = host.context

  /** The open prompt's promise and the activity it was shown over (the listener lives on that activity). */
  private var pendingPrompt: AstryxSeamPromise<AstryxPermissionsSeamPermissionResult>? = null
  private var pendingKind: AstryxPermissionKind = AstryxPermissionKind.CAMERA
  private var promptActivity: java.lang.ref.WeakReference<android.app.Activity>? = null

  /** Settles the open prompt once (the listener's answer, or the recreation fallback). */
  private fun settlePrompt(value: AstryxPermissionsSeamPermissionResult) {
    val promise = synchronized(this) {
      val open = pendingPrompt ?: return
      pendingPrompt = null
      promptActivity = null
      prompting = false
      open
    }
    promise.resolve(value)
  }

  // An activity recreated while the prompt was up (rotation, process trim) drops the listener with the old
  // activity, so the prompt never settled and every later request answered `busy`. On a resume in another activity the
  // open prompt settles with the state read then (after a grace for the result's own delivery, which the activity
  // forwards on resume). The engine calls this when its runtime resumes.
  fun onHostResume() {
    val shownOver = synchronized(this) { if (pendingPrompt == null) return else promptActivity?.get() }
    if (shownOver != null && shownOver === host.currentActivity) return
    val kind = synchronized(this) { pendingKind }
    AstryxMainThread.post { android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ settlePrompt(ok(kind, state(kind))) }, RECREATION_GRACE_MS) }
  }

  override fun constants(): AstryxPermissionsSeamConstants = AstryxPermissionsSeamConstants(version = MODULE_VERSION.toDouble())

  override fun get(request: AstryxPermissionsSeamPermissionRequest, promise: AstryxSeamPromise<AstryxPermissionsSeamPermissionResult>) {
    val kind = AstryxPermissionKind.fromWire(request.name) ?: return promise.resolve(error("unknown-permission", "Known permissions: camera, microphone"))
    if (!declared(kind)) return promise.resolve(notDeclared(kind))
    whenAllowed(kind, promise) { promise.resolve(ok(kind, state(kind))) }
  }

  override fun request(request: AstryxPermissionsSeamPermissionRequest, promise: AstryxSeamPromise<AstryxPermissionsSeamPermissionResult>) {
    val kind = AstryxPermissionKind.fromWire(request.name) ?: return promise.resolve(error("unknown-permission", "Known permissions: camera, microphone"))
    // Before the boundary's consent sheet too: there is nothing to consent to in a build that cannot ask.
    if (!declared(kind)) return promise.resolve(notDeclared(kind))
    whenAllowed(kind, promise) { prompt(kind, promise) }
  }

  @Volatile private var prompting = false

  private val preferences
    get() = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

  private fun hasHardware(kind: AstryxPermissionKind): Boolean = context.packageManager.hasSystemFeature(kind.feature)

  private fun state(kind: AstryxPermissionKind): String {
    if (ContextCompat.checkSelfPermission(context, kind.permission) == PackageManager.PERMISSION_GRANTED) return "granted"
    val activity = host.currentActivity
    val rationale = activity != null && ActivityCompat.shouldShowRequestPermissionRationale(activity, kind.permission)
    return classify(granted = false, rationale = rationale, askedBefore = preferences.getBoolean(kind.askedKey, false))
  }

  private fun ok(kind: AstryxPermissionKind, state: String) = AstryxPermissionsSeamPermissionResult(status = "ok", state = state, hasHardware = hasHardware(kind), reason = "", message = "")

  private fun error(reason: String, message: String, hasHardware: Boolean = false) =
      AstryxPermissionsSeamPermissionResult(status = "error", state = "", hasHardware = hasHardware, reason = reason, message = message)

  /**
   * Runs `work` once the project boundary allows the camera for this runtime (core's AstryxCapabilityGate over the
   * registry's capability policy, which the project host's package sets: the table, the project's overrides and trusted
   * origins, a remembered answer, else its consent sheet), else resolves `not-allowed`; a refusal is reported to the
   * project's host (its capability-denied event). The app's own runtime, and every runtime in an app without a policy,
   * pass straight through (as iOS).
   */
  private fun whenAllowed(kind: AstryxPermissionKind, promise: AstryxSeamPromise<AstryxPermissionsSeamPermissionResult>, work: () -> Unit) {
    if (kind == AstryxPermissionKind.MICROPHONE) {
      // The microphone is the app's: a hosted project's runtime has no consent point for it.
      if (!host.isApp) return promise.resolve(error("not-allowed", "A hosted project may not use the microphone", hasHardware = hasHardware(kind)))
      return work()
    }
    host.checkCapability(
        ProjectCapability.CAMERA,
        proceed = work,
        deny = { promise.resolve(error("not-allowed", "This project may not use the camera", hasHardware = hasHardware(kind))) },
    )
  }

  /** Whether the merged manifest asks for the permission (read once per call; cheap). */
  private fun declared(kind: AstryxPermissionKind): Boolean =
      runCatching {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions
          }
          .getOrNull()
          .let { declares(it, kind.permission) }

  private fun notDeclared(kind: AstryxPermissionKind) =
      error(NOT_DECLARED, "${kind.permission} is not declared; ${declareHint(kind)}", hasHardware = hasHardware(kind))

  /** How the app declares it: the camera capability writes CAMERA, and RECORD_AUDIO with its `camera.videoAudio` option. */
  private fun declareHint(kind: AstryxPermissionKind) =
      if (kind == AstryxPermissionKind.MICROPHONE) "set camera.videoAudio (the camera capability's option) or opt the microphone capability in" else "opt the ${kind.wire} capability in"

  private fun prompt(kind: AstryxPermissionKind, promise: AstryxSeamPromise<AstryxPermissionsSeamPermissionResult>) {
    val current = state(kind)
    if (current == "granted" || current == "blocked") return promise.resolve(ok(kind, current))
    val prompter = host.permissionPrompter() ?: return promise.resolve(error("no-activity", "No activity to show the prompt over"))
    val activity = host.currentActivity
    synchronized(this) {
      if (prompting) return promise.resolve(error("busy", "A permission prompt is already showing"))
      prompting = true
      pendingPrompt = promise
      pendingKind = kind
      promptActivity = activity?.let { java.lang.ref.WeakReference(it) }
    }
    preferences.edit().putBoolean(kind.askedKey, true).apply()
    val listener = AstryxPermissionResult { code, _, results ->
      if (code != REQUEST_CODE) return@AstryxPermissionResult false
      val granted = results.isNotEmpty() && results[0] == PackageManager.PERMISSION_GRANTED
      val shown = host.currentActivity
      val rationale = shown != null && ActivityCompat.shouldShowRequestPermissionRationale(shown, kind.permission)
      settlePrompt(ok(kind, classify(granted, rationale, askedBefore = true)))
      true
    }
    AstryxMainThread.post {
      try {
        prompter.request(arrayOf(kind.permission), REQUEST_CODE, listener)
      } catch (error: Exception) {
        settlePrompt(error("error", error.javaClass.simpleName))
      }
    }
  }

  internal companion object {
    const val MODULE_VERSION = 1
    private const val PREFERENCES = "org.astryx.platform.permissions"
    private const val REQUEST_CODE = 0x4153
    private const val RECREATION_GRACE_MS = 600L
    /** The reason a permission the app never declared answers (one token for both platforms). */
    const val NOT_DECLARED = "not-declared"

    /** Whether `requested` (PackageInfo.requestedPermissions) holds `permission` (pure, for the JVM tests). */
    internal fun declares(requested: Array<String>?, permission: String): Boolean = requested?.contains(permission) == true

    /** The state from the platform's answers (pure, for the JVM tests). */
    internal fun classify(granted: Boolean, rationale: Boolean, askedBefore: Boolean): String =
        when {
          granted -> "granted"
          rationale -> "denied"
          askedBefore -> "blocked"
          else -> "undetermined"
        }
  }
}
