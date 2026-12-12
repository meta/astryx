// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxImageView: one picture for the library's Image (spec
// src/specs/AstryxImageViewNativeComponent.ts; the iOS twin is ios/images/AstryxImageView.mm).
//
// - Loads through the app's Fresco pipeline (core's AstryxImagePipeline configured it: the app's client, cache policy
//   and cache clear), with the view as the caller context: its bitmap and encoded memory caches and its disk caches,
//   ResizeOptions at the view's pixel size (downsampled decode), the request priority, and `cachePolicy` as the
//   request's cache switches. Fresco's memory caches are emptied when the system asks the app to trim (AstryxImageMemory).
// - A picture in the bitmap cache shows in the same frame with no fade; any other cross-fades in over
//   `transitionDuration` ms from what the view showed (nothing, or the previous picture).
// - Drawn here (not an ImageView): `fit` and `positionX`/`positionY` (CSS object-fit / object-position; X mirrors in a
//   right-to-left layout), clipped to the view, with the JPEG's EXIF rotation applied.
// - Animated pictures (GIF, animated WebP, APNG) on Android 9+: with `autoplay`, the encoded bytes are sniffed and
//   decoded by the platform's ImageDecoder into an AnimatedImageDrawable that plays while the view is attached; without
//   `autoplay`, or before Android 9, the first frame (Fresco's static decode).
// - `blurhash` / `thumbhash` (AstryxImageHash.kt): decoded on the main thread (a 32-pixel picture) when set, and drawn
//   while no picture is: before the first load, and from a new source's start until its picture arrives, which then
//   cross-fades over it. A blurhash fills the view; a thumbhash keeps its aspect ratio under `fit` and `position`.
// - A Preview project's runtime (StorageNamespace of the view's runtime): nothing loads, onImageError `not-allowed` (the
//   library's Image then renders React Native's Image under the project's own image pipeline).
package org.astryx.platform.images

import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.ImageDecoder
import android.graphics.drawable.Animatable
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.view.View
import androidx.annotation.RequiresApi
import com.facebook.common.executors.UiThreadImmediateExecutorService
import com.facebook.common.memory.PooledByteBuffer
import com.facebook.common.references.CloseableReference
import com.facebook.datasource.BaseDataSubscriber
import com.facebook.datasource.DataSource
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.common.ImageDecodeOptions
import com.facebook.imagepipeline.common.Priority
import com.facebook.imagepipeline.common.ResizeOptions
import com.facebook.imagepipeline.image.CloseableImage
import com.facebook.imagepipeline.image.CloseableStaticBitmap
import com.facebook.imagepipeline.listener.BaseRequestListener
import com.facebook.imagepipeline.request.ImageRequest
import com.facebook.imagepipeline.request.ImageRequestBuilder
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.AstryxImageViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxImageViewManagerInterface
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import org.astryx.platform.seam.AstryxImageViewEvents
import org.astryx.platform.seam.AstryxImageViewHost
import org.astryx.platform.seam.AstryxImageViewSeamCachePolicy
import org.astryx.platform.seam.AstryxImageViewSeamFit
import org.astryx.platform.seam.AstryxImageViewSeamPriority
import org.astryx.platform.storage.StorageNamespace

