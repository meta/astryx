// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The camera package's ReactPackage (autolinked from react-native.config.js): the
// CameraX camera view and the image code decoder (ZXing). Its manifest adds the CAMERA permission.
package org.astryx.platform.camera

import org.astryx.platform.ComponentRevision
import org.astryx.platform.ContractFeature
import org.astryx.platform.AstryxPlatformRegistry
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

// Internal: the Gradle-generated capability registrations (android/build.gradle, compiled in this module) instantiate it when the
// capability is opted in; an app autolinks core's AstryxPlatformPackage only, which composes these.
internal class AstryxPlatformCameraPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (W2, B2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxCameraView", 1))
    // Native pinch to zoom and tap to focus on the preview.
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxCameraView", "gestures"))
    // Video mode and recording (CameraX VideoCapture).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxCameraView", "video"))
    // startRecordingWithOptions: the mute choice travels with the record command.
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxCameraView", "record-options"))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      if (name == AstryxBarcodeModule.NAME) AstryxBarcodeModule(reactContext) else null

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(ModuleSpec.viewManagerSpec { AstryxCameraViewManager() })

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val info = ReactModuleInfo(AstryxBarcodeModule.NAME, AstryxBarcodeModule::class.java.name, false, false, false, true)
    return ReactModuleInfoProvider { mapOf(AstryxBarcodeModule.NAME to info) }
  }
}
