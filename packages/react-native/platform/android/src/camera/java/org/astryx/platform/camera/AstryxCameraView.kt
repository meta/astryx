// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Android half of the Astryx camera view: a CameraX PreviewView with photo capture,
// as the Fabric component `AstryxCameraView` (codegen spec src/specs/AstryxCameraViewNativeComponent.ts; manager
// AstryxCameraViewManager.kt). Built for arm64 Release; code detection was checked on an emulator's virtual-scene camera
// (a QR code on a poster in the scene).
//
// - Session: ProcessCameraProvider binds a Preview (into the PreviewView, COMPATIBLE mode: a TextureView, which keeps
//   React Native's view order and clipping) and an ImageCapture (minimise latency) to the current activity's
//   lifecycle (ReactActivity is an AppCompatActivity, so a LifecycleOwner): CameraX pauses with the activity. The view
//   binds when it is attached and `isActive`, and unbinds only its own use cases when detached.
// - Facing: the default back or front camera selector; a change rebinds.
// - Zoom: CameraX's zoom ratio is already the display zoom (1 = the main wide lens; below 1 on a logical multi-camera
//   with an ultra-wide), clamped to ZoomState's range, which `ready` reports.
// - Flash: ImageCapture's flash mode (auto/on/off). Torch: CameraControl.enableTorch, where there is a flash unit.
// - Focus: PreviewView's metering point factory at the touch point (dp → px), auto focus and auto exposure, cancelled
//   back to continuous after 5 s (FocusMeteringAction's auto-cancel).
// - Gestures (feature `gestures`): with `isPinchToZoomEnabled` a ScaleGestureDetector sets the zoom ratio on the UI
//   thread (each step's scale × the current zoom, clamped to ZoomState's range) and `onZoomChange` reports the settled
//   zoom when the pinch ends; with `isTapToFocusEnabled` a single tap focuses there as `focus` does and `onTapToFocus`
//   reports the point (dp). Only a touch that starts on the preview itself (no React child under it) feeds them; React
//   Native's root still sees every touch, so JavaScript touch handling is unchanged. The `zoom` prop is applied only when
//   it changes (the seam sets changed props only), so a re-render never undoes a pinch.
//   a11y-alternative: the `zoom` prop and the `focus` command do the same without a gesture (an app's zoom buttons, an
//   adjustable viewfinder whose increment/decrement steps the zoom and whose activate focuses).
// - Preview projects (W2b): the session also needs the boundary's `camera` capability (asked when it starts; refused:
//   `denied`).
// - Permission: the view needs CAMERA granted before it binds (React Native's PermissionsAndroid in JS asks; the
//   library's CameraView does that); without it the view reports `denied`. A device with no camera reports
//   `unavailable`.
// - Codes: with `codeTypes` set, a third use case, ImageAnalysis (4:3 like the preview, about 1280×960, keep only the
//   latest frame), runs CodeAnalyzer (ZXing) on a background thread. The scan region (dp) is mapped into the analysis
//   buffer, and decoded corners back to the view, with CameraX's CoordinateTransform between the analysis frame's
//   transform (ImageProxyTransformFactory) and PreviewView's output transform. `onCodesScanned` at most every 100 ms;
//   an empty list once 300 ms pass without a code. Turning detection on or off rebinds the use cases.
// - Photo: takePicture to <cache>/astryx-camera-<uuid>.jpg with the display's rotation as the target rotation (front
//   photos flipped like the preview); `onPhoto` reports the file URL and the size with the EXIF orientation applied.
// - Video (feature `video`; androidx.camera:camera-video, the same CameraX release): `mode` `video` binds a
//   VideoCapture<Recorder> (FHD, else the closest lower quality) beside the preview and photo use cases (front
//   mirrored, the display's rotation); a mode change rebinds (after a running recording ends). `startRecording` records
//   to <cache>/astryx-camera-<uuid>.mp4 with the duration and size limits given (0 = none), with sound unless `isMuted`
//   (`startRecordingWithOptions` carries its own mute choice instead of the prop: feature `record-options`)
//   — only when the app opted video's sound in (the `<application>` meta-data org.astryx.platform.camera.videoAudio,
//   which the config plugin writes with RECORD_AUDIO for the camera capability's `camera.videoAudio`; without it every
//   take is silent, never `microphone-required`: CameraVideoAudio.kt), RECORD_AUDIO is granted (the view never asks)
//   and the view is the app's own (a Preview project's runtime never records sound); otherwise `microphone-required`. `onRecording`: `started`, then `finished` (the file,
//   its duration, displayed size, whether it has sound, and `stop`, `max-duration` or `max-file-size`) or `failed`.
// Not built: extensions (HDR, night, bokeh), RAW, pausing a recording and camera-state error recovery beyond reporting
// `error`.
package org.astryx.platform.camera

