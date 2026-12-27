// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The pdf package's ReactPackage (autolinked from react-native.config.js): the PDF view
// and AstryxPdfModule.
package org.astryx.platform.pdf

import org.astryx.platform.ComponentRevision
import org.astryx.platform.AstryxPlatformRegistry
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

// Internal: the Gradle-generated capability registrations (android/build.gradle, compiled in this module) instantiate it when the
// capability is opted in; an app autolinks core's AstryxPlatformPackage only, which composes these.
internal class AstryxPlatformPdfPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (W2, B2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxPdfView", 1))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxPdfModule.NAME -> AstryxPdfModule(reactContext)
        else -> null
      }

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxPdfViewManager() },
      )

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules = mapOf(AstryxPdfModule.NAME to ReactModuleInfo(AstryxPdfModule.NAME, AstryxPdfModule::class.java.name, false, false, false, true))
    return ReactModuleInfoProvider { modules }
  }
}
