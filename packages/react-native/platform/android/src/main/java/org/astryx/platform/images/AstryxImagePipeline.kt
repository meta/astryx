// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. The app's own Fresco configuration, with one guard for Preview projects — and its set-up, from core:
// an app's generated shell (AstryxReactApplication.onCreate) or the Preview capability's process-start initializer calls
// `setUp`; an app that configures Fresco itself takes `config`. Core, not Preview, so an app's MainApplication never
// imports Preview code (the generated shell links core only); the guard is inert without the Preview capability (every
// caller context is the app's).
//
// React Native initialises Fresco once per process: the app's runtime does it first (FrescoModule), and every other
// runtime — a Preview project's included — finds it initialised. Fresco's process pipeline fetches over the app's
// OkHttp client and cookie jar. A project's <Image>, ImageBackground and ImageLoader use the project's own pipeline
// (AstryxProjectImages.kt), but other native code in a project's runtime may still call Fresco's process pipeline:
// react-native-screens loads header and tab bar icons with `Fresco.getImagePipeline().fetchDecodedImage(request,
// <the view's context>)`. This configuration is React Native's default one (FrescoModule.getDefaultConfigBuilder: the
// app's client with the ForwardingCookieHandler jar, React Native's network fetcher, downsampling, binary XML) with two
// changes for a caller context that belongs to a Preview project's runtime (storage/StorageNamespace.kt):
//
// - Cache keys (ProjectCacheKeyFactory): its bitmap, encoded and disk cache keys carry the project's namespace, so an
//   image the app already has in memory or on disk is never served to the project (and the project's never to the app
//   or another project), and its request never joins an app request in flight (Fresco multiplexes by these keys).
// - Fetches (ProjectRoutingFetcher): it goes out with the project's own client (AstryxProjectNetworking.client: the
//   project's cookie store, HTTP cache, TLS client identities and the cleartext rule), never the app's.
//
// A caller context that is not a React context (React Native's own image views pass none), or the app's runtime, keeps
// React Native's default keys and the app's client: the app's own images are cached as before. Removing a project's
// data (AstryxStorage.clearProjectData → `purgeProject`) purges its keys from the memory caches, removes the disk
// entries it fetched in this process and moves its keys to a new generation; older disk entries can no longer be read
// and wait for Fresco's eviction.
//
// Set up: `AstryxImagePipeline.setUp(context)` before React Native creates its FrescoModule (Application.onCreate is in
// time; the Preview initializer, a ContentProvider, runs even earlier) — SoLoader with React Native's merged-library
// mapping first (Fresco's native code would otherwise initialize SoLoader without it), `Fresco.initialize` with this
// configuration, then one FrescoModule constructed with its `hasBeenInitializedExternally` flag (FrescoModule initializes
// Fresco unless ITS OWN flag says so — not Fresco.hasBeenInitialized; a second Fresco.initialize would replace this
// pipeline with the default one). The app's manifest meta-data `org.astryx.platform.imagePipeline` =
// `disabled` opts out (the app then configures Fresco itself, `config` in hand); the Preview capability's earlier key
// opts out too for one minor (the plugin's deprecated option writes both; CHANGELOG).
package org.astryx.platform.images

import android.content.Context
import android.content.ContextWrapper
import android.net.Uri
import android.util.Log
import com.facebook.cache.common.CacheKey
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.cache.CacheKeyFactory
import com.facebook.imagepipeline.cache.DefaultCacheKeyFactory
import com.facebook.imagepipeline.core.DownsampleMode
import com.facebook.imagepipeline.core.ImagePipelineConfig
import com.facebook.imagepipeline.core.ImagePipelineFactory
import com.facebook.imagepipeline.image.EncodedImage
import com.facebook.imagepipeline.producers.Consumer
import com.facebook.imagepipeline.producers.FetchState
import com.facebook.imagepipeline.producers.NetworkFetcher
import com.facebook.imagepipeline.producers.ProducerContext
import com.facebook.imagepipeline.request.ImageRequest
import com.facebook.react.bridge.ReactContext
import com.facebook.react.modules.fresco.FrescoModule
import com.facebook.react.modules.network.CookieJarContainer
import com.facebook.react.modules.network.ForwardingCookieHandler
import com.facebook.react.modules.network.OkHttpClientProvider
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.soloader.SoLoader
import okhttp3.JavaNetCookieJar
import org.astryx.platform.AstryxPlatformInitializer
import org.astryx.platform.network.AstryxAppCaches
import org.astryx.platform.network.AstryxProjectNetworking
import org.astryx.platform.storage.StorageNamespace

/** Public for [config] and [setUp] (README "Install hooks"): the generated shell's base class and the Preview initializer call `setUp`; an app configuring Fresco itself takes `config`. */
public object AstryxImagePipeline {
  private const val TAG = "AstryxPlatform"

