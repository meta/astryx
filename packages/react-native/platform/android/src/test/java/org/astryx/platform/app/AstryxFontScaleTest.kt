// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Core's font-scale finish (app/AstryxFontScale.kt): which navigation bars it rescales after a change handled in place. */
class AstryxFontScaleTest {
  @Test
  fun aBarItsOwnerResizesIsNotRescaledAgain() {
    // The platform's tabs host rebuilds its bar at the new font size (labels in sp, Material's font scaling on) and tags
    // it: rescaling it too drew the labels at scale² (emulator API 36, 1.0 → 2.0: four times the 1.0 size).
    assertFalse(AstryxFontScale.rescalesBar(true))
  }

  @Test
  fun anyOtherBarIsRescaled() {
    // react-native-screens' bar (labels sized in px from sp once, when its appearance is applied): no tag.
    assertTrue(AstryxFontScale.rescalesBar(null))
    assertTrue(AstryxFontScale.rescalesBar(false))
  }
}