/** Public: the view `AstryxImageViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxImageView(context: ThemedReactContext) : View(context) {
  /** One drawn picture: its drawable, the Fresco reference keeping its bitmap alive, its own pixel size and EXIF rotation. */
  private class Layer(val drawable: Drawable, val ref: CloseableReference<*>?, val naturalWidth: Int, val naturalHeight: Int, val rotation: Int, val fills: Boolean = false) {
    fun release() {
      (drawable as? Animatable)?.stop()
      drawable.callback = null
      ref?.close()
    }
  }

  private var uri: String? = null
  private var fit = AstryxImageViewSeamFit.COVER
  private var positionX = 0.5
  private var positionY = 0.5
  private var transitionDuration = 0
  private var priority = AstryxImageViewSeamPriority.NORMAL
  private var cachePolicy = AstryxImageViewSeamCachePolicy.MEMORY_DISK
  private var autoplay = true
  private var eventSink: AstryxImageViewEvents? = null
  private var blurhash: String? = null
  private var thumbhash: String? = null
  private var placeholderChanged = false
  /** The decoded placeholder (null: none): a small bitmap of its own, no Fresco reference, so releasing its layer only detaches it. */
  private var placeholder: Layer? = null
  /** The placeholder layer last drawn in place of a picture (replaced when the hash changes). */
  private var previousPlaceholder: Layer? = null

  private var needsLoad = false
  private var generation = 0
  private var source: DataSource<*>? = null
  private var current: Layer? = null
  private var previous: Layer? = null
  private var fadeStart = 0L
  private var fadeMillis = 0

  init {
    AstryxImageMemory.register(context.applicationContext)
    setWillNotDraw(false)
  }

  /** The view's native seam (internal, so this public view adopts it through this object): the manager writes each changed prop, then calls didUpdateProps. */
  internal val host: AstryxImageViewHost =
      object : AstryxImageViewHost {
        override var uri: String?
          get() = this@AstryxImageView.uri
          set(value) {
            this@AstryxImageView.uri = value?.takeIf { it.isNotEmpty() }
            needsLoad = true
          }

        override var fit: AstryxImageViewSeamFit
          get() = this@AstryxImageView.fit
          set(value) {
            this@AstryxImageView.fit = value
            invalidate()
          }

        override var positionX: Double
          get() = this@AstryxImageView.positionX
          set(value) {
            this@AstryxImageView.positionX = value
            invalidate()
          }

        override var positionY: Double
          get() = this@AstryxImageView.positionY
          set(value) {
            this@AstryxImageView.positionY = value
            invalidate()
          }

        override var transitionDuration: Int
          get() = this@AstryxImageView.transitionDuration
          set(value) {
            this@AstryxImageView.transitionDuration = value.coerceAtLeast(0)
          }

        override var priority: AstryxImageViewSeamPriority
          get() = this@AstryxImageView.priority
          set(value) {
            this@AstryxImageView.priority = value
          }

        override var cachePolicy: AstryxImageViewSeamCachePolicy
          get() = this@AstryxImageView.cachePolicy
          set(value) {
            this@AstryxImageView.cachePolicy = value
          }

        override var autoplay: Boolean
          get() = this@AstryxImageView.autoplay
          set(value) {
            if (value == this@AstryxImageView.autoplay) return
            this@AstryxImageView.autoplay = value
            // A still first frame becomes the animation (a reload), and a playing animation stops or starts in place.
            val playing = current?.drawable as? Animatable
            if (playing == null) needsLoad = true else if (value && isAttachedToWindow) playing.start() else playing.stop()
          }

        override var blurhash: String?
          get() = this@AstryxImageView.blurhash
          set(value) {
            this@AstryxImageView.blurhash = value?.takeIf { it.isNotEmpty() }
            placeholderChanged = true
          }

        override var thumbhash: String?
          get() = this@AstryxImageView.thumbhash
          set(value) {
            this@AstryxImageView.thumbhash = value?.takeIf { it.isNotEmpty() }
            placeholderChanged = true
          }

        override var eventSink: AstryxImageViewEvents?
          get() = this@AstryxImageView.eventSink
          set(value) {
            this@AstryxImageView.eventSink = value
          }

        override fun didUpdateProps() {
          if (placeholderChanged) {
            placeholderChanged = false
            decodePlaceholder()
            if (current == null || current === previousPlaceholder) showPlaceholder()
          }
          if (needsLoad) loadWhenReady()
        }
      }

  /** React Native's AstryxImageViewEvents: direct events to the view's surface. */
  internal val fabricEvents: AstryxImageViewEvents =
      object : AstryxImageViewEvents {
        override fun onImageLoad(width: Int, height: Int, isAnimated: Boolean, cacheType: String) =
            emit("topImageLoad", Arguments.createMap().apply {
              putInt("width", width)
              putInt("height", height)
              putBoolean("isAnimated", isAnimated)
              putString("cacheType", cacheType)
            })

        override fun onImageError(reason: String, message: String) =
            emit("topImageError", Arguments.createMap().apply {
              putString("reason", reason)
              putString("message", message)
            })
      }

  init {
    eventSink = fabricEvents
  }

  /** Decodes the placeholder the props name: a thumbhash first (it carries an aspect ratio), else a blurhash. */
  private fun decodePlaceholder() {
    val bytes = thumbhash?.let { runCatching { android.util.Base64.decode(it, android.util.Base64.DEFAULT) }.getOrNull() }
    val fromThumbhash = bytes?.let { AstryxImageHash.thumbhash(it) }
    val picture = fromThumbhash ?: blurhash?.let { AstryxImageHash.blurhash(it) }
    placeholder =
        picture?.let {
          val bitmap = android.graphics.Bitmap.createBitmap(it.argb, it.width, it.height, android.graphics.Bitmap.Config.ARGB_8888)
          Layer(BitmapDrawable(resources, bitmap).apply { isFilterBitmap = true }, null, it.width, it.height, 0, fills = fromThumbhash == null)
        }
  }

  /** Draws the placeholder (or nothing) where no picture is shown. */
  private fun showPlaceholder() {
    current?.release()
    previous?.release()
    previous = null
    fadeMillis = 0
    current = placeholder
    previousPlaceholder = placeholder
    invalidate()
  }

  private fun runtime(): ReactContext? = (context as? ThemedReactContext)?.reactApplicationContext ?: (context as? ReactContext)

  private fun loadWhenReady() {
    if (isAttachedToWindow && width > 0 && height > 0) load()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    if (needsLoad) loadWhenReady()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (needsLoad) loadWhenReady()
    if (autoplay) (current?.drawable as? Animatable)?.start()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    (current?.drawable as? Animatable)?.stop()
  }

  private fun seamFit(): ImageFit =
      when (fit) {
        AstryxImageViewSeamFit.CONTAIN -> ImageFit.CONTAIN
        AstryxImageViewSeamFit.FILL -> ImageFit.FILL
        AstryxImageViewSeamFit.NONE -> ImageFit.NONE
        AstryxImageViewSeamFit.SCALE_DOWN -> ImageFit.SCALE_DOWN
        else -> ImageFit.COVER
      }

  /** The request builder for `uri`: a URL Fresco loads, an absolute path, or a bundled drawable's name; null for anything else. */
  private fun builderFor(uri: String): ImageRequestBuilder? {
    if (uri.startsWith("/")) return ImageRequestBuilder.newBuilderWithSource(Uri.fromFile(File(uri)))
    val parsed = Uri.parse(uri)
    when (parsed.scheme?.lowercase()) {
      "http", "https", "file", "content", "asset", "res", "data" -> return ImageRequestBuilder.newBuilderWithSource(parsed)
      null -> {
        val name = uri.lowercase().replace('-', '_')
        @Suppress("DiscouragedApi") val id = resources.getIdentifier(name, "drawable", context.packageName)
        return if (id != 0) ImageRequestBuilder.newBuilderWithResourceId(id) else null
      }
    }
    return null
  }

  private fun cancel() {
    source?.close()
    source = null
  }

  private fun load() {
    needsLoad = false
    cancel()
    val mine = ++generation
    val next = uri
    if (next == null) {
      show(null, fade = false)
      return
    }
    val react = runtime()
    if (react != null && StorageNamespace.of(react) != StorageNamespace.APP) {
      show(null, fade = false)
      eventSink?.onImageError("not-allowed", "A Preview project's images load through its own image pipeline")
      return
    }
    val builder = builderFor(next)
    if (builder == null) {
      show(null, fade = false)
      eventSink?.onImageError("unsupported-source", "This image view loads http, https, file, content, asset, res and data URLs and bundled drawables")
      return
    }
    if (!Fresco.hasBeenInitialized()) {
      show(null, fade = false)
      eventSink?.onImageError("network", "The app's image pipeline is not set up")
      return
    }
    if (seamFit() != ImageFit.NONE) builder.setResizeOptions(ResizeOptions(width, height))
    builder.setRequestPriority(
        when (priority) {
          AstryxImageViewSeamPriority.HIGH -> Priority.HIGH
          AstryxImageViewSeamPriority.LOW -> Priority.LOW
          else -> Priority.MEDIUM
        })
    if (cachePolicy == AstryxImageViewSeamCachePolicy.MEMORY || cachePolicy == AstryxImageViewSeamCachePolicy.NONE) builder.disableDiskCache()
    if (cachePolicy == AstryxImageViewSeamCachePolicy.DISK || cachePolicy == AstryxImageViewSeamCachePolicy.NONE) builder.disableMemoryCache()
    // Animation is decoded here, so Fresco always decodes the first frame (with or without its animated modules).
    builder.setImageDecodeOptions(ImageDecodeOptions.newBuilder().setForceStaticImage(true).build())
    val request = builder.build()
    val pipeline = Fresco.getImagePipeline()
    val animate = autoplay && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
    if (request.isMemoryCacheEnabled && !(animate && !pipeline.isInBitmapMemoryCache(request))) {
      val cached = pipeline.fetchImageFromBitmapCache(request, context)
      val ref = cached.result
      cached.close()
      if (ref != null) {
        arriveStatic(ref, "memory", fade = false)
        return
      }
    }
    if (placeholder != null && current != null && current !== placeholder) showPlaceholder()
    if (animate && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) fetchAnimated(request, mine) else fetchStatic(request, mine)
  }

  /** A listener recording the last producer Fresco reached (which cache answered). */
  private class OriginListener : BaseRequestListener() {
    @Volatile var producer: String? = null

    override fun onUltimateProducerReached(requestId: String, producerName: String, successful: Boolean) {
      producer = producerName
    }
  }

  private fun fail(error: Throwable?) {
    show(null, fade = false)
    val decode = error != null && error.javaClass.name.contains("Decode")
    eventSink?.onImageError(if (decode) "unreadable" else "network", error?.message ?: "The picture could not be loaded")
  }

  private fun fetchStatic(request: ImageRequest, mine: Int) {
    val origin = OriginListener()
    val data = Fresco.getImagePipeline().fetchDecodedImage(request, context, origin)
    source = data
    data.subscribe(
        object : BaseDataSubscriber<CloseableReference<CloseableImage>>() {
          override fun onNewResultImpl(dataSource: DataSource<CloseableReference<CloseableImage>>) {
            if (!dataSource.isFinished || generation != mine) return
            val ref = dataSource.result
            source = null
            if (ref == null) fail(null) else arriveStatic(ref, AstryxImageLayout.cacheType(origin.producer), fade = true)
          }

          override fun onFailureImpl(dataSource: DataSource<CloseableReference<CloseableImage>>) {
            if (generation != mine) return
            source = null
            fail(dataSource.failureCause)
          }
        },
        UiThreadImmediateExecutorService.getInstance())
  }

  /**
   * Android 9+ (the caller checks): the encoded bytes first (Fresco's encoded fetch for http(s) and files; a `data:` URL's
   * own bytes); an animated picture decodes with ImageDecoder, a still one (or any other source, or a failed encoded
   * fetch) through Fresco's decode.
   */
  @RequiresApi(Build.VERSION_CODES.P)
  private fun fetchAnimated(request: ImageRequest, mine: Int) {
    when (request.sourceUri.scheme?.lowercase()) {
      "data" -> return AstryxImageLayout.dataUrlBytes(request.sourceUri.toString())?.let { decodeOrStatic(it, "disk", request, mine) } ?: fetchStatic(request, mine)
      "http", "https", "file" -> Unit
      else -> return fetchStatic(request, mine)
    }
    val origin = OriginListener()
    val data = Fresco.getImagePipeline().fetchEncodedImage(request, context, origin)
    source = data
    data.subscribe(
        object : BaseDataSubscriber<CloseableReference<PooledByteBuffer>>() {
          override fun onNewResultImpl(dataSource: DataSource<CloseableReference<PooledByteBuffer>>) {
            if (!dataSource.isFinished || generation != mine) return
            val ref = dataSource.result ?: return fetchStatic(request, mine)
            val bytes =
                try {
                  val buffer = ref.get()
                  ByteArray(buffer.size()).also { buffer.read(0, it, 0, it.size) }
                } finally {
                  ref.close()
                }
            source = null
            decodeOrStatic(bytes, AstryxImageLayout.cacheType(origin.producer), request, mine)
          }

          override fun onFailureImpl(dataSource: DataSource<CloseableReference<PooledByteBuffer>>) {
            if (generation != mine) return
            source = null
            fetchStatic(request, mine)
          }
        },
        UiThreadImmediateExecutorService.getInstance())
  }

  @RequiresApi(Build.VERSION_CODES.P)
  private fun decodeOrStatic(bytes: ByteArray, cacheType: String, request: ImageRequest, mine: Int) {
    if (!AstryxImageLayout.isAnimated(bytes)) return fetchStatic(request, mine)
    val targetWidth = width
    val targetHeight = height
    val fitNow = seamFit()
    decodeExecutor.execute {
      val decoded = decodeAnimated(bytes, targetWidth, targetHeight, fitNow)
      post {
        if (generation != mine) return@post
        if (decoded == null) return@post fetchStatic(request, mine)
        arrive(decoded, cacheType, isAnimated = decoded.drawable is Animatable, fade = true)
      }
    }
  }

  /** The platform's decode of an animated picture, downsampled to what the view needs; null when it cannot. Any thread. */
  @RequiresApi(Build.VERSION_CODES.P)
  private fun decodeAnimated(bytes: ByteArray, targetWidth: Int, targetHeight: Int, fit: ImageFit): Layer? {
    var naturalWidth = 0
    var naturalHeight = 0
    val drawable =
        runCatching {
              ImageDecoder.decodeDrawable(ImageDecoder.createSource(ByteBuffer.wrap(bytes))) { decoder, info, _ ->
                naturalWidth = info.size.width
                naturalHeight = info.size.height
                AstryxImageLayout.decodeSize(naturalWidth, naturalHeight, targetWidth, targetHeight, fit)?.let { decoder.setTargetSize(it.first, it.second) }
              }
            }
            .getOrNull() ?: return null
    return Layer(drawable, null, naturalWidth, naturalHeight, 0)
  }

  private fun arriveStatic(ref: CloseableReference<CloseableImage>, cacheType: String, fade: Boolean) {
    val image = ref.get() as? CloseableStaticBitmap
    if (image == null) {
      ref.close()
      return fail(null)
    }
    val rotation = ((image.rotationAngle % 360) + 360) % 360
    val turned = rotation == 90 || rotation == 270
    val bitmap = image.underlyingBitmap
    if (bitmap == null) {
      ref.close()
      return fail(null)
    }
    val encodedWidth = (image.extras["encoded_width"] as? Number)?.toInt() ?: if (turned) bitmap.height else bitmap.width
    val encodedHeight = (image.extras["encoded_height"] as? Number)?.toInt() ?: if (turned) bitmap.width else bitmap.height
    val drawable = BitmapDrawable(resources, bitmap).apply { isFilterBitmap = true }
    val naturalWidth = if (turned) encodedHeight else encodedWidth
    val naturalHeight = if (turned) encodedWidth else encodedHeight
    arrive(Layer(drawable, ref, naturalWidth, naturalHeight, rotation), cacheType, isAnimated = false, fade = fade)
  }

  private fun arrive(layer: Layer, cacheType: String, isAnimated: Boolean, fade: Boolean) {
    show(layer, fade = fade && transitionDuration > 0 && cacheType != "memory")
    eventSink?.onImageLoad(layer.naturalWidth, layer.naturalHeight, isAnimated, cacheType)
  }

  /** Shows `layer` (null: nothing), cross-fading from the picture shown when `fade`. */
  private fun show(layer: Layer?, fade: Boolean) {
    previous?.release()
    previous = null
    val old = current
    current = layer
    if (fade && isAttachedToWindow) {
      previous = old
      fadeStart = SystemClock.uptimeMillis()
      fadeMillis = transitionDuration
    } else {
      old?.release()
      fadeMillis = 0
    }
    layer?.drawable?.callback = this
    if (autoplay && isAttachedToWindow) (layer?.drawable as? Animatable)?.start()
    invalidate()
  }

  override fun verifyDrawable(who: Drawable): Boolean = who === current?.drawable || who === previous?.drawable || super.verifyDrawable(who)

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val progress = if (fadeMillis > 0) ((SystemClock.uptimeMillis() - fadeStart).toFloat() / fadeMillis).coerceIn(0f, 1f) else 1f
    canvas.save()
    canvas.clipRect(0, 0, width, height)
    previous?.let { draw(canvas, it, 1f - progress) }
    current?.let { draw(canvas, it, progress) }
    canvas.restore()
    if (progress < 1f) {
      postInvalidateOnAnimation()
    } else if (previous != null) {
      previous?.release()
      previous = null
      fadeMillis = 0
    }
  }

  private fun draw(canvas: Canvas, layer: Layer, alpha: Float) {
    val rtl = layoutDirection == LAYOUT_DIRECTION_RTL
    val px = if (rtl) 1.0 - positionX else positionX
    val frame = AstryxImageLayout.frame(layer.naturalWidth.toFloat(), layer.naturalHeight.toFloat(), width.toFloat(), height.toFloat(), if (layer.fills) ImageFit.FILL else seamFit(), px.toFloat(), positionY.toFloat())
    val drawable = layer.drawable
    drawable.alpha = (alpha * 255).toInt()
    if (layer.rotation == 0) {
      drawable.setBounds(frame[0].toInt(), frame[1].toInt(), frame[2].toInt(), frame[3].toInt())
      drawable.draw(canvas)
      return
    }
    // A rotated JPEG: the bitmap is in its stored orientation; draw it turned about the frame's centre.
    val cx = (frame[0] + frame[2]) / 2
    val cy = (frame[1] + frame[3]) / 2
    val w = frame[2] - frame[0]
    val h = frame[3] - frame[1]
    val turned = layer.rotation == 90 || layer.rotation == 270
    val bw = if (turned) h else w
    val bh = if (turned) w else h
    canvas.save()
    canvas.rotate(layer.rotation.toFloat(), cx, cy)
    drawable.setBounds((cx - bw / 2).toInt(), (cy - bh / 2).toInt(), (cx + bw / 2).toInt(), (cy + bh / 2).toInt())
    drawable.draw(canvas)
    canvas.restore()
  }

  private fun emit(name: String, data: WritableMap) {
    val react = context as? ReactContext ?: return
    UIManagerHelper.getEventDispatcher(react)?.dispatchEvent(DirectEvent(UIManagerHelper.getSurfaceId(this), id, name, data))
  }

  private class DirectEvent(surfaceId: Int, viewId: Int, private val name: String, private val data: WritableMap) : Event<DirectEvent>(surfaceId, viewId) {
    override fun getEventName(): String = name

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap = data
  }

  /** The view leaves for good (the manager's onDropViewInstance): the load stops and the pictures' references close. */
  internal fun release() {
    generation += 1
    cancel()
    previous?.release()
    previous = null
    current?.release()
    current = null
  }

  private companion object {
    /** Animated decodes (ImageDecoder) off the main thread; two at a time. */
    val decodeExecutor: ExecutorService by lazy { Executors.newFixedThreadPool(2) { runnable -> Thread(runnable, "AstryxImageDecode").apply { isDaemon = true } } }
  }
}

