// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Registers core's Android TurboModules and view managers, and those of each capability
// the app opted in
// (AstryxCapabilityRegistrations, generated from the Gradle property astryxCapabilities). Before the fold:
// the platform package's Android TurboModules (haptics, clipboard, file picker, date
// pickers, storage, secure storage, files, web sign-in, audio, image code decoding, permissions) and its
// Android view managers: the camera view (camera/, CameraX) and the native controls behind the library's presentation
// seam (controls/: Material 3 button and text field), the gesture primitives, drag and drop (dragdrop/), the PDF view (pdf/: PdfRenderer), selectable text (selectableText/: one selectable TextView across blocks), the web view (web/) and Astryx Preview's host (preview/: a second React Native host
// for a project, with its namespace's storage, cookies, images and web views), and the icon view (icons/: a theme's
// icon masks drawn synchronously from one decoded cache). No symbol or material view: on Android the library keeps the
// theme's icon masks and the translucent token fill (README "Capabilities"); the glass view is a plain view (material/).
package org.astryx.platform

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.facebook.react.bridge.ModuleSpec
import org.astryx.platform.gestures.AstryxGestureOwnerViewManager
import org.astryx.platform.appearance.AstryxAppearanceModule
import org.astryx.platform.gestures.AstryxTouchShieldViewManager
import org.astryx.platform.dragdrop.AstryxDragItemManager
import org.astryx.platform.dragdrop.AstryxDropZoneManager
import org.astryx.platform.icons.AstryxIconViewManager
import org.astryx.platform.images.AstryxImageViewManager
import org.astryx.platform.icons.AstryxIconsModule
import org.astryx.platform.images.AstryxImagesModule
import org.astryx.platform.selectableText.AstryxSelectableTextManager
import org.astryx.platform.vector.AstryxVectorInfoModule
import org.astryx.platform.vector.AstryxVectorViewManager
import org.astryx.platform.identity.AstryxClientIdentityModule
import org.astryx.platform.material.AstryxGlassViewManager
import org.astryx.platform.network.AstryxNetworkModule
import org.astryx.platform.permissions.AstryxPermissionsModule
import org.astryx.platform.crypto.AstryxCryptoModule
import org.astryx.platform.safeArea.AstryxSafeAreaModule
import org.astryx.platform.safeArea.AstryxSafeAreaProviderViewManager
import org.astryx.platform.safeArea.AstryxSafeAreaViewManager
import org.astryx.platform.storage.AstryxFilesModule
import org.astryx.platform.storage.AstryxSecureStorageModule
import org.astryx.platform.storage.AstryxStorageModule

/** Public: React Native autolinking (the app's PackageList) instantiates the package by name. */
public class AstryxPlatformPackage : BaseReactPackage() {
  init {
    AstryxCoreRegistrations.ensure()
    org.astryx.platform.icons.ReactIconSources.install()
  }

