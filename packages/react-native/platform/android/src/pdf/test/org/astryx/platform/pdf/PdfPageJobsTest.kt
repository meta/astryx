// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of PdfPageJobs and PdfPagePictures (AstryxPdfModule's pure parts): every render is answered exactly
// once — by its result, by a cancel (at once, before or during the render; the render then sees the flag and its late
// result is dropped), or by the teardown — an id cannot run twice at once, and the picture's size and cache name follow
// the page and the request. The cancellation cases run the real PdfRenderPool lane, as the module does.
package org.astryx.platform.pdf

import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.astryx.platform.storage.AstryxFilesGeneration
import org.junit.Test

class PdfPageJobsTest {
  @Test
  fun aRenderIsAnsweredOnceAndForgotten() {
    val jobs = PdfPageJobs<String>()
    val answers = mutableListOf<String>()
    val job = jobs.start("r1") { answers.add(it) }
    assertNotNull(job)
    assertEquals(1, jobs.pendingCount())
    assertTrue(job!!.settle("ok"))
    assertFalse(job.settle("again"))
    assertEquals(listOf("ok"), answers)
    assertEquals(0, jobs.pendingCount())
    // Answered: nothing of that id is left to cancel, and the id may run again.
    assertFalse(jobs.cancel("r1", "cancelled"))
    assertNotNull(jobs.start("r1") {})
  }

  @Test
  fun anIdCannotRunTwiceAtOnce() {
    val jobs = PdfPageJobs<String>()
    assertNotNull(jobs.start("same") {})
    assertNull(jobs.start("same") {})
    assertNotNull(jobs.start("other") {})
    assertEquals(2, jobs.pendingCount())
  }

  @Test
  fun aCancelBeforeTheRenderStartsAnswersAtOnceAndTheQueuedRenderNeverRuns() {
    val pool = PdfRenderPool(threads = 1, keepAliveMs = 50L, threadName = "PdfPageJobsTest")
    val lane = pool.lane()
    val jobs = PdfPageJobs<String>()
    val answers = mutableListOf<String>()
    val gate = CountDownLatch(1)
    val rendered = mutableListOf<String>()
    // A render in flight holds the lane; the next one waits in its queue.
    lane.execute { gate.await(5, TimeUnit.SECONDS) }
    val job = jobs.start("queued") { synchronized(answers) { answers.add(it) } }!!
    val done = CountDownLatch(1)
    lane.execute {
      if (!job.isCancelled) {
        rendered.add("queued")
        job.settle("ok")
      }
      done.countDown()
    }
    assertTrue(jobs.cancel("queued", "cancelled"))
    assertEquals(listOf("cancelled"), synchronized(answers) { answers.toList() })
    gate.countDown()
    assertTrue(done.await(5, TimeUnit.SECONDS))
    assertEquals(emptyList<String>(), rendered)
    assertEquals(listOf("cancelled"), synchronized(answers) { answers.toList() })
    assertEquals(0, jobs.pendingCount())
  }

  @Test
  fun aCancelDuringTheRenderAnswersAtOnceAndTheLateResultIsDropped() {
    val pool = PdfRenderPool(threads = 1, keepAliveMs = 50L, threadName = "PdfPageJobsTest")
    val lane = pool.lane()
    val jobs = PdfPageJobs<String>()
    val answers = mutableListOf<String>()
    val started = CountDownLatch(1)
    val cancelled = CountDownLatch(1)
    val done = CountDownLatch(1)
    var sawFlag = false
    val job = jobs.start("busy") { synchronized(answers) { answers.add(it) } }!!
    lane.execute {
      started.countDown()
      cancelled.await(5, TimeUnit.SECONDS)
      // The render's checkpoint: its picture is discarded (the module deletes its temporary file here).
      sawFlag = job.isCancelled
      job.settle(if (sawFlag) "discarded" else "ok")
      done.countDown()
    }
    assertTrue(started.await(5, TimeUnit.SECONDS))
    assertTrue(jobs.cancel("busy", "cancelled"))
    // Answered before the render finished.
    assertEquals(listOf("cancelled"), synchronized(answers) { answers.toList() })
    cancelled.countDown()
    assertTrue(done.await(5, TimeUnit.SECONDS))
    assertTrue(sawFlag)
    assertEquals(listOf("cancelled"), synchronized(answers) { answers.toList() })
  }

