// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The launch-module choice of a generated shell: the default, a listed extra, an unlisted one, no list. */
class AstryxLaunchModulesTest {
  @Test
  fun theDefaultWithoutAnExtra() {
    assertEquals("ArtifactsLive", AstryxLaunchModules.choose("ArtifactsLive", listOf("ArtifactsLiveMock"), null))
    assertEquals("ArtifactsLive", AstryxLaunchModules.choose("ArtifactsLive", listOf("ArtifactsLiveMock"), ""))
  }

  @Test
  fun aListedExtraPicksThatModule() {
    assertEquals("ArtifactsUnmountBench", AstryxLaunchModules.choose("ArtifactsLive", listOf("ArtifactsLiveMock", "ArtifactsUnmountBench"), "ArtifactsUnmountBench"))
  }

  @Test
  fun anUnlistedExtraIsIgnored() {
    assertEquals("ArtifactsLive", AstryxLaunchModules.choose("ArtifactsLive", listOf("ArtifactsLiveMock"), "Evil"))
  }

  @Test
  fun withoutAListEveryExtraIsIgnored() {
    // A shipped shell: the generator writes no launchModules meta-data, so an extra never changes the module.
    assertEquals("ArtifactsLive", AstryxLaunchModules.choose("ArtifactsLive", emptyList(), "ArtifactsLiveMock"))
    assertEquals("ArtifactsLive", AstryxLaunchModules.choose("ArtifactsLive", emptyList(), "ArtifactsLive"))
  }

  @Test
  fun noDefaultIsNull() {
    assertNull(AstryxLaunchModules.choose(null, emptyList(), "X"))
    assertNull(AstryxLaunchModules.choose(" ", emptyList(), null))
  }

  @Test
  fun anAliasExtraCountsOnlyWhenTheShellListsIt() {
    val extras = mapOf("ArtifactsModule" to "ArtifactsLiveMock")
    assertEquals(listOf("AstryxLaunchModule", "ArtifactsModule"), AstryxLaunchModules.extraNames("AstryxLaunchModule,ArtifactsModule"))
    assertEquals(listOf("AstryxLaunchModule"), AstryxLaunchModules.extraNames(null))
    assertEquals("ArtifactsLiveMock", AstryxLaunchModules.requested("AstryxLaunchModule,ArtifactsModule") { extras[it] })
    assertNull(AstryxLaunchModules.requested(null) { extras[it] })
    // The platform's own name wins when both are given.
    assertEquals("A", AstryxLaunchModules.requested("ArtifactsModule") { mapOf("AstryxLaunchModule" to "A", "ArtifactsModule" to "B")[it] })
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
    val allowed = listOf("ArtifactsLiveMock", "ArtifactsLivePerf")
    assertEquals("ArtifactsLiveMock", AstryxLaunchModules.chooseForForeignShell(allowed, "ArtifactsLiveMock"))
    // Unlisted, blank, absent, or no list (a shipped build): keep the shell's module (the activity's own).
    assertNull(AstryxLaunchModules.chooseForForeignShell(allowed, "Other"))
    assertNull(AstryxLaunchModules.chooseForForeignShell(allowed, " "))
    assertNull(AstryxLaunchModules.chooseForForeignShell(allowed, null))
    assertNull(AstryxLaunchModules.chooseForForeignShell(emptyList(), "ArtifactsLiveMock"))
  }
}
