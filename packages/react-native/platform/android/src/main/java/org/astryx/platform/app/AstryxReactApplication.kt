// Copyright (c) Meta Platforms, Inc. and affiliates.

// The application class of a generated app shell (docs/architecture/app-shell.md §2.4): what React Native's template
// MainApplication does — the React host over the autolinked packages, React Native loaded in onCreate — as a platform
// class. The generated subclass is three lines: the class, `packages()` answering `PackageList(this).packages`, and
// `loadReactNative()` calling `ReactNativeApplicationEntryPoint.loadReactNative(this)` — React Native's Gradle plugin
// generates both classes into the app module (the entry point reads the app's BuildConfig for the architecture and
// edge-to-edge flags), where this library cannot see them; a compile-checked line each beats a lookup by name. The
// plain-http rule is not here (core's process-start initializer, AstryxPlatformInitializer, sets it up before onCreate);
// the app's image pipeline is: `AstryxImagePipeline.setUp` from core (AstryxShellHooks.applicationCreated, shared with the app-lifecycle host) after React Native's native code is loaded, so an
// app's MainApplication imports no project host code (with the project host capability its initializer has run the same set-up
// already, and this call is a no-op).
package org.astryx.platform.app

import android.app.Application
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import org.astryx.platform.AstryxPlatformInitializer

public abstract class AstryxReactApplication : Application(), ReactApplication {
  /** The React packages this app links: the generated shell answers React Native's autolinked `PackageList(this).packages`. */
  public abstract fun packages(): List<ReactPackage>

  /**
   * Loads React Native's native code for this app: the generated shell answers
   * `ReactNativeApplicationEntryPoint.loadReactNative(this)` (SoLoader, the New Architecture and edge-to-edge flags the
   * app's build set). Called from `onCreate`, before anything touches `reactHost`.
   */
  public abstract fun loadReactNative()

  /**
   * The React host over the packages and the shell's bundle root: Metro's module path in a Debug build (the generated
   * shell's `org.astryx.platform.bundleRoot` meta-data — the app's entry, or a profile's; the generator's
   * pre-entry when it has one — the twin of Info.plist `AstryxBundleRoot`; `index` for a shell the generator did not
   * write). The Release bundle's path is the build's (Gradle `entryFile`).
   */
  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(context = applicationContext, packageList = packages(), jsMainModulePath = bundleRoot(AstryxPlatformInitializer.appMetaData(this, BUNDLE_ROOT_META)))
  }

  public companion object {
    /** The generated shell's `<application>` meta-data naming the bundle root (Metro's module path, no extension). */
    public const val BUNDLE_ROOT_META: String = "org.astryx.platform.bundleRoot"

    /** The bundle root for a meta-data value: a non-blank value as given, else React Native's default `index`. */
    @JvmStatic
    internal fun bundleRoot(metaData: String?): String = metaData?.trim()?.takeIf { it.isNotEmpty() } ?: "index"
  }

  /**
   * A subclass that overrides this calls super before it touches `reactHost`: super loads React Native's native code and
   * sets up the app's image pipeline (core's AstryxImagePipeline; the manifest meta-data opt-out applies).
   */
  override fun onCreate() {
    super.onCreate()
    loadReactNative()
    AstryxShellHooks.applicationCreated(this)
  }
}