  /** The app's manifest meta-data that opts out of the set-up (`disabled`); absent means on. */
  public const val META_DATA: String = "org.astryx.platform.imagePipeline"

  /** The key before the set-up moved to core, read for one minor (the 0.x rename rule; CHANGELOG): `disabled` opts out too. */
  internal val previousMetaData: String = listOf("org.astryx.platform", "preview", "imagePipeline").joinToString(".")

  /** Whether `setUp` sets up the pipeline, for the app's manifest meta-data (null when a key is absent): `disabled` under either key opts out. */
  @JvmStatic
  public fun setsUp(metaData: (String) -> String?): Boolean = metaData(META_DATA)?.trim()?.lowercase() != "disabled" && metaData(previousMetaData)?.trim()?.lowercase() != "disabled"

  /**
   * Sets up the app's image pipeline with this configuration, once per process: SoLoader (React Native's merged mapping),
   * Fresco, the FrescoModule flag. A no-op when React Native's FrescoModule already initialized Fresco, when the app's
   * manifest opts out, or on a second call — an app with the Preview capability calls it twice by design (its initializer
   * before Application.onCreate, then AstryxReactApplication.onCreate), and both call sites stay. Main thread, before
   * React Native creates its modules.
   */
  @JvmStatic
  public fun setUp(context: Context) {
    val app = context.applicationContext
    if (!setsUp { key -> AstryxPlatformInitializer.appMetaData(app, key) }) return
    runCatching {
          SoLoader.init(app, OpenSourceMergedSoMapping)
          if (!FrescoModule.hasBeenInitialized()) {
            Fresco.initialize(app, config(app))
            FrescoModule(null, Fresco.getImagePipeline(), false, true)
            // One line, so an app wondering why its own Fresco configuration is ignored finds the opt-out.
            Log.i(TAG, "set up the app's image pipeline (project guard); meta-data $META_DATA=disabled lets the app configure Fresco itself")
          }
        }
        .onFailure { Log.w(TAG, "the app's image pipeline was not set up; React Native's default applies", it) }
  }

  /** React Native's default Fresco configuration for the app, with the project guard (see the header). */
  @JvmStatic
  public fun config(context: Context): ImagePipelineConfig {
    val app = context.applicationContext
    val prefs = app.getSharedPreferences(GENERATIONS_PREFS, Context.MODE_PRIVATE)
    // commit(), not apply(): a crash right after a purge must not bring the old generation (and its disk entries) back.
    // A purge runs on the storage thread (AstryxStorage.clearProjectData), never the main thread.
    generations = ProjectImageGenerations({ ns -> prefs.getLong(ns, 0) }, { ns, value -> prefs.edit().putLong(ns, value).commit() })
    val client = OkHttpClientProvider.createClient(app)
    // As FrescoModule: image requests carry the app's cookies (the app's own images).
    @Suppress("DEPRECATION_ERROR") (client.cookieJar as? CookieJarContainer)?.setCookieJar(JavaNetCookieJar(ForwardingCookieHandler()))
    @Suppress("UNCHECKED_CAST") val inner = imageNetworkFetcher(client) as NetworkFetcher<FetchState>
    val builder =
        ImagePipelineConfig.newBuilder(app)
            .setNetworkFetcher(ProjectRoutingFetcher(app, inner))
            .setCacheKeyFactory(ProjectCacheKeyFactory(DefaultCacheKeyFactory.getInstance()))
            .setDownsampleMode(DownsampleMode.AUTO)
    builder.experiment().setBinaryXmlEnabled(true)
    // The app's memory HTTP cache policy (network/AstryxAppCaches.kt): no image is written to disk either. Fresco keeps
    // its memory caches; the client above has no OkHttp cache under the policy (AstryxAppClientFactory).
    if (AstryxAppCaches.policy == AstryxAppCaches.Policy.MEMORY) builder.setDiskCacheEnabled(false)
    return builder.build()
  }

  /** React Native's image network fetcher (honours an image source's `headers`) over `client`: for this module's pipelines. */
  internal fun imageNetworkFetcher(client: okhttp3.OkHttpClient): NetworkFetcher<*> = AstryxReactInternals.imageNetworkFetcher(client)

  /** The namespace of the runtime a Fresco caller context belongs to, or null when it is not a React context. */
  internal fun callerNamespace(caller: Any?): String? {
    var context = caller as? Context ?: return null
    while (true) {
      when (context) {
        is ThemedReactContext -> return StorageNamespace.of(context.reactApplicationContext)
        is ReactContext -> return StorageNamespace.of(context)
        is ContextWrapper -> context = context.baseContext ?: return null
        else -> return null
      }
    }
  }

  private const val GENERATIONS_PREFS = "astryx_project_image_generations"

  /** The generations of project image keys (set by `config`; null when the app does not use this configuration). */
  @Volatile private var generations: ProjectImageGenerations? = null