  @Test
  fun aClearWhileARenderWaitsInTheQueueDrawsNothing() {
    // As the module runs it: the generation read in JavaScript's call order (the storage thread), the render waiting
    // behind another on the lane, and a clear called after the render bumping the generation (AstryxFiles' clearCache) —
    // the queued render then draws nothing and is answered `stale`.
    val namespace = "pdf-queue-test-${System.nanoTime()}"
    val pool = PdfRenderPool(threads = 1, keepAliveMs = 50L, threadName = "PdfPageJobsTest")
    val lane = pool.lane()
    val jobs = PdfPageJobs<String>()
    val answers = mutableListOf<String>()
    var drew = 0
    val hold = CountDownLatch(1)
    val done = CountDownLatch(1)
    lane.execute { hold.await(5, TimeUnit.SECONDS) }
    val asked = AstryxFilesGeneration.current(namespace)
    val job = jobs.start("queued") { synchronized(answers) { answers.add(it) } }!!
    lane.execute {
      PdfPageQueue.runAtFront(job, asked, current = { AstryxFilesGeneration.current(namespace) }, stale = { "stale" }) {
        drew += 1
        "ok"
      }
      done.countDown()
    }
    AstryxFilesGeneration.bump(namespace)
    hold.countDown()
    assertTrue(done.await(5, TimeUnit.SECONDS))
    assertEquals(0, drew)
    assertEquals(listOf("stale"), synchronized(answers) { answers.toList() })
    // Asked after the clear: drawn.
    val after = AstryxFilesGeneration.current(namespace)
    val second = jobs.start("after") { synchronized(answers) { answers.add(it) } }!!
    PdfPageQueue.runAtFront(second, after, current = { AstryxFilesGeneration.current(namespace) }, stale = { "stale" }) {
      drew += 1
      "ok"
    }
    assertEquals(1, drew)
    assertEquals(listOf("stale", "ok"), synchronized(answers) { answers.toList() })
    // A job cancelled while it waited is not run at all.
    val cancelled = jobs.start("cancelled") { synchronized(answers) { answers.add(it) } }!!
    assertTrue(jobs.cancel("cancelled", "cancelled"))
    PdfPageQueue.runAtFront(cancelled, AstryxFilesGeneration.current(namespace), current = { AstryxFilesGeneration.current(namespace) }, stale = { "stale" }) {
      drew += 1
      "ok"
    }
    assertEquals(1, drew)
    assertEquals(listOf("stale", "ok", "cancelled"), synchronized(answers) { answers.toList() })
  }

  @Test
  fun theTeardownAnswersEveryUnansweredRender() {
    val jobs = PdfPageJobs<String>()
    val answers = mutableListOf<String>()
    val a = jobs.start("a") { answers.add("a:$it") }!!
    jobs.start("b") { answers.add("b:$it") }
    assertTrue(a.settle("ok"))
    jobs.cancelAll("unavailable")
    assertEquals(listOf("a:ok", "b:unavailable"), answers)
    assertEquals(0, jobs.pendingCount())
  }

  @Test
  fun thePictureHasThePagesAspectWithItsLongestSideAtMaxPixels() {
    // US Letter (612 × 792 points), portrait and landscape.
    assertEquals(495 to 640, PdfPagePictures.size(612f, 792f, 640))
    assertEquals(640 to 495, PdfPagePictures.size(792f, 612f, 640))
    // A small page is drawn up to maxPixels too (pages are vector): the bound is the caller's, not the page's size.
    assertEquals(1280 to 1280, PdfPagePictures.size(100f, 100f, 1280))
    // A sliver keeps one pixel; a degenerate page is a square.
    assertEquals(640 to 1, PdfPagePictures.size(10000f, 1f, 640))
    assertEquals(640 to 640, PdfPagePictures.size(0f, Float.NaN, 640))
    assertEquals(1 to 1, PdfPagePictures.size(612f, 792f, 1))
  }

  @Test
  fun theCacheNameFollowsTheDocumentThePageAndTheSize() {
    val name = PdfPagePictures.name("file:/data/a.pdf", 1000L, 1L, 0, 640)
    assertTrue(Regex("^pdf-page-[0-9a-f]{64}\\.png$").matches(name))
    assertEquals(name, PdfPagePictures.name("file:/data/a.pdf", 1000L, 1L, 0, 640))
    assertNotEquals(name, PdfPagePictures.name("file:/data/a.pdf", 1000L, 1L, 1, 640))
    assertNotEquals(name, PdfPagePictures.name("file:/data/a.pdf", 1000L, 1L, 0, 320))
    // A changed document (size or modification time) is a new file, so an image cache keyed by URI never shows the old page.
    assertNotEquals(name, PdfPagePictures.name("file:/data/a.pdf", 1001L, 1L, 0, 640))
    assertNotEquals(name, PdfPagePictures.name("file:/data/a.pdf", 1000L, 2L, 0, 640))
    assertNotEquals(name, PdfPagePictures.name("file:/data/b.pdf", 1000L, 1L, 0, 640))
  }
}
