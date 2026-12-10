// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the launch link's appearance (AstryxLaunchLinkAppearance.kt, AstryxAppearance): the opt-in
// (no parameter named: nothing), ACTION_VIEW only, the app's own URLs only (the package lookup asked last, only for a
// link that carries a known value), the three values and nothing else, the query parsing (first value, percent-decoding,
// the fragment left out), and the change it makes: AppCompat's default night mode and the run-only override, never the
// saved store and never the system's per-app night mode.
package org.astryx.platform.appearance

import androidx.appcompat.app.AppCompatDelegate
import java.io.File
import java.nio.file.Files
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxLaunchLinkAppearanceTest {
  private val view = AstryxLaunchLinkAppearance.ACTION_VIEW
  private val own: (String) -> Boolean = { it.startsWith("myapp:") || it.startsWith("MyApp:") }

  @After
  fun forgetTheRun() {
    AstryxAppearanceRun.override = null
  }

  @Test
  fun theOptInNamesTheParameter() {
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=dark", null, own))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=dark", "", own))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=dark", "  ", own))
    assertEquals("dark", AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=dark", "mode", own))
    // Another parameter name: this link's `mode` is not the app's.
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=dark", "theme", own))
    assertEquals("light", AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?theme=light", "theme", own))
  }

  @Test
  fun onlyActionViewCounts() {
    for (action in listOf(null, "android.intent.action.MAIN", "android.intent.action.SEND", "android.intent.action.VIEW_LOCUS")) {
      assertNull(action ?: "null", AstryxLaunchLinkAppearance.requested(action, "myapp://storybook?mode=dark", "mode", own))
    }
    assertNull(AstryxLaunchLinkAppearance.requested(view, null, "mode", own))
  }

  @Test
  fun onlyTheAppsOwnUrlsCount() {
    assertNull(AstryxLaunchLinkAppearance.requested(view, "otherapp://storybook?mode=dark", "mode", own))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "https://example.com/?mode=dark", "mode", own))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "storybook?mode=dark", "mode", own))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "1app://x?mode=dark", "mode", own))
    // The scheme is compared as the package lookup resolves it (the lookup decides; a case-variant scheme it owns counts).
    assertEquals("dark", AstryxLaunchLinkAppearance.requested(view, "MyApp://storybook?mode=dark", "mode", own))
  }

  @Test
  fun thePackageLookupIsAskedLastAndOnlyForAKnownValue() {
    var asked = 0
    val counting: (String) -> Boolean = { asked++; true }
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=sepia", "mode", counting))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook", "mode", counting))
    assertNull(AstryxLaunchLinkAppearance.requested("android.intent.action.MAIN", "myapp://storybook?mode=dark", "mode", counting))
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=dark", null, counting))
    assertEquals(0, asked)
    assertEquals("system", AstryxLaunchLinkAppearance.requested(view, "myapp://storybook?mode=system", "mode", counting))
    assertEquals(1, asked)
  }

  @Test
  fun theThreeValuesAndNothingElse() {
    for (value in listOf("light", "dark", "system")) assertEquals(value, AstryxLaunchLinkAppearance.requested(view, "myapp://x?mode=$value", "mode", own))
    for (bad in listOf("", "Dark", "DARK", "auto", "night", "dark ", "1")) {
      assertNull(bad, AstryxLaunchLinkAppearance.requested(view, "myapp://x?mode=$bad", "mode", own))
    }
    assertNull(AstryxLaunchLinkAppearance.requested(view, "myapp://x?mode", "mode", own))
  }

  @Test
  fun theQueryIsParsedAsAUrlsQuery() {
    assertEquals("dark", AstryxLaunchLinkAppearance.queryValue("myapp://storybook?path=a%2Fb&mode=dark&x=1", "mode"))
    // The first value wins; a percent-encoded value decodes; the fragment is not the query.
    assertEquals("light", AstryxLaunchLinkAppearance.queryValue("myapp://x?mode=light&mode=dark", "mode"))
    assertEquals("dark", AstryxLaunchLinkAppearance.queryValue("myapp://x?mode=%64ark", "mode"))
    assertNull(AstryxLaunchLinkAppearance.queryValue("myapp://x#mode=dark", "mode"))
    assertEquals("light", AstryxLaunchLinkAppearance.queryValue("myapp://x?mode=light#mode=dark", "mode"))
    assertNull(AstryxLaunchLinkAppearance.queryValue("myapp://x?modes=dark&amode=dark", "mode"))
    assertEquals("", AstryxLaunchLinkAppearance.queryValue("myapp://x?mode", "mode"))
    // A malformed escape skips that pair instead of throwing.
    assertNull(AstryxLaunchLinkAppearance.queryValue("myapp://x?mode=%zz", "mode"))
    assertEquals("myapp", AstryxLaunchLinkAppearance.schemeOf("MyApp://x"))
    assertNull(AstryxLaunchLinkAppearance.schemeOf("://x"))
    assertNull(AstryxLaunchLinkAppearance.schemeOf("my app://x"))
  }

  @Test
  fun theChangeIsRunOnlyNeverTheStoreNorTheSystemsNightMode() {
    val folder = Files.createTempDirectory("astryx-launch-link").toFile()
    try {
      val store = AstryxAppearanceStore(folder)
      store.write("light")
      val modes = mutableListOf<Int>()
      val handed = mutableListOf<String>()
      AstryxLaunchLinkAppearance.applyRunOnly("dark", store, { modes.add(it) }, { handed.add(it) })
      assertEquals(listOf(AppCompatDelegate.MODE_NIGHT_YES), modes)
      assertEquals("dark", AstryxAppearanceRun.override)
      assertTrue("the system's per-app night mode is never set", handed.isEmpty())
      // The saved choice and the record of what the system was handed are untouched.
      assertEquals("light", store.read())
      assertNull(store.readApplied())
      assertEquals("light", File(File(folder, "AstryxAppearance"), "override").readText())
      assertFalse(File(File(folder, "AstryxAppearance"), "application-night-mode").exists())
      // `system` from a link follows the system for the run, still saving nothing.
      AstryxLaunchLinkAppearance.applyRunOnly("system", store, { modes.add(it) }, { handed.add(it) })
      assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, modes.last())
      assertEquals("system", AstryxAppearanceRun.override)
      assertEquals("light", store.read())
      assertTrue(handed.isEmpty())
      // The app-lifecycle host's reapply keeps the run's own (not the saved light).
      assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, AstryxAppearanceRule.reapplyMode("light", AstryxAppearanceRun.override, AppCompatDelegate.MODE_NIGHT_NO))
    } finally {
      folder.deleteRecursively()
    }
  }

  @Test
  fun aNewProcessHasNoRunOverride() {
    // AstryxAppearanceRun lives in memory only: the module's getRunOverride reads null (`''` on the wire) until a change.
    assertNull(AstryxAppearanceRun.override)
    assertEquals(1, AstryxAppearanceModule.MODULE_VERSION)
  }
}
