// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import org.junit.Assert.assertEquals
import org.junit.Test

/** The bundle root a Debug build's Metro loads: the generated shell's meta-data, else React Native's `index`. */
class AstryxReactApplicationTest {
  @Test
  fun theBundleRootIsTheShellsMetaDataOrIndex() {
    assertEquals("index.app", AstryxReactApplication.bundleRoot("index.app"))
    assertEquals(".astryx/entry", AstryxReactApplication.bundleRoot(" .astryx/entry "))
    assertEquals("index", AstryxReactApplication.bundleRoot(null))
    assertEquals("index", AstryxReactApplication.bundleRoot("  "))
  }
}
