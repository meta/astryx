// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The platform package's host-facing Android API (for app code, not JavaScript).
package org.astryx.platform

import com.facebook.react.bridge.ReactContext
import org.astryx.platform.storage.StorageNamespace

/** Public: the host-facing Android API (app code, not JavaScript); a brownfield host calls [registerAppRuntime]. */
public object AstryxPlatform {
  /**
   * Registers `reactContext` as the app's own runtime: its storage, secure storage, files cache, cookies and identities
   * are the app's (`app`). A ReactApplication's ReactHost context is the app's without this; a brownfield host that is
   * not a ReactApplication (or runs its runtime on another host object) calls it once the context exists, before
   * JavaScript uses the platform's modules. An unregistered runtime that is not the app's answers `no-namespace`.
   */
  @JvmStatic
  public fun registerAppRuntime(reactContext: ReactContext) {
    StorageNamespace.register(reactContext, StorageNamespace.APP)
  }
}
