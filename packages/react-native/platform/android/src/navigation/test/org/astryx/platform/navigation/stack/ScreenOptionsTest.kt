// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Every contract `AstryxStackScreen` prop is applied on Android, applied elsewhere (the shadow node, the app bar), or
 * documented as unavailable and a no-op (ScreenOptions.UNAVAILABLE; platform/docs/capabilities/navigation.md).
 */
class ScreenOptionsTest {
  /** The codegen spec's props, read from the spec itself (src/specs/navigation/AstryxStackScreenNativeComponent.ts). */
  private val specProps: List<String> by lazy {
    // Gradle runs the module's JVM tests in platform/android.
    val spec = java.io.File("../src/specs/navigation/AstryxStackScreenNativeComponent.ts").readText()
    val body = spec.substringAfter("export interface NativeProps extends ViewProps {").substringBefore("\n}")
    Regex("""^\s{2}(\w+)\?:""", RegexOption.MULTILINE).findAll(body).map { it.groupValues[1] }.filterNot { it.startsWith("on") }.toList()
  }

  @Test
  fun aLargeTitleInTheRowIsASmallBarNotACollapsingBand() {
    val large = ScreenOptions().with("headerLargeTitleEnabled", true)
    assertTrue(large.collapsingLargeTitle)
    val inRow = large.with("headerLargeTitleInRow", true)
    assertTrue(inRow.headerLargeTitleInRow)
    assertFalse(inRow.collapsingLargeTitle)
    assertFalse(ScreenOptions().with("headerLargeTitleInRow", true).collapsingLargeTitle)
  }

  @Test
  fun specIsRead() {
    assertTrue("read ${specProps.size} props", specProps.size >= 30 && "routeKey" in specProps && "safeAreaEdges" in specProps)
  }

  private val sample: Map<String, Any?> =
      mapOf(
          "routeKey" to "r1", "active" to false, "title" to "T", "headerShown" to false, "headerTransparent" to true,
          "headerLargeTitleEnabled" to true, "headerLargeTitleInRow" to true, "headerSubtitle" to "S", "headerBackVisible" to false, "headerShadowVisible" to false,
          "headerTintColor" to 0xff112233.toInt(), "headerStyle" to 0xff445566.toInt(), "gestureEnabled" to false, "animation" to "fade", "animationTypeForReplace" to "pop", "backPreview" to "shrink",
          "appearance" to "dark", "statusBarStyle" to "light", "statusBarHidden" to true, "scrollViewNativeID" to "astryx-scroll-r1",
      )

  @Test
  fun everySpecPropIsAppliedElsewhereOrUnavailable() {
    for (prop in specProps) {
      val applied = sample.containsKey(prop)
      val accounted = applied || prop in ScreenOptions.UNAVAILABLE || prop in ScreenOptions.ELSEWHERE
      assertTrue("$prop is neither applied, applied elsewhere, nor documented unavailable", accounted)
    }
  }

  @Test
  fun appliedPropsChangeTheOptions() {
    for ((prop, value) in sample) {
      val next = ScreenOptions().with(prop, value)
      assertTrue("$prop did not apply", next != ScreenOptions())
    }
    val options = sample.entries.fold(ScreenOptions()) { acc, (prop, value) -> acc.with(prop, value) }
    assertEquals(StackAnimation.FADE, options.animation)
    assertEquals(true, options.replaceAsPop)
    assertEquals("light", options.statusBarStyle)
  }

  @Test
  fun unavailablePropsAreNoOps() {
    val values = listOf<Any?>(true, false, "x", "minimal", 1.0, null, emptyList<Any>())
    for (prop in ScreenOptions.UNAVAILABLE) {
      for (value in values) assertEquals("$prop must be a no-op on Android", ScreenOptions(), ScreenOptions().with(prop, value))
    }
  }

  @Test
  fun resetsToDefaultsWhenAPropGoesAway() {
    val set = ScreenOptions().with("gestureEnabled", false).with("statusBarStyle", "dark")
    assertEquals(true, set.with("gestureEnabled", null).gestureEnabled)
    assertEquals("auto", set.with("statusBarStyle", null).statusBarStyle)
    assertEquals("auto", set.with("statusBarStyle", "sideways").statusBarStyle)
  }
}
