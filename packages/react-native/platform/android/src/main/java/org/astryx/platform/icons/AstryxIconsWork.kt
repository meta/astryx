// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxIcons' work behind its native seam (the generated AstryxIconsModule interface),
// with no engine type: `prefetch({uris, scale})` loads a theme's remote (http/https) icon masks into AstryxIconCache so
// every icon view of the set draws in its first frame. Misses only; resolves with the counts once the last one has
// landed or failed
// (status ok / partial / unavailable). A runtime that is not the app's own (its AstryxModuleHost) gets `not-allowed`
// and nothing is fetched: the cache's client is the app's.
package org.astryx.platform.icons

import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxIconsModule as AstryxIconsSeam
import org.astryx.platform.seam.AstryxIconsSeamCacheInfo
import org.astryx.platform.seam.AstryxIconsSeamConstants
import org.astryx.platform.seam.AstryxIconsSeamPrefetchRequest
import org.astryx.platform.seam.AstryxIconsSeamPrefetchResult
import org.astryx.platform.seam.AstryxSeamPromise

/** AstryxIcons' work as its native seam (AstryxIconsModule): any engine calls it with typed values. */
internal class AstryxIconsWork(private val host: AstryxModuleHost) : AstryxIconsSeam {
  private val context get() = host.context

  override fun constants(): AstryxIconsSeamConstants = AstryxIconsSeamConstants(version = MODULE_VERSION)

  override fun isSupported(): Boolean = true

  override fun cacheInfo(): AstryxIconsSeamCacheInfo = AstryxIconsSeamCacheInfo(count = AstryxIconCache.count.toDouble())

  override fun prefetch(request: AstryxIconsSeamPrefetchRequest, promise: AstryxSeamPromise<AstryxIconsSeamPrefetchResult>) {
    // The app's runtime only: a namespaced runtime never borrows the app's client. Its icon views still draw local
    // masks; remote ones load as each view asks.
    if (!host.isApp) {
      promise.resolve(AstryxIconsSeamPrefetchResult("not-allowed", 0.0, 0.0, "not-allowed", "Icon prefetch runs in the app's runtime only."))
      return
    }
    val scale = request.scale.toFloat()
    // Remote masks only: a local one decodes synchronously in the view, and a hundred of them here would be a hundred
    // decodes at startup for nothing.
    val missing = request.uris.filter { AstryxIconCache.isRemote(it) && AstryxIconCache.cached(context, it, scale) == null }
    if (missing.isEmpty()) {
      promise.resolve(result(0, 0))
      return
    }
    var pending = missing.size
    var loaded = 0
    var failed = 0
    for (uri in missing) {
      AstryxIconCache.load(context, uri, scale) { entry ->
        synchronized(this) {
          if (entry != null) loaded += 1 else failed += 1
          pending -= 1
          if (pending == 0) promise.resolve(result(loaded, failed))
        }
      }
    }
  }

  private fun result(loaded: Int, failed: Int): AstryxIconsSeamPrefetchResult =
      AstryxIconsSeamPrefetchResult(
          status = if (failed == 0) "ok" else if (loaded == 0) "unavailable" else "partial",
          loaded = loaded.toDouble(),
          failed = failed.toDouble(),
          reason = if (failed == 0) "" else "fetch-failed",
          message = if (failed == 0) "" else "$failed icon masks did not load",
      )

  internal companion object {
    const val MODULE_VERSION = 1.0
  }
}
