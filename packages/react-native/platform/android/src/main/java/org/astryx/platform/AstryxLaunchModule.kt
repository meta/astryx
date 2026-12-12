// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxLaunch (Android only; src/specs/NativeAstryxLaunch.ts): the cold launch's two hand-offs between the shell activity
// and JavaScript.
// - holdUntilFirstContent() (synchronous): JavaScript will report its first content, so the hold waits for firstContent
//   (or the bound) instead of letting go once the React root's first content appears (AstryxLaunchHold).
// - firstContent(): the app's first content is laid out, so the activity lets the system's launch window go
//   (AstryxLaunchHold).
// - initialURL(): the launch URL, synchronously (AstryxLaunchUrl: what Linking.getInitialURL() would answer), so the
//   router builds the first screen's state in its first render instead of rendering nothing until the asynchronous read.
// Both act for the app's own runtime only (StorageNamespace.isApp): in a Preview project's runtime firstContent does
// nothing and initialURL answers null (a project never reads the app's launch link; the library ignores the module
// there anyway).
package org.astryx.platform

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import org.astryx.platform.app.AstryxLaunchHold
import org.astryx.platform.app.AstryxLaunchUrl
import org.astryx.platform.storage.StorageNamespace

/** Public: the React Native module `AstryxLaunch`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxLaunchModule(reactContext: ReactApplicationContext) : NativeAstryxLaunchSpec(reactContext) {
  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to MODULE_VERSION)

  override fun holdUntilFirstContent(): Boolean {
    if (!StorageNamespace.isApp(reactApplicationContext)) return false
    // Synchronous (the JavaScript thread waits): the word is in place before the render that said it mounts its views.
    return AstryxLaunchHold.holdUntilFirstContent()
  }

  override fun firstContent() {
    if (!StorageNamespace.isApp(reactApplicationContext)) return
    UiThreadUtil.runOnUiThread { AstryxLaunchHold.firstContent() }
  }

  override fun initialURL(): String? = if (StorageNamespace.isApp(reactApplicationContext)) AstryxLaunchUrl.get() else null

  internal companion object {
    const val NAME = "AstryxLaunch"
    const val MODULE_VERSION = 1
  }
}
