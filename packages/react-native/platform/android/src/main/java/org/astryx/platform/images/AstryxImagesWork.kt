// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxImages' work behind its native seam (the generated AstryxImagesModule
// interface), with no engine type, over the app's Fresco pipeline that AstryxImageView reads. `prefetch` loads each
// http(s) picture at low priority into the encoded memory cache and the disk cache (`memoryDisk`; a view's decode then
// starts from memory) or the disk cache only (`disk`); a local picture (file, content, asset, resource, data:) has
// nothing to fetch and counts as loaded. `clearCache` empties Fresco's memory and/or disk caches, which React Native's
// own Image shares. A runtime that is not the app's own (its AstryxModuleHost) gets `not-allowed` and nothing is
// touched.
package org.astryx.platform.images

import android.net.Uri
import com.facebook.common.executors.UiThreadImmediateExecutorService
import com.facebook.datasource.BaseDataSubscriber
import com.facebook.datasource.DataSource
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.common.Priority
import com.facebook.imagepipeline.request.ImageRequestBuilder
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxImagesModule as AstryxImagesSeam
import org.astryx.platform.seam.AstryxImagesSeamClearRequest
import org.astryx.platform.seam.AstryxImagesSeamClearResult
import org.astryx.platform.seam.AstryxImagesSeamConstants
import org.astryx.platform.seam.AstryxImagesSeamPrefetchRequest
import org.astryx.platform.seam.AstryxImagesSeamPrefetchResult
import org.astryx.platform.seam.AstryxSeamPromise

/** AstryxImages' work as its native seam (AstryxImagesModule): any engine calls it with typed values. */
internal class AstryxImagesWork(private val host: AstryxModuleHost) : AstryxImagesSeam {
  private val context get() = host.context

  override fun constants(): AstryxImagesSeamConstants = AstryxImagesSeamConstants(version = MODULE_VERSION)

  private fun isApp(): Boolean = host.isApp

  override fun prefetch(request: AstryxImagesSeamPrefetchRequest, promise: AstryxSeamPromise<AstryxImagesSeamPrefetchResult>) {
    if (!isApp()) return promise.resolve(AstryxImagesSeamPrefetchResult("not-allowed", 0.0, 0.0, "not-allowed", "Image prefetch runs in the app's runtime only."))
    if (!Fresco.hasBeenInitialized()) return promise.resolve(result(0, request.uris.distinct().size))
    val remote = ArrayList<Uri>()
    var loaded = 0
    for (uri in request.uris.distinct()) {
      val parsed = Uri.parse(uri)
      when (parsed.scheme?.lowercase()) {
        "http", "https" -> remote += parsed
        else -> loaded += 1
      }
    }
    if (remote.isEmpty()) return promise.resolve(result(loaded, 0))
    val pipeline = Fresco.getImagePipeline()
    val diskOnly = request.cachePolicy == "disk"
    var pending = remote.size
    var failed = 0
    val settle = { ok: Boolean ->
      if (ok) loaded += 1 else failed += 1
      pending -= 1
      if (pending == 0) promise.resolve(result(loaded, failed))
    }
    for (uri in remote) {
      val imageRequest = ImageRequestBuilder.newBuilderWithSource(uri).setRequestPriority(Priority.LOW).build()
      val source = if (diskOnly) pipeline.prefetchToDiskCache(imageRequest, context, Priority.LOW) else pipeline.prefetchToEncodedCache(imageRequest, context, Priority.LOW)
      watch(source, settle)
    }
  }

  override fun clearCache(request: AstryxImagesSeamClearRequest, promise: AstryxSeamPromise<AstryxImagesSeamClearResult>) {
    if (!isApp()) return promise.resolve(AstryxImagesSeamClearResult("not-allowed", "not-allowed", "The image caches are the app's."))
    if (Fresco.hasBeenInitialized()) {
      val pipeline = Fresco.getImagePipeline()
      if (request.memory) pipeline.clearMemoryCaches()
      if (request.disk) pipeline.clearDiskCaches()
    }
    promise.resolve(AstryxImagesSeamClearResult("ok", "", ""))
  }

  /** Calls `settle` once when `source` finishes: true when it succeeded. */
  private fun <T> watch(source: DataSource<T>, settle: (Boolean) -> Unit) {
    source.subscribe(
        object : BaseDataSubscriber<T>() {
          override fun onNewResultImpl(dataSource: DataSource<T>) {
            if (dataSource.isFinished) settle(true)
          }

          override fun onFailureImpl(dataSource: DataSource<T>) = settle(false)
        },
        UiThreadImmediateExecutorService.getInstance())
  }

  private fun result(loaded: Int, failed: Int): AstryxImagesSeamPrefetchResult =
      AstryxImagesSeamPrefetchResult(
          if (failed == 0) "ok" else if (loaded == 0) "unavailable" else "partial",
          loaded.toDouble(),
          failed.toDouble(),
          if (failed == 0) "" else "fetch-failed",
          if (failed == 0) "" else "$failed pictures did not load")

  internal companion object {
    const val MODULE_VERSION = 1.0
  }
}
