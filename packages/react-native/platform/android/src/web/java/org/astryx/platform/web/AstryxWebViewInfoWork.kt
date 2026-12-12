// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebViewInfo's work behind its native seam (the generated AstryxWebViewInfoModule
// interface), with no engine type: AstryxWebView's behaviour revision in this binary, `channelIsolation` (this device's
// WebView runs the page channel over document-start scripts and WebMessageListener) and `pageProfile` (the app's page
// views have a profile of their own, AstryxWebStoreRule.kt).
package org.astryx.platform.web

import org.astryx.platform.seam.AstryxWebViewInfoSeamConstants
import org.astryx.platform.seam.AstryxWebViewInfoModule as WebViewInfoSeam

/** AstryxWebViewInfo's work as its native seam: any engine reads it with typed values. */
internal class AstryxWebViewInfoWork : WebViewInfoSeam {
  override fun constants(): AstryxWebViewInfoSeamConstants =
      AstryxWebViewInfoSeamConstants(version = WEB_VIEW_VERSION.toDouble(), channelIsolation = AstryxWebHardening.channelIsolationHere(), pageProfile = AstryxWebPageProfile.isSupported())

  internal companion object {
    /** AstryxWebView's behaviour revision (history in src/specs/NativeAstryxWebViewInfo.ts). Revision 8 (bundled origin) is reported as the spec requires of both platforms; on Android `bundledOrigin` is claimed from AstryxWebBundles version 2, the module that serves bundles (src/web/features.ts). Revision 10 (link menu) and 12 (warm pages): the props are accepted and ignored, and `linkMenu` / `warmBundle` are not claimed. Revision 13: content process end (onRenderProcessGone). */
    const val WEB_VIEW_VERSION = 1
  }
}
