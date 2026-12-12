// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The bar icon's data: what Android draws, in which order (the drawing itself is android.graphics, exercised on a device). */
class NavigationIconTest {
  private val scene = """{"version":1,"viewBox":[0,0,24,24],"fit":"meet","shapes":[{"path":[0,11,11,1,21,21],"stroke":"#000000ff","strokeWidth":2}]}"""

  @Test
  fun sourcesInOrderImageThenSceneThenGlyph() {
    // An app's image wins; a built-in glyph's scene comes before the glyph name as an app drawable; `sf` is iOS's.
    val all = NavigationIcon(sf = "house", glyph = "home", image = "file:///m/home.png", scene = scene)
    assertEquals(listOf(NavigationIcon.Source.Image("file:///m/home.png"), NavigationIcon.Source.Scene(scene), NavigationIcon.Source.Glyph("home")), all.androidSources)
    // The router's shape for a built-in glyph on Android: the glyph with its scene, no image.
    val builtIn = NavigationIcon(glyph = "search", scene = scene)
    assertEquals(listOf(NavigationIcon.Source.Scene(scene), NavigationIcon.Source.Glyph("search")), builtIn.androidSources)
    assertFalse(builtIn.isEmpty)
  }

  @Test
  fun emptyFieldsCountAsAbsent() {
    assertTrue(NavigationIcon(sf = "house").isEmpty)
    assertTrue(NavigationIcon(glyph = "", image = "", scene = "").isEmpty)
    assertEquals(emptyList<NavigationIcon.Source>(), NavigationIcon(glyph = "", scene = "").androidSources)
    assertFalse(NavigationIcon(scene = scene).isEmpty)
    assertEquals(listOf(NavigationIcon.Source.Scene(scene)), NavigationIcon(scene = scene).androidSources)
  }
}
