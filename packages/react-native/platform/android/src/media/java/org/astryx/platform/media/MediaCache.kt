// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app's media cache (AstryxAudio feature `cache`): Media3's SimpleCache in the app's cache folder, least recently
// used bytes evicted past the limit (default 1 GiB, `setCacheLimit`), read through CacheDataSource for sources opened
// with `cache` (progressive files and HLS segments alike) and filled by `preload`. One cache per process, for the app's
// runtime only: a namespaced runtime's `cache` is ignored (its bytes never land in the app's cache).
package org.astryx.platform.media

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.cache.Cache
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.CacheEvictor
import androidx.media3.datasource.cache.CacheSpan
import androidx.media3.datasource.cache.CacheWriter
import androidx.media3.datasource.cache.SimpleCache
import java.io.File
import java.util.TreeSet

@OptIn(UnstableApi::class)
internal object MediaCache {
  private var cache: SimpleCache? = null
  internal val evictor = Evictor(1L shl 30)

  @Synchronized
  fun of(context: Context): SimpleCache =
      cache ?: SimpleCache(File(context.applicationContext.cacheDir, "astryx-media"), evictor, StandaloneDatabaseProvider(context.applicationContext)).also { cache = it }

  fun dataSourceFactory(context: Context): CacheDataSource.Factory =
      CacheDataSource.Factory()
          .setCache(of(context))
          .setUpstreamDataSourceFactory(DefaultDataSource.Factory(context, DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)))
          .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)

  /** Fills the cache with `uri`'s bytes (blocking; call off the main thread). */
  fun preload(context: Context, uri: Uri) {
    CacheWriter(dataSourceFactory(context).createDataSource(), DataSpec(uri), null, null).cache()
  }

  fun size(context: Context): Long = of(context).cacheSpace

  /** Removes every cached source (bytes a player is reading stay until it lets go). */
  fun clear(context: Context) {
    val cache = of(context)
    for (key in cache.keys.toList()) cache.removeResource(key)
  }

  fun setLimit(context: Context, bytes: Long) {
    evictor.maxBytes = if (bytes > 0) bytes else 1L shl 30
    evictor.evict(of(context), 0)
  }

  /** Least recently used first, past `maxBytes` (Media3's LeastRecentlyUsedCacheEvictor with a limit that can change). */
  internal class Evictor(@Volatile var maxBytes: Long) : CacheEvictor {
    private val spans = TreeSet<CacheSpan>(compareBy<CacheSpan> { it.lastTouchTimestamp }.thenBy { it })
    private var size = 0L

    override fun requiresCacheSpanTouches(): Boolean = true

    override fun onCacheInitialized() {}

    override fun onStartFile(cache: Cache, key: String, position: Long, length: Long) {
      if (length != C.LENGTH_UNSET.toLong()) evict(cache, length)
    }

    override fun onSpanAdded(cache: Cache, span: CacheSpan) {
      spans.add(span)
      size += span.length
      evict(cache, 0)
    }

    override fun onSpanRemoved(cache: Cache, span: CacheSpan) {
      spans.remove(span)
      size -= span.length
    }

    override fun onSpanTouched(cache: Cache, oldSpan: CacheSpan, newSpan: CacheSpan) {
      onSpanRemoved(cache, oldSpan)
      onSpanAdded(cache, newSpan)
    }

    @Synchronized
    fun evict(cache: Cache, required: Long) {
      while (size + required > maxBytes && spans.isNotEmpty()) cache.removeSpan(spans.first())
    }
  }
}
