// Copyright (c) Meta Platforms, Inc. and affiliates.

// The swipe row never takes the system back gesture: on Android the system's edge swipe wins over app views unless a
// view excludes its bounds (View.setSystemGestureExclusionRects) or claims the edge from the gesture insets, and the row
// does neither, under every drag rule, open or closed. A source guard over every swipe-row source in the package (a
// helper the row's code moves into is covered by its name), because the exclusion would be one assignment anywhere.
package org.astryx.platform.gestures

import java.io.File
import org.astryx.platform.ModuleSources
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SwipeRowSystemBackTest {
  private val dir = File(ModuleSources.moduleDir, "src/controls/java/org/astryx/platform/gestures")

  /** Ways to claim the back-gesture edge: exclusion rects, or reading the system gesture insets (both APIs). */
  private val claims = listOf("SystemGestureExclusion", "systemGestureInsets", "systemGestures(", "mandatorySystemGestures(")

  @Test
  fun theRowExcludesNothingFromTheSystemBackGesture() {
    val sources = (dir.listFiles() ?: emptyArray()).filter { it.isFile && it.extension == "kt" && it.name.contains("SwipeRow") }
    val names = sources.map { it.name }.toSet()
    assertTrue("the swipe row's sources are where they were looked for: $names", names.containsAll(listOf("AstryxSwipeRow.kt", "SwipeRowRules.kt")))
    for (source in sources) {
      val code = source.readLines().filterNot { it.trimStart().startsWith("//") || it.trimStart().startsWith("*") }.joinToString("\n")
      for (claim in claims) {
        assertFalse("${source.name} must not claim the back-gesture edge ($claim)", code.contains(claim, ignoreCase = true))
      }
    }
  }
}
