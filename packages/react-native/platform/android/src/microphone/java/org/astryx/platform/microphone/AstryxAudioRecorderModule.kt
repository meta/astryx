// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioRecorder on Android: the microphone recorded to a file (the microphone
// capability; spec src/specs/microphone/NativeAstryxAudioRecorder.ts; the iOS twin is
// ios/microphone/AstryxAudioRecorder.mm).
//
// - Recorder: MediaRecorder (MIC source, MPEG-4 container, AAC) into the runtime's AstryxFiles cache
//   (`<cache>/AstryxFiles/<namespace>/recording-<id>.m4a`), every call on one recorder thread. Pause and resume are
//   MediaRecorder's (API 24+). No length or size cap: no max duration or file size is set.
// - Permission: `RECORD_AUDIO` (the app's: the config plugin writes it when `microphone` is opted in; this package
//   declares none). Not in the merged manifest → `not-declared`. States as AstryxPermissions: `granted`, `denied`
//   (refused once, rationale shown), `blocked` (asked before, no rationale: "don't ask again"), `undetermined`. The prompt
//   goes through the current activity's PermissionAwareActivity; one at a time (`busy`); no activity → `no-activity`.
// - Audio focus: transient exclusive focus while recording, given back when it ends. Losing it (a call, another app) and
//   the system silencing this recording (API 29+, AudioRecordingCallback) pause it: `paused` + `interruption`; focus back →
//   `paused` + `interruption-ended` (the app may resume).
// - Route: an input device added or removed (a headset) → the state event says `route` with the routed input's name; it
//   keeps recording.
// - Levels: a main-looper tick every `levelIntervalMs` reads MediaRecorder's largest amplitude since the previous read
//   (a peak; Android gives no average, so `level` is that peak too) and emits `onLevel`. Nothing polls from JavaScript.
// - Background: the app's last started activity stopping (the app left the foreground) finishes the file and keeps it:
//   `stopped` + `background`. Revision 1 asks for no microphone foreground service.
// - Errors: MediaRecorder's error → the file is finished and kept, `stopped` + `no-space` when the cache's volume has
//   (nearly) no room left, else `error`.
// - One recording per process; a finished recording's result is kept for a later `stop` until `cancel` or the module goes
//   away. Invalidation finishes the running recording and keeps its file.
// - A Preview project's runtime: served and self-gated (AstryxPreviewCapabilities' SELF_GATED_MODULES, as the crash
//   reports): its `permission` and `start` answer `not-allowed` (the microphone is the app's; no consent point in revision 1).
// - The work is behind the engine-neutral seam (`seam`, the generated AstryxAudioRecorderModule interface;
//   platform/seam/README.md): React Native's methods decode their request maps into the seam's records and encode the
//   records it settles back into the maps the module always resolved; events reach React Native through its sink.
package org.astryx.platform.microphone

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxAudioRecorderSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxAudioRecorderModule as RecorderSeam
import org.astryx.platform.seam.AstryxAudioRecorderModuleEvents
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderIdRequest
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderPermissionRequest
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderPermissionResult
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderResult
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderStartRequest
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderStartResult
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderStopResult

/** Public: the React Native module `AstryxAudioRecorder`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxAudioRecorderModule(reactContext: ReactApplicationContext) : NativeAstryxAudioRecorderSpec(reactContext) {
  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  /** The module's work, behind its native seam (AstryxAudioRecorderWork): permission, recordings, events. */
  private val work by lazy { AstryxAudioRecorderWork(AstryxReactModuleHost(reactContext)).also { it.eventSink = sink } }

  /** The engine-neutral seam (the generated `AstryxAudioRecorderModule` interface). */
  internal val seam: RecorderSeam get() = work

  // ----- React Native's side: request maps decoded into the seam's records, records encoded into the maps it always resolved -----

  private val sink =
      object : AstryxAudioRecorderModuleEvents {
        override fun onLevel(recordingId: String, level: Double, peak: Double, db: Double, durationMs: Double) =
            emitOnLevel(
                Arguments.createMap().apply {
                  putString("recordingId", recordingId)
                  putDouble("level", level)
                  putDouble("peak", peak)
                  putDouble("db", db)
                  putDouble("durationMs", durationMs)
                })

        override fun onState(recordingId: String, state: String, reason: String, message: String, durationMs: Double, input: String, uri: String, contentType: String, size: Double) =
            emitOnState(
                Arguments.createMap().apply {
                  putString("recordingId", recordingId)
                  putString("state", state)
                  putString("reason", reason)
                  putString("message", message)
                  putDouble("durationMs", durationMs)
                  putString("input", input)
                  putString("uri", uri)
                  putString("contentType", contentType)
                  putDouble("size", size)
                })
      }

  private fun header(status: String, reason: String, message: String): WritableMap =
      Arguments.createMap().apply {
        putString("status", status)
        putString("reason", reason)
        putString("message", message)
      }

  private fun idFrom(request: ReadableMap): AstryxAudioRecorderSeamRecorderIdRequest =
      AstryxAudioRecorderSeamRecorderIdRequest(if (request.hasKey("recordingId")) request.getString("recordingId") ?: "" else "")

  private fun encode(r: AstryxAudioRecorderSeamRecorderResult): WritableMap = header(r.status, r.reason, r.message)

  override fun permission(request: ReadableMap, promise: Promise): Unit =
      seam.permission(
          AstryxAudioRecorderSeamRecorderPermissionRequest(request.hasKey("ask") && request.getBoolean("ask")),
          SeamGlue.promise(promise) { r: AstryxAudioRecorderSeamRecorderPermissionResult ->
            header(r.status, r.reason, r.message).apply {
              putString("state", r.state)
              putBoolean("hasHardware", r.hasHardware)
            }
          })

  override fun start(request: ReadableMap, promise: Promise): Unit =
      seam.start(
          AstryxAudioRecorderSeamRecorderStartRequest(
              recordingId = request.getString("recordingId") ?: "",
              format = request.getString("format") ?: "",
              sampleRate = request.getDouble("sampleRate"),
              channels = request.getDouble("channels"),
              bitRate = request.getDouble("bitRate"),
              levelIntervalMs = request.getDouble("levelIntervalMs"),
          ),
          SeamGlue.promise(promise) { r: AstryxAudioRecorderSeamRecorderStartResult ->
            header(r.status, r.reason, r.message).apply {
              putString("uri", r.uri)
              putString("contentType", r.contentType)
              putString("input", r.input)
            }
          })

  override fun pause(request: ReadableMap, promise: Promise): Unit = seam.pause(idFrom(request), SeamGlue.promise(promise) { r: AstryxAudioRecorderSeamRecorderResult -> encode(r) })

  override fun resume(request: ReadableMap, promise: Promise): Unit = seam.resume(idFrom(request), SeamGlue.promise(promise) { r: AstryxAudioRecorderSeamRecorderResult -> encode(r) })

  override fun stop(request: ReadableMap, promise: Promise): Unit =
      seam.stop(
          idFrom(request),
          SeamGlue.promise(promise) { r: AstryxAudioRecorderSeamRecorderStopResult ->
            header(r.status, r.reason, r.message).apply {
              putString("uri", r.uri)
              putDouble("durationMs", r.durationMs)
              putString("contentType", r.contentType)
              putDouble("size", r.size)
            }
          })

  override fun cancel(request: ReadableMap, promise: Promise): Unit = seam.cancel(idFrom(request), SeamGlue.promise(promise) { r: AstryxAudioRecorderSeamRecorderResult -> encode(r) })

  override fun invalidate() {
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxAudioRecorder"
    const val MODULE_VERSION = AstryxAudioRecorderWork.MODULE_VERSION
  }
}