import org.astryx.platform.AstryxCapabilityGate
import org.astryx.platform.PreviewCapability
import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.graphics.PointF
import android.graphics.Rect
import android.graphics.RectF
import android.os.SystemClock
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.Surface
import android.widget.FrameLayout
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.UseCase
import androidx.camera.core.UseCaseGroup
import androidx.camera.core.MirrorMode
import androidx.camera.video.FallbackStrategy
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.camera.view.transform.CoordinateTransform
import androidx.camera.view.transform.ImageProxyTransformFactory
import androidx.camera.view.transform.OutputTransform
import android.util.Size
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import java.io.File
import java.util.UUID
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.astryx.platform.LogRedaction
import org.astryx.platform.storage.StorageNamespace
import org.astryx.platform.seam.AstryxCameraViewEvents
import org.astryx.platform.seam.AstryxCameraViewHost
import org.astryx.platform.seam.AstryxCameraViewSeamCameraCodesEventCodesItem
import org.astryx.platform.seam.AstryxCameraViewSeamCameraCodesEventCodesItemCornersItem
import org.astryx.platform.seam.AstryxCameraViewSeamCameraScanRegion
import org.astryx.platform.seam.AstryxCameraViewSeamFacing
import org.astryx.platform.seam.AstryxCameraViewSeamFlash
import org.astryx.platform.seam.AstryxCameraViewSeamMode

/** The display zoom one pinch step sets: the current zoom × the step's scale, within the camera's range (1 without one). */
internal fun pinchZoom(current: Double, scaleFactor: Double, min: Double, max: Double): Double {
  val low = if (min > 0) min else 1.0
  val high = maxOf(low, max)
  val start = if (current > 0) current else 1.0
  val scale = if (scaleFactor > 0) scaleFactor else 1.0
  return (start * scale).coerceIn(low, high)
}

/** Code events: at most one per interval; an empty list once no code has been decoded for the lost delay. */
private const val CODE_INTERVAL_MS = 100L
private const val CODE_LOST_MS = 300L