  /**
   * Removing a project's data (AstryxProjectData.clear): purges its icons from the app pipeline's bitmap and encoded
   * memory caches, removes the disk entries it fetched in this process, and starts a new key generation, so disk entries
   * from earlier launches (Fresco's disk cache has no removal by key predicate) can never be read again — not even by a
   * reopened project with the same namespace — and wait for Fresco's eviction. Any thread.
   */
  internal fun purgeProject(namespace: String) {
    val handed = generations?.advance(namespace) ?: emptySet()
    val factory = runCatching { ImagePipelineFactory.getInstance() }.getOrNull() ?: return
    runCatching { factory.bitmapMemoryCache.removeAll { ProjectCacheKey.belongsTo(it, namespace) } }
    runCatching { factory.encodedMemoryCache.removeAll { ProjectCacheKey.belongsTo(it, namespace) } }
    runCatching {
      val disks = factory.diskCachesStoreSupplier.get()
      for (key in handed) {
        disks.mainFileCache.remove(key)
        disks.smallImageFileCache.remove(key)
      }
    }
  }

  /**
   * A project's host stopped (AstryxPreviewHostView teardown): drop the disk keys remembered for it. Its runtime adds no
   * more, and a later purge still makes those entries unreadable through the new generation; only their early removal
   * from disk is given up.
   */
  internal fun forgetProjectKeys(namespace: String) {
    generations?.forget(namespace)
  }

  /**
   * The project namespace of a caller, or null for the app — a caller that is not a React context, the app's runtime, and
   * an unbound runtime (a second ReactHost the app never registered: not a project, so its images take the app's keys
   * and client rather than a per-process namespace cache that nothing cleans).
   */
  internal fun projectNamespace(caller: Any?): String? = callerNamespace(caller)?.takeIf { it != StorageNamespace.APP && !StorageNamespace.isUnbound(it) }

  /** Default keys for the app; keys carrying the namespace for a project caller (see the header). */
  internal class ProjectCacheKeyFactory(private val inner: CacheKeyFactory) : CacheKeyFactory {
    private fun scoped(key: CacheKey, caller: Any?): CacheKey {
      val namespace = projectNamespace(caller) ?: return key
      return ProjectCacheKey(namespace, key, generations?.current(namespace) ?: 0).also { generations?.remember(it) }
    }

    override fun getBitmapCacheKey(request: ImageRequest, callerContext: Any?): CacheKey = scoped(inner.getBitmapCacheKey(request, callerContext), callerContext)

    override fun getPostprocessedBitmapCacheKey(request: ImageRequest, callerContext: Any?): CacheKey = scoped(inner.getPostprocessedBitmapCacheKey(request, callerContext), callerContext)

    override fun getEncodedCacheKey(request: ImageRequest, callerContext: Any?): CacheKey = scoped(inner.getEncodedCacheKey(request, callerContext), callerContext)

    override fun getEncodedCacheKey(request: ImageRequest, sourceUri: Uri, callerContext: Any?): CacheKey = scoped(inner.getEncodedCacheKey(request, sourceUri, callerContext), callerContext)
  }

  /** A project caller's fetch goes out with the project's client; the app's with the app's (see the header). */
  private class ProjectRoutingFetcher(private val app: Context, private val inner: NetworkFetcher<FetchState>) : NetworkFetcher<FetchState> {
    private val projectFetchers = HashMap<String, NetworkFetcher<FetchState>>()

    @Suppress("UNCHECKED_CAST")
    private fun fetcherFor(namespace: String): NetworkFetcher<FetchState> =
        synchronized(projectFetchers) {
          projectFetchers.getOrPut(namespace) { imageNetworkFetcher(AstryxProjectNetworking.client(app, namespace)) as NetworkFetcher<FetchState> }
        }

    private fun route(fetchState: FetchState): NetworkFetcher<FetchState> = projectNamespace(fetchState.context.callerContext)?.let { fetcherFor(it) } ?: inner

    // Every fetcher here is React Native's OkHttp fetcher: the fetch state one creates serves the others.
    override fun createFetchState(consumer: Consumer<EncodedImage>, producerContext: ProducerContext): FetchState = inner.createFetchState(consumer, producerContext)

    override fun fetch(fetchState: FetchState, callback: NetworkFetcher.Callback) {
      val fetcher =
          try {
            route(fetchState)
          } catch (error: Exception) {
            // No project client (its namespace could not be prepared): the fetch fails, never the app's client.
            return callback.onFailure(error)
          }
      fetcher.fetch(fetchState, callback)
    }

    override fun shouldPropagate(fetchState: FetchState): Boolean = inner.shouldPropagate(fetchState)

    override fun onFetchCompletion(fetchState: FetchState, byteSize: Int) = route(fetchState).onFetchCompletion(fetchState, byteSize)

    override fun getExtraMap(fetchState: FetchState, byteSize: Int): Map<String, String>? = inner.getExtraMap(fetchState, byteSize)
  }
}
