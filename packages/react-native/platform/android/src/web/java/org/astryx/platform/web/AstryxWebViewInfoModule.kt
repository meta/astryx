// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web view's feature report on Android (src/specs/NativeAstryxWebViewInfo.ts): a
// constant-only TurboModule whose `version` is AstryxWebView's behaviour revision in this binary, plus
// `channelIsolation`: whether this device's WebView runs the page channel over document-start scripts and
// WebMessageListener (the `@JavascriptInterface` fallback cannot tell frames apart, so the feature is not claimed
// there), and `pageProfile`
// (revision 9): whether the app's page views have a profile of their own (AstryxWebStoreRule.kt).
package org.astryx.platform.web

import com.facebook.react.bridge.ReactApplicationContext
import org.astryx.platform.NativeAstryxWebViewInfoSpec
import org.astryx.platform.seam.AstryxWebViewInfoModule as WebViewInfoSeam

/** Public: the React Native module `AstryxWebViewInfo`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxWebViewInfoModule(reactContext: ReactApplicationContext) : NativeAstryxWebViewInfoSpec(reactContext) {
  override fun getName(): String = NAME

  // `pageProfile` (revision 9): whether this device's WebView keeps the app's page data apart from its network cookie jar
  // (MULTI_PROFILE; AstryxWebStoreRule.kt) — false in the fallback, so an app can tell.
  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    return mapOf("version" to constants.version.toInt(), "channelIsolation" to (constants.channelIsolation == true), "pageProfile" to (constants.pageProfile == true))
  }

  /** The module's work, behind its native seam (AstryxWebViewInfoWork, the generated `AstryxWebViewInfoModule` interface). */
  internal val seam: WebViewInfoSeam = AstryxWebViewInfoWork()

  internal companion object {
    const val NAME = "AstryxWebViewInfo"
    /** AstryxWebView's behaviour revision (AstryxWebViewInfoWork.WEB_VIEW_VERSION has its history). */
    const val WEB_VIEW_VERSION = AstryxWebViewInfoWork.WEB_VIEW_VERSION
  }
}
