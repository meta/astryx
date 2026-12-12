// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Test

/** The recoloured bar's fill: a lifted bar stays lifted in the new mode (Material's lift colour over its container colour). */
class AppBarColorsTest {
  private val lightSurface = 0xFFFEF7FF.toInt()
  private val lightContainer = 0xFFF3EDF7.toInt()

  @Test
  fun atRestTheContainerColour() {
    assertEquals(lightSurface, AppBarColors.liftedFill(lightSurface, lightContainer, lifted = false))
  }

  @Test
  fun liftedAnOpaqueLiftColourCoversTheContainer() {
    assertEquals(lightContainer, AppBarColors.liftedFill(lightSurface, lightContainer, lifted = true))
  }

  @Test
  fun liftedATranslucentLiftColourIsLayeredOverTheContainer() {
    // 50 % black over white: mid grey (127), opaque, as ColorUtils.compositeColors gives.
    assertEquals(0xFF7F7F7F.toInt(), AppBarColors.liftedFill(0xFFFFFFFF.toInt(), 0x80000000.toInt(), lifted = true))
  }
}
