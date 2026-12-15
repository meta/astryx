// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the appearance override's rule and store (AstryxAppearanceStore.kt): the three values and
// `invalid`, the night modes the activity and the module apply, the saved text and its round trip through a folder
// (system deletes the file; a missing or odd file reads as system), and who may set it (the app's runtime only); the
// system's per-app night mode (AstryxApplicationNightMode.kt, API 31+): the mode for each choice, when a launch hands it
// over again, the record of what was handed over, and nothing at all below API 31.
package org.astryx.platform.appearance

import android.app.UiModeManager
import android.content.ContextWrapper
import android.content.res.Configuration
import androidx.appcompat.app.AppCompatDelegate
import java.io.File
import java.nio.file.Files
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxAppearanceRuleTest {
  @Test
  fun theThreeValuesParseAndAnythingElseIsInvalid() {
    assertEquals("light", AstryxAppearanceRule.parse("light"))
    assertEquals("dark", AstryxAppearanceRule.parse("dark"))
    assertEquals("system", AstryxAppearanceRule.parse("system"))
    for (bad in listOf(null, "", "Light", "DARK", "auto", "night", " dark")) assertNull(bad ?: "null", AstryxAppearanceRule.parse(bad))
  }

  @Test
  fun theNightModesAreAppCompats() {
    assertEquals(AppCompatDelegate.MODE_NIGHT_NO, AstryxAppearanceRule.nightMode("light"))
    assertEquals(AppCompatDelegate.MODE_NIGHT_YES, AstryxAppearanceRule.nightMode("dark"))
    assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, AstryxAppearanceRule.nightMode("system"))
    assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, AstryxAppearanceRule.nightMode(null))
    assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, AstryxAppearanceRule.nightMode("odd"))
  }

  @Test
  fun theSavedTextIsTheValueForLightAndDarkAndNothingForSystem() {
    assertEquals("light", AstryxAppearanceRule.savedText("light"))
    assertEquals("dark", AstryxAppearanceRule.savedText("dark"))
    assertNull(AstryxAppearanceRule.savedText("system"))
    assertEquals("system", AstryxAppearanceRule.fromSavedText(null))
    assertEquals("system", AstryxAppearanceRule.fromSavedText(""))
    assertEquals("system", AstryxAppearanceRule.fromSavedText("garbage"))
    assertEquals("dark", AstryxAppearanceRule.fromSavedText("dark\n"))
  }

  @Test
  fun onlyTheAppRuntimeMaySetIt() {
    assertTrue(AstryxAppearanceRule.allowed("app"))
    assertFalse(AstryxAppearanceRule.allowed("project-0123456789abcdef"))
    assertFalse(AstryxAppearanceRule.allowed("unbound-0123456789abcdef"))
    assertFalse(AstryxAppearanceRule.allowed(""))
  }

  @Test
  fun theStoreRoundTripsAndSystemRemovesTheFile() {
    val folder = Files.createTempDirectory("astryx-appearance").toFile()
    try {
      val store = AstryxAppearanceStore(folder)
      assertEquals("system", store.read()) // nothing saved yet
      store.write("dark")
      assertEquals("dark", store.read())
      assertEquals("dark", File(File(folder, "AstryxAppearance"), "override").readText())
      store.write("light")
      assertEquals("light", store.read())
      // A second store over the same folder (the next launch) reads the same choice.
      assertEquals("light", AstryxAppearanceStore(folder).read())
      store.write("system")
      assertEquals("system", store.read())
      assertFalse(File(File(folder, "AstryxAppearance"), "override").exists())
      store.write("system") // nothing to remove: fine
      // An odd file reads as system, never throws.
      File(File(folder, "AstryxAppearance"), "override").writeText("purple")
      assertEquals("system", store.read())
    } finally {
      folder.deleteRecursively()
    }
  }

  @Test
  fun theLaunchApplyIsTheSavedChoicesNightModeAndNothingForSystem() {
    // What AstryxAppearanceWork.applySavedAtLaunch feeds AppCompat for each saved text (the initializer's APPEARANCE step, before any activity).
    assertEquals(AppCompatDelegate.MODE_NIGHT_YES, AstryxAppearanceRule.nightMode(AstryxAppearanceRule.fromSavedText("dark")))
    assertEquals(AppCompatDelegate.MODE_NIGHT_NO, AstryxAppearanceRule.nightMode(AstryxAppearanceRule.fromSavedText("light")))
    assertEquals("system", AstryxAppearanceRule.fromSavedText(null)) // the launch step leaves the mode alone
  }

  @Test
  fun theSystemsNightModeForEachChoice() {
    assertEquals(UiModeManager.MODE_NIGHT_NO, AstryxAppearanceRule.applicationNightMode("light"))
    assertEquals(UiModeManager.MODE_NIGHT_YES, AstryxAppearanceRule.applicationNightMode("dark"))
    assertEquals(UiModeManager.MODE_NIGHT_AUTO, AstryxAppearanceRule.applicationNightMode("system"))
    assertEquals(UiModeManager.MODE_NIGHT_AUTO, AstryxAppearanceRule.applicationNightMode(null))
  }

  @Test
  fun aLaunchHandsTheSavedChoiceOverOnlyWhenTheSystemsCopyMayDiffer() {
    val night = Configuration.UI_MODE_NIGHT_YES
    val day = Configuration.UI_MODE_NIGHT_NO
    // Never handed over (saved before this version, or the record is gone): handed over at this launch.
    assertEquals(UiModeManager.MODE_NIGHT_YES, AstryxAppearanceRule.applicationNightModeAtLaunch("dark", null, day))
    assertEquals(UiModeManager.MODE_NIGHT_NO, AstryxAppearanceRule.applicationNightModeAtLaunch("light", null, night))
    // Handed over and the process started in it: nothing (the steady state: no system call on a normal launch).
    assertNull(AstryxAppearanceRule.applicationNightModeAtLaunch("dark", "dark", night))
    assertNull(AstryxAppearanceRule.applicationNightModeAtLaunch("light", "light", day))
    assertNull(AstryxAppearanceRule.applicationNightModeAtLaunch("dark", "dark", null)) // night bits unknown: trust the record
    // The record says another choice: handed over.
    assertEquals(UiModeManager.MODE_NIGHT_NO, AstryxAppearanceRule.applicationNightModeAtLaunch("light", "dark", night))
    // Recorded, but the process did not start in it (the system forgot the app's mode): handed over again.
    assertEquals(UiModeManager.MODE_NIGHT_YES, AstryxAppearanceRule.applicationNightModeAtLaunch("dark", "dark", day))
    assertEquals(UiModeManager.MODE_NIGHT_NO, AstryxAppearanceRule.applicationNightModeAtLaunch("light", "light", night))
    // System: auto only when a light/dark was handed over before; an app that never saved a choice is never touched.
    assertEquals(UiModeManager.MODE_NIGHT_AUTO, AstryxAppearanceRule.applicationNightModeAtLaunch("system", "dark", night))
    assertEquals(UiModeManager.MODE_NIGHT_AUTO, AstryxAppearanceRule.applicationNightModeAtLaunch("system", "light", day))
    assertNull(AstryxAppearanceRule.applicationNightModeAtLaunch("system", null, night))
    assertNull(AstryxAppearanceRule.applicationNightModeAtLaunch("system", null, day))
    assertNull(AstryxAppearanceRule.applicationNightModeAtLaunch("system", null, null))
  }

  @Test
  fun theRecordOfWhatWasHandedOverRoundTrips() {
    val folder = Files.createTempDirectory("astryx-appearance-applied").toFile()
    try {
      val store = AstryxAppearanceStore(folder)
      val record = File(File(folder, "AstryxAppearance"), "application-night-mode")
      assertNull(store.readApplied())
      store.writeApplied("dark")
      assertEquals("dark", store.readApplied())
      assertEquals("dark", AstryxAppearanceStore(folder).readApplied()) // the next launch
      store.writeApplied("light")
      assertEquals("light", store.readApplied())
      store.writeApplied("system")
      assertNull(store.readApplied())
      assertFalse(record.exists())
      store.writeApplied("system") // nothing to remove: fine
      record.parentFile!!.mkdirs()
      record.writeText("purple")
      assertNull(store.readApplied()) // an odd record reads as none, never throws
      // The record and the saved choice are separate files: writing one leaves the other.
      store.write("dark")
      store.writeApplied("system")
      assertEquals("dark", store.read())
    } finally {
      folder.deleteRecursively()
    }
  }

  @Test
  fun belowApi31NothingIsHandedToTheSystem() {
    assertFalse(AstryxApplicationNightMode.supported(30))
    assertTrue(AstryxApplicationNightMode.supported(31))
    assertTrue(AstryxApplicationNightMode.supported(36))
    // A bare wrapper with no base context: below 31 neither path reads the store or calls the system.
    val untouchable = ContextWrapper(null)
    assertFalse(AstryxApplicationNightMode.set(untouchable, "dark", sdk = 30))
    assertFalse(AstryxApplicationNightMode.reconcileAtLaunch(untouchable, "dark", sdk = 30))
    assertFalse(AstryxApplicationNightMode.reconcileAtLaunch(untouchable, "system", sdk = 24))
  }

  @Test
  fun aPendingHandOverWaitsForTheAppToGoToTheBackground() {
    val gate = AstryxApplicationNightMode.BackgroundGate()
    assertFalse(gate.stopped(changingConfigurations = false)) // nothing started yet: not a background
    gate.started() // the launch's activity
    gate.started() // a second activity on top (a settings screen)
    assertFalse(gate.stopped(changingConfigurations = false)) // one still started
    gate.started()
    assertFalse(gate.stopped(changingConfigurations = true)) // recreated for a configuration change: not a background
    assertTrue(gate.stopped(changingConfigurations = false)) // the last one stops: the app is in the background
    gate.started()
    assertFalse(gate.stopped(changingConfigurations = false)) // once only
  }

  // The `persist-false` feature, `persist: false`: AppCompat's default night mode takes it (the activities, their bars and the
  // Modal windows' bars follow that configuration change, as for a saved change), but the store keeps its file and the
  // system's per-app night mode (UiModeManager.setApplicationNightMode, which outlives the process) is never called.
  @Test
  fun aRunOnlyChangeAppliesWithoutWritingTheStoreOrHandingItToTheSystem() {
    val folder = Files.createTempDirectory("appearance-run").toFile()
    try {
      val store = AstryxAppearanceStore(folder)
      store.write("light")
      val modes = mutableListOf<Int>()
      val handed = mutableListOf<String>()
      val change = AstryxAppearanceChange(store, setDefaultNightMode = { modes += it }, handToSystem = { handed += it })
      val before = File(folder, "AstryxAppearance").walkTopDown().map { it.relativeTo(folder).path to (if (it.isFile) it.readText() else "") }.toList()
      change.keep("dark", persist = false)
      change.apply("dark", persist = false)
      assertEquals(listOf(AppCompatDelegate.MODE_NIGHT_YES), modes)
      assertTrue("never handed to the system's per-app night mode", handed.isEmpty())
      assertEquals("light", store.read())
      assertEquals("no file written or removed", before, File(folder, "AstryxAppearance").walkTopDown().map { it.relativeTo(folder).path to (if (it.isFile) it.readText() else "") }.toList())
      assertEquals("dark", AstryxAppearanceRun.override)
      // A later activity (the app-lifecycle host's reapply) keeps the run's own, not the saved light.
      assertEquals(AppCompatDelegate.MODE_NIGHT_YES, AstryxAppearanceRule.reapplyMode("light", AstryxAppearanceRun.override, AppCompatDelegate.MODE_NIGHT_NO))
      assertNull(AstryxAppearanceRule.reapplyMode("light", AstryxAppearanceRun.override, AppCompatDelegate.MODE_NIGHT_YES))
      // A run-only `system` follows the system without removing the saved file.
      change.keep("system", persist = false)
      change.apply("system", persist = false)
      assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, modes.last())
      assertEquals("light", store.read())
      assertEquals(AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM, AstryxAppearanceRule.reapplyMode("light", AstryxAppearanceRun.override, AppCompatDelegate.MODE_NIGHT_NO))
      assertTrue(handed.isEmpty())
      // Restoring (setOverride(getOverride()), saved): the store keeps the same word, the system gets it, the run's own goes.
      change.keep("light", persist = true)
      change.apply("light", persist = true)
      assertEquals("light", store.read())
      assertEquals(listOf("light"), handed)
      assertNull(AstryxAppearanceRun.override)
      assertEquals(AppCompatDelegate.MODE_NIGHT_NO, modes.last())
    } finally {
      AstryxAppearanceRun.override = null
      folder.deleteRecursively()
    }
  }

  @Test
  fun aSavedChangeWritesTheStoreAndHandsItToTheSystem() {
    val folder = Files.createTempDirectory("appearance-saved").toFile()
    try {
      val store = AstryxAppearanceStore(folder)
      val handed = mutableListOf<String>()
      val change = AstryxAppearanceChange(store, setDefaultNightMode = {}, handToSystem = { handed += it })
      AstryxAppearanceRun.override = "dark"
      change.keep("light", persist = true)
      change.apply("light", persist = true)
      assertEquals("light", store.read())
      assertEquals(listOf("light"), handed)
      assertNull("a saved change forgets the run's own", AstryxAppearanceRun.override)
      assertNull("nothing run-only: the saved rule as usual", AstryxAppearanceRule.reapplyMode("light", null, AppCompatDelegate.MODE_NIGHT_NO))
    } finally {
      AstryxAppearanceRun.override = null
      folder.deleteRecursively()
    }
  }
}
