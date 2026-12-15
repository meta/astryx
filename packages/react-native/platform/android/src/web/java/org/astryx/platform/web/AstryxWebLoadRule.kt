// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. When a web view's (first) load may run: not before the view has a size. Fabric applies
// props — and so would load the page — during preallocateView, before any layout; a page loaded into a 0×0 WebView
// keeps a 0 viewport-unit basis after the view grows (100vh / 100dvh stay 0 while innerHeight reads the real height),
// so content sized by them is 0 px (Excalidraw canvases, SVG and HTML frames). Pure, JVM-tested
// (AstryxWebLoadRuleTest); AstryxWebView.apply() asks `waitsForSize`, its onSizeChanged asks `sizeArrived`.
package org.astryx.platform.web

internal object AstryxWebLoadRule {
  /**
   * The layout params the view keeps: never a WRAP_CONTENT height. Chromium turns "force zero layout height" on for a
   * WebView whose params height is WRAP_CONTENT (AwLayoutSizer, on every size change), which lays the page out against a
   * 0-tall initial containing block (100vh / 100dvh / a root 100% = 0 while innerHeight is the view's height); a React
   * Native parent hands exactly those params by default, and Yoga sizes the view by layout(), never by its params. A
   * caller's params are kept otherwise (width as given); null → MATCH_PARENT both ways.
   */
  fun layoutParams(given: android.view.ViewGroup.LayoutParams?): android.view.ViewGroup.LayoutParams {
    val match = android.view.ViewGroup.LayoutParams.MATCH_PARENT
    if (given == null) return android.view.ViewGroup.LayoutParams(match, match)
    if (given.height == android.view.ViewGroup.LayoutParams.WRAP_CONTENT) given.height = match
    return given
  }

  /** Whether a load must wait: the view has no size yet in one dimension (a hidden tab's 0×0 included). */
  fun waitsForSize(width: Int, height: Int): Boolean = width <= 0 || height <= 0

  /** Whether a size change gives the view a size a load can use. */
  fun sizeArrived(width: Int, height: Int): Boolean = !waitsForSize(width, height)
}
