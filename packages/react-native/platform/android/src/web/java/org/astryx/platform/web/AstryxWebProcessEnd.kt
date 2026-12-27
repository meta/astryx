// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Revision 13: the reason a renderer's end reports (onWebContentProcessEnded), from
// WebView's RenderProcessGoneDetail (API 26+). Pure, so the JVM tests pin it.
package org.astryx.platform.web

import android.webkit.WebView

internal object AstryxWebProcessEnd {
  /**
   * `crashed` when the renderer crashed (didCrash()); else the system killed it: `killed-for-memory` when it was not
   * important to the person at the time (rendererPriorityAtExit below RENDERER_PRIORITY_IMPORTANT: waived or bound — the
   * low-memory killer's pick), `terminated` when it was (a kill the page's importance did not prevent, e.g. a debug kill).
   */
  fun reason(didCrash: Boolean, rendererPriorityAtExit: Int): String =
      when {
        didCrash -> "crashed"
        rendererPriorityAtExit >= WebView.RENDERER_PRIORITY_IMPORTANT -> "terminated"
        else -> "killed-for-memory"
      }
}
