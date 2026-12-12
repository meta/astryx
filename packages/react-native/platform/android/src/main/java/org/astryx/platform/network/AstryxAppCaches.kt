// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app runtime's network caches on Android — their policy and their clear
// (docs/architecture/http-cache-policy.md; the iOS twin is the app's half of ios/network/AstryxProjectNetworking.mm).
//
// - The HTTP cache: React Native's OkHttp cache, `<cacheDir>/http-cache` (OkHttpClientProvider.createClientBuilder(context):
//   10 MB, on disk). React Native's fetch and XMLHttpRequest (NetworkingModule) and the app's image pipeline (its client,
//   AstryxImagePipeline.config) both write it. AstryxAppClientFactory gives every app client ONE Cache over it (two
//   OkHttp caches over one directory is OkHttp's documented misuse) — or none under the memory policy. AstryxFiles'
//   downloads never use it (their client has no cache).
// - The image caches: Fresco's (the app's pipeline, React Native's <Image>): its bitmap and encoded memory caches and its
//   main and small-image disk caches (`<cacheDir>/image_cache` by default).
// - `clear` (AstryxWebData `clear` in the app's runtime, version 3): both emptied within a bound, off the main thread,
//   never throwing; it reports what is empty afterwards. A request in flight at the clear completes for the app but
//   leaves nothing in the cache: the clear starts a new generation, the app clients' write gate (`writeGate`) marks a
//   response from an earlier one `no-store` or removes it when its body is closed, and the clear sweeps once more when
//   those requests have settled (within the bound). The HTTP cache: every live cache over the directory evicted
//   (the shared one, and the app's NetworkingModule's own when another factory made it), then any entry file still there
//   deleted (OkHttp reads a missing entry as a miss), then checked: no entry file left. The images: Fresco's memory caches,
//   then its disk caches (the pipeline's clear, which also drops what is staged for writing, and each file cache's own
//   synchronous clear), then checked: no entry left in either.
// - The memory policy (manifest meta-data `org.astryx.platform.httpCache` = `memory`, written by the shell generator from
//   the manifest's `httpCache`; read at process start by AstryxPlatformInitializer): the app's clients get no OkHttp
//   cache, the app's image pipeline runs with Fresco's disk caches off (ImagePipelineConfig.setDiskCacheEnabled(false)),
//   and what an earlier launch left on disk (both directories) is deleted before React Native starts. An app that turns
//   the platform's image pipeline off (meta-data `org.astryx.platform.imagePipeline` = `disabled`) configures Fresco
//   itself, disk caches included: the design note lists that residue.
package org.astryx.platform.network

import android.content.Context
import android.util.Log
import com.facebook.cache.disk.FileCache
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.core.ImagePipelineFactory
import com.facebook.react.bridge.ReactContext
import com.facebook.react.modules.network.NetworkingModule
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import okhttp3.Cache
import okhttp3.Interceptor
import okhttp3.Response
import okhttp3.ResponseBody
import okio.BufferedSource
import okio.ForwardingSource
import okio.buffer
import org.astryx.platform.LogRedaction

internal object AstryxAppCaches {
  private const val TAG = "AstryxAppCaches"

  /** The app's manifest meta-data naming the HTTP cache policy: `memory`, else (absent included) `disk`. */
  const val META_DATA: String = "org.astryx.platform.httpCache"

  /** React Native's HTTP cache directory and size (OkHttpClientProvider.createClientBuilder(context)). */
  const val DIRECTORY: String = "http-cache"
  const val SIZE_BYTES: Long = 10L * 1024 * 1024

  /** Fresco's default disk cache directory (DiskCacheConfig's default base directory name, under the app's cacheDir). */
  const val IMAGE_DIRECTORY: String = "image_cache"

  /** How long a clear may take before what is still running reads as not emptied (as clearProjectData's 5 s). */
  const val BOUND_MS: Long = 5_000

  enum class Policy {
    DISK,
    MEMORY,
  }

  /** `memory` (any case, trimmed) → MEMORY; anything else, null included → DISK (pure, JVM-tested). */
  @JvmStatic
  fun policyFrom(value: String?): Policy = if (value?.trim()?.lowercase() == "memory") Policy.MEMORY else Policy.DISK

  /** The process's policy, set once at process start (AstryxPlatformInitializer) before any client is made. */
  @Volatile
  var policy: Policy = Policy.DISK
    private set

