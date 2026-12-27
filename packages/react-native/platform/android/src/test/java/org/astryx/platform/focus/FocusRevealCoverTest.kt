// Copyright (c) Meta Platforms, Inc. and affiliates.

// How the focus reveal (AstryxFocusReveal.splitCovers) splits the bands drawn over a scroll view into a covered top and
// bottom, in a 2400 px tall window whose navigation bar band is 2337 to 2400 and whose status bar band is 0 to 136. A
// sheet at a partial stop moves its body's frame partly below the window, so the navigation bar's band is in the upper
// half of the whole frame; it still covers the frame's bottom, as it does for a frame inside the window.
package org.astryx.platform.focus

import org.junit.Assert.assertEquals
import org.junit.Test

class FocusRevealCoverTest {
  private val navigationBar = 2337 to 2400
  private val statusBar = 0 to 136

  @Test
  fun aFrameRunningPastTheWindowsBottomHasTheNavigationBarAtItsBottom() {
    // A body 2400 px tall moved down by half the window: 1200 to 3600.
    val cover = AstryxFocusReveal.splitCovers(1200, 3600, 0, 2400, listOf(navigationBar))
    assertEquals(AstryxFocusReveal.Cover(top = 0, bottom = 3600 - 2337), cover)
  }

  @Test
  fun aFrameInsideTheWindowIsSplitAsBefore() {
    val cover = AstryxFocusReveal.splitCovers(0, 2400, 0, 2400, listOf(statusBar, navigationBar))
    assertEquals(AstryxFocusReveal.Cover(top = 136, bottom = 2400 - 2337), cover)
    // A bar drawn over the middle of the upper half covers the top; one over the lower half covers the bottom.
    assertEquals(AstryxFocusReveal.Cover(top = 700, bottom = 0), AstryxFocusReveal.splitCovers(0, 2400, 0, 2400, listOf(500 to 700)))
    assertEquals(AstryxFocusReveal.Cover(top = 0, bottom = 2400 - 1800), AstryxFocusReveal.splitCovers(0, 2400, 0, 2400, listOf(1800 to 2000)))
  }

  @Test
  fun aFrameWhollyOutsideTheWindowIsSplitAtItsOwnMiddle() {
    assertEquals(AstryxFocusReveal.Cover(top = 0, bottom = 300), AstryxFocusReveal.splitCovers(2500, 3000, 0, 2400, listOf(2700 to 2800)))
  }
}