/** Public: the view `AstryxCameraViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
@SuppressLint("ViewConstructor")
public class AstryxCameraView(private val reactContext: ThemedReactContext) : FrameLayout(reactContext) {
  private val previewView =
      PreviewView(reactContext).apply {
        implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        scaleType = PreviewView.ScaleType.FILL_CENTER
      }
  private var provider: ProcessCameraProvider? = null
  private var camera: Camera? = null
  private var preview: Preview? = null
  private var imageCapture: ImageCapture? = null
  private var imageAnalysis: ImageAnalysis? = null
  private var videoCapture: VideoCapture<Recorder>? = null
  private var isBinding = false

  // Video: the mode and mute as set, the mode the use cases are bound in, the running recording.
  private var isVideoMode = false
  private var isMuted = false
  private var boundVideoMode = false
  private var recording: Recording? = null
  private var recordingId = 0

  // Codes.
  private var codeTypes: List<String> = emptyList()
  private var scanRegion = RectF()
  private var analysisExecutor: ExecutorService? = null
  private val analyzer = CodeAnalyzer { image, code -> onFrameDecoded(image, code) }
  private val transformFactory = ImageProxyTransformFactory().apply { isUsingRotationDegrees = true; isUsingCropRect = true }
  /** The latest analysis frame's transform, crop rect and rotation (the upright space CoordinateTransform uses). */
  @Volatile private var lastFrame: AnalysisFrame? = null
  private var lastCodesAt = 0L
  private var hasCodes = false
  private val codesLost = Runnable { if (hasCodes) emitCodes(emptyList()) }

  private var facing = "back"
  private var zoom = 1.0
  private var flash = "auto"
  private var torch = false
  private var isActive = true

  // Gestures: whether each is on, and whether the current touch started on the preview itself.
  private var isPinchEnabled = false
  private var isTapEnabled = false
  private var touchOnPreview = false
  private var isPinching = false
  private val scaleDetector =
      ScaleGestureDetector(
          reactContext,
          object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
              if (!isPinchEnabled || camera == null) return false
              isPinching = true
              parent?.requestDisallowInterceptTouchEvent(true)
              return true
            }

            override fun onScale(detector: ScaleGestureDetector): Boolean {
              val state = camera?.cameraInfo?.zoomState?.value ?: return false
              zoom = pinchZoom(zoom, detector.scaleFactor.toDouble(), state.minZoomRatio.toDouble(), state.maxZoomRatio.toDouble())
              applyZoom()
              return true
            }

            override fun onScaleEnd(detector: ScaleGestureDetector) {
              isPinching = false
              host.eventSink?.onZoomChange(zoom)
            }
          },
      )
  private val tapDetector =
      GestureDetector(
          reactContext,
          object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(event: MotionEvent): Boolean = true

            override fun onSingleTapUp(event: MotionEvent): Boolean {
              if (!isTapEnabled || isPinching || camera == null) return false
              val density = resources.displayMetrics.density
              val x = event.x / density
              val y = event.y / density
              focus(x, y)
              host.eventSink?.onTapToFocus(x.toDouble(), y.toDouble())
              return true
            }
          },
      )

  init {
    setBackgroundColor(android.graphics.Color.BLACK)
    addView(previewView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  // React Native lays out its own views; a native child that asks for layout later (PreviewView swapping in its
  // TextureView) would never be measured. Measure and lay out on the next frame, the usual third-party view fix.
  private val measureAndLayout = Runnable {
    measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    layout(left, top, right, bottom)
  }

  override fun requestLayout() {
    super.requestLayout()
    post(measureAndLayout)
  }

  /** Whether a React child (anything but the preview) is under the point: its touches are its own. */
  private fun isOnReactChild(x: Float, y: Float): Boolean {
    for (index in childCount - 1 downTo 0) {
      val child = getChildAt(index)
      if (child === previewView || child.visibility != VISIBLE) continue
      if (x >= child.left && x < child.right && y >= child.top && y < child.bottom) return true
    }
    return false
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    val handled = super.dispatchTouchEvent(event)
    if (!isPinchEnabled && !isTapEnabled) return handled
    if (event.actionMasked == MotionEvent.ACTION_DOWN) touchOnPreview = !isOnReactChild(event.x, event.y)
    if (!touchOnPreview) return handled
    // A second finger on the preview is a pinch: from now on no enclosing view (a pager, a scroller, a sheet) may take
    // the touch, before any of them reads the fingers' first moves as its own drag.
    if (isPinchEnabled && event.actionMasked == MotionEvent.ACTION_POINTER_DOWN) parent?.requestDisallowInterceptTouchEvent(true)
    if (isPinchEnabled) scaleDetector.onTouchEvent(event)
    if (isTapEnabled) tapDetector.onTouchEvent(event)
    // Keep receiving this touch's moves and lift (React Native's root dispatches JavaScript touches on its own).
    return true
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    start()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    unbind()
  }

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that runs this view's setter, the
   * commands take a photo and focus; the view sends its events to `eventSink`.
   */
  internal val host: AstryxCameraViewHost =
      object : AstryxCameraViewHost {
        override var facing: AstryxCameraViewSeamFacing = AstryxCameraViewSeamFacing.BACK
          set(value) {
            field = value
            this@AstryxCameraView.setFacing(value.wire)
          }

        override var zoom: Double = 1.0
          set(value) {
            field = value
            this@AstryxCameraView.setZoom(value)
          }

        override var flash: AstryxCameraViewSeamFlash = AstryxCameraViewSeamFlash.AUTO
          set(value) {
            field = value
            this@AstryxCameraView.setFlash(value.wire)
          }

        override var torch: Boolean = false
          set(value) {
            field = value
            this@AstryxCameraView.setTorch(value)
          }

        override var isActive: Boolean = false
          set(value) {
            field = value
            this@AstryxCameraView.setIsActive(value)
          }

        override var codeTypes: List<String> = emptyList()
          set(value) {
            field = value
            this@AstryxCameraView.setCodeTypes(value)
          }

        override var scanRegion: AstryxCameraViewSeamCameraScanRegion? = null
          set(value) {
            field = value
            this@AstryxCameraView.setScanRegion(value?.x ?: 0.0, value?.y ?: 0.0, value?.width ?: 0.0, value?.height ?: 0.0)
          }

        override var isPinchToZoomEnabled: Boolean = false
          set(value) {
            field = value
            this@AstryxCameraView.isPinchEnabled = value
          }

        override var isTapToFocusEnabled: Boolean = false
          set(value) {
            field = value
            this@AstryxCameraView.isTapEnabled = value
          }

        override var mode: AstryxCameraViewSeamMode = AstryxCameraViewSeamMode.PHOTO
          set(value) {
            field = value
            this@AstryxCameraView.setVideoMode(value == AstryxCameraViewSeamMode.VIDEO)
          }

        override var isMuted: Boolean = false
          set(value) {
            field = value
            this@AstryxCameraView.isMuted = value
          }

        override var eventSink: AstryxCameraViewEvents? = null

        override fun takePhoto(requestId: Int) = this@AstryxCameraView.takePhoto(requestId)

        override fun focus(x: Double, y: Double) = this@AstryxCameraView.focus(x.toFloat(), y.toFloat())

        override fun startRecording(requestId: Int, maxDurationMs: Double, maxFileSizeBytes: Double) =
            this@AstryxCameraView.startRecording(requestId, maxDurationMs, maxFileSizeBytes)

        override fun startRecordingWithOptions(requestId: Int, maxDurationMs: Double, maxFileSizeBytes: Double, isMuted: Boolean) =
            this@AstryxCameraView.startRecording(requestId, maxDurationMs, maxFileSizeBytes, muted = isMuted)

        override fun stopRecording() = this@AstryxCameraView.stopRecording()
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxCameraViewEvents {
    override fun onCameraState(state: String, message: String, minZoom: Double, maxZoom: Double, hasFlash: Boolean, hasTorch: Boolean, hasUltraWide: Boolean) {
      val data =
          Arguments.createMap().apply {
            putString("state", state)
            putString("message", message)
            putDouble("minZoom", minZoom)
            putDouble("maxZoom", maxZoom)
            putBoolean("hasFlash", hasFlash)
            putBoolean("hasTorch", hasTorch)
            putBoolean("hasUltraWide", hasUltraWide)
          }
      dispatch(CameraEvent.STATE, data)
    }

    override fun onPhoto(requestId: Int, uri: String, width: Double, height: Double, error: String) {
      val data =
          Arguments.createMap().apply {
            putInt("requestId", requestId)
            putString("uri", uri)
            putDouble("width", width)
            putDouble("height", height)
            putString("error", error)
          }
      dispatch(CameraEvent.PHOTO, data)
    }

    override fun onCodesScanned(codes: List<AstryxCameraViewSeamCameraCodesEventCodesItem>) {
      val list = Arguments.createArray()
      for (code in codes) {
        val points = Arguments.createArray()
        for (corner in code.corners) {
          points.pushMap(Arguments.createMap().apply {
            putDouble("x", corner.x)
            putDouble("y", corner.y)
          })
        }
        list.pushMap(Arguments.createMap().apply {
          putString("value", code.value)
          putString("type", code.type)
          putArray("corners", points)
        })
      }
      dispatch(CameraEvent.CODES, Arguments.createMap().apply { putArray("codes", list) })
    }

    override fun onZoomChange(zoom: Double) {
      dispatch(CameraEvent.ZOOM, Arguments.createMap().apply { putDouble("zoom", zoom) })
    }

    override fun onTapToFocus(x: Double, y: Double) {
      dispatch(CameraEvent.TAP, Arguments.createMap().apply {
        putDouble("x", x)
        putDouble("y", y)
      })
    }

    override fun onRecording(requestId: Int, state: String, uri: String, durationMs: Double, width: Double, height: Double, hasAudio: Boolean, stoppedBy: String, reason: String, error: String) {
      val data =
          Arguments.createMap().apply {
            putInt("requestId", requestId)
            putString("state", state)
            putString("uri", uri)
            putDouble("durationMs", durationMs)
            putDouble("width", width)
            putDouble("height", height)
            putBoolean("hasAudio", hasAudio)
            putString("stoppedBy", stoppedBy)
            putString("reason", reason)
            putString("error", error)
          }
      dispatch(CameraEvent.RECORDING, data)
    }
  }

  // Props (AstryxCameraViewManager).
  internal fun setFacing(value: String?) {
    val next = if (value == "front") "front" else "back"
    if (next == facing) return
    facing = next
    if (camera != null) rebind()
  }

  internal fun setZoom(value: Double) {
    zoom = if (value > 0) value else 1.0
    applyZoom()
  }

  internal fun setFlash(value: String?) {
    flash = value ?: "auto"
    imageCapture?.flashMode = flashMode()
  }

  internal fun setTorch(value: Boolean) {
    torch = value
    applyTorch()
  }

  internal fun setCodeTypes(value: List<String>) {
    if (value == codeTypes) return
    val wasScanning = codeTypes.isNotEmpty()
    codeTypes = value
    analyzer.types = value
    if (value.isEmpty() && hasCodes) emitCodes(emptyList())
    // The analysis use case is bound only while detection is on.
    if (camera != null && wasScanning != value.isNotEmpty()) rebind()
  }

  internal fun setScanRegion(x: Double, y: Double, width: Double, height: Double) {
    scanRegion = RectF(x.toFloat(), y.toFloat(), (x + width).toFloat(), (y + height).toFloat())
    updateBufferRegion()
  }

  internal fun setIsActive(value: Boolean) {
    if (value == isActive) return
    isActive = value
    if (isActive) start() else unbind()
  }

  internal fun setVideoMode(value: Boolean) {
    if (value == isVideoMode) return
    isVideoMode = value
    // The use cases follow once no recording runs (a running one keeps its use case until it ends).
    if (camera != null && recording == null) rebind()
  }

  // Video.
  /** The app's opt-in to video sound (CameraVideoAudio): without it every take is silent. */
  private val videoAudio: Boolean by lazy { CameraVideoAudio.optedIn(reactContext) }

  /** Whether sound may be recorded here: RECORD_AUDIO granted (never asked for) and the app's own runtime. */
  private fun microphoneUsable(): Boolean =
      ContextCompat.checkSelfPermission(reactContext, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED &&
          StorageNamespace.of(reactContext) == "app"

  private fun failRecording(requestId: Int, reason: String, error: String) {
    host.eventSink?.onRecording(requestId, "failed", "", 0.0, 0.0, 0.0, false, "", reason, error)
  }

  @SuppressLint("MissingPermission")
  /**
   * One recording. [muted]: the mute choice; the `isMuted` prop unless the command carries one (startRecordingWithOptions,
   * feature `record-options`: a view command can run before its commit's prop mount, so a take asked for in the same
   * commit as an `isMuted` change must not read the prop). CameraX chooses audio per recording, so nothing rebinds.
   */
  internal fun startRecording(requestId: Int, maxDurationMs: Double, maxFileSizeBytes: Double, muted: Boolean = isMuted) {
    val capture = videoCapture
    if (camera == null) return failRecording(requestId, "not-ready", "camera not ready")
    if (recording != null) return failRecording(requestId, "already-recording", "a recording is already running")
    if (!isVideoMode || capture == null || !boundVideoMode) return failRecording(requestId, "not-video-mode", "the camera is not in video mode")
    val withAudio = CameraVideoAudio.withAudio(videoAudio, muted)
    if (CameraVideoAudio.microphoneRequired(videoAudio, muted, withAudio && microphoneUsable())) return failRecording(requestId, "microphone-required", "sound needs the microphone permission (or isMuted)")
    capture.targetRotation = display?.rotation ?: Surface.ROTATION_0
    val file = File(reactContext.cacheDir, "astryx-camera-${UUID.randomUUID()}.mp4")
    val options =
        FileOutputOptions.Builder(file)
            .apply {
              if (maxDurationMs > 0) setDurationLimitMillis(maxDurationMs.toLong())
              if (maxFileSizeBytes > 0) setFileSizeLimit(maxFileSizeBytes.toLong())
            }
            .build()
    val pending = capture.output.prepareRecording(reactContext, options).let { if (withAudio) it.withAudioEnabled() else it }
    recordingId = requestId
    recording =
        try {
          pending.start(ContextCompat.getMainExecutor(reactContext)) { event -> onRecordEvent(requestId, file, withAudio, event) }
        } catch (error: Exception) {
          failRecording(requestId, "record-failed", LogRedaction.result(error.message ?: "recording failed"))
          null
        }
  }

  internal fun stopRecording() {
    recording?.stop()
  }

  private fun onRecordEvent(requestId: Int, file: File, withAudio: Boolean, event: VideoRecordEvent) {
    when (event) {
      is VideoRecordEvent.Start -> host.eventSink?.onRecording(requestId, "started", "", 0.0, 0.0, 0.0, withAudio, "", "", "")
      is VideoRecordEvent.Finalize -> {
        if (recordingId == requestId) recording = null
        val stoppedBy =
            when (event.error) {
              VideoRecordEvent.Finalize.ERROR_NONE -> "stop"
              VideoRecordEvent.Finalize.ERROR_DURATION_LIMIT_REACHED -> "max-duration"
              VideoRecordEvent.Finalize.ERROR_FILE_SIZE_LIMIT_REACHED -> "max-file-size"
              else -> null
            }
        if (stoppedBy == null || !file.exists()) {
          file.delete()
          failRecording(requestId, "record-failed", LogRedaction.result(event.cause?.message ?: "recording failed (${event.error})"))
        } else {
          val facts = movieFacts(file)
          host.eventSink?.onRecording(
              requestId, "finished", Uri.fromFile(file).toString(), event.recordingStats.recordedDurationNanos / 1_000_000.0, facts.first, facts.second, withAudio, stoppedBy, "", "")
        }
        // A mode change made while recording.
        if (camera != null && boundVideoMode != isVideoMode) rebind()
      }
      else -> Unit
    }
  }

  /** A movie's displayed size (its rotation applied). */
  private fun movieFacts(file: File): Pair<Double, Double> {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(file.absolutePath)
      val width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toDoubleOrNull() ?: 0.0
      val height = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toDoubleOrNull() ?: 0.0
      val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
      if (rotation == 90 || rotation == 270) height to width else width to height
    } catch (error: Exception) {
      0.0 to 0.0
    } finally {
      runCatching { retriever.release() }
    }
  }

  // Commands.
  internal fun focus(x: Float, y: Float) {
    val control = camera?.cameraControl ?: return
    val density = resources.displayMetrics.density
    val point = previewView.meteringPointFactory.createPoint(x * density, y * density)
    val action =
        FocusMeteringAction.Builder(point, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
            .setAutoCancelDuration(5, TimeUnit.SECONDS)
            .build()
    control.startFocusAndMetering(action)
  }

  internal fun takePhoto(requestId: Int) {
    val capture = imageCapture
    if (capture == null || camera == null) {
      emitPhoto(requestId, null, 0.0, 0.0, "camera not ready")
      return
    }
    capture.targetRotation = display?.rotation ?: Surface.ROTATION_0
    val file = File(reactContext.cacheDir, "astryx-camera-${UUID.randomUUID()}.jpg")
    val metadata = ImageCapture.Metadata().apply { isReversedHorizontal = facing == "front" }
    val options = ImageCapture.OutputFileOptions.Builder(file).setMetadata(metadata).build()
    capture.takePicture(
        options,
        ContextCompat.getMainExecutor(reactContext),
        object : ImageCapture.OnImageSavedCallback {
          override fun onImageSaved(output: ImageCapture.OutputFileResults) {
            val (width, height) = displayedSize(file)
            emitPhoto(requestId, Uri.fromFile(file).toString(), width, height, null)
          }

          override fun onError(exception: ImageCaptureException) {
            emitPhoto(requestId, null, 0.0, 0.0, exception.message ?: "capture failed")
          }
        },
    )
  }

  // Session.
  private fun start() {
    if (!isActive || !isAttachedToWindow || isBinding || camera != null) return
    val packages = reactContext.packageManager
    if (!packages.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
      emitState("unavailable", "no camera on this device")
      return
    }
    if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
      emitState("denied", "camera permission not granted")
      return
    }
    // The Preview boundary (W2b): in a project's runtime the session needs `camera`, asked when it starts (never at
    // mount); refused, the view reports `denied` and stays dark. The app's runtime goes ahead.
    isBinding = true
    AstryxCapabilityGate.check(
        reactContext,
        PreviewCapability.CAMERA,
        proceed = { post { openSession() } },
        deny = {
          post {
            isBinding = false
            emitState("denied", "this Preview project may not use the camera")
          }
        },
    )
  }

  private fun openSession() {
    if (!isActive || !isAttachedToWindow || camera != null) {
      isBinding = false
      return
    }
    emitState("starting", "")
    val future = ProcessCameraProvider.getInstance(reactContext)
    future.addListener(
        {
          isBinding = false
          try {
            provider = future.get()
            bind()
          } catch (error: Exception) {
            emitState("error", LogRedaction.result(error.message ?: "the camera could not start"))
          }
        },
        ContextCompat.getMainExecutor(reactContext),
    )
  }

  private fun selector(provider: ProcessCameraProvider): CameraSelector? {
    val wanted = if (facing == "front") CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
    val other = if (facing == "front") CameraSelector.DEFAULT_BACK_CAMERA else CameraSelector.DEFAULT_FRONT_CAMERA
    return listOf(wanted, other).firstOrNull { runCatching { provider.hasCamera(it) }.getOrDefault(false) }
  }

  private fun bind() {
    val provider = provider ?: return
    if (!isActive || !isAttachedToWindow) return
    val owner = reactContext.currentActivity as? LifecycleOwner
    if (owner == null) {
      emitState("error", "no activity lifecycle to bind the camera to")
      return
    }
    val selector = selector(provider)
    if (selector == null) {
      emitState("unavailable", "no camera on this device")
      return
    }
    val nextPreview = Preview.Builder().build().also { it.surfaceProvider = previewView.surfaceProvider }
    val nextCapture =
        ImageCapture.Builder()
            .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
            .setFlashMode(flashMode())
            .build()
    val nextAnalysis = if (codeTypes.isNotEmpty()) buildAnalysis() else null
    val nextVideo =
        if (isVideoMode) {
          val recorder = Recorder.Builder().setQualitySelector(QualitySelector.from(Quality.FHD, FallbackStrategy.lowerQualityOrHigherThan(Quality.FHD))).build()
          VideoCapture.Builder(recorder).setMirrorMode(MirrorMode.MIRROR_MODE_ON_FRONT_ONLY).build()
        } else {
          null
        }
    try {
      unbindUseCases()
      val useCases = listOfNotNull<UseCase>(nextPreview, nextCapture, nextAnalysis, nextVideo)
      // With code detection, the use cases share the preview's view port, so an analysis frame's crop rect is the
      // part the person sees and CoordinateTransform maps its points onto the preview exactly (CameraX requires a
      // shared view port for that). Without it, photos keep the sensor's full 4:3 frame.
      val viewPort = if (nextAnalysis != null) previewView.viewPort else null
      camera =
          if (viewPort != null) {
            val group = UseCaseGroup.Builder().setViewPort(viewPort)
            useCases.forEach { group.addUseCase(it) }
            provider.bindToLifecycle(owner, selector, group.build())
          } else {
            provider.bindToLifecycle(owner, selector, *useCases.toTypedArray())
          }
      preview = nextPreview
      imageCapture = nextCapture
      imageAnalysis = nextAnalysis
      videoCapture = nextVideo
      boundVideoMode = nextVideo != null
    } catch (error: Exception) {
      camera = null
      emitState("error", LogRedaction.result(error.message ?: "the camera could not start"))
      return
    }
    applyZoom()
    applyTorch()
    val info = camera!!.cameraInfo
    val zoomState = info.zoomState.value
    val minZoom = zoomState?.minZoomRatio?.toDouble() ?: 1.0
    val maxZoom = zoomState?.maxZoomRatio?.toDouble() ?: 1.0
    emitReady(minZoom, maxZoom, info.hasFlashUnit(), info.hasFlashUnit(), minZoom < 1.0)
  }

  private fun rebind() {
    unbind()
    start()
  }

  private fun unbindUseCases() {
    val provider = provider ?: return
    imageAnalysis?.clearAnalyzer()
    listOfNotNull<UseCase>(preview, imageCapture, imageAnalysis, videoCapture).takeIf { it.isNotEmpty() }?.let { provider.unbind(*it.toTypedArray()) }
  }

  private fun unbind() {
    // A running recording finalizes (its file ends where the camera stopped).
    recording?.stop()
    recording = null
    unbindUseCases()
    camera = null
    preview = null
    imageCapture = null
    imageAnalysis = null
    videoCapture = null
    boundVideoMode = false
    lastFrame = null
    analysisExecutor?.shutdown()
    analysisExecutor = null
    removeCallbacks(codesLost)
    if (hasCodes) emitCodes(emptyList())
  }

  // Codes.
  private fun buildAnalysis(): ImageAnalysis {
    val selector =
        ResolutionSelector.Builder()
            .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
            .setResolutionStrategy(ResolutionStrategy(Size(1280, 960), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
            .build()
    val executor = analysisExecutor ?: Executors.newSingleThreadExecutor().also { analysisExecutor = it }
    return ImageAnalysis.Builder()
        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
        .setResolutionSelector(selector)
        .build()
        .also { it.setAnalyzer(executor, analyzer) }
  }

  /** Analysis thread: one frame's result. Kept to the frame's transform, then mapped and sent on the main thread. */
  private fun onFrameDecoded(image: ImageProxy, code: DecodedCode?) {
    val frame = AnalysisFrame(transformFactory.getOutputTransform(image), Rect(image.cropRect), image.imageInfo.rotationDegrees)
    val changed = lastFrame?.let { it.crop != frame.crop || it.rotation != frame.rotation } ?: true
    lastFrame = frame
    if (changed) post { updateBufferRegion() }
    if (code == null) return
    post { deliver(code, frame) }
  }

  /** The analysis frame → the PreviewView's pixels, or null before the preview has a frame. */
  private class AnalysisFrame(val transform: OutputTransform, val crop: Rect, val rotation: Int)

  private fun toView(source: OutputTransform): CoordinateTransform? {
    val target = previewView.outputTransform ?: return null
    return runCatching { CoordinateTransform(source, target) }.getOrNull()
  }

  /** The scan region (dp) in the analysis buffer's pixels, for the analyzer's crop. */
  private fun updateBufferRegion() {
    val frame = lastFrame
    if (scanRegion.width() <= 0f || scanRegion.height() <= 0f || frame == null) {
      analyzer.bufferRegion = null
      return
    }
    val target = previewView.outputTransform ?: return
    val inverse = runCatching { CoordinateTransform(target, frame.transform) }.getOrNull() ?: return
    val density = resources.displayMetrics.density
    val rect = RectF(scanRegion.left * density, scanRegion.top * density, scanRegion.right * density, scanRegion.bottom * density)
    inverse.mapRect(rect)
    val a = CodeAnalyzer.fromUpright(PointF(rect.left, rect.top), frame.crop, frame.rotation)
    val b = CodeAnalyzer.fromUpright(PointF(rect.right, rect.bottom), frame.crop, frame.rotation)
    analyzer.bufferRegion = Rect(minOf(a.x, b.x).toInt(), minOf(a.y, b.y).toInt(), maxOf(a.x, b.x).toInt(), maxOf(a.y, b.y).toInt())
  }

  private fun deliver(code: DecodedCode, frame: AnalysisFrame) {
    if (codeTypes.isEmpty() || camera == null) return
    removeCallbacks(codesLost)
    postDelayed(codesLost, CODE_LOST_MS)
    val now = SystemClock.uptimeMillis()
    if (now - lastCodesAt < CODE_INTERVAL_MS) return
    val transform = toView(frame.transform) ?: return
    lastCodesAt = now
    val points = FloatArray(code.corners.size * 2)
    code.corners.forEachIndexed { index, corner ->
      val point = CodeAnalyzer.toUpright(corner, frame.crop, frame.rotation)
      points[index * 2] = point.x
      points[index * 2 + 1] = point.y
    }
    transform.mapPoints(points)
    val density = resources.displayMetrics.density
    val corners = (points.indices step 2).map { (points[it] / density).toDouble() to (points[it + 1] / density).toDouble() }
    emitCodes(listOf(Triple(code.value, code.type, corners)))
  }

  private fun flashMode(): Int =
      when (flash) {
        "on" -> ImageCapture.FLASH_MODE_ON
        "off" -> ImageCapture.FLASH_MODE_OFF
        else -> ImageCapture.FLASH_MODE_AUTO
      }

  private fun applyZoom() {
    val camera = camera ?: return
    val state = camera.cameraInfo.zoomState.value
    val min = state?.minZoomRatio ?: 1f
    val max = state?.maxZoomRatio ?: 1f
    camera.cameraControl.setZoomRatio(zoom.toFloat().coerceIn(min, max))
  }

  private fun applyTorch() {
    val camera = camera ?: return
    if (camera.cameraInfo.hasFlashUnit()) camera.cameraControl.enableTorch(torch)
  }

  private fun displayedSize(file: File): Pair<Double, Double> {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.absolutePath, bounds)
    var width = bounds.outWidth.toDouble()
    var height = bounds.outHeight.toDouble()
    val orientation =
        runCatching { ExifInterface(file.absolutePath).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL) }
            .getOrDefault(ExifInterface.ORIENTATION_NORMAL)
    // EXIF orientations 5–8 are rotated a quarter turn: the displayed picture swaps width and height.
    if (orientation in 5..8) {
      val swap = width
      width = height
      height = swap
    }
    return width to height
  }

  // Events.
  private fun dispatch(name: String, data: WritableMap) {
    val dispatcher = UIManagerHelper.getEventDispatcher(reactContext) ?: return
    dispatcher.dispatchEvent(CameraEvent(UIManagerHelper.getSurfaceId(this), id, name, data))
  }

  private fun emitState(state: String, message: String) {
    host.eventSink?.onCameraState(state, message, 1.0, 1.0, false, false, false)
  }

  private fun emitReady(minZoom: Double, maxZoom: Double, hasFlash: Boolean, hasTorch: Boolean, hasUltraWide: Boolean) {
    host.eventSink?.onCameraState("ready", "", minZoom, maxOf(minZoom, maxZoom), hasFlash, hasTorch, hasUltraWide)
  }

  private fun emitCodes(codes: List<Triple<String, String, List<Pair<Double, Double>>>>) {
    hasCodes = codes.isNotEmpty()
    host.eventSink?.onCodesScanned(
        codes.map { (value, type, corners) ->
          AstryxCameraViewSeamCameraCodesEventCodesItem(value, type, corners.map { (x, y) -> AstryxCameraViewSeamCameraCodesEventCodesItemCornersItem(x, y) })
        })
  }

  private fun emitPhoto(requestId: Int, uri: String?, width: Double, height: Double, error: String?) {
    host.eventSink?.onPhoto(requestId, uri ?: "", width, height, error ?: "")
  }
}

/**
 * A direct event to JS: `topCameraState` → `onCameraState`, `topPhoto` → `onPhoto`, `topCodesScanned` → `onCodesScanned`,
 * `topZoomChange` → `onZoomChange`, `topTapToFocus` → `onTapToFocus`, `topRecording` → `onRecording`.
 */
internal class CameraEvent(surfaceId: Int, viewId: Int, private val name: String, private val data: WritableMap) :
    Event<CameraEvent>(surfaceId, viewId) {
  override fun getEventName(): String = name

  override fun canCoalesce(): Boolean = false

  override fun getEventData(): WritableMap = data

  companion object {
    const val STATE = "topCameraState"
    const val PHOTO = "topPhoto"
    const val CODES = "topCodesScanned"
    const val ZOOM = "topZoomChange"
    const val TAP = "topTapToFocus"
    const val RECORDING = "topRecording"
  }
}
