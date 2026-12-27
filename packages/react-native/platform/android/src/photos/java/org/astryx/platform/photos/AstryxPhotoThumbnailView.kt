// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPhotoThumbnailView on Android: one photo library asset's picture (spec
// src/specs/photos/AstryxPhotoThumbnailViewNativeComponent.ts; the iOS twin is ios/photos/AstryxPhotoThumbnailView.mm).
//
// `assetId` is a MediaStore content URI AstryxPhotoLibrary listed. Once the view has a size, it asks for that asset's
// thumbnail at its own pixel size on a small shared decode pool (ContentResolver.loadThumbnail on API 29+, the
// MediaStore thumbnails before), through one process-wide LRU memory cache keyed by asset and size
// (AstryxPhotoThumbnailCache), so a grid scrolled back and forth decodes each cell once; a new `assetId`, a size change or
// the view going cancels the decode in flight. While the thumbnail at a new size decodes, the view keeps the asset's
// thumbnail it shows (a size change) or draws the asset's last thumbnail at any size if one is held (a reused view given
// another asset; ThumbnailStandIn.kt), never another asset's; the caches are released on memory trims. `contentMode`: `cover` (centre crop) or `contain` (fit). Events:
// onThumbnailLoad {width, height}; onThumbnailError {reason, message}: `missing`, `denied`, `unreadable`, `not-allowed`
// (a namespaced runtime).
package org.astryx.platform.photos

import android.content.ComponentCallbacks2
import android.content.ContentUris
import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.Build
import android.os.CancellationSignal
import android.provider.MediaStore
import android.util.LruCache
import android.util.Size
import android.widget.ImageView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import java.util.concurrent.Executors
import java.util.concurrent.Future
import org.astryx.platform.storage.StorageNamespace

/** The decoded thumbnails every view shares: an LRU of an eighth of the heap, keyed by asset and pixel size. */
internal object AstryxPhotoThumbnailCache {
  private val cache =
      object : LruCache<String, Bitmap>((Runtime.getRuntime().maxMemory() / 8 / 1024).toInt().coerceAtLeast(1024)) {
        override fun sizeOf(key: String, value: Bitmap): Int = (value.allocationByteCount / 1024).coerceAtLeast(1)
      }

  /** Decodes run here: a few threads, so a fast fling queues instead of starting a decode per cell at once. */
  val pool: java.util.concurrent.ExecutorService =
      Executors.newFixedThreadPool(3) { runnable -> Thread(runnable, "AstryxPhotoThumbnail").apply { isDaemon = true } }

  fun key(assetId: String, width: Int, height: Int, fill: Boolean): String = "$assetId|${width}x$height|${if (fill) 1 else 0}"

  fun get(key: String): Bitmap? = cache.get(key)

  /**
   * The last thumbnail decoded for each asset and fit at any size: the stand-in a view draws while the thumbnail at its
   * new size decodes. A thirty-second of the heap (mostly the very bitmaps `cache` holds, shared, not copied).
   */
  private val latest = LatestPictures<Bitmap>(Runtime.getRuntime().maxMemory() / 32) { it.allocationByteCount.toLong() }

  /** Each asset's latest thumbnail still alive anywhere (weak), and those views let go of this frame (held). */
  private val live = LivePictures<Bitmap>()
  private val main = Handler(Looper.getMainLooper())

  fun put(key: String, assetId: String, fill: Boolean, bitmap: Bitmap) {
    cache.put(key, bitmap)
    latest.put(assetId, fill, bitmap)
    live.remember(assetId, fill, bitmap)
  }

  fun latest(assetId: String, fill: Boolean): Bitmap? = live.get(assetId, fill) ?: latest.get(assetId, fill)

  /** A view lets go of a thumbnail: it stays findable for the view given its asset in the same mount (main thread). */
  fun dropped(assetId: String, fill: Boolean, bitmap: Bitmap) {
    if (live.drop(assetId, fill, bitmap)) main.post { live.endTurn() }
  }

  fun clear() {
    cache.evictAll()
    latest.clear()
    live.clear()
  }

  private fun trim(release: ThumbnailStandIn.Trim) {
    when (release) {
      ThumbnailStandIn.Trim.ALL -> clear()
      ThumbnailStandIn.Trim.STAND_INS -> {
        latest.clear()
        live.endTurn()
      }
      ThumbnailStandIn.Trim.NONE -> Unit
    }
  }

  @Volatile private var watching = false

  /** Releases the caches as the system asks (onTrimMemory, onLowMemory); registered once, on the application context. */
  fun watchMemory(context: Context) {
    if (watching) return
    synchronized(this) {
      if (watching) return
      watching = true
    }
    context.applicationContext.registerComponentCallbacks(
        object : ComponentCallbacks2 {
          override fun onTrimMemory(level: Int) = trim(ThumbnailStandIn.trimFor(level))

          @Deprecated("Deprecated in Java")
          override fun onLowMemory() = clear()

          override fun onConfigurationChanged(newConfig: Configuration) = Unit
        })
  }
}

/** Public: the view `AstryxPhotoThumbnailViewManager` creates and names in its signature (React Native's component contract, not a host API). */
public class AstryxPhotoThumbnailView(context: ThemedReactContext) : ImageView(context) {
  private var assetId: String? = null
  private var fill = true
  private var requestedKey: String? = null
  /** The asset and fit of the thumbnail the view shows (null: none). */
  private var shownAssetId: String? = null
  private var shownFill = true
  private var shownBitmap: Bitmap? = null
  private var running: Future<*>? = null
  private var signal: CancellationSignal? = null

