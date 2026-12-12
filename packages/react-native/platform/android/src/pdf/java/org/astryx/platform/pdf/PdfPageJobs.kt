// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule's renders in flight and the two pure computations a render needs
// (AstryxPdfModule.kt), kept free of android.graphics.pdf so the JVM tests run them (PdfPageJobsTest). Each render is
// named by the caller's requestId and answered exactly once: by its result, by a cancel — at once, whatever the render
// is doing; a queued one then never starts and one in flight discards its picture at its next checkpoint
// (`isCancelled`) — or by the module's teardown. The picture's pixel size puts the page's longest side at maxPixels
// (aspect kept); its cache name is a hash of the document's identity, the page and maxPixels, so the same request lands
// on the same file. Nothing here refuses a page for its size: maxPixels is the caller's bound on the picture.
package org.astryx.platform.pdf

import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.roundToInt

internal class PdfPageJobs<R : Any> {
  /** One render: the render reads `isCancelled` at its checkpoints; `settle` sends its one answer. */
  inner class Job internal constructor(val requestId: String, private val answer: (R) -> Unit) {
    @Volatile
    var isCancelled: Boolean = false
      private set

    private val settled = AtomicBoolean(false)

    /** Sends the answer once and forgets the job; a later answer is dropped. True when this one went out. */
    fun settle(result: R): Boolean {
      if (!settled.compareAndSet(false, true)) return false
      forget(this)
      answer(result)
      return true
    }

    internal fun markCancelled() {
      isCancelled = true
    }
  }

  private val jobs = HashMap<String, Job>()

  /** A new render named `requestId`; null while another of that id is still unanswered (the module answers invalid-option). */
  fun start(requestId: String, answer: (R) -> Unit): Job? =
      synchronized(this) {
        if (jobs.containsKey(requestId)) return null
        Job(requestId, answer).also { jobs[requestId] = it }
      }

  /** Cancels the render named `requestId`: flagged for the render and answered `cancelled` now. False when none is unanswered. */
  fun cancel(requestId: String, cancelled: R): Boolean {
    val job = synchronized(this) { jobs[requestId] } ?: return false
    job.markCancelled()
    return job.settle(cancelled)
  }

  /** Cancels every unanswered render, answering each with `answer` (the module's teardown). */
  fun cancelAll(answer: R) {
    val all = synchronized(this) { jobs.values.toList() }
    for (job in all) {
      job.markCancelled()
      job.settle(answer)
    }
  }

  /** Renders not yet answered. */
  fun pendingCount(): Int = synchronized(this) { jobs.size }

  private fun forget(job: Job) {
    synchronized(this) { if (jobs[job.requestId] === job) jobs.remove(job.requestId) }
  }
}

internal object PdfPageQueue {
  /**
   * A queued render at the front of the module's lane: a job already answered (cancelled) does nothing; one whose
   * namespace's cache was cleared since it was asked (`asked`, read in JavaScript's call order; `current()` now) draws
   * nothing and is answered `stale()`; otherwise `draw()`'s answer.
   */
  fun <R : Any> runAtFront(job: PdfPageJobs<R>.Job, asked: Long, current: () -> Long, stale: () -> R, draw: () -> R) {
    if (job.isCancelled) return
    job.settle(if (current() != asked) stale() else draw())
  }
}

internal object PdfPagePictures {
  /** The picture's size in pixels for a page of `width` × `height` points: its longest side `maxPixels`, aspect kept, each side ≥ 1. */
  fun size(width: Float, height: Float, maxPixels: Int): Pair<Int, Int> {
    val w = if (width.isFinite() && width > 0f) width.toDouble() else 1.0
    val h = if (height.isFinite() && height > 0f) height.toDouble() else 1.0
    val scale = maxPixels / max(w, h)
    return max(1, (w * scale).roundToInt()) to max(1, (h * scale).roundToInt())
  }

  /**
   * The picture's AstryxFiles cache name, `pdf-page-<sha256 hex>.png`, from the document's identity (its resolved path or
   * URI, size and modification time), the page and maxPixels: the same request lands on the same file, a changed document
   * on a new one (so an image cache keyed by URI never shows the old page).
   */
  fun name(document: String, size: Long, modified: Long, pageIndex: Int, maxPixels: Int): String =
      "pdf-page-" + sha256("$document\n$size\n$modified\n$pageIndex\n$maxPixels") + ".png"

  private fun sha256(text: String): String =
      MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
}
