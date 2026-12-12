// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The app bar's data: items, menus, title styles, collapse math. */
class AppBarDataTest {
  @Test
  fun barItemIconSceneIsReadAndCountsAsAnIcon() {
    // Revision 8: a built-in glyph's drawing rides as `scene` (a VectorScene JSON) beside the glyph name; an empty one is none.
    val scene = "{\"version\":1,\"viewBox\":[0,0,24,24],\"fit\":\"meet\",\"shapes\":[{\"path\":[0,11,11,1,21,21],\"stroke\":\"#000000ff\",\"strokeWidth\":2}]}"
    val item = BarItemData.of(mapOf("id" to "search", "icon" to mapOf("glyph" to "search", "scene" to scene)))!!
    assertEquals("search", item.iconGlyph)
    assertEquals(scene, item.iconScene)
    assertNull(item.iconImage)
    assertTrue(item.hasIcon)
    val sceneOnly = BarItemData.of(mapOf("id" to "s", "icon" to mapOf("scene" to scene)))!!
    assertTrue(sceneOnly.hasIcon)
    val empty = BarItemData.of(mapOf("id" to "e", "icon" to mapOf("scene" to "")))!!
    assertNull(empty.iconScene)
    assertFalse(empty.hasIcon)
  }

  @Test
  fun barItemFromJavaScript() {
    val item =
        BarItemData.of(
            mapOf(
                "id" to "share", "kind" to "button", "title" to "Share", "icon" to mapOf("glyph" to "share", "image" to "file:///m/share.png"),
                "accessibilityLabel" to "Share page", "accessibilityHint" to "Shares the page", "prominent" to true, "badge" to "3", "selected" to true,
                "disabled" to false,
            ))!!
    assertEquals("share", item.id)
    assertEquals("file:///m/share.png", item.iconImage)
    assertNull(item.iconScene)
    assertTrue(item.hasIcon)
    assertTrue(item.prominent)
    assertEquals(BadgeKind.TEXT, item.badgeKind)
    assertEquals("Share page, 3", item.spokenLabel)
    assertEquals("Shares the page", item.accessibilityHint)
    assertNull(BarItemData.of(mapOf("id" to "x", "accessibilityHint" to ""))!!.accessibilityHint)
    assertNull(BarItemData.of(mapOf("kind" to "button")))
  }

  @Test
  fun badgeIndicatorWinsAndBadgeLabelIsSpoken() {
    val dot = BarItemData(id = "a", title = "Inbox", badge = "9", badgeIndicator = true, badgeLabel = "new mail")
    assertEquals(BadgeKind.DOT, dot.badgeKind)
    assertEquals("Inbox, new mail", dot.spokenLabel)
    assertEquals(BadgeKind.NONE, BarItemData(id = "b").badgeKind)
    assertNull(BarItemData(id = "c").spokenLabel)
    assertTrue(BarItemData(id = "s", kind = "flexibleSpacer").isSpacer)
  }

  @Test
  fun menuSpecParsesNestedInlineAndRejectsOtherVersions() {
    val json =
        """{"version":1,"title":"Sort","items":[{"id":"name","title":"Name","checked":true},""" +
            """{"title":"More","items":[{"id":"date","title":"Date \u2014 newest","subtitle":"desc"}]},""" +
            """{"inline":true,"title":"","items":[{"id":"del","title":"Delete","destructive":true,"disabled":false}]}]}"""
    val spec = MenuSpec.parse(json)!!
    assertEquals("Sort", spec.title)
    assertEquals(3, spec.items.size)
    assertTrue(spec.items[0].checked)
    assertTrue(spec.items[1].isGroup)
    assertEquals("Date — newest", spec.items[1].children[0].title)
    assertEquals("desc", spec.items[1].children[0].subtitle)
    assertTrue(spec.items[2].inline)
    assertTrue(spec.items[2].children[0].destructive)
    assertNull(MenuSpec.parse(""))
    assertNull(MenuSpec.parse("""{"version":2,"items":[]}"""))
    assertNull(MenuSpec.parse("not json"))
    assertNull(MenuSpec.parse("""{"items":[]}"""))
  }

  @Test
  fun absurdlyDeepMenusFailSafe() {
    // Deep enough to overflow a recursive reader or walk: the decode answers null instead of throwing.
    val depth = 200_000
    val deepJson = "[".repeat(depth) + "]".repeat(depth)
    assertNull(MenuSpec.parse(deepJson))
    val deepItems = StringBuilder("""{"version":1,"items":""")
    repeat(depth) { deepItems.append("""[{"title":"g","items":""") }
    deepItems.append("[]")
    repeat(depth) { deepItems.append("}]") }
    deepItems.append("}")
    assertNull(MenuSpec.parse(deepItems.toString()))
  }

  @Test
  fun miniJsonValues() {
    assertEquals(listOf(1L, 2.5, true, false, null, "a\"b\n"), MiniJson.parse("""[1, 2.5, true, false, null, "a\"b\n"]"""))
    assertEquals(mapOf("k" to mapOf<String, Any?>()), MiniJson.parse("""{"k":{}}"""))
  }

  @Test
  fun titleStyleWeights() {
    assertEquals(700, TitleStyle.weightOf("bold"))
    assertEquals(400, TitleStyle.weightOf("normal"))
    assertEquals(600, TitleStyle.weightOf("600"))
    assertEquals(900, TitleStyle.weightOf("950"))
    assertNull(TitleStyle.weightOf(""))
    assertNull(TitleStyle.weightOf("heavy"))
    val style = TitleStyle.of(mapOf("fontFamily" to "Georgia", "fontSize" to 20.0, "fontWeight" to "700", "color" to 0xff000000.toInt()))!!
    assertEquals(20f, style.fontSize)
    assertEquals(700, style.fontWeight)
  }

  @Test
  fun collapseFollowsTheScrollUpToTheRange() {
    assertEquals(0, CollapsePlan.offset(-30, 144))
    assertEquals(50, CollapsePlan.offset(50, 144))
    assertEquals(144, CollapsePlan.offset(400, 144))
    // The small bar never collapses.
    assertEquals(0, CollapsePlan.offset(400, 0))
    assertFalse(CollapsePlan.lifted(100, 144))
    assertTrue(CollapsePlan.lifted(145, 144))
    assertTrue(CollapsePlan.lifted(1, 0))
    assertFalse(CollapsePlan.lifted(0, 0))
  }

  @Test
  fun aLargeTitleNeverRestsPartWayCollapsed() {
    // At an end, past the range, or a small bar: nothing to do.
    assertNull(CollapsePlan.snapTarget(0, 126, 900))
    assertNull(CollapsePlan.snapTarget(126, 126, 900))
    assertNull(CollapsePlan.snapTarget(400, 126, 900))
    assertNull(CollapsePlan.snapTarget(50, 0, 900))
    // Part-way: the nearer end.
    assertEquals(0, CollapsePlan.snapTarget(40, 126, 900))
    assertEquals(126, CollapsePlan.snapTarget(63, 126, 900))
    assertEquals(126, CollapsePlan.snapTarget(100, 126, 900))
    // A short list that cannot scroll the whole range (the emulator: 54 px of 126) goes back to expanded.
    assertEquals(0, CollapsePlan.snapTarget(54, 126, 54))
    assertEquals(0, CollapsePlan.snapTarget(100, 126, 110))
  }
}
