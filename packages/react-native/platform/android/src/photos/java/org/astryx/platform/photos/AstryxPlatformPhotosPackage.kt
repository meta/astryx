// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The photos package's ReactPackage (autolinked from react-native.config.js): the photo
// thumbnail view and AstryxPhotoLibrary.
package org.astryx.platform.photos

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
internal class AstryxPlatformPhotosPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (W2, B2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxPhotoThumbnailView", 1))
    // Named contract features the photo library gained after its revision-1 baseline (platform/contracts/features.json).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxPhotoLibrary", "albums"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxPhotoLibrary", "asset-info"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxPhotoLibrary", "save-to-library"))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxPhotoLibraryModule.NAME -> AstryxPhotoLibraryModule(reactContext)
        else -> null
      }

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxPhotoThumbnailViewManager() },
      )

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules = mapOf(AstryxPhotoLibraryModule.NAME to ReactModuleInfo(AstryxPhotoLibraryModule.NAME, AstryxPhotoLibraryModule::class.java.name, false, false, false, true))
    return ReactModuleInfoProvider { modules }
  }
}
