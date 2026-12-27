// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The navigation capability's ReactPackage (registered through the generated
// AstryxCapabilityRegistrations when `navigation` is in `astryxCapabilities`): the native stack (stack/: screens as
// fragments on a FragmentManager back stack, predictive back, the Material 3 app bar, header slots) — the same codegen
// components and component revisions as iOS; and the native tabs (tabs/: a Material 3 navigation bar or rail, the More list,
// badges, the docked accessory) — the same codegen components too. Each host lists its view managers in its own object.
// Status and evidence: docs/navigation/android-status.md.
package org.astryx.platform.navigation

import org.astryx.platform.AstryxPlatformRegistry
import org.astryx.platform.ComponentRevision
import org.astryx.platform.ContractFeature
import org.astryx.platform.navigation.stack.AstryxStackViewManagers
import org.astryx.platform.navigation.tabs.AstryxTabsViewManagers
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.ModuleSpec
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfoProvider

// Internal: the Gradle-generated capability registrations (android/build.gradle, compiled in this module) instantiate it when the
// capability is opted in; an app autolinks core's AstryxPlatformPackage only, which composes these.
internal class AstryxPlatformNavigationPackage : BaseReactPackage() {
  init {
    // This package's native components and their behaviour revisions, for AstryxPlatformInfo (the specs' latest).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxStackHost", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxStackHost", "pop-start"))
    // A screen's own light/dark (`appearance`) and the tab bar following the selected stack's top screen (ScreenAppearance).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxStackScreen", "screen-appearance"))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CONTRACT_FEATURE, ContractFeature("AstryxTabsHost", "screen-appearance"))
    // 8: a bar item's `scene` is drawn (NavigationIcons); 9: sends verticalBarEdge 'none'; 12: `backPreview: 'shrink'`
    // (ShrinkRevealTransition); 17: `headerLargeTitleInRow` (the composed header's large title in the row); 18:
    // `headerStyle.scrolledBackgroundColor` (the lifted/collapsed bar's colour); 5, 7, 10, 11 and 13–16 are iOS's, marked
    // for iOS in the spec.
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxStackScreen", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxHeaderSlot", 1))
    // The tab specs' Android-marked revisions are this registration (TabsHost 3, TabScreen 5, TabAccessory 2).
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxTabsHost", 1))
    // 2: iOS's deferred stack adoption, which Android's host (no UITab to replace) meets as built; 3: a tab's icon `scene`
    // is drawn (NavigationIcons); 4 (vertical bars) is iOS's, marked for iOS in the spec.
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxTabScreen", 1))
    AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxTabAccessory", 1))
  }

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      null

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      AstryxStackViewManagers.specs() + AstryxTabsViewManagers.specs()

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    return ReactModuleInfoProvider { emptyMap() }
  }
}