  /**
   * Process start under `memory` (before Application.onCreate, so before React Native, Fresco or any client): the policy is
   * recorded, the app's clients get no cache (AstryxAppClientFactory), and an earlier launch's files are deleted.
   */
  @JvmStatic
  fun applyAtStart(context: Context, value: String?) {
    policy = policyFrom(value)
    if (policy != Policy.MEMORY) return
    val app = context.applicationContext
    AstryxAppClientFactory.enableHttpCachePolicy(app)
    for (name in listOf(DIRECTORY, IMAGE_DIRECTORY)) {
      runCatching { deleteTree(File(app.cacheDir, name)) }.onFailure { Log.w(TAG, "residue $name not deleted: ${it.javaClass.simpleName}") }
    }
  }

  /**
   * Deletes `file` and, for a directory, everything under it — never following a symbolic link: a link is removed, its
   * target left (File.deleteRecursively enters a linked folder: security review). Pure (JVM-tested).
   */
  @JvmStatic
  fun deleteTree(file: File) {
    if (!isSymlink(file) && file.isDirectory) file.listFiles()?.forEach { deleteTree(it) }
    file.delete()
  }

  /** Whether `file` itself is a symbolic link (its canonical path differs from the path through its canonical parent). */
  @JvmStatic
  fun isSymlink(file: File): Boolean {
    val parent = file.absoluteFile.parentFile ?: return false
    val throughParent = File(parent.canonicalFile, file.name)
    return throughParent.canonicalFile != throughParent.absoluteFile
  }

  @Volatile private var shared: Cache? = null

  /** The ONE OkHttp cache of the app's clients (disk policy), or null (memory policy). */
  @JvmStatic
  fun sharedCache(context: Context): Cache? =
      cacheFor(policy) {
        shared ?: synchronized(this) { shared ?: Cache(File(context.applicationContext.cacheDir, DIRECTORY), SIZE_BYTES).also { shared = it } }
      }

  /** The app clients' cache under `policy` (pure, JVM-tested): none under memory (nothing written), else `make()`'s. */
  @JvmStatic
  fun cacheFor(policy: Policy, make: () -> Cache): Cache? = if (policy == Policy.MEMORY) null else make()

  // ---- The write gate: nothing in flight at a clear lands in the cache afterwards -----------------------------------

  /** The cache generation: each clear starts the next; a request remembers the one it started in. */
  private val generation = AtomicLong(0)

  /** Requests under way through the gate, by the generation they started in. */
  private val inFlight = ConcurrentHashMap<Long, AtomicInteger>()

  /** The current generation (tests). */
  @JvmStatic
  fun currentGeneration(): Long = generation.get()

  /** Starts a new generation (the clear, first): every request already under way is now from an earlier one. */
  @JvmStatic
  fun beginClear(): Long = generation.incrementAndGet()

  /** How many requests from a generation before `current` are still under way. */
  @JvmStatic
  fun staleInFlight(current: Long): Int = inFlight.entries.sumOf { (started, count) -> if (started < current) count.get() else 0 }

  /**
   * The app clients' network interceptor that keeps a request in flight across a clear out of `cache` (pure over its
   * inputs, JVM-tested): a response whose head arrives after a clear started is marked `Cache-Control: no-store` (OkHttp's
   * cache, above the network interceptors, then never writes it; the app reads it as usual), and one whose head came
   * before but whose body ends after is removed from `cache` when its body is closed (its write committed on the body's
   * end, just before). Each request counts as in flight until its body is closed, for the clear's second sweep.
   */
  @JvmStatic
  fun writeGate(cache: Cache): Interceptor = WriteGate(cache)