  init {
    scaleType = ScaleType.CENTER_CROP
    clipToOutline = true
    AstryxPhotoThumbnailCache.watchMemory(context)
  }

  internal fun setAsset(value: String?) {
    assetId = value?.takeIf { it.isNotEmpty() }
  }

  internal fun setFill(value: Boolean) {
    fill = value
    scaleType = if (value) ScaleType.CENTER_CROP else ScaleType.FIT_CENTER
  }

  internal fun afterProps() {
    reload()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    reload()
  }

  internal fun release() {
    cancel()
    dropShown()
    clearPicture()
    requestedKey = null
  }

  private fun cancel() {
    signal?.cancel()
    signal = null
    running?.cancel(true)
    running = null
  }

  private fun reload() {
    val id = assetId
    val w = width
    val h = height
    val key = if (id != null) AstryxPhotoThumbnailCache.key(id, w, h, fill) else null
    if (key == requestedKey) return
    cancel()
    requestedKey = key
    if (id == null) {
      dropShown()
      clearPicture()
      return
    }
    if (w <= 0 || h <= 0) {
      requestedKey = null
      return
    }
    val react = context as? ReactContext
    if (react != null && StorageNamespace.of(react) != StorageNamespace.APP) return error("not-allowed", "A namespaced runtime may not read the photo library")
    val cached = AstryxPhotoThumbnailCache.get(key!!)
    val keeps = ThumbnailStandIn.keepsShown(if (drawable != null) shownAssetId else null, shownFill, id, fill)
    // A thumbnail this view lets go of stays findable for the view given its asset in the same mount.
    if (!keeps) dropShown()
    if (cached != null) {
      show(cached, id)
      emitLoad(cached)
      return
    }
    val uri = Uri.parse(id)
    if (uri.scheme != "content" || uri.authority != MediaStore.AUTHORITY) return error("missing", "No such asset, or not visible to this app")
    // A size change keeps this asset's thumbnail until the new size draws; another asset (or fit) draws its last
    // thumbnail at any size, if one is held, else the cell's own fill: never another asset's picture (a grid changing its
    // column count shows no empty cells for photos it has drawn).
    if (!keeps) {
      val stand = AstryxPhotoThumbnailCache.latest(id, fill)
      if (stand != null) show(stand, id) else clearPicture()
    }
    val asked = fill
    val cancellation = CancellationSignal()
    signal = cancellation
    val resolver = context.contentResolver
    running =
        AstryxPhotoThumbnailCache.pool.submit {
          val outcome: Pair<Bitmap?, String?> =
              try {
                Pair(load(resolver, uri, w, h, cancellation), null)
              } catch (error: SecurityException) {
                Pair(null, "denied")
              } catch (error: java.io.FileNotFoundException) {
                Pair(null, "missing")
              } catch (error: android.os.OperationCanceledException) {
                return@submit
              } catch (error: InterruptedException) {
                return@submit
              } catch (error: Exception) {
                Pair(null, "unreadable")
              }
          val bitmap = outcome.first
          if (bitmap != null) AstryxPhotoThumbnailCache.put(key, id, asked, bitmap)
          post {
            if (requestedKey != key) return@post
            if (bitmap != null) {
              show(bitmap, id, asked)
              emitLoad(bitmap)
            } else {
              error(outcome.second ?: "unreadable", messageFor(outcome.second ?: "unreadable"))
            }
          }
        }
  }

  private fun load(resolver: android.content.ContentResolver, uri: Uri, w: Int, h: Int, cancellation: CancellationSignal): Bitmap? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) return resolver.loadThumbnail(uri, Size(w, h), cancellation)
    val id = ContentUris.parseId(uri)
    @Suppress("DEPRECATION")
    return if (uri.path?.contains("/video/") == true) MediaStore.Video.Thumbnails.getThumbnail(resolver, id, MediaStore.Video.Thumbnails.MINI_KIND, null)
    else MediaStore.Images.Thumbnails.getThumbnail(resolver, id, MediaStore.Images.Thumbnails.MINI_KIND, null)
  }

  private fun messageFor(reason: String): String =
      when (reason) {
        "missing" -> "No such asset, or not visible to this app"
        "denied" -> "The app has no photo access"
        else -> "The thumbnail could not be read"
      }

  private fun show(bitmap: Bitmap, id: String, decodedFill: Boolean = fill) {
    setImageBitmap(bitmap)
    shownAssetId = id
    shownFill = decodedFill
    shownBitmap = bitmap
  }

  private fun clearPicture() {
    setImageDrawable(null)
    shownAssetId = null
    shownBitmap = null
  }

  private fun dropShown() {
    val bitmap = shownBitmap ?: return
    val asset = shownAssetId ?: return
    AstryxPhotoThumbnailCache.dropped(asset, shownFill, bitmap)
  }

  private fun error(reason: String, message: String) {
    clearPicture()
    emit("topThumbnailError", Arguments.createMap().apply {
      putString("reason", reason)
      putString("message", message)
    })
  }

  private fun emitLoad(bitmap: Bitmap) {
    emit("topThumbnailLoad", Arguments.createMap().apply {
      putInt("width", bitmap.width)
      putInt("height", bitmap.height)
    })
  }

  private fun emit(name: String, data: WritableMap) {
    val react = context as? ReactContext ?: return
    UIManagerHelper.getEventDispatcher(react)?.dispatchEvent(SimpleEvent(UIManagerHelper.getSurfaceId(this), id, name, data))
  }

  private class SimpleEvent(surfaceId: Int, viewId: Int, private val name: String, private val data: WritableMap) : Event<SimpleEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = data
  }
}
