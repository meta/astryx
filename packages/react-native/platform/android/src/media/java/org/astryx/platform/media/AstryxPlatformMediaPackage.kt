// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The media package's ReactPackage (autolinked from react-native.config.js).
package org.astryx.platform.media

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
internal class AstryxPlatformMediaPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (W2, B2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxVideoView", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxVideoView", "linear-playback"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxVideoView", "fullscreen-request"))
    // Named contract features this package implements (platform/contracts/features.json).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "audio-mode"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "queue"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "stream-type"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "tracks"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "max-bitrate"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "drm"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "cache"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudio", "forward-buffer"))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxAudioModule.NAME -> AstryxAudioModule(reactContext)
        else -> null
      }

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxVideoViewManager() },
      )

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules =
        listOf(
                AstryxAudioModule.NAME to AstryxAudioModule::class.java.name,
            )
            .associate { (name, className) -> name to ReactModuleInfo(name, className, false, false, false, true) }
    return ReactModuleInfoProvider { modules }
  }
}