  private class WriteGate(private val cache: Cache) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
      val started = generation.get()
      val count = inFlight.computeIfAbsent(started) { AtomicInteger() }
      count.incrementAndGet()
      val settled = AtomicBoolean(false)
      val settle = { if (settled.compareAndSet(false, true)) count.decrementAndGet() }
      val response =
          try {
            chain.proceed(chain.request())
          } catch (error: Throwable) {
            settle()
            throw error
          }
      val stale = generation.get() != started
      val marked = if (stale) response.newBuilder().header("Cache-Control", "no-store").removeHeader("Expires").removeHeader("Pragma").build() else response
      val body = marked.body ?: run {
        settle()
        return marked
      }
      val url = chain.request().url.toString()
      return marked.newBuilder().body(GatedBody(body) {
        if (generation.get() != started) evict(cache, url)
        settle()
      }).build()
    }
  }

  /** A response body that runs `onClose` once, after its source is closed (below OkHttp's cache writer). */
  private class GatedBody(private val delegate: ResponseBody, private val onClose: () -> Unit) : ResponseBody() {
    private val closed = AtomicBoolean(false)
    private val gated: BufferedSource by lazy {
      object : ForwardingSource(delegate.source()) {
        override fun close() {
          try {
            super.close()
          } finally {
            if (closed.compareAndSet(false, true)) onClose()
          }
        }
      }.buffer()
    }

    override fun contentType() = delegate.contentType()

    override fun contentLength() = delegate.contentLength()

    override fun source(): BufferedSource = gated

    override fun close() {
      try {
        gated.close()
      } finally {
        if (closed.compareAndSet(false, true)) onClose()
      }
    }
  }

  /** Removes `url`'s entry from `cache` (OkHttp's public way: its URL iterator's remove). */
  @JvmStatic
  fun evict(cache: Cache, url: String) {
    runCatching {
          val urls = cache.urls()
          while (urls.hasNext()) if (urls.next() == url) urls.remove()
        }
        .onFailure { Log.w(TAG, "a cache entry was not removed: ${it.javaClass.simpleName}") }
  }

  /**
   * The HTTP cache's clear with the gate (pure over its inputs, JVM-tested): a new generation first, the clear
   * ([clearHttpCache]), then — when requests from before it were still under way — a wait for them to settle (until
   * `deadlineMs`, System.currentTimeMillis) and a second sweep. True when the last sweep left nothing.
   */
  @JvmStatic
  fun clearHttpCacheGated(liveCaches: Collection<Cache>, directory: File, deadlineMs: Long): Boolean {
    val current = beginClear()
    var cleared = clearHttpCache(liveCaches, directory)
    if (staleInFlight(current) > 0) {
      while (staleInFlight(current) > 0 && System.currentTimeMillis() < deadlineMs) Thread.sleep(25)
      cleared = clearHttpCache(liveCaches, directory)
    }
    return cleared
  }

  // ---- The clear ----------------------------------------------------------------------------------------------------

  /** The files of an OkHttp cache directory that hold entries (everything but its journal files); empty when there is none. */
  @JvmStatic
  fun entryFiles(directory: File): List<File> = directory.listFiles()?.filter { it.isFile && !it.name.startsWith("journal") }.orEmpty()

  /**
   * The entry lines of the directory's OkHttp journal (`CLEAN`/`DIRTY`/`REMOVE`/`READ` + a key: the hash of a cached
   * URL); empty when there is no journal or it is header-only. A journal file stays while its cache is open (OkHttp keeps
   * it open for writing), so "cleared" means no entry file and no key in it.
   */
  @JvmStatic
  fun journalKeys(directory: File): List<String> =
      listOf("journal", "journal.bkp", "journal.tmp").flatMap { name ->
        val file = File(directory, name)
        if (!file.isFile) emptyList() else runCatching { file.readLines().filter { JOURNAL_ENTRY.containsMatchIn(it) } }.getOrDefault(listOf("unreadable"))
      }

  private val JOURNAL_ENTRY = Regex("^(CLEAN|DIRTY|REMOVE|READ) ")

  /**
   * Rewrites a live cache's journal from its (now empty) entries: header lines only, so not even a cached URL's hash is
   * left. OkHttp's DiskLruCache does this itself only after 2000 redundant operations; its own rebuild (`rebuildJournal`,
   * internal) is reached by reflection, lab-only and guarded: false when OkHttp moved it.
   */
  @JvmStatic
  fun rewriteJournal(cache: Cache): Boolean =
      runCatching {
            val disk = Cache::class.java.getMethod("getCache\$okhttp").invoke(cache) ?: return false
            disk.javaClass.getMethod("rebuildJournal\$okhttp").invoke(disk)
            true
          }
          .getOrElse {
            Log.w(TAG, "an HTTP cache's journal was not rewritten: ${it.javaClass.simpleName}")
            false
          }

  /**
   * Empties the HTTP cache at `directory` (pure over its inputs, JVM-tested with a real OkHttp cache): each live cache
   * evicted (one failing does not stop the others), any entry file still there deleted, each live cache's journal
   * rewritten header-only, then checked. True when no entry file and no journal key is left.
   */
  @JvmStatic
  fun clearHttpCache(liveCaches: Collection<Cache>, directory: File): Boolean {
    val caches = ArrayList<Cache>()
    for (cache in liveCaches) if (caches.none { it === cache }) caches.add(cache)
    for (cache in caches) {
      runCatching { cache.evictAll() }.onFailure { Log.w(TAG, "an HTTP cache was not evicted: ${it.javaClass.simpleName}") }
    }
    // Entries another client's cache wrote (an app factory of its own): OkHttp treats a deleted entry file as a miss.
    for (file in entryFiles(directory)) runCatching { file.delete() }
    for (cache in caches) rewriteJournal(cache)
    return entryFiles(directory).isEmpty() && journalKeys(directory).isEmpty()
  }

  /** The app runtime's live OkHttp caches: the shared one, and its NetworkingModule client's own (another factory's). */
  private fun liveHttpCaches(context: ReactContext): List<Cache> = buildList {
    shared?.let { add(it) }
    runCatching {
          val module = context.getNativeModule(NetworkingModule::class.java) ?: return@runCatching
          val field = NetworkingModule::class.java.getDeclaredField("client").apply { isAccessible = true }
          (field.get(module) as? okhttp3.OkHttpClient)?.cache?.let { add(it) }
        }
        .onFailure { Log.w(TAG, "the networking module's cache was not reached: ${LogRedaction.text(it.toString())}") }
  }

  /** Fresco's caches emptied (memory, then disk) and checked; false when Fresco is not set up in this process. */
  private fun clearImageCaches(): Boolean {
    if (!Fresco.hasBeenInitialized() || !ImagePipelineFactory.hasBeenInitialized()) return false
    val pipeline = Fresco.getImagePipeline()
    val factory = ImagePipelineFactory.getInstance()
    // The pipeline's own disk clear also drops entries staged for writing.
    return clearImageCaches({ pipeline.clearMemoryCaches() }, { pipeline.clearDiskCaches() }, listOf(factory.mainFileCache, factory.smallImageFileCache))
  }

  /**
   * The image caches' clear over its parts (pure over its inputs, JVM-tested with Fresco's real disk cache): the memory
   * caches, the staged writes, then each disk file cache's own synchronous clear — here, not on Fresco's write executor,
   * so the check sees its result. True when no file cache lists an entry afterwards.
   */
  @JvmStatic
  fun clearImageCaches(clearMemory: () -> Unit, clearStaged: () -> Unit, fileCaches: List<FileCache>): Boolean {
    clearMemory()
    clearStaged()
    val caches = fileCaches.distinct()
    for (cache in caches) cache.clearAll()
    return caches.all { cache -> runCatching { cache.getDumpInfo().entries.isEmpty() }.getOrDefault(false) }
  }

  private val workers by lazy { Executors.newCachedThreadPool { runnable -> Thread(runnable, "astryx-app-caches").apply { isDaemon = true } } }
  private val timer: ScheduledExecutorService by lazy { Executors.newSingleThreadScheduledExecutor { runnable -> Thread(runnable, "astryx-app-caches-bound").apply { isDaemon = true } } }

  /**
   * Runs `steps` in parallel and calls `done` once with each step's answer: a step that throws is false, and at
   * `timeoutMs` every step still running is false (its late answer is dropped). Pure over its inputs (JVM-tested).
   */
  @JvmStatic
  fun clearWithin(timeoutMs: Long, steps: List<() -> Boolean>, done: (List<Boolean>) -> Unit) {
    val results = BooleanArray(steps.size)
    val remaining = AtomicInteger(steps.size)
    val settled = AtomicBoolean(false)
    fun settle() {
      if (!settled.compareAndSet(false, true)) return
      val answer = synchronized(results) { results.toList() }
      try {
        done(answer)
      } catch (error: Throwable) {
        Log.w(TAG, "a cache clear's caller failed: ${error.javaClass.simpleName}")
      }
    }
    if (steps.isEmpty()) return settle()
    steps.forEachIndexed { index, step ->
      workers.execute {
        val ok = try {
          step()
        } catch (error: Throwable) {
          Log.w(TAG, "a cache clear step failed: ${error.javaClass.simpleName}")
          false
        }
        synchronized(results) { if (!settled.get()) results[index] = ok }
        if (remaining.decrementAndGet() == 0) settle()
      }
    }
    timer.schedule(Runnable { settle() }, timeoutMs, TimeUnit.MILLISECONDS)
  }

  /**
   * The app runtime's HTTP cache and image caches emptied within [BOUND_MS]; `done(httpCacheCleared, imageCacheCleared)`
   * once, on a background thread. Never throws.
   */
  @JvmStatic
  fun clear(context: ReactContext, done: (Boolean, Boolean) -> Unit) {
    val directory = File(context.applicationContext.cacheDir, DIRECTORY)
    // The HTTP step ends a little before the bound, so its second sweep answers within it.
    val deadline = System.currentTimeMillis() + BOUND_MS - 250
    clearWithin(BOUND_MS, listOf({ clearHttpCacheGated(liveHttpCaches(context), directory, deadline) }, { clearImageCaches() })) { answers ->
      done(answers[0], answers[1])
    }
  }
}
