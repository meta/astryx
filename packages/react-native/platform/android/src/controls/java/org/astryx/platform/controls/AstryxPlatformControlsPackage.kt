// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The controls package's ReactPackage (autolinked from react-native.config.js).
package org.astryx.platform.controls

import org.astryx.platform.ComponentRevision
import org.astryx.platform.ContractFeature
import org.astryx.platform.AstryxPlatformRegistry
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import org.astryx.platform.gestures.AstryxDragSnapManager
import org.astryx.platform.gestures.AstryxSwipeRowManager
import org.astryx.platform.gestures.AstryxPanZoomViewManager
import org.astryx.platform.gestures.AstryxPinchScaleViewManager
import org.astryx.platform.gestures.AstryxZoomPagerManager

// Internal: the Gradle-generated capability registrations (android/build.gradle, compiled in this module) instantiate it when the
// capability is opted in; an app autolinks core's AstryxPlatformPackage only, which composes these.
internal class AstryxPlatformControlsPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (W2, B2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxNativeButton", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxNativeTextField", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxSwipeRow", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxDragSnap", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxZoomPager", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxPanZoomView", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxPinchScaleView", 1))
    // Named contract features (platform/contracts/features.json): the drag-snap dismiss event's release velocity.
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxDragSnap", "dismiss-velocity"))
    // A release fast enough steps to the next detent that way (step-flick); the view's own moves on a timed curve (timed-move).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxDragSnap", "step-flick"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxDragSnap", "timed-move"))
    // A release exactly between two detents can settle on the higher one (nearest-tie).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxDragSnap", "nearest-tie"))
    // After a dismissal the view holds until the next drag or command (dismiss-hold).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxDragSnap", "dismiss-hold"))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxDatePickerModule.NAME -> AstryxDatePickerModule(reactContext)
        else -> null
      }

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxNativeButtonManager() },
          ModuleSpec.viewManagerSpec { AstryxNativeTextFieldManager() },
          ModuleSpec.viewManagerSpec { AstryxSwipeRowManager() },
          ModuleSpec.viewManagerSpec { AstryxDragSnapManager() },
          ModuleSpec.viewManagerSpec { AstryxZoomPagerManager() },
          ModuleSpec.viewManagerSpec { AstryxPanZoomViewManager() },
          ModuleSpec.viewManagerSpec { AstryxPinchScaleViewManager() },
      )

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules =
        listOf(
                AstryxDatePickerModule.NAME to AstryxDatePickerModule::class.java.name,
            )
            .associate { (name, className) -> name to ReactModuleInfo(name, className, false, false, false, true) }
    return ReactModuleInfoProvider { modules }
  }
}
