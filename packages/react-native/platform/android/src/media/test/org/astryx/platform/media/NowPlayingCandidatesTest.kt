// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of NowPlayingCandidates: which player the media session shows when players of two runtimes start and
// stop. The service, Media3 and the notification are emulator evidence.
package org.astryx.platform.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class NowPlayingCandidatesTest {
  private class FakePlayer(val name: String)

  @Test
  fun aProjectsTeardownRePointsTheSessionToTheAppsPlayer() {
    val candidates = NowPlayingCandidates<FakePlayer>()
    val app = FakePlayer("app")
    val project = FakePlayer("project")
    candidates.start(app)
    candidates.start(project)
    assertSame(project, candidates.current)
    // The project runtime is invalidated: its player is detached; the session goes back to the app's player, not away.
    assertTrue(candidates.remove(project))
    assertSame(app, candidates.current)
    assertFalse(candidates.isEmpty)
  }

  @Test
  fun theAppsTeardownNeverTouchesAProjectsPlayer() {
    val candidates = NowPlayingCandidates<FakePlayer>()
    val app = FakePlayer("app")
    val project = FakePlayer("project")
    candidates.start(project)
    candidates.start(app)
    assertTrue(candidates.remove(app))
    assertSame(project, candidates.current)
  }

  @Test
  fun removingANonCurrentPlayerChangesNothing() {
    val candidates = NowPlayingCandidates<FakePlayer>()
    val app = FakePlayer("app")
    val project = FakePlayer("project")
    candidates.start(app)
    candidates.start(project)
    assertFalse(candidates.remove(app))
    assertSame(project, candidates.current)
  }

  @Test
  fun theLastPlayerLeavesNothingSoTheServiceStops() {
    val candidates = NowPlayingCandidates<FakePlayer>()
    val app = FakePlayer("app")
    candidates.start(app)
    assertTrue(candidates.remove(app))
    assertNull(candidates.current)
    assertTrue(candidates.isEmpty)
    assertFalse(candidates.remove(app))
  }

  @Test
  fun anyLooksAtEveryCandidateNotOnlyTheCurrentOne() {
    val candidates = NowPlayingCandidates<FakePlayer>()
    val app = FakePlayer("app")
    val project = FakePlayer("project")
    candidates.start(app)
    candidates.start(project)
    // The service stops on task removal only when no attached player plays: the older app player counts.
    assertTrue(candidates.any { it === app })
    assertFalse(candidates.any { it.name == "other" })
    candidates.remove(app)
    assertFalse(candidates.any { it === app })
  }

  @Test
  fun startingAgainMovesAPlayerToTheFrontOnce() {
    val candidates = NowPlayingCandidates<FakePlayer>()
    val app = FakePlayer("app")
    val project = FakePlayer("project")
    candidates.start(app)
    candidates.start(project)
    candidates.start(app)
    assertSame(app, candidates.current)
    assertTrue(candidates.remove(app))
    assertSame(project, candidates.current)
    assertTrue(candidates.remove(project))
    assertEquals(true, candidates.isEmpty)
  }
}
