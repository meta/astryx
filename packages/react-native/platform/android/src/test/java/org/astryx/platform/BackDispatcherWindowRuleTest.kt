// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A view's back callback goes on its own window's dispatcher (View.findViewTreeOnBackPressedDispatcherOwner), never
 * straight on the activity's: a React Native Modal is a ComponentDialog with its own dispatcher, and back in that window
 * never reaches the activity's (the R2 emulator run: back on a Preview project's pushed page — the doc site presents
 * Preview in a modal window — closed the whole Preview instead of reaching the project). The project host and the stack
 * host register through it; the activity's own callback (AstryxReactActivity) is the activity's by definition.
 */
class BackDispatcherWindowRuleTest {
  private fun source(relative: String): String = File(ModuleSources.moduleDir, relative).readText()

  @Test
  fun thePreviewHostAndTheStackHostUseTheirWindowsDispatcher() {
    val files =
        listOf(
            "src/preview/java/org/astryx/platform/preview/AstryxPreviewHostView.kt",
            "src/navigation/java/org/astryx/platform/navigation/stack/AstryxStackHostView.kt",
        )
            // A tree without a capability's source set (the open package's export has no preview) has nothing to check.
            .filter { File(ModuleSources.moduleDir, it.substringBefore("/java/")).isDirectory }
    for (file in files) {
      val text = source(file)
      assertTrue(file, text.contains("findViewTreeOnBackPressedDispatcherOwner()"))
      // No callback added straight to an activity's dispatcher (the fallback when the view has no window owner reads
      // the activity's dispatcher into the same variable first).
      val direct = Regex("""(activity|owner)\.onBackPressedDispatcher\.addCallback""").findAll(text).map { it.value }.toList()
      assertEquals(file, emptyList<String>(), direct)
    }
  }
}
