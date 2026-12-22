// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Fabric view manager for AstryxCameraView (CameraX, ZXing code detection). Props
// and commands reach the view through the codegen delegate (AstryxCameraViewManagerDelegate from
// src/specs/AstryxCameraViewNativeComponent.ts).
package org.astryx.platform.camera

import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxCameraViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxCameraViewManagerInterface
import org.astryx.platform.seam.AstryxCameraViewSeamCameraScanRegion
import org.astryx.platform.seam.AstryxCameraViewSeamFacing
import org.astryx.platform.seam.AstryxCameraViewSeamFlash
import org.astryx.platform.seam.AstryxCameraViewSeamMode

/** Public: the view manager of the native component `AstryxCameraView`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxCameraViewManager.NAME)
public class AstryxCameraViewManager : SimpleViewManager<AstryxCameraView>(), AstryxCameraViewManagerInterface<AstryxCameraView> {
  private val delegate: ViewManagerDelegate<AstryxCameraView> = AstryxCameraViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxCameraView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxCameraView =
      AstryxCameraView(context).also { it.host.eventSink = it.ReactEvents() }

  override fun onDropViewInstance(view: AstryxCameraView) {
    view.host.isActive = false
    super.onDropViewInstance(view)
  }

  override fun setFacing(view: AstryxCameraView, value: String?) {
    view.host.facing = if (value == "front") AstryxCameraViewSeamFacing.FRONT else AstryxCameraViewSeamFacing.BACK
  }

  override fun setZoom(view: AstryxCameraView, value: Double) {
    view.host.zoom = value
  }

  override fun setFlash(view: AstryxCameraView, value: String?) {
    view.host.flash = AstryxCameraViewSeamFlash.fromWire(value ?: "auto")
  }

  override fun setTorch(view: AstryxCameraView, value: Boolean) {
    view.host.torch = value
  }

  override fun setIsActive(view: AstryxCameraView, value: Boolean) {
    view.host.isActive = value
  }

  override fun setCodeTypes(view: AstryxCameraView, value: ReadableArray?) {
    view.host.codeTypes = (0 until (value?.size() ?: 0)).mapNotNull { value?.getString(it) }
  }

  override fun setScanRegion(view: AstryxCameraView, value: ReadableMap?) {
    fun number(key: String) = if (value != null && value.hasKey(key) && !value.isNull(key)) value.getDouble(key) else 0.0
    view.host.scanRegion = AstryxCameraViewSeamCameraScanRegion(number("x"), number("y"), number("width"), number("height"))
  }

  override fun setIsPinchToZoomEnabled(view: AstryxCameraView, value: Boolean) {
    view.host.isPinchToZoomEnabled = value
  }

  override fun setIsTapToFocusEnabled(view: AstryxCameraView, value: Boolean) {
    view.host.isTapToFocusEnabled = value
  }

  override fun setMode(view: AstryxCameraView, value: String?) {
    view.host.mode = AstryxCameraViewSeamMode.fromWire(value ?: "photo")
  }

  override fun setIsMuted(view: AstryxCameraView, value: Boolean) {
    view.host.isMuted = value
  }

  override fun takePhoto(view: AstryxCameraView, requestId: Int): Unit = view.host.takePhoto(requestId)

  override fun focus(view: AstryxCameraView, x: Float, y: Float): Unit = view.host.focus(x.toDouble(), y.toDouble())

  override fun startRecording(view: AstryxCameraView, requestId: Int, maxDurationMs: Double, maxFileSizeBytes: Double): Unit =
      view.host.startRecording(requestId, maxDurationMs, maxFileSizeBytes)

  override fun stopRecording(view: AstryxCameraView): Unit = view.host.stopRecording()

  override fun startRecordingWithOptions(view: AstryxCameraView, requestId: Int, maxDurationMs: Double, maxFileSizeBytes: Double, isMuted: Boolean): Unit =
      view.host.startRecordingWithOptions(requestId, maxDurationMs, maxFileSizeBytes, isMuted)

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      mutableMapOf(
          CameraEvent.STATE to mapOf("registrationName" to "onCameraState"),
          CameraEvent.PHOTO to mapOf("registrationName" to "onPhoto"),
          CameraEvent.CODES to mapOf("registrationName" to "onCodesScanned"),
          CameraEvent.ZOOM to mapOf("registrationName" to "onZoomChange"),
          CameraEvent.TAP to mapOf("registrationName" to "onTapToFocus"),
          CameraEvent.RECORDING to mapOf("registrationName" to "onRecording"),
      )

  internal companion object {
    const val NAME = "AstryxCameraView"
  }
}
