// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioRecorder's work behind its native seam (the generated
// AstryxAudioRecorderModule interface), with no engine type: the microphone permission (prompted through the engine's
// permission prompter) and recordings with MediaRecorder (AAC in .m4a) or, for `format: 'wav'`, AudioRecord writing
// 16-bit PCM into a .wav
// (WavRecorder, CaptureEngines.kt) into the runtime's AstryxFiles cache, one at a time, on a worker thread,
// with level ticks, audio focus, silencing and route changes, and a stop when the app goes to the background. Level and
// state events go to the engine's event sink. Only the app's own runtime (its AstryxModuleHost) may record. The engine
// calls `invalidate` when its runtime goes away.
package org.astryx.platform.microphone

import android.Manifest
import android.app.Activity
import android.app.Application
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.AudioRecordingConfiguration
import android.media.MediaMetadataRetriever
import android.media.MediaRecorder
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.io.File
import java.util.concurrent.Executor
import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.AstryxPermissionResult
import org.astryx.platform.permissions.AstryxPermissionsWork
import org.astryx.platform.seam.AstryxAudioRecorderModule as RecorderSeam
import org.astryx.platform.seam.AstryxAudioRecorderModuleEvents
import org.astryx.platform.seam.AstryxAudioRecorderSeamConstants
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderIdRequest
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderPermissionRequest
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderPermissionResult
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderResult
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderStartRequest
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderStartResult
import org.astryx.platform.seam.AstryxAudioRecorderSeamRecorderStopResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.storage.StorageSpace

/** AstryxAudioRecorder's work as its native seam: any engine calls it with typed values and takes events through `eventSink`. */
internal class AstryxAudioRecorderWork(private val host: AstryxModuleHost) : RecorderSeam {
  private val context: Context
    get() = host.context

  /** Where level and state events go: the engine sets it before the first recording. */
  override var eventSink: AstryxAudioRecorderModuleEvents? = null

  override fun constants(): AstryxAudioRecorderSeamConstants = AstryxAudioRecorderSeamConstants(MODULE_VERSION.toDouble())

  override fun permission(request: AstryxAudioRecorderSeamRecorderPermissionRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderPermissionResult>) = askPermission(request.ask, promise)

  override fun start(request: AstryxAudioRecorderSeamRecorderStartRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderStartResult>) = startRecording(request, promise)

  override fun pause(request: AstryxAudioRecorderSeamRecorderIdRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderResult>) = pauseRecording(request.recordingId, promise)

  override fun resume(request: AstryxAudioRecorderSeamRecorderIdRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderResult>) = resumeRecording(request.recordingId, promise)

  override fun stop(request: AstryxAudioRecorderSeamRecorderIdRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderStopResult>) = stopRecording(request.recordingId, promise)

  override fun cancel(request: AstryxAudioRecorderSeamRecorderIdRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderResult>) = cancelRecording(request.recordingId, promise)

  private val thread = HandlerThread("AstryxAudioRecorder").apply { start() }
  private val worker = Handler(thread.looper)
  private val main = Handler(Looper.getMainLooper())
  private val audio = host.context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  /** One recording: running (recorder set) or finished (result set). Touched on the worker thread only. */
  private class Entry(val id: String, val file: File, val options: RecorderOptions) {
    var recorder: CaptureEngine? = null
    var clock: RecordingClock? = null
    var focus: Any? = null
    var recordingCallback: Any? = null
    var levelTick: Runnable? = null
    var result: AstryxAudioRecorderSeamRecorderStopResult? = null
    var resultUri: String = ""
    var resultDurationMs: Double = 0.0
    var resultSize: Double = 0.0
  }

  private val entries = HashMap<String, Entry>()
  private var active: Entry? = null
  @Volatile private var prompting = false
  private var startedActivities = 0

  private val preferences
    get() = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

  // ---- Permission ---------------------------------------------------------------------------------------------------

  private fun isProjectRuntime(): Boolean = !host.isApp

  private fun hasMicrophone(): Boolean = context.packageManager.hasSystemFeature(PackageManager.FEATURE_MICROPHONE)

  private fun declared(): Boolean =
      runCatching {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions
          }
          .getOrNull()
          .let { AstryxPermissionsWork.declares(it, Manifest.permission.RECORD_AUDIO) }

  private fun granted(): Boolean = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

