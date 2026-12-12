// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.astryx.platform.navigation.NavigationIcon
import org.astryx.platform.seam.AstryxSeamColor
import org.astryx.platform.seam.AstryxTabScreenSeamTabBarIcon
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The navigation views' record props (their native seam) give the screen exactly what the objects gave it before: a bar
 * item, a title style and a tab icon read through a record equal the ones read from the object directly.
 */
class StackScreenSeamTest {
  private val scene = """{"version":1,"viewBox":[0,0,24,24],"fit":"meet","shapes":[{"path":[0,11,11,1,21,21],"stroke":"#000000ff","strokeWidth":2}]}"""

  private fun viaRecord(map: Map<String, Any?>): BarItemData? = barItemRecordOf(map)?.let { barItemDataOf(it) }

  @Test
  fun barItemsReadThroughTheRecordEqualTheObjectReading() {
    val objects =
        listOf(
            mapOf("id" to "share", "kind" to "button", "title" to "Share", "icon" to mapOf("glyph" to "share", "image" to "file:///m/share.png"),
                "accessibilityLabel" to "Share page", "accessibilityHint" to "Shares the page", "prominent" to true, "badge" to "3", "selected" to true),
            mapOf("id" to "more", "kind" to "menu", "menu" to "{\"items\":[]}", "icon" to mapOf("glyph" to "more", "scene" to scene), "badgeIndicator" to true),
            mapOf("id" to "empty", "icon" to mapOf("scene" to "", "sf" to "house"), "accessibilityHint" to "", "badge" to "", "hidden" to true, "disabled" to true),
            mapOf("id" to "spacer", "kind" to "flexibleSpacer"),
            mapOf("id" to "plain"),
        )
    for (map in objects) assertEquals(map["id"].toString(), BarItemData.of(map), viaRecord(map))
  }

  @Test
  fun aBarItemWithoutAnIdIsDroppedBothWays() {
    val map = mapOf("title" to "No id")
    assertNull(BarItemData.of(map))
    assertNull(viaRecord(map))
  }

  @Test
  fun titleStylesReadThroughTheRecordEqualTheObjectReading() {
    // Processed Android colours are signed ARGB ints (as numbers in the object).
    val red = 0xFFFF0000.toInt()
    val objects =
        listOf(
            mapOf("fontFamily" to "Inter", "fontSize" to 17.0, "fontWeight" to "600", "color" to red.toDouble()),
            mapOf("fontSize" to 0.0, "fontWeight" to "bold"),
            mapOf("fontFamily" to "", "fontWeight" to ""),
            mapOf("color" to mapOf("resource_paths" to listOf("?attr/colorPrimary"))),
            emptyMap(),
        )
    for (map in objects) assertEquals(map.toString(), TitleStyle.of(map), titleStyleOf(titleStyleRecordOf(map)))
  }

  @Test
  fun colourBitsRoundTripThroughTheSeam() {
    for (argb in listOf(0xFFFF0000.toInt(), 0x80123456.toInt(), 0, -1, 0x00FFFFFF)) {
      assertEquals(argb, AstryxSeamColor.toArgb(AstryxSeamColor.fromArgb(argb)))
    }
    assertEquals(0xFF0000FF.toInt(), AstryxSeamColor.fromArgb(0xFFFF0000.toInt()))
  }

  @Test
  fun tabIconRecordFollowsTheObjectRules() {
    assertEquals(NavigationIcon(glyph = "home", scene = scene), NavigationIcon.of(AstryxTabScreenSeamTabBarIcon(sf = "", glyph = "home", scene = scene)))
    assertEquals(NavigationIcon(sf = "house", image = "file:///m/i.png"), NavigationIcon.of(AstryxTabScreenSeamTabBarIcon(sf = "house", image = "file:///m/i.png")))
    // Nothing Android draws: no icon.
    assertNull(NavigationIcon.of(AstryxTabScreenSeamTabBarIcon(sf = "house", glyph = "", image = "", scene = "")))
  }
}
