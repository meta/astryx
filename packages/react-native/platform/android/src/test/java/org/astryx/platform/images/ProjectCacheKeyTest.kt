// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the project-scoped Fresco cache key (AstryxImagePipeline's cache key factory) and its
// generations: an app key never equals a project key for the same image, two projects never share one, the disk
// cache's name (uriString) differs, a project's purge matches only its own keys, and removing a project's data moves its
// keys to a new generation (persisted), so its old disk entries can never be read again. Which caller is a project, and
// the purge reaching Fresco's caches, are emulator evidence (README "Auth in Preview projects" § Android, Images).
package org.astryx.platform.images

import com.facebook.cache.common.SimpleCacheKey
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ProjectCacheKeyTest {
  private val url = "http://127.0.0.1:8095/icon.png"
  private val a = "preview-aaaaaaaaaaaaaaaa"
  private val b = "preview-bbbbbbbbbbbbbbbb"

  @Test
  fun appAndProjectKeysForOneImageNeverMatch() {
    val app = SimpleCacheKey(url)
    val project = ProjectCacheKey(a, SimpleCacheKey(url))
    assertNotEquals(app, project)
    assertNotEquals(project, app)
    assertNotEquals(app.uriString, project.uriString)
  }

  @Test
  fun twoProjectsNeverShareAKey() {
    val first = ProjectCacheKey(a, SimpleCacheKey(url))
    val second = ProjectCacheKey(b, SimpleCacheKey(url))
    assertNotEquals(first, second)
    assertNotEquals(first.uriString, second.uriString)
  }

  @Test
  fun oneProjectsKeyIsStable() {
    val first = ProjectCacheKey(a, SimpleCacheKey(url))
    val second = ProjectCacheKey(a, SimpleCacheKey(url))
    assertEquals(first, second)
    assertEquals(first.hashCode(), second.hashCode())
    assertEquals(first.uriString, second.uriString)
    assertTrue(first.uriString.endsWith(url))
  }

  @Test
  fun aPurgeMatchesOnlyThatProjectsKeys() {
    assertTrue(ProjectCacheKey.belongsTo(ProjectCacheKey(a, SimpleCacheKey(url), 3), a))
    assertFalse(ProjectCacheKey.belongsTo(ProjectCacheKey(b, SimpleCacheKey(url)), a))
    assertFalse(ProjectCacheKey.belongsTo(SimpleCacheKey(url), a))
  }

  @Test
  fun removingAProjectsDataStartsANewPersistedGenerationAndHandsBackItsKeys() {
    val store = HashMap<String, Long>()
    val generations = ProjectImageGenerations({ store[it] ?: 0 }, { ns, value -> store[ns] = value })
    val before = ProjectCacheKey(a, SimpleCacheKey(url), generations.current(a))
    generations.remember(before)
    generations.remember(ProjectCacheKey(b, SimpleCacheKey(url), generations.current(b)))
    assertEquals(setOf(before), generations.advance(a))
    val after = ProjectCacheKey(a, SimpleCacheKey(url), generations.current(a))
    assertNotEquals(before, after)
    assertNotEquals(before.uriString, after.uriString)
    assertEquals(1L, store[a])
    // Another launch reads the persisted generation: old entries stay unreachable.
    val relaunched = ProjectImageGenerations({ store[it] ?: 0 }, { ns, value -> store[ns] = value })
    assertEquals(after, ProjectCacheKey(a, SimpleCacheKey(url), relaunched.current(a)))
    // The other project is untouched.
    assertEquals(0L, generations.current(b))
    assertEquals(emptySet<Any>(), generations.advance(a))
  }

  @Test
  fun aStoppedProjectsRememberedKeysAreDroppedButItsGenerationKept() {
    val store = HashMap<String, Long>()
    val generations = ProjectImageGenerations({ store[it] ?: 0 }, { ns, value -> store[ns] = value })
    generations.remember(ProjectCacheKey(a, SimpleCacheKey(url), generations.current(a)))
    generations.remember(ProjectCacheKey(a, SimpleCacheKey(url), generations.current(a)))
    generations.remember(ProjectCacheKey(a, SimpleCacheKey("$url?2"), generations.current(a)))
    generations.remember(ProjectCacheKey(b, SimpleCacheKey(url), generations.current(b)))
    assertEquals(2, generations.remembered(a))
    generations.forget(a)
    assertEquals(0, generations.remembered(a))
    assertEquals(1, generations.remembered(b))
    // A purge after the stop still moves the generation (the forgotten entries become unreadable).
    assertEquals(emptySet<Any>(), generations.advance(a))
    assertEquals(1L, store[a])
  }
}