  private fun state(): String {
    if (granted()) return "granted"
    val activity = host.currentActivity
    val rationale = activity != null && ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.RECORD_AUDIO)
    return AstryxPermissionsWork.classify(granted = false, rationale = rationale, askedBefore = preferences.getBoolean(ASKED, false))
  }

  private fun permissionOk(state: String) = AstryxAudioRecorderSeamRecorderPermissionResult("ok", state, hasMicrophone(), "", "")

  private fun permissionError(reason: String, message: String) = AstryxAudioRecorderSeamRecorderPermissionResult("error", "", hasMicrophone(), reason, message)

  private fun askPermission(ask: Boolean, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderPermissionResult>) {
    if (isProjectRuntime()) return promise.resolve(permissionError("not-allowed", "A namespaced runtime may not use the microphone"))
    if (!declared()) return promise.resolve(permissionError(NOT_DECLARED, "${Manifest.permission.RECORD_AUDIO} is not declared; opt the microphone capability in"))
    val current = state()
    if (!ask || current == "granted" || current == "blocked") return promise.resolve(permissionOk(current))
    val prompter = host.permissionPrompter() ?: return promise.resolve(permissionError("no-activity", "No activity to show the prompt over"))
    synchronized(this) {
      if (prompting) return promise.resolve(permissionError("busy", "A permission prompt is already showing"))
      prompting = true
    }
    preferences.edit().putBoolean(ASKED, true).apply()
    val listener = AstryxPermissionResult { code, _, results ->
      if (code != REQUEST_CODE) return@AstryxPermissionResult false
      val isGranted = results.isNotEmpty() && results[0] == PackageManager.PERMISSION_GRANTED
      val shown = host.currentActivity
      val rationale = shown != null && ActivityCompat.shouldShowRequestPermissionRationale(shown, Manifest.permission.RECORD_AUDIO)
      synchronized(this) { prompting = false }
      promise.resolve(permissionOk(AstryxPermissionsWork.classify(isGranted, rationale, askedBefore = true)))
      true
    }
    AstryxMainThread.post {
      try {
        prompter.request(arrayOf(Manifest.permission.RECORD_AUDIO), REQUEST_CODE, listener)
      } catch (error: Exception) {
        synchronized(this) { prompting = false }
        promise.resolve(permissionError("error", error.javaClass.simpleName))
      }
    }
  }

  // ---- Recording ----------------------------------------------------------------------------------------------------

  private fun result(reason: String = "", message: String = "", status: String = if (reason.isEmpty()) "ok" else "error") = AstryxAudioRecorderSeamRecorderResult(status, reason, message)

  private fun startFailure(reason: String, message: String) = AstryxAudioRecorderSeamRecorderStartResult("error", reason, message, "", "", "")

  private fun startRecording(request: AstryxAudioRecorderSeamRecorderStartRequest, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderStartResult>) {
    val (options, invalid) = RecorderOptions.parse(request.recordingId, request.format, request.sampleRate, request.channels, request.bitRate, request.levelIntervalMs)
    if (isProjectRuntime()) return promise.resolve(startFailure("not-allowed", "A namespaced runtime may not use the microphone"))
    if (options == null) return promise.resolve(startFailure("invalid-option", invalid ?: "Invalid option"))
    if (!declared()) return promise.resolve(startFailure(NOT_DECLARED, "${Manifest.permission.RECORD_AUDIO} is not declared; opt the microphone capability in"))
    if (!granted()) return promise.resolve(startFailure("not-granted", "The microphone permission is not granted"))
    if (!hasMicrophone()) return promise.resolve(startFailure("no-input", "No microphone"))
    val namespace = host.namespace
    if (StorageSpace.isUnbound(namespace)) return promise.resolve(startFailure("unavailable", "This runtime has no storage namespace"))
    worker.post { startOnWorker(options, namespace, promise) }
  }

  private fun startOnWorker(options: RecorderOptions, namespace: String, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderStartResult>) {
    if (entries.containsKey(options.recordingId)) return promise.resolve(startFailure("invalid-option", "That recordingId was used"))
    if (active != null) return promise.resolve(startFailure("busy", "Another recording is running"))
    val directory = StorageSpace.filesCacheDir(context, namespace)
    if (!directory.isDirectory && !directory.mkdirs()) return promise.resolve(startFailure(if (directory.parentFile?.usableSpace == 0L) "no-space" else "io", "The cache folder could not be created"))
    val file = File(directory, RecordingNames.fileName(options.recordingId, options.format))
    if (file.exists()) return promise.resolve(startFailure("invalid-option", "That recording's file exists"))
    val entry = Entry(options.recordingId, file, options)
    val recorder: CaptureEngine
    try {
      recorder =
          if (options.format == "wav") {
            WavRecorder(file, options.sampleRate, options.channels) { message -> worker.post { if (active === entry) failActive(message) } }.also { it.start() }
          } else {
            val media = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(context) else @Suppress("DEPRECATION") MediaRecorder()
            try {
              media.setAudioSource(MediaRecorder.AudioSource.MIC)
              media.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
              media.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
              media.setAudioSamplingRate(options.sampleRate)
              media.setAudioChannels(options.channels)
              media.setAudioEncodingBitRate(options.bitRate)
              media.setOutputFile(file.absolutePath)
              media.setOnErrorListener { _, what, extra -> worker.post { if (active === entry) failActive("MediaRecorder error $what/$extra") } }
              media.prepare()
              media.start()
            } catch (error: Exception) {
              runCatching { media.release() }
              throw error
            }
            MediaRecorderEngine(media)
          }
    } catch (error: Exception) {
      file.delete()
      val reason = if (directory.usableSpace < LOW_SPACE_BYTES) "no-space" else "no-input"
      return promise.resolve(startFailure(reason, error.javaClass.simpleName + (error.message?.let { ": $it" } ?: "")))
    }
    entry.recorder = recorder
    entry.clock = RecordingClock(SystemClock.elapsedRealtime())
    entries[entry.id] = entry
    active = entry
    requestFocus(entry)
    watchSilencing(entry, recorder)
    watchForeground()
    watchRoutes()
    if (options.levelIntervalMs > 0) startLevels(entry)
    promise.resolve(AstryxAudioRecorderSeamRecorderStartResult("ok", "", "", android.net.Uri.fromFile(file).toString(), RecordingNames.contentType(options.format), inputName(recorder)))
  }

  private fun inputName(recorder: CaptureEngine?): String = runCatching { recorder?.routedDevice?.productName?.toString() }.getOrNull() ?: ""

  private fun startLevels(entry: Entry) {
    val interval = entry.options.levelIntervalMs
    val tick =
        object : Runnable {
          override fun run() {
            val recorder = entry.recorder ?: return
            if (active !== entry) return
            if (entry.clock?.isPaused == false) {
              val amplitude = runCatching { recorder.maxAmplitude }.getOrDefault(0)
              val db = RecorderLevels.fromAmplitude(amplitude)
              val unit = RecorderLevels.unit(db)
              eventSink?.onLevel(entry.id, unit, unit, db, (entry.clock?.elapsed(SystemClock.elapsedRealtime()) ?: 0L).toDouble())
            }
            worker.postDelayed(this, interval)
          }
        }
    entry.levelTick = tick
    worker.postDelayed(tick, interval)
  }

  private fun emitState(entry: Entry, state: String, reason: String, message: String = "") {
    val stopped = state == "stopped" && entry.result != null
    eventSink?.onState(
        entry.id,
        state,
        reason,
        message,
        if (entry.result != null) entry.resultDurationMs else (entry.clock?.elapsed(SystemClock.elapsedRealtime()) ?: 0L).toDouble(),
        inputName(entry.recorder),
        if (stopped) entry.resultUri else "",
        if (stopped) RecordingNames.contentType(entry.options.format) else "",
        if (stopped) entry.resultSize else 0.0)
  }

  /** Stops the recorder, keeps the file and result, gives focus back. On the worker. */
  private fun finishActive(): Entry? {
    val entry = active ?: return null
    val recorder = entry.recorder
    val elapsed = entry.clock?.elapsed(SystemClock.elapsedRealtime()) ?: 0L
    entry.levelTick?.let { worker.removeCallbacks(it) }
    entry.levelTick = null
    if (recorder != null) {
      unwatchSilencing(entry, recorder)
      // stop() throws when nothing was written (a very short recording): the file is then not playable; keep what is there.
      runCatching { recorder.stop() }
      runCatching { recorder.release() }
    }
    entry.recorder = null
    abandonFocus(entry)
    active = null
    unwatchRoutes()
    val duration = readDurationMs(entry.file) ?: elapsed.toDouble()
    entry.resultUri = android.net.Uri.fromFile(entry.file).toString()
    entry.resultDurationMs = duration
    entry.resultSize = if (entry.file.exists()) entry.file.length().toDouble() else 0.0
    entry.result = AstryxAudioRecorderSeamRecorderStopResult("ok", "", "", entry.resultUri, entry.resultDurationMs, RecordingNames.contentType(entry.options.format), entry.resultSize)
    return entry
  }

  private fun readDurationMs(file: File): Double? {
    if (!file.exists() || file.length() == 0L) return null
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(file.absolutePath)
      retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull()
    } catch (_: Exception) {
      null
    } finally {
      runCatching { retriever.release() }
    }
  }

  private fun failActive(message: String) {
    val directory = active?.file?.parentFile
    val noSpace = directory != null && directory.usableSpace < LOW_SPACE_BYTES
    val entry = finishActive() ?: return
    emitState(entry, "stopped", if (noSpace) "no-space" else "error", message)
  }

  private fun pauseRecording(id: String, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderResult>) {
    worker.post {
      val entry = entries[id] ?: return@post promise.resolve(result("not-found", "No such recording"))
      if (entry !== active) return@post promise.resolve(result("invalid-state", "The recording ended"))
      if (entry.clock?.isPaused == true) return@post promise.resolve(result("invalid-state", "The recording is paused"))
      try {
        entry.recorder?.pause()
      } catch (error: Exception) {
        return@post promise.resolve(result("error", error.javaClass.simpleName))
      }
      entry.clock?.pause(SystemClock.elapsedRealtime())
      promise.resolve(result())
    }
  }

  private fun resumeRecording(id: String, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderResult>) {
    worker.post {
      val entry = entries[id] ?: return@post promise.resolve(result("not-found", "No such recording"))
      if (entry !== active) return@post promise.resolve(result("invalid-state", "The recording ended"))
      if (entry.clock?.isPaused != true) return@post promise.resolve(result("invalid-state", "The recording is not paused"))
      requestFocus(entry)
      try {
        entry.recorder?.resume()
      } catch (error: Exception) {
        return@post promise.resolve(result("no-input", error.javaClass.simpleName))
      }
      runCatching { entry.recorder?.maxAmplitude }
      entry.clock?.resume(SystemClock.elapsedRealtime())
      promise.resolve(result())
    }
  }

  private fun stopRecording(id: String, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderStopResult>) {
    worker.post {
      val entry = entries[id] ?: return@post promise.resolve(AstryxAudioRecorderSeamRecorderStopResult("error", "not-found", "No such recording", "", 0.0, "", 0.0))
      if (entry === active) finishActive()
      promise.resolve(AstryxAudioRecorderSeamRecorderStopResult("ok", "", "", entry.resultUri, entry.resultDurationMs, RecordingNames.contentType(entry.options.format), entry.resultSize))
    }
  }

  private fun cancelRecording(id: String, promise: AstryxSeamPromise<AstryxAudioRecorderSeamRecorderResult>) {
    worker.post {
      val entry = entries[id] ?: return@post promise.resolve(result("not-found", "No such recording"))
      if (entry === active) finishActive()
      entry.file.delete()
      entries.remove(id)
      promise.resolve(result())
    }
  }

  // ---- Focus, silencing, routes, foreground -------------------------------------------------------------------------

  private val focusListener =
      AudioManager.OnAudioFocusChangeListener { change ->
        worker.post {
          val entry = active ?: return@post
          when (change) {
            AudioManager.AUDIOFOCUS_LOSS,
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT,
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> interrupt(entry)
            AudioManager.AUDIOFOCUS_GAIN -> if (entry.clock?.isPaused == true) emitState(entry, "paused", "interruption-ended")
          }
        }
      }

  private fun interrupt(entry: Entry) {
    if (entry.clock?.isPaused == true) return
    runCatching { entry.recorder?.pause() }
    entry.clock?.pause(SystemClock.elapsedRealtime())
    emitState(entry, "paused", "interruption")
  }

  private fun requestFocus(entry: Entry) {
    if (Build.VERSION.SDK_INT < 26) {
      @Suppress("DEPRECATION") runCatching { audio.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE) }
      return
    }
    val focus =
        (entry.focus as? AudioFocusRequest)
            ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setOnAudioFocusChangeListener(focusListener, worker)
                .build()
    entry.focus = focus
    runCatching { audio.requestAudioFocus(focus) }
  }

  private fun abandonFocus(entry: Entry) {
    if (Build.VERSION.SDK_INT < 26) {
      @Suppress("DEPRECATION") runCatching { audio.abandonAudioFocus(focusListener) }
      return
    }
    (entry.focus as? AudioFocusRequest)?.let { runCatching { audio.abandonAudioFocusRequest(it) } }
    entry.focus = null
  }

  private fun watchSilencing(entry: Entry, recorder: CaptureEngine) {
    if (Build.VERSION.SDK_INT < 29) return
    val callback =
        object : AudioManager.AudioRecordingCallback() {
          override fun onRecordingConfigChanged(configs: MutableList<AudioRecordingConfiguration>?) {
            val silenced = configs?.firstOrNull()?.isClientSilenced == true
            if (silenced) worker.post { if (active === entry) interrupt(entry) }
          }
        }
    recorder.registerAudioRecordingCallback(Executor { worker.post(it) }, callback)
    entry.recordingCallback = callback
  }

  private fun unwatchSilencing(entry: Entry, recorder: CaptureEngine) {
    if (Build.VERSION.SDK_INT < 29) return
    (entry.recordingCallback as? AudioManager.AudioRecordingCallback)?.let { runCatching { recorder.unregisterAudioRecordingCallback(it) } }
    entry.recordingCallback = null
  }

  private val deviceCallback =
      object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) = routeChanged(addedDevices)

        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) = routeChanged(removedDevices)
      }
  private var watchingRoutes = false
  /** The first callback after registering lists every present device: not a change. */
  private var routesPrimed = false

  private fun routeChanged(devices: Array<out AudioDeviceInfo>?) {
    if (devices.isNullOrEmpty() || devices.none { it.isSource }) return
    worker.post {
      if (!routesPrimed) {
        routesPrimed = true
        return@post
      }
      val entry = active ?: return@post
      emitState(entry, if (entry.clock?.isPaused == true) "paused" else "recording", "route")
    }
  }

  private fun watchRoutes() {
    if (watchingRoutes) return
    watchingRoutes = true
    routesPrimed = false
    audio.registerAudioDeviceCallback(deviceCallback, worker)
  }

  private fun unwatchRoutes() {
    if (!watchingRoutes) return
    watchingRoutes = false
    audio.unregisterAudioDeviceCallback(deviceCallback)
  }

  private var lifecycleCallbacks: Application.ActivityLifecycleCallbacks? = null

  /** Counts started activities (main thread); the count reaching 0 is the app leaving the foreground. */
  private fun watchForeground() {
    if (lifecycleCallbacks != null) return
    main.post {
      if (lifecycleCallbacks != null) return@post
      val application = context.applicationContext as? Application ?: return@post
      // Registered while recording, so the current activity is started: count it.
      startedActivities = if (host.currentActivity != null) 1 else 0
      val callbacks =
          object : Application.ActivityLifecycleCallbacks {
            override fun onActivityStarted(activity: Activity) {
              startedActivities += 1
            }

            override fun onActivityStopped(activity: Activity) {
              startedActivities = (startedActivities - 1).coerceAtLeast(0)
              if (startedActivities == 0 && !activity.isChangingConfigurations) worker.post { backgrounded() }
            }

            override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?): Unit = Unit

            override fun onActivityResumed(activity: Activity): Unit = Unit

            override fun onActivityPaused(activity: Activity): Unit = Unit

            override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle): Unit = Unit

            override fun onActivityDestroyed(activity: Activity): Unit = Unit
          }
      application.registerActivityLifecycleCallbacks(callbacks)
      lifecycleCallbacks = callbacks
    }
  }

  private fun backgrounded() {
    val entry = finishActive() ?: return
    emitState(entry, "stopped", "background")
  }

  /** The runtime went away: the running recording finishes, the worker thread ends. */
  fun invalidate() {
    worker.post {
      finishActive()
      entries.clear()
    }
    main.post {
      val application = context.applicationContext as? Application
      lifecycleCallbacks?.let { application?.unregisterActivityLifecycleCallbacks(it) }
      lifecycleCallbacks = null
    }
    thread.quitSafely()
  }

  internal companion object {
    const val MODULE_VERSION = 1
    const val NOT_DECLARED = "not-declared"
    private const val PREFERENCES = "org.astryx.platform.microphone"
    private const val ASKED = "asked.microphone"
    private const val REQUEST_CODE = 0x4154
    /** Below this much free space a MediaRecorder failure is read as the disk filling. */
    private const val LOW_SPACE_BYTES = 1L shl 20
  }
}
