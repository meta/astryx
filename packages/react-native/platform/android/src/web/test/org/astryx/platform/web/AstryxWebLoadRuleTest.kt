// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the first-load rule (AstryxWebLoadRule.kt): a load waits while the view has no size in either
// dimension (Fabric's preallocateView applies props before layout; a page loaded at 0×0 keeps a 0 viewport-unit basis),
// and runs on the first size change that gives both.
package org.astryx.platform.web

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWebLoadRuleTest {
  @Test
  fun aLoadWaitsWhileEitherDimensionIsZero() {
    assertTrue(AstryxWebLoadRule.waitsForSize(0, 0))
    assertTrue(AstryxWebLoadRule.waitsForSize(1080, 0))
    assertTrue(AstryxWebLoadRule.waitsForSize(0, 2400))
    assertTrue(AstryxWebLoadRule.waitsForSize(-1, 10))
    assertFalse(AstryxWebLoadRule.waitsForSize(1, 1))
    assertFalse(AstryxWebLoadRule.waitsForSize(1080, 2400))
  }

  @Test
  fun theLayoutParamsNeverKeepAWrapContentHeight() {
    val match = android.view.ViewGroup.LayoutParams.MATCH_PARENT
    val wrap = android.view.ViewGroup.LayoutParams.WRAP_CONTENT
    val fromNull = AstryxWebLoadRule.layoutParams(null)
    assertTrue(fromNull.height != wrap) // the JVM stub constructor assigns nothing; the device test reads the real values
    val parentsDefault = AstryxWebLoadRule.layoutParams(android.view.ViewGroup.LayoutParams(wrap, wrap).apply { width = wrap; height = wrap })
    assertTrue("a React Native parent's default WRAP_CONTENT height becomes MATCH_PARENT", parentsDefault.height == match)
    assertTrue("the width is the caller's", parentsDefault.width == wrap)
    val exact = AstryxWebLoadRule.layoutParams(android.view.ViewGroup.LayoutParams(300, 200).apply { width = 300; height = 200 })
    assertTrue("exact params stay", exact.width == 300 && exact.height == 200)
    val matched = AstryxWebLoadRule.layoutParams(android.view.ViewGroup.LayoutParams(match, match).apply { width = match; height = match })
    assertTrue(matched.height == match)
  }

  @Test
  fun theFirstSizeWithBothDimensionsLetsTheLoadRun() {
    assertFalse(AstryxWebLoadRule.sizeArrived(0, 0))
    assertFalse(AstryxWebLoadRule.sizeArrived(1080, 0))
    assertTrue(AstryxWebLoadRule.sizeArrived(1080, 1))
    assertTrue(AstryxWebLoadRule.sizeArrived(320, 480))
  }
}