/** Empties Fresco's memory caches when the system asks the app to trim (registered once per process). */
internal object AstryxImageMemory : ComponentCallbacks2 {
  private val registered = AtomicBoolean(false)

  fun register(context: Context) {
    if (registered.compareAndSet(false, true)) context.registerComponentCallbacks(this)
  }

  /** Whether a trim level releases the memory caches: running low or critical, or the app is in the background. */
  fun releases(level: Int): Boolean =
      @Suppress("DEPRECATION")
      level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW || level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL || level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND

  override fun onTrimMemory(level: Int) {
    if (releases(level) && Fresco.hasBeenInitialized()) Fresco.getImagePipeline().clearMemoryCaches()
  }

  override fun onConfigurationChanged(newConfig: Configuration) = Unit

  @Deprecated("Deprecated in Android")
  override fun onLowMemory() {
    if (Fresco.hasBeenInitialized()) Fresco.getImagePipeline().clearMemoryCaches()
  }
}

/** Public: the view manager of the native component `AstryxImageView`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxImageViewManager.NAME)
public class AstryxImageViewManager : SimpleViewManager<AstryxImageView>(), AstryxImageViewManagerInterface<AstryxImageView> {
  private val delegate: ViewManagerDelegate<AstryxImageView> = AstryxImageViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxImageView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxImageView = AstryxImageView(reactContext)

  override fun onAfterUpdateTransaction(view: AstryxImageView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  override fun onDropViewInstance(view: AstryxImageView) {
    super.onDropViewInstance(view)
    view.release()
  }

  override fun setUri(view: AstryxImageView, value: String?) {
    view.host.uri = value
  }

  override fun setFit(view: AstryxImageView, value: String?) {
    view.host.fit = AstryxImageViewSeamFit.fromWire(value)
  }

  override fun setPositionX(view: AstryxImageView, value: Double) {
    view.host.positionX = value
  }

  override fun setPositionY(view: AstryxImageView, value: Double) {
    view.host.positionY = value
  }

  override fun setTransitionDuration(view: AstryxImageView, value: Int) {
    view.host.transitionDuration = value
  }

  override fun setPriority(view: AstryxImageView, value: String?) {
    view.host.priority = AstryxImageViewSeamPriority.fromWire(value ?: "normal")
  }

  override fun setCachePolicy(view: AstryxImageView, value: String?) {
    view.host.cachePolicy = AstryxImageViewSeamCachePolicy.fromWire(value)
  }

  override fun setAutoplay(view: AstryxImageView, value: Boolean) {
    view.host.autoplay = value
  }

  override fun setBlurhash(view: AstryxImageView, value: String?) {
    view.host.blurhash = value
  }

  override fun setThumbhash(view: AstryxImageView, value: String?) {
    view.host.thumbhash = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf("topImageLoad" to mapOf("registrationName" to "onImageLoad"), "topImageError" to mapOf("registrationName" to "onImageError"))).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxImageView"
  }
}
