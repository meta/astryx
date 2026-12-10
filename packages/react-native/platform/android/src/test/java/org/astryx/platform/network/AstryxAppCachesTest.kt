// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app runtime's network caches (AstryxAppCaches.kt): the HTTP cache clear over a REAL OkHttp cache filled through a
// loopback server (the entries are on disk before, gone after, and the next request goes back to the network), the sweep
// of another client's entries in the same directory, the bounded parallel clear (a throwing or hanging step reads false,
// the caller hears once), the image caches' clear over Fresco's REAL disk cache (entries written to disk, none listed or
// left after), the policy's reading and the factory's one shared cache.
package org.astryx.platform.network

import com.facebook.cache.common.NoOpCacheErrorLogger
import com.facebook.cache.common.NoOpCacheEventListener
import com.facebook.cache.common.WriterCallback
import com.facebook.cache.disk.DefaultDiskStorage
import com.facebook.cache.disk.DefaultEntryEvictionComparatorSupplier
import com.facebook.cache.disk.DiskStorageCache
import com.facebook.common.disk.NoOpDiskTrimmableRegistry
import java.io.File
import java.io.OutputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.nio.file.Files
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import okhttp3.Cache
import okhttp3.OkHttpClient
import okhttp3.Request
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AstryxAppCachesTest {
  private lateinit var server: ServerSocket
  private val served = AtomicInteger(0)
  private lateinit var directory: File
  /** A held request (`/hold-head`, `/hold-body`) goes on when this opens. */
  private val release = CountDownLatch(1)
  /** `/hold-head` arrived (nothing sent yet); `/hold-body` sent its head and half its body. */
  private val holdHeadArrived = CountDownLatch(1)
  private val holdBodyHalfSent = CountDownLatch(1)
  private val heldBody = "held-" + "x".repeat(4000)

  @Before
  fun setUp() {
    directory = Files.createTempDirectory("astryx-http-cache").toFile()
    server = ServerSocket(0, 50, InetAddress.getLoopbackAddress())
    Thread {
          while (!server.isClosed) {
            val socket = runCatching { server.accept() }.getOrNull() ?: break
            // One thread per connection: a held request does not hold the others.
            Thread {
                  socket.use {
                    val input = it.getInputStream().bufferedReader()
                    val path = input.readLine()?.split(" ")?.getOrNull(1).orEmpty()
                    while (true) {
                      val line = input.readLine() ?: break
                      if (line.isEmpty()) break
                    }
                    served.incrementAndGet()
                    val out = it.getOutputStream()
                    val body = if (path.startsWith("/hold")) heldBody else "cached-body"
                    val head = "HTTP/1.1 200 OK\r\nCache-Control: max-age=600\r\nContent-Type: text/plain\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n"
                    when {
                      path.startsWith("/hold-head") -> {
                        holdHeadArrived.countDown()
                        release.await(20, TimeUnit.SECONDS)
                        out.write((head + body).toByteArray())
                      }
                      path.startsWith("/hold-body") -> {
                        out.write((head + body.substring(0, body.length / 2)).toByteArray())
                        out.flush()
                        holdBodyHalfSent.countDown()
                        release.await(20, TimeUnit.SECONDS)
                        out.write(body.substring(body.length / 2).toByteArray())
                      }
                      else -> out.write((head + body).toByteArray())
                    }
                    out.flush()
                  }
                }
                .apply { isDaemon = true }
                .start()
          }
        }
        .apply { isDaemon = true }
        .start()
  }

  @After
  fun tearDown() {
    server.close()
    directory.deleteRecursively()
  }

  private fun url(path: String) = "http://127.0.0.1:${server.localPort}/$path"

  private fun fetch(client: OkHttpClient, path: String): String = client.newCall(Request.Builder().url(url(path)).build()).execute().use { it.body!!.string() }

  @Test
  fun theClearLeavesNoEntryOnDiskAndTheNextRequestGoesToTheNetwork() {
    val cache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val client = OkHttpClient.Builder().cache(cache).build()
    assertEquals("cached-body", fetch(client, "a"))
    assertEquals("cached-body", fetch(client, "b"))
    assertEquals(2, served.get())
    // Cached: a repeat is answered from the cache (no new request), and the entries are files on disk.
    assertEquals("cached-body", fetch(client, "a"))
    assertEquals(2, served.get())
    assertEquals(1, cache.hitCount())
    assertTrue("entries on disk before the clear", AstryxAppCaches.entryFiles(directory).isNotEmpty())

    assertTrue("the journal lists the cached URLs' keys before the clear", AstryxAppCaches.journalKeys(directory).isNotEmpty())

    assertTrue(AstryxAppCaches.clearHttpCache(listOf(cache, cache), directory))

    assertTrue("no entry file after the clear", AstryxAppCaches.entryFiles(directory).isEmpty())
    // Nothing of the cached responses is left in the directory: the one file is OkHttp's open journal, header-only.
    assertEquals(listOf("journal"), directory.listFiles()!!.map { it.name })
    assertTrue("no key left in the journal: ${File(directory, "journal").readText()}", AstryxAppCaches.journalKeys(directory).isEmpty())
    assertEquals(0L, cache.size())
    assertEquals("cached-body", fetch(client, "a"))
    assertEquals("the cleared entry is fetched again", 3, served.get())
    assertEquals(1, cache.hitCount())
  }

  @Test
  fun anotherClientsEntriesInTheSameDirectoryAreSweptAndReadAsAMiss() {
    // An app factory of its own (the networking module's client with React Native's cache) beside the shared one.
    val other = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val otherClient = OkHttpClient.Builder().cache(other).build()
    fetch(otherClient, "theirs")
    assertTrue(AstryxAppCaches.entryFiles(directory).isNotEmpty())
    val shared = Cache(directory, AstryxAppCaches.SIZE_BYTES)

    assertTrue(AstryxAppCaches.clearHttpCache(listOf(shared), directory))

    assertTrue(AstryxAppCaches.entryFiles(directory).isEmpty())
    // The other cache still lists the entry in memory: its file is gone, so it reads as a miss and goes to the network.
    assertEquals("cached-body", fetch(otherClient, "theirs"))
    assertEquals(2, served.get())
  }

  @Test
  fun aCacheThatFailsToEvictStillHasItsFilesSweptAndNothingThrows() {
    val cache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    fetch(OkHttpClient.Builder().cache(cache).build(), "x")
    cache.close() // a cache closed under the clear: whatever its own calls do, nothing throws and no entry file stays
    AstryxAppCaches.clearHttpCache(listOf(cache), directory)
    assertTrue(AstryxAppCaches.entryFiles(directory).isEmpty())
    // A directory that does not exist holds nothing.
    assertTrue(AstryxAppCaches.clearHttpCache(emptyList(), File(directory, "missing")))
  }

  @Test
  fun theJournalIsNotAnEntry() {
    File(directory, "journal").writeText("libcore.io.DiskLruCache\n")
    File(directory, "journal.bkp").writeText("")
    assertTrue(AstryxAppCaches.entryFiles(directory).isEmpty())
    File(directory, "0123abcd.0").writeText("x")
    assertEquals(listOf("0123abcd.0"), AstryxAppCaches.entryFiles(directory).map { it.name })
  }

  @Test
  fun theBoundedClearAnswersOnceAThrowingOrHangingStepIsFalse() {
    val answers = mutableListOf<List<Boolean>>()
    val done = CountDownLatch(1)
    val hang = CountDownLatch(1)
    val started = System.nanoTime()
    AstryxAppCaches.clearWithin(300, listOf({ true }, { throw IllegalStateException("boom") }, { hang.await(); true })) {
      synchronized(answers) { answers.add(it) }
      done.countDown()
    }
    assertTrue(done.await(5, TimeUnit.SECONDS))
    val elapsedMs = (System.nanoTime() - started) / 1_000_000
    assertTrue("settled at the bound, not before ($elapsedMs ms)", elapsedMs >= 250)
    hang.countDown() // the late answer is dropped
    Thread.sleep(100)
    assertEquals(listOf(listOf(true, false, false)), synchronized(answers) { answers.toList() })
  }

  @Test
  fun theBoundedClearSettlesAsSoonAsEveryStepAnswered() {
    val done = CountDownLatch(1)
    var answer: List<Boolean>? = null
    val started = System.nanoTime()
    AstryxAppCaches.clearWithin(10_000, listOf({ true }, { false })) {
      answer = it
      done.countDown()
    }
    assertTrue(done.await(5, TimeUnit.SECONDS))
    assertTrue((System.nanoTime() - started) / 1_000_000 < 5_000)
    assertEquals(listOf(true, false), answer)
    val none = CountDownLatch(1)
    AstryxAppCaches.clearWithin(10_000, emptyList()) { none.countDown() }
    assertTrue(none.await(1, TimeUnit.SECONDS))
  }

  @Test
  fun thePolicyIsMemoryOnlyWhenSaidSo() {
    assertEquals(AstryxAppCaches.Policy.MEMORY, AstryxAppCaches.policyFrom("memory"))
    assertEquals(AstryxAppCaches.Policy.MEMORY, AstryxAppCaches.policyFrom(" Memory "))
    assertEquals(AstryxAppCaches.Policy.DISK, AstryxAppCaches.policyFrom(null))
    assertEquals(AstryxAppCaches.Policy.DISK, AstryxAppCaches.policyFrom("disk"))
    assertEquals(AstryxAppCaches.Policy.DISK, AstryxAppCaches.policyFrom("none"))
    assertEquals(AstryxAppCaches.Policy.DISK, AstryxAppCaches.policyFrom(""))
  }

  @Test
  fun theFactoryPutsTheOneSharedCacheOrNoneInPlaceOfReactNativesOwn() {
    val reactNatives = OkHttpClient.Builder().cache(Cache(directory, 1))
    val shared = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    assertSame(shared, AstryxAppClientFactory.withCache(reactNatives, shared).build().cache)
    assertNull(AstryxAppClientFactory.withCache(OkHttpClient.Builder().cache(Cache(directory, 1)), null).build().cache)
    assertFalse(AstryxAppCaches.policy == AstryxAppCaches.Policy.MEMORY)
  }

  /** Fresco's own disk cache as the image pipeline makes it (DiskStorageCache over DefaultDiskStorage), in `root`. */
  private class FrescoDisk(root: File) {
    val storage = DefaultDiskStorage(root, 1, NoOpCacheErrorLogger.getInstance())
    val cache =
        DiskStorageCache(
            storage,
            DefaultEntryEvictionComparatorSupplier(),
            DiskStorageCache.Params(0, 40L * 1024 * 1024, 40L * 1024 * 1024),
            NoOpCacheEventListener.getInstance(),
            NoOpCacheErrorLogger.getInstance(),
            NoOpDiskTrimmableRegistry,
            java.util.concurrent.Executor { it.run() },
            false,
        )

    /**
     * One image's bytes written as the cache writes them, through its storage by resource id: the cache's own `insert`
     * names the file by a hash that needs android.util.Base64, a stub that answers null in a JVM test.
     */
    fun write(resourceId: String) {
      val inserter = storage.insert(resourceId, resourceId)
      inserter.writeData(
          object : WriterCallback {
            override fun write(os: OutputStream) = os.write(ByteArray(4096) { 7 })
          },
          resourceId,
      )
      inserter.commit(resourceId)
    }
  }

  private fun filesUnder(root: File): List<File> = root.walkTopDown().filter { it.isFile }.toList()

  @Test
  fun theImageCachesClearLeavesNoEntryInFrescosDiskCaches() {
    val main = FrescoDisk(File(directory, "image_cache"))
    val small = FrescoDisk(File(directory, "image_cache_small"))
    main.write("image-a")
    main.write("image-b")
    small.write("icon-c")
    assertEquals(2, main.cache.getDumpInfo().entries.size)
    assertEquals(1, small.cache.getDumpInfo().entries.size)
    assertTrue("image bytes on disk before the clear", filesUnder(directory).count { it.name.endsWith(".cnt") } == 3)
    var memoryClears = 0
    var stagedClears = 0

    assertTrue(AstryxAppCaches.clearImageCaches({ memoryClears += 1 }, { stagedClears += 1 }, listOf(main.cache, small.cache, main.cache)))

    assertEquals(1, memoryClears)
    assertEquals(1, stagedClears)
    assertTrue(main.cache.getDumpInfo().entries.isEmpty())
    assertTrue(small.cache.getDumpInfo().entries.isEmpty())
    assertTrue("no image file left: ${filesUnder(directory)}", filesUnder(directory).isEmpty())
  }

  @Test
  fun anImageCacheWhoseListingFailsReadsFalse() {
    val main = FrescoDisk(File(directory, "image_cache"))
    main.write("image-a")
    val broken = object : com.facebook.cache.disk.FileCache by main.cache {
      override fun getDumpInfo(): com.facebook.cache.disk.DiskStorage.DiskDumpInfo = throw java.io.IOException("unreadable")
    }
    assertFalse(AstryxAppCaches.clearImageCaches({}, {}, listOf(broken)))
    assertTrue(main.cache.getDumpInfo().entries.isEmpty())
  }

  @Test
  fun theResidueDeletionNeverFollowsALink() {
    val outside = Files.createTempDirectory("astryx-outside").toFile()
    val keep = File(outside, "keep.txt").apply { writeText("not the app's cache") }
    val root = File(directory, AstryxAppCaches.IMAGE_DIRECTORY).apply { mkdirs() }
    File(root, "v2.ols100.1").mkdirs()
    File(root, "v2.ols100.1/entry.cnt").writeText("image bytes")
    Files.createSymbolicLink(File(root, "linked").toPath(), outside.toPath())
    assertTrue(AstryxAppCaches.isSymlink(File(root, "linked")))
    assertFalse(AstryxAppCaches.isSymlink(root))

    AstryxAppCaches.deleteTree(root)

    assertFalse("the residue is gone", root.exists())
    assertTrue("a linked folder's contents stay", keep.exists())
    // A root that is itself a link: the link goes, its target stays.
    val linkedRoot = File(directory, AstryxAppCaches.DIRECTORY)
    Files.createSymbolicLink(linkedRoot.toPath(), outside.toPath())
    AstryxAppCaches.deleteTree(linkedRoot)
    assertFalse(linkedRoot.exists())
    assertTrue(keep.exists())
    outside.deleteRecursively()
  }

  @Test
  fun bothTheSharedCacheAndAnotherFactorysCacheOfFetchAreEvictedToNoEntryAndNoKey() {
    // An app that installed its own OkHttpClientFactory: React Native's fetch client carries a cache of its own over the
    // same directory beside the shared one; the clear reaches both (the module's client cache is read by reflection).
    val shared = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val fetchCache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val sharedClient = OkHttpClient.Builder().cache(shared).build()
    val fetchClient = OkHttpClient.Builder().cache(fetchCache).build()
    fetch(sharedClient, "image-1")
    fetch(fetchClient, "artifact-1")
    fetch(fetchClient, "artifact-2")
    assertTrue(AstryxAppCaches.entryFiles(directory).size >= 3)

    assertTrue(AstryxAppCaches.clearHttpCache(listOf(shared, fetchCache), directory))

    assertTrue(AstryxAppCaches.entryFiles(directory).isEmpty())
    assertTrue(AstryxAppCaches.journalKeys(directory).isEmpty())
    assertEquals(0L, fetchCache.size())
    // Both clients go back to the network for what they had.
    val before = served.get()
    fetch(fetchClient, "artifact-1")
    fetch(sharedClient, "image-1")
    assertEquals(before + 2, served.get())
  }

  @Test
  fun reactNativesFetchClientIsWhereTheClearLooks() {
    // AstryxAppCaches reads NetworkingModule's `client` (the OkHttpClient every fetch and XMLHttpRequest of the runtime
    // goes through, whatever factory made it) for its cache: the field exists in the React Native this module builds with.
    val field = com.facebook.react.modules.network.NetworkingModule::class.java.getDeclaredField("client")
    assertEquals(OkHttpClient::class.java, field.type)
  }

  @Test
  fun theMemoryPolicyWritesNoFile() {
    var made = 0
    val none = AstryxAppCaches.cacheFor(AstryxAppCaches.Policy.MEMORY) { made += 1; Cache(directory, AstryxAppCaches.SIZE_BYTES) }
    assertNull(none)
    assertEquals("no cache is even made", 0, made)
    // React Native's builder adds a disk cache over the directory; the factory puts the policy's (none) in its place.
    val client = AstryxAppClientFactory.withCache(OkHttpClient.Builder().cache(Cache(directory, AstryxAppCaches.SIZE_BYTES)), none).build()
    assertEquals("cached-body", fetch(client, "a"))
    assertEquals("cached-body", fetch(client, "a"))
    assertEquals("nothing cached: both went to the network", 2, served.get())
    assertTrue("no file written: ${directory.listFiles()?.map { it.name }}", directory.listFiles().isNullOrEmpty())
    // The disk policy makes one.
    assertTrue(AstryxAppCaches.cacheFor(AstryxAppCaches.Policy.DISK) { Cache(directory, AstryxAppCaches.SIZE_BYTES) } != null)
  }

  @Test
  fun aJournalThatCannotBeRewrittenReadsNotCleared() {
    val cache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    fetch(OkHttpClient.Builder().cache(cache).build(), "x")
    // A cache the clear does not hold (another instance's journal on disk): entry files go, the journal's keys stay, so the
    // answer is false rather than a claim.
    assertFalse(AstryxAppCaches.clearHttpCache(emptyList(), directory))
    assertTrue(AstryxAppCaches.entryFiles(directory).isEmpty())
  }

  @Test
  fun anAppThatMinifiesKeepsWhatTheClearReachesByReflection() {
    // The clear reads NetworkingModule's private `client` and calls OkHttp's internal journal rebuild by reflection; R8
    // would rename or strip them in an app with minify on. The library's consumer rules keep each one, and the build
    // hands them to every app (consumerProguardFiles).
    val moduleDir = File(System.getProperty("astryx.moduleDir") ?: ".")
    val rules = File(moduleDir, "consumer-rules.pro").readText()
    for (member in listOf("NetworkingModule { okhttp3.OkHttpClient client; }", "okhttp3.Cache { *** getCache\$okhttp(); }", "DiskLruCache { void rebuildJournal\$okhttp(); }")) {
      assertTrue("consumer-rules.pro keeps $member", rules.contains(member))
    }
    assertTrue(File(moduleDir, "build.gradle").readText().contains("consumerProguardFiles 'consumer-rules.pro'"))
    // The names the rules keep are the ones this OkHttp and React Native have.
    assertTrue(Cache::class.java.methods.any { it.name == "getCache\$okhttp" })
    assertTrue(Class.forName("okhttp3.internal.cache.DiskLruCache").methods.any { it.name == "rebuildJournal\$okhttp" })
  }

  /** Opens `release` after `delayMs` on another thread (the clear runs on the test's own). */
  private fun releaseAfter(delayMs: Long) = Thread {
        Thread.sleep(delayMs)
        release.countDown()
      }
      .apply { isDaemon = true }
      .start()

  @Test
  fun aRequestInFlightWhoseHeadArrivesAfterTheClearCompletesForTheAppAndIsNotCached() {
    val cache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val client = AstryxAppClientFactory.withCache(OkHttpClient.Builder(), cache).build()
    assertEquals("cached-body", fetch(client, "before"))
    assertTrue("a completed request is cached (the gate does not turn caching off)", AstryxAppCaches.entryFiles(directory).isNotEmpty())
    var body: String? = null
    var cacheControl: String? = null
    val call = Thread {
      client.newCall(Request.Builder().url(url("hold-head")).build()).execute().use { response ->
        cacheControl = response.header("Cache-Control")
        body = response.body!!.string()
      }
    }.apply { start() }
    assertTrue(holdHeadArrived.await(10, TimeUnit.SECONDS))
    releaseAfter(300)

    val cleared = AstryxAppCaches.clearHttpCacheGated(listOf(cache), directory, System.currentTimeMillis() + 5_000)

    call.join(10_000)
    assertEquals("the request completes for the app as before", heldBody, body)
    assertEquals("a response from before the clear is never written (marked no-store)", "no-store", cacheControl)
    assertTrue("the clear (with its second sweep) reports nothing left", cleared)
    assertTrue("no entry file: ${directory.listFiles()?.map { it.name }}", AstryxAppCaches.entryFiles(directory).isEmpty())
    assertTrue(AstryxAppCaches.journalKeys(directory).isEmpty())
    assertEquals(0, AstryxAppCaches.staleInFlight(AstryxAppCaches.currentGeneration()))
    // A request started after the clear is cached as usual.
    assertEquals("cached-body", fetch(client, "after"))
    assertTrue(AstryxAppCaches.entryFiles(directory).isNotEmpty())
  }

  @Test
  fun aRequestWhoseBodyEndsAfterTheClearIsRemovedFromTheCacheWhenItsBodyCloses() {
    val cache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val client = AstryxAppClientFactory.withCache(OkHttpClient.Builder(), cache).build()
    var body: String? = null
    val call = Thread {
      client.newCall(Request.Builder().url(url("hold-body")).build()).execute().use { response -> body = response.body!!.string() }
    }.apply { start() }
    // Its head (cacheable: it arrived before the clear) and half its body are in; the cache writes as the body streams.
    assertTrue(holdBodyHalfSent.await(10, TimeUnit.SECONDS))
    Thread.sleep(200)
    releaseAfter(300)

    val cleared = AstryxAppCaches.clearHttpCacheGated(listOf(cache), directory, System.currentTimeMillis() + 5_000)

    call.join(10_000)
    assertEquals("the request completes for the app as before", heldBody, body)
    assertTrue("the clear waited for it and swept again: nothing left", cleared)
    assertTrue("no entry file: ${directory.listFiles()?.map { it.name }}", AstryxAppCaches.entryFiles(directory).isEmpty())
    assertTrue(AstryxAppCaches.journalKeys(directory).isEmpty())
    assertFalse("its URL is not in the cache", cache.urls().asSequence().any { it.endsWith("/hold-body") })
  }

  @Test
  fun theFactoryAddsOneWriteGateWithACacheAndNoneWithout() {
    val cache = Cache(directory, AstryxAppCaches.SIZE_BYTES)
    val builder = AstryxAppClientFactory.withCache(OkHttpClient.Builder(), cache)
    AstryxAppClientFactory.withCache(builder, cache)
    assertEquals(1, builder.networkInterceptors().count { it.javaClass.name.endsWith("\$WriteGate") })
    assertEquals(0, AstryxAppClientFactory.withCache(OkHttpClient.Builder(), null).networkInterceptors().size)
  }
}
