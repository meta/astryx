// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of PdfRenderPool: the render threads every PDF view shares (Android health audit: a view used to own
// a single-thread executor nothing shut down, one idle thread per view ever mounted). Threads stay bounded under many
// views, a lane runs its tasks one at a time in order, a drop drains the lane and still closes after the task in
// flight, and once the views are gone the threads go too. The view itself and PdfRenderer are emulator evidence.
package org.astryx.platform.pdf

import java.util.Collections
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PdfRenderPoolTest {
  private fun liveThreads(prefix: String): Int = Thread.getAllStackTraces().keys.count { it.isAlive && it.name.startsWith("$prefix-") }

  private fun await(latch: CountDownLatch, what: String) = assertTrue("$what did not finish in time", latch.await(10, TimeUnit.SECONDS))

  @Test
  fun manyLanesShareABoundedPoolAndEachLaneRunsOneTaskAtATimeInOrder() {
    val name = "PdfPoolTestBounded"
    val pool = PdfRenderPool(threads = 2, keepAliveMs = 60_000L, threadName = name)
    val lanes = 12
    val perLane = 25
    val done = CountDownLatch(lanes * perLane)
    val overlaps = AtomicInteger()
    val mostThreadsSeen = AtomicInteger()
    val orders = List(lanes) { Collections.synchronizedList(ArrayList<Int>()) }
    for (laneIndex in 0 until lanes) {
      val lane = pool.lane()
      val inFlight = AtomicInteger()
      for (sequence in 0 until perLane) {
        lane.execute {
          if (inFlight.incrementAndGet() > 1) overlaps.incrementAndGet()
          mostThreadsSeen.accumulateAndGet(liveThreads(name)) { a, b -> maxOf(a, b) }
          orders[laneIndex].add(sequence)
          Thread.sleep(1)
          inFlight.decrementAndGet()
          done.countDown()
        }
      }
    }
    await(done, "${lanes * perLane} tasks")
    assertEquals("two tasks of one lane ran at once", 0, overlaps.get())
    for (laneIndex in 0 until lanes) assertEquals("lane $laneIndex ran out of order", (0 until perLane).toList(), orders[laneIndex].toList())
    assertTrue("the pool grew past its bound: ${pool.largestThreadCount()}", pool.largestThreadCount() in 1..2)
    assertTrue("more than two live render threads were seen: ${mostThreadsSeen.get()}", mostThreadsSeen.get() <= 2)
  }

  @Test
  fun drainDiscardsQueuedWorkAndRunsTheCloseAfterTheTaskInFlight() {
    val pool = PdfRenderPool(threads = 2, keepAliveMs = 60_000L, threadName = "PdfPoolTestDrain")
    val lane = pool.lane()
    val started = CountDownLatch(1)
    val release = CountDownLatch(1)
    val closed = CountDownLatch(1)
    val events = Collections.synchronizedList(ArrayList<String>())
    lane.execute {
      started.countDown()
      release.await(10, TimeUnit.SECONDS)
      events.add("render in flight finished")
    }
    await(started, "the first task")
    repeat(5) { index -> lane.execute { events.add("queued render $index") } }
    assertEquals(5, lane.pendingCount())
    lane.drain {
      events.add("close")
      closed.countDown()
    }
    // The queued renders are gone; only the close waits behind the task in flight.
    assertEquals(1, lane.pendingCount())
    release.countDown()
    await(closed, "the close")
    assertEquals(listOf("render in flight finished", "close"), events.toList())
    // The lane marks itself idle right after the close returns.
    val deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5)
    while (lane.isBusy() && System.nanoTime() < deadline) Thread.sleep(5)
    assertFalse(lane.isBusy())
  }

  @Test
  fun aLaterDrainKeepsAnEarlierDrainsCloseAndStillDiscardsRenders() {
    // A detach queues the close of document 1; a reload right after (re-attach) drains again to close nothing and open
    // document 2: the first close must survive, or document 1's renderer and descriptor leak until GC.
    val pool = PdfRenderPool(threads = 2, keepAliveMs = 60_000L, threadName = "PdfPoolTestKeep")
    val lane = pool.lane()
    val started = CountDownLatch(1)
    val release = CountDownLatch(1)
    val done = CountDownLatch(1)
    val events = Collections.synchronizedList(ArrayList<String>())
    lane.execute {
      started.countDown()
      release.await(10, TimeUnit.SECONDS)
      events.add("render 1 in flight")
    }
    await(started, "the first task")
    lane.execute { events.add("queued render 1") }
    lane.drain { events.add("close 1") }
    lane.execute { events.add("queued render 1 after detach") }
    lane.drain {
      events.add("open 2")
      done.countDown()
    }
    assertEquals(2, lane.pendingCount())
    release.countDown()
    await(done, "the open")
    assertEquals(listOf("render 1 in flight", "close 1", "open 2"), events.toList())
  }

  @Test
  fun drainOnAnIdleLaneRunsTheCloseAtOnce() {
    val pool = PdfRenderPool(threads = 2, keepAliveMs = 60_000L, threadName = "PdfPoolTestIdleDrain")
    val lane = pool.lane()
    val closed = CountDownLatch(1)
    lane.drain { closed.countDown() }
    await(closed, "the close")
    assertEquals(0, lane.pendingCount())
  }

  @Test
  fun aFailingTaskDoesNotStopTheLaneOrTheThread() {
    val pool = PdfRenderPool(threads = 1, keepAliveMs = 60_000L, threadName = "PdfPoolTestFailure")
    val lane = pool.lane()
    val after = CountDownLatch(1)
    lane.execute { throw IllegalStateException("a render failed") }
    lane.execute { after.countDown() }
    await(after, "the task after the failure")
    val otherLane = pool.lane()
    val other = CountDownLatch(1)
    otherLane.execute { other.countDown() }
    await(other, "another lane's task")
    assertEquals(1, pool.largestThreadCount())
  }

  @Test
  fun noThreadOutlivesTheViewsAndNothingHoldsADroppedLane() {
    val name = "PdfPoolTestLeak"
    val pool = PdfRenderPool(threads = 2, keepAliveMs = 100L, threadName = name)
    val views = 40
    val done = CountDownLatch(views)
    // Forty views mount, render once and go: no lane is kept anywhere (the pool has no list of lanes), so each lane is
    // garbage once its view is. (A drain right after the execute would discard that render, as it should.)
    val lanes = List(views) { pool.lane().also { lane -> lane.execute { done.countDown() } } }
    await(done, "$views views' renders")
    for (lane in lanes) lane.drain(null)
    assertTrue("more than two threads for $views views: ${pool.largestThreadCount()}", pool.largestThreadCount() <= 2)
    assertTrue(liveThreads(name) <= 2)
    // Idle past the keep-alive, every thread ends: nothing shut the pool down, nothing needed to.
    val deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10)
    while ((pool.threadCount() > 0 || liveThreads(name) > 0) && System.nanoTime() < deadline) Thread.sleep(20)
    assertEquals("pool threads left after the views were gone", 0, pool.threadCount())
    assertEquals("live render threads left after the views were gone", 0, liveThreads(name))
    // The pool is still usable afterwards: a new view's lane creates a thread again.
    val again = CountDownLatch(1)
    pool.lane().execute { again.countDown() }
    await(again, "a later view's render")
  }
}
