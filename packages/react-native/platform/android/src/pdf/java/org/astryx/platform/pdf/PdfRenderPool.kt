// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The PDF views' render threads, shared. One bounded pool per process (daemon threads,
// created when the first view renders, gone again after `keepAliveMs` idle) instead of a thread per view: a view's
// single-thread executor outlived the view, because nothing shut it down, so every PDF view ever mounted left an idle
// thread for the life of the process. A PdfRenderer is not thread-safe and opens one page at a time, so each view runs
// its work on its own `Lane`, a serial queue over the pool: one task of a lane at a time, in order; lanes take turns on
// the pool's threads (a lane re-enters the pool's queue after each task, so a long document never starves another
// view). A lane is only a queue: the pool keeps no list of lanes, so a dropped view leaves nothing behind but the task
// in flight. `drain` discards a lane's queued work (a drop, a new document) and runs one task after whatever is in
// flight — the close of the view's renderer — which a later drain keeps. Nothing here refuses work: the queue is
// unbounded and the pool is bounded in threads.
package org.astryx.platform.pdf

import java.util.ArrayDeque
import java.util.concurrent.Executor
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

internal class PdfRenderPool(private val threads: Int, private val keepAliveMs: Long, private val threadName: String = "AstryxPdfRender") {
  private var executor: ThreadPoolExecutor? = null
  private val named = AtomicInteger()

  private fun executor(): ThreadPoolExecutor =
      synchronized(this) {
        executor
            ?: ThreadPoolExecutor(threads, threads, keepAliveMs, TimeUnit.MILLISECONDS, LinkedBlockingQueue<Runnable>()) { runnable ->
                  Thread(runnable, "$threadName-${named.incrementAndGet()}").apply { isDaemon = true }
                }
                .apply { allowCoreThreadTimeOut(true) }
                .also { executor = it }
      }

  /** Live pool threads now: 0 before the first task, and again once every thread has idled past `keepAliveMs`. */
  fun threadCount(): Int = synchronized(this) { executor?.poolSize ?: 0 }

  /** The most threads the pool ever ran at once (never more than `threads`). */
  fun largestThreadCount(): Int = synchronized(this) { executor?.largestPoolSize ?: 0 }

  /** A new serial lane over the pool, for one view. */
  fun lane(): Lane = Lane()

  /** A queued runnable; `kept` ones (a drain's `then`) survive a later drain. */
  private class Task(val runnable: Runnable, val kept: Boolean)

  /** One view's serial queue: its tasks run one at a time, in order, on the pool's threads. */
  inner class Lane : Executor {
    private val queue = ArrayDeque<Task>()
    private var running = false

    override fun execute(command: Runnable) {
      synchronized(this) {
        queue.addLast(Task(command, kept = false))
        if (running) return
        running = true
      }
      executor().execute(worker)
    }

    /**
     * Discards every queued task a `drain` did not queue; the task in flight (if any) finishes. `then` runs on the lane
     * after it, behind any earlier drain's `then`: the view's renderer close, which must follow the render using it,
     * and which a later drain (a reload right after a detach) must not discard.
     */
    fun drain(then: Runnable? = null) {
      synchronized(this) {
        queue.removeIf { !it.kept }
        if (then == null) return
        queue.addLast(Task(then, kept = true))
        if (running) return
        running = true
      }
      executor().execute(worker)
    }

    /** Tasks queued and not yet started (the one in flight is not counted). */
    fun pendingCount(): Int = synchronized(this) { queue.size }

    /** Whether a task is in flight or queued. */
    fun isBusy(): Boolean = synchronized(this) { running }

    // Typed explicitly: the body re-submits `worker` itself after a task.
    private val worker: Runnable =
        Runnable {
          val task = synchronized(this) { queue.pollFirst().also { if (it == null) running = false } } ?: return@Runnable
          try {
            task.runnable.run()
          } catch (error: Throwable) {
            // A view's task never takes the shared thread down; the view reports its own errors on the main thread.
          }
          val more = synchronized(this) { queue.isNotEmpty().also { if (!it) running = false } }
          if (more) executor().execute(worker)
        }
  }
}

/** The process's one render pool (two threads: a visible page renders while the next decodes; a third adds contention on the heap, not speed). */
internal object AstryxPdfRenderPool {
  val shared: PdfRenderPool = PdfRenderPool(threads = 2, keepAliveMs = 30_000L)
}
