// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM: the reason a renderer's end reports (revision 13, AstryxWebProcessEnd).
package org.astryx.platform.web

import android.webkit.WebView
import org.junit.Assert.assertEquals
import org.junit.Test

internal class AstryxWebProcessEndTest {
  @Test
  fun aCrashIsCrashedWhateverItsPriority() {
    assertEquals("crashed", AstryxWebProcessEnd.reason(true, WebView.RENDERER_PRIORITY_IMPORTANT))
    assertEquals("crashed", AstryxWebProcessEnd.reason(true, WebView.RENDERER_PRIORITY_WAIVED))
  }

  @Test
  fun aKillOfARendererThatWasNotImportantIsForMemoryAndOfAnImportantOneIsTerminated() {
    assertEquals("killed-for-memory", AstryxWebProcessEnd.reason(false, WebView.RENDERER_PRIORITY_WAIVED))
    assertEquals("killed-for-memory", AstryxWebProcessEnd.reason(false, WebView.RENDERER_PRIORITY_BOUND))
    assertEquals("terminated", AstryxWebProcessEnd.reason(false, WebView.RENDERER_PRIORITY_IMPORTANT))
  }
}
