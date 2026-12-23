// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of PlayerTable: the process-wide player table two runtimes (the app's and a namespaced runtime's) share,
// keyed by id and owner. The modules, ExoPlayer and the video view are
// emulator evidence.
package org.astryx.platform.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class PlayerTableTest {
  private class FakePlayer(val name: String)

  private class FakeRuntime(val name: String)

  private val app = FakeRuntime("app")
  private val project = FakeRuntime("project")

  @Test
  fun aProjectCannotReplaceTheAppsPlayerUnderItsId() {
    val table = PlayerTable<FakePlayer, FakeRuntime>()
    val appPlayer = FakePlayer("app audio-1")
    val projectPlayer = FakePlayer("project audio-1")
    assertTrue(table.add("audio-1", appPlayer, app))
    // The project's open with the app's id is refused (the module answers `busy`); the table keeps the app's player.
    assertTrue(table.isHeldByAnother("audio-1", project))
    assertFalse(table.add("audio-1", projectPlayer, project))
    assertSame(appPlayer, table.playerFor("audio-1"))
    assertSame(app, table.ownerOf("audio-1"))
    assertEquals(1, table.size)
  }

  @Test
  fun aProjectCannotRemoveTheAppsPlayer() {
    val table = PlayerTable<FakePlayer, FakeRuntime>()
    val appPlayer = FakePlayer("app audio-1")
    table.add("audio-1", appPlayer, app)
    // The project's close (or its runtime's invalidation) names the app's id: nothing happens.
    assertFalse(table.remove("audio-1", project))
    assertEquals(emptyList<String>(), table.removeAll(project))
    assertSame(appPlayer, table.playerFor("audio-1"))
    assertEquals(1, table.size)
  }

  @Test
  fun aRuntimeReplacesAndRemovesItsOwnPlayer() {
    val table = PlayerTable<FakePlayer, FakeRuntime>()
    val first = FakePlayer("first")
    val second = FakePlayer("second")
    assertTrue(table.add("audio-1", first, app))
    assertFalse(table.isHeldByAnother("audio-1", app))
    // `open` again under the same id (after its own teardown, or without one): the owner's own player is replaced.
    assertTrue(table.add("audio-1", second, app))
    assertSame(second, table.playerFor("audio-1"))
    assertTrue(table.remove("audio-1", app))
    assertNull(table.playerFor("audio-1"))
    assertNull(table.ownerOf("audio-1"))
    assertFalse(table.remove("audio-1", app))
    assertEquals(0, table.size)
  }

  @Test
  fun differentIdsOfTwoRuntimesCoexistAndInvalidationRemovesOnlyItsOwn() {
    val table = PlayerTable<FakePlayer, FakeRuntime>()
    val appPlayer = FakePlayer("app")
    val projectA = FakePlayer("project a")
    val projectB = FakePlayer("project b")
    table.add("audio-ab12-1", appPlayer, app)
    table.add("audio-cd34-1", projectA, project)
    table.add("audio-cd34-2", projectB, project)
    assertEquals(3, table.size)
    assertSame(projectA, table.playerFor("audio-cd34-1"))
    // The project runtime is invalidated: its players go, in registration order; the app's stays.
    assertEquals(listOf("audio-cd34-1", "audio-cd34-2"), table.removeAll(project))
    assertEquals(1, table.size)
    assertSame(appPlayer, table.playerFor("audio-ab12-1"))
    assertNull(table.playerFor("audio-cd34-1"))
    // The id the project held is free again: the app may use it now.
    assertFalse(table.isHeldByAnother("audio-cd34-1", app))
    assertTrue(table.add("audio-cd34-1", FakePlayer("app later"), app))
  }

  @Test
  fun aViewResolvesOnlyItsOwnRuntimesPlayer() {
    val table = PlayerTable<FakePlayer, FakeRuntime>()
    val appPlayer = FakePlayer("app main")
    assertTrue(table.add("main", appPlayer, app))
    // The app's video view (its owner test is its own runtime) sees the player; a namespaced runtime's view naming the same
    // id sees nothing — never the app's picture.
    assertSame(appPlayer, table.playerFor("main") { it === app })
    assertNull(table.playerFor("main") { it === project })
    // The process-wide question (the picture-in-picture window the owning view opened) still finds it.
    assertSame(appPlayer, table.playerFor("main"))
    // The app closes it and the project opens its own `main`: the roles swap, by owner, not by id.
    assertTrue(table.remove("main", app))
    val projectPlayer = FakePlayer("project main")
    assertTrue(table.add("main", projectPlayer, project))
    assertSame(projectPlayer, table.playerFor("main") { it === project })
    assertNull(table.playerFor("main") { it === app })
    assertNull(table.playerFor("other") { true })
  }

  @Test
  fun anUnknownIdIsHeldByNoOne() {
    val table = PlayerTable<FakePlayer, FakeRuntime>()
    assertFalse(table.isHeldByAnother("audio-9", app))
    assertNull(table.playerFor("audio-9"))
    assertNull(table.ownerOf("audio-9"))
    assertFalse(table.remove("audio-9", app))
  }
}
