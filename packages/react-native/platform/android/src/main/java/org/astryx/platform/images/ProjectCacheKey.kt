// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A Fresco cache key scoped to a namespaced runtime's namespace (AstryxImagePipeline.kt):
// equal only to the same key of the same namespace and generation, so the app pipeline's memory caches, its disk cache
// (whose file name hashes `uriString`) and its request multiplexing keep a project's images apart from the app's and
// from other projects'. The generation changes when the project's data is removed (ProjectImageGenerations), so a
// reopened project with the same namespace never reads its own old icons from the disk cache. `containsUri` answers for
// the image itself, so evicting a URI from the cache (`ImagePipeline.evictFromCache`) also evicts the projects' copies.
package org.astryx.platform.images

import android.net.Uri
import com.facebook.cache.common.CacheKey

internal class ProjectCacheKey(val namespace: String, val inner: CacheKey, val generation: Long = 0) : CacheKey {
  override fun containsUri(uri: Uri): Boolean = inner.containsUri(uri)

  override fun getUriString(): String = "astryx-project:$namespace:$generation:${inner.uriString}"

  override fun isResourceIdForDebugging(): Boolean = inner.isResourceIdForDebugging

  override fun equals(other: Any?): Boolean = other is ProjectCacheKey && other.namespace == namespace && other.generation == generation && other.inner == inner

  override fun hashCode(): Int = (31 * namespace.hashCode() + generation.hashCode()) * 31 + inner.hashCode()

  override fun toString(): String = "ProjectCacheKey($namespace#$generation, $inner)"

  companion object {
    /** Whether `key` is one of `namespace`'s (any generation): what removing that project's data purges. */
    fun belongsTo(key: Any?, namespace: String): Boolean = key is ProjectCacheKey && key.namespace == namespace
  }
}

/**
 * Per-namespace generations of project image keys, and the disk keys handed out this process (for removal). Pure
 * bookkeeping; persistence is the caller's (AstryxImagePipeline keeps generations in SharedPreferences). Remembered
 * keys are held only for namespaces with a running host: a purge (`advance`) or the host's teardown (`forget`) drops a
 * namespace's set, so the bookkeeping is bounded by the images of the namespaces in use now.
 */
internal class ProjectImageGenerations(private val load: (String) -> Long, private val save: (String, Long) -> Unit) {
  private val generations = HashMap<String, Long>()
  private val diskKeys = HashMap<String, MutableSet<CacheKey>>()

  @Synchronized fun current(namespace: String): Long = generations.getOrPut(namespace) { load(namespace) }

  /** Records a key handed out for `namespace` (its disk entry can then be removed this process). */
  @Synchronized fun remember(key: ProjectCacheKey) {
    diskKeys.getOrPut(key.namespace) { HashSet() }.add(key)
  }

  /** The namespace's host stopped: forget its remembered keys (its generation is kept). */
  @Synchronized fun forget(namespace: String) {
    diskKeys.remove(namespace)
  }

  /** Remembered keys of `namespace` (tests). */
  @Synchronized fun remembered(namespace: String): Int = diskKeys[namespace]?.size ?: 0

  /** Starts a new generation for `namespace`; returns the keys handed out this process, to remove. */
  @Synchronized fun advance(namespace: String): Set<CacheKey> {
    val next = current(namespace) + 1
    generations[namespace] = next
    save(namespace, next)
    return diskKeys.remove(namespace) ?: emptySet()
  }
}
