// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The microphone package's ReactPackage: AstryxAudioRecorder (no views).
package org.astryx.platform.microphone

import com.facebook.react.BaseReactPackage
import org.astryx.platform.AstryxPlatformRegistry
import org.astryx.platform.ContractFeature
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

// Internal: the Gradle-generated capability registrations (android/build.gradle, compiled in this module) instantiate it when the
// capability is opted in; an app autolinks core's AstryxPlatformPackage only, which composes these.
internal class AstryxPlatformMicrophonePackage : BaseReactPackage() {
  init {
    // Named contract features this package implements (platform/contracts/features.json).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxAudioRecorder", "wav"))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxAudioRecorderModule.NAME -> AstryxAudioRecorderModule(reactContext)
        else -> null
      }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules = mapOf(AstryxAudioRecorderModule.NAME to ReactModuleInfo(AstryxAudioRecorderModule.NAME, AstryxAudioRecorderModule::class.java.name, false, false, false, true))
    return ReactModuleInfoProvider { modules }
  }
}
