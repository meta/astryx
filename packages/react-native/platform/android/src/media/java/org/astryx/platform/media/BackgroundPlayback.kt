// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. What the host must declare before AstryxAudioService may run in the foreground, so
// that a missing declaration is an honest answer (`isBackgroundAvailable()` false, `supports('background')` in
// JavaScript) instead of a service the system refuses. The package's manifest fragment declares the service component
// (merged when the `media` capability is opted in); the permissions are the app's to declare (the config plugin writes
// them from declarations/media.json; a hand-built app adds the two `uses-permission` lines):
// android.permission.FOREGROUND_SERVICE from API 28, and android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK from API
// 34. Without them the framework refuses `startForeground` with a SecurityException ("Permission Denial:
// startForeground … requires …"): Media3 1.11.1 swallows it on API 29+ (Util.setForegroundServiceNotification logs "The
// service must be declared with a foregroundServiceType that includes mediaPlayback" — the wrong diagnosis; measured on
// an API 36 emulator) and the service runs without foreground status, so the system stops it soon after the app leaves
// the foreground while the module had promised background playback; on API 28 nothing catches it and the app dies. The
// twin of AstryxNetwork's ACCESS_NETWORK_STATE rule. Pure logic; JVM-tested (src/media/test).
package org.astryx.platform.media

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

internal object BackgroundPlayback {
  const val FOREGROUND_SERVICE = "android.permission.FOREGROUND_SERVICE"
  const val FOREGROUND_SERVICE_MEDIA_PLAYBACK = "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK"

  /** The merged manifest's declarations the check reads: whether the service component is there, and the `uses-permission` names. */
  data class Declarations(val isServiceDeclared: Boolean, val requestedPermissions: Collection<String>)

  /**
   * The first declaration the host is missing for background playback on an `sdkInt` device, or null when it has them
   * all: the service component, then FOREGROUND_SERVICE (API 28+), then FOREGROUND_SERVICE_MEDIA_PLAYBACK (API 34+).
   * The name is what the one-time log and the README say to add.
   */
  fun missingDeclaration(declarations: Declarations, sdkInt: Int): String? {
    if (!declarations.isServiceDeclared) return "the AstryxAudioService component (the media capability's manifest fragment)"
    if (sdkInt >= 28 && FOREGROUND_SERVICE !in declarations.requestedPermissions) return FOREGROUND_SERVICE
    if (sdkInt >= 34 && FOREGROUND_SERVICE_MEDIA_PLAYBACK !in declarations.requestedPermissions) return FOREGROUND_SERVICE_MEDIA_PLAYBACK
    return null
  }

  /** Whether background playback may be promised: nothing is missing. */
  fun isAvailable(declarations: Declarations, sdkInt: Int): Boolean = missingDeclaration(declarations, sdkInt) == null

  /** This app's declarations, read from the PackageManager (a component or list it cannot answer for counts as absent). */
  fun declarations(context: Context): Declarations {
    val manager = context.packageManager
    val service =
        try {
          manager.getServiceInfo(ComponentName(context, AstryxAudioService::class.java), 0)
          true
        } catch (_: Exception) {
          false
        }
    val requested =
        try {
          manager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions?.toList() ?: emptyList()
        } catch (_: Exception) {
          emptyList()
        }
    return Declarations(service, requested)
  }

  /**
   * One answer per process: the merged manifest cannot change while the app runs, so the PackageManager is asked once —
   * two binder calls otherwise repeated on every `attach` on the main thread and every `isBackgroundAvailable()` on the
   * JavaScript thread. Never invalidated. `read` runs for the first call only; two callers racing on that first call may
   * both read (the same manifest), and their answers agree.
   */
  class ProcessAnswer {
    private class Answer(val missing: String?)

    @Volatile private var answer: Answer? = null

    /** `missingDeclaration` for the declarations `read` answers, on an `sdkInt` device; `read` runs for the first call only. */
    fun missingDeclaration(sdkInt: Int, read: () -> Declarations): String? {
      answer?.let { return it.missing }
      val missing = missingDeclaration(read(), sdkInt)
      answer = Answer(missing)
      return missing
    }
  }

  private val process = ProcessAnswer()

  /** `missingDeclaration` for this app on this device, read from the PackageManager once per process ([ProcessAnswer]). */
  fun missingDeclaration(context: Context): String? = process.missingDeclaration(Build.VERSION.SDK_INT) { declarations(context) }
}