  // The opted-in capabilities' packages (android/build.gradle generates the list from astryxCapabilities).
  private val capabilities = AstryxCapabilityRegistrations.packages()

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        AstryxHapticsModule.NAME -> AstryxHapticsModule(reactContext)
        AstryxClipboardModule.NAME -> AstryxClipboardModule(reactContext)
        AstryxAppearanceModule.NAME -> AstryxAppearanceModule(reactContext)
        AstryxIconsModule.NAME -> AstryxIconsModule(reactContext)
        AstryxImagesModule.NAME -> AstryxImagesModule(reactContext)
        AstryxFilePickerModule.NAME -> AstryxFilePickerModule(reactContext)
        AstryxStorageModule.NAME -> AstryxStorageModule(reactContext)
        AstryxSecureStorageModule.NAME -> AstryxSecureStorageModule(reactContext)
        AstryxFilesModule.NAME -> AstryxFilesModule(reactContext)
        AstryxNetworkModule.NAME -> AstryxNetworkModule(reactContext)
        AstryxClientIdentityModule.NAME -> AstryxClientIdentityModule(reactContext)
        AstryxPermissionsModule.NAME -> AstryxPermissionsModule(reactContext)
        AstryxPlatformInfoModule.NAME -> AstryxPlatformInfoModule(reactContext)
        AstryxVectorInfoModule.NAME -> AstryxVectorInfoModule(reactContext)
        AstryxCryptoModule.NAME -> AstryxCryptoModule(reactContext)
        AstryxSafeAreaModule.NAME -> AstryxSafeAreaModule(reactContext)
        AstryxBackModule.NAME -> AstryxBackModule(reactContext)
        AstryxLaunchModule.NAME -> AstryxLaunchModule(reactContext)
        org.astryx.platform.screenCapture.AstryxScreenCaptureModule.NAME -> org.astryx.platform.screenCapture.AstryxScreenCaptureModule(reactContext)
        else -> capabilities.firstNotNullOfOrNull { it.getModule(name, reactContext) }
      }

  override fun getViewManagers(reactContext: ReactApplicationContext): List<ModuleSpec> =
      listOf(
          ModuleSpec.viewManagerSpec { AstryxGestureOwnerViewManager() },
          ModuleSpec.viewManagerSpec { AstryxTouchShieldViewManager() },
          // Core primitives the library's own components draw with (icons, drag and drop, selectable text, vector).
          ModuleSpec.viewManagerSpec { AstryxIconViewManager() },
          ModuleSpec.viewManagerSpec { AstryxImageViewManager() },
          ModuleSpec.viewManagerSpec { AstryxDragItemManager() },
          ModuleSpec.viewManagerSpec { AstryxDropZoneManager() },
          ModuleSpec.viewManagerSpec { AstryxSelectableTextManager() },
          ModuleSpec.viewManagerSpec { AstryxVectorViewManager() },
          // The glass view: a plain view on Android (material/AstryxGlassView.kt).
          ModuleSpec.viewManagerSpec { AstryxGlassViewManager() },
          ModuleSpec.viewManagerSpec { AstryxSafeAreaProviderViewManager() },
          ModuleSpec.viewManagerSpec { AstryxSafeAreaViewManager() },
          // The keyboard dock (keyboard/AstryxKeyboardDock.kt): follows the IME's animated inset on the UI thread.
          ModuleSpec.viewManagerSpec { org.astryx.platform.keyboard.AstryxKeyboardDockManager() },
          // A dialog window's status bar (a drawn full-screen modal route's own style; appearance/AstryxWindowStatusBars.kt).
          ModuleSpec.viewManagerSpec { org.astryx.platform.appearance.AstryxWindowStatusBarManager() },
      ) +
          // A capability's view managers, through its public createViewManagers (getViewManagers is protected).
          capabilities.flatMap { capability -> capability.createViewManagers(reactContext).map { manager -> ModuleSpec.viewManagerSpec { manager } } }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    val modules =
        listOf(
                AstryxHapticsModule.NAME to AstryxHapticsModule::class.java.name,
                AstryxClipboardModule.NAME to AstryxClipboardModule::class.java.name,
                AstryxAppearanceModule.NAME to AstryxAppearanceModule::class.java.name,
                AstryxIconsModule.NAME to AstryxIconsModule::class.java.name,
                AstryxImagesModule.NAME to AstryxImagesModule::class.java.name,
                AstryxFilePickerModule.NAME to AstryxFilePickerModule::class.java.name,
                AstryxStorageModule.NAME to AstryxStorageModule::class.java.name,
                AstryxSecureStorageModule.NAME to AstryxSecureStorageModule::class.java.name,
                AstryxFilesModule.NAME to AstryxFilesModule::class.java.name,
                AstryxNetworkModule.NAME to AstryxNetworkModule::class.java.name,
                AstryxClientIdentityModule.NAME to AstryxClientIdentityModule::class.java.name,
                AstryxPermissionsModule.NAME to AstryxPermissionsModule::class.java.name,
                AstryxPlatformInfoModule.NAME to AstryxPlatformInfoModule::class.java.name,
                AstryxVectorInfoModule.NAME to AstryxVectorInfoModule::class.java.name,
                AstryxCryptoModule.NAME to AstryxCryptoModule::class.java.name,
                AstryxSafeAreaModule.NAME to AstryxSafeAreaModule::class.java.name,
                AstryxBackModule.NAME to AstryxBackModule::class.java.name,
                AstryxLaunchModule.NAME to AstryxLaunchModule::class.java.name,
                org.astryx.platform.screenCapture.AstryxScreenCaptureModule.NAME to org.astryx.platform.screenCapture.AstryxScreenCaptureModule::class.java.name,
            )
            .associate { (name, className) ->
              name to ReactModuleInfo(name, className, false, false, false, true)
            }
    val providers = capabilities.map { it.getReactModuleInfoProvider() }
    return ReactModuleInfoProvider { modules + providers.fold(emptyMap()) { all, provider -> all + provider.getReactModuleInfos() } }
  }
}
