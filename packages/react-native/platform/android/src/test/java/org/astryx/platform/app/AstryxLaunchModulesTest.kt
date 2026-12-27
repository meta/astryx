// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The launch-module choice of a generated shell: the default, a listed extra, an unlisted one, no list. */
class AstryxLaunchModulesTest {
  @Test
  fun theDefaultWithoutAnExtra() {
    assertEquals("ShowcaseLive", AstryxLaunchModules.choose("ShowcaseLive", listOf("ShowcaseLiveMock"), null))
    assertEquals("ShowcaseLive", AstryxLaunchModules.choose("ShowcaseLive", listOf("ShowcaseLiveMock"), ""))
  }

  @Test
  fun aListedExtraPicksThatModule() {
    assertEquals("ShowcaseUnmountBench", AstryxLaunchModules.choose("ShowcaseLive", listOf("ShowcaseLiveMock", "ShowcaseUnmountBench"), "ShowcaseUnmountBench"))
  }

  @Test
  fun anUnlistedExtraIsIgnored() {
    assertEquals("ShowcaseLive", AstryxLaunchModules.choose("ShowcaseLive", listOf("ShowcaseLiveMock"), "Evil"))
  }

  @Test
  fun withoutAListEveryExtraIsIgnored() {
    // A shipped shell: the generator writes no launchModules meta-data, so an extra never changes the module.
    assertEquals("ShowcaseLive", AstryxLaunchModules.choose("ShowcaseLive", emptyList(), "ShowcaseLiveMock"))
    assertEquals("ShowcaseLive", AstryxLaunchModules.choose("ShowcaseLive", emptyList(), "ShowcaseLive"))
  }

  @Test
  fun noDefaultIsNull() {
    assertNull(AstryxLaunchModules.choose(null, emptyList(), "X"))
    assertNull(AstryxLaunchModules.choose(" ", emptyList(), null))
  }

  @Test
  fun anAliasExtraCountsOnlyWhenTheShellListsIt() {
    val extras = mapOf("ShowcaseModule" to "ShowcaseLiveMock")
    assertEquals(listOf("AstryxLaunchModule", "ShowcaseModule"), AstryxLaunchModules.extraNames("AstryxLaunchModule,ShowcaseModule"))
    assertEquals(listOf("AstryxLaunchModule"), AstryxLaunchModules.extraNames(null))
    assertEquals("ShowcaseLiveMock", AstryxLaunchModules.requested("AstryxLaunchModule,ShowcaseModule") { extras[it] })
    assertNull(AstryxLaunchModules.requested(null) { extras[it] })
    // The platform's own name wins when both are given.
    assertEquals("A", AstryxLaunchModules.requested("ShowcaseModule") { mapOf("AstryxLaunchModule" to "A", "ShowcaseModule" to "B")[it] })
  }

  @Test
  fun theMetaDataListParses() {
    assertEquals(listOf("A", "B"), AstryxLaunchModules.parseList("A, B"))
    assertEquals(listOf("A"), AstryxLaunchModules.parseList(",A,,"))
    assertEquals(emptyList<String>(), AstryxLaunchModules.parseList(null))
    assertEquals(emptyList<String>(), AstryxLaunchModules.parseList(""))
  }

  @Test
  fun aForeignShellSwitchesOnlyToAListedModule() {
    val allowed = listOf("ShowcaseLiveMock", "ShowcaseLivePerf")
    assertEquals("ShowcaseLiveMock", AstryxLaunchModules.chooseForForeignShell(allowed, "ShowcaseLiveMock"))
    // Unlisted, blank, absent, or no list (a shipped build): keep the shell's module (the activity's own).
    assertNull(AstryxLaunchModules.chooseForForeignShell(allowed, "Other"))
    assertNull(AstryxLaunchModules.chooseForForeignShell(allowed, " "))
    assertNull(AstryxLaunchModules.chooseForForeignShell(allowed, null))
    assertNull(AstryxLaunchModules.chooseForForeignShell(emptyList(), "ShowcaseLiveMock"))
  }
}
