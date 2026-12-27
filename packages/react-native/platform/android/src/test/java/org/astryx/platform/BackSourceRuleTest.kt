// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * Android 16 back (target SDK 36): `Activity.onBackPressed()` is not called and `KEYCODE_BACK` is not
 * dispatched, so back reaches an app only through the OnBackPressedDispatcher. The platform's sources (every source
 * set) never override onBackPressed in an activity or dialog, never call super.onBackPressed(), and never listen for
 * the back key; dispatcher calls (`onBackPressedDispatcher.onBackPressed()`) and React Native's
 * `ReactHost.onBackPressed()` are fine.
 */
class BackSourceRuleTest {
  private val forbidden =
      listOf(
          Regex("""override\s+fun\s+onBackPressed\s*\(""") to "an onBackPressed override (Kotlin)",
          Regex("""public\s+void\s+onBackPressed\s*\(\s*\)""") to "an onBackPressed override (Java)",
          Regex("""super\.onBackPressed\s*\(""") to "super.onBackPressed()",
          Regex("""\bKEYCODE_BACK\b""") to "KEYCODE_BACK",
          Regex("""setOnKeyListener\s*[({][^\n]*(?:\n[^\n]*){0,6}?KEYCODE_BACK""") to "a back-key OnKeyListener",
      )

  /**
   * AstryxDialogBack.kt replaces a React Native Modal's back-key listener, which still receives the key on API 33+ after
   * the dispatcher took the press: it consumes that duplicate and sends a key the dispatcher never saw TO the dispatcher.
   * It takes no back itself (AstryxDialogBackTest pins its outcomes). DialogEscapeKeyTest.kt (instrumented) builds a
   * dialog as React Native's Modal does, with its back-key listener, and presses the back key through the window.
   */
  private val EXEMPT = setOf("AstryxDialogBack.kt", "DialogEscapeKeyTest.kt")

  @Test
  fun noSourceTakesBackOutsideTheDispatcher() {
    val findings =
        (ModuleSources.kotlinSources() + ModuleSources.javaSources()).filter { it.name !in EXEMPT }.flatMap { file ->
          val text = file.readText()
          forbidden.filter { (pattern, _) -> pattern.containsMatchIn(text) }.map { (_, what) -> "${file.relativeTo(ModuleSources.moduleDir)}: $what" }
        }
    assertEquals("Back goes through the OnBackPressedDispatcher only (native-stack design note §4.1).", emptyList<String>(), findings)
  }
}
