// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web package's ReactPackage (autolinked from react-native.config.js).
package org.astryx.platform.web

import org.astryx.platform.ComponentRevision
import org.astryx.platform.AstryxPlatformRegistry
import org.astryx.platform.NamespaceClearer
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

// Internal: the Gradle-generated capability registrations (android/build.gradle, compiled in this module) instantiate it when the
// capability is opted in; an app autolinks core's AstryxPlatformPackage only, which composes these.
internal class AstryxPlatformWebPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (W2, B2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxWebView", AstryxWebViewInfoModule.WEB_VIEW_VERSION))
    // AuthSession version 5: a cleared namespace loses its follow-up grant (once per process).
    synchronized(AstryxPlatformWebPackage::class.java) {
      if (!clearerRegistered) {
        clearerRegistered = true
        AstryxPlatformRegistry.register(
            AstryxPlatformRegistry.Kind.NAMESPACE_CLEARER,
            NamespaceClearer { _, namespace ->
              AstryxFollowUpGrants.clear(namespace)
              // Step A: a cleared namespace's registered bundles go with it.
              AstryxWebBundleRegistry.clear(namespace)
            })
      }
    }
  }

  private companion object {
    private var clearerRegistered = false
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxAuthSessionModule.NAME -> AstryxAuthSessionModule(reactContext)
        AstryxWebViewInfoModule.NAME -> AstryxWebViewInfoModule(reactContext)
        AstryxWebSessionsModule.NAME -> AstryxWebSessionsModule(reactContext)
        AstryxWebDataModule.NAME -> AstryxWebDataModule(reactContext)
        AstryxPageSnapshotsModule.NAME -> AstryxPageSnapshotsModule(reactContext)
        AstryxWebBundlesModule.NAME -> AstryxWebBundlesModule(reactContext)
        else -> null
      }

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxWebViewManager() },
      )

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules =
        listOf(
                AstryxAuthSessionModule.NAME to AstryxAuthSessionModule::class.java.name,
                AstryxWebViewInfoModule.NAME to AstryxWebViewInfoModule::class.java.name,
                AstryxWebSessionsModule.NAME to AstryxWebSessionsModule::class.java.name,
                AstryxWebDataModule.NAME to AstryxWebDataModule::class.java.name,
                AstryxPageSnapshotsModule.NAME to AstryxPageSnapshotsModule::class.java.name,
                AstryxWebBundlesModule.NAME to AstryxWebBundlesModule::class.java.name,
            )
            .associate { (name, className) -> name to ReactModuleInfo(name, className, false, false, false, true) }
    return ReactModuleInfoProvider { modules }
  }
}
