// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * AstryxBackOrder: a running Preview project's host (an inner owner) re-adds its back callback after any callback of
 * another runtime re-adds itself (the app's stack host, its Preview route on top, took back before the project's
 * BackHandler — a33c9790's report), and not after one of its own runtime (a project's stack stays in front of it); when
 * the host re-adds itself on its own (a resume), the project's stacks re-add after it, in registration order.
 */
class AstryxBackOrderTest {
  @After fun clear() = AstryxBackOrder.clearForTesting()

  private class Host(val runtime: Any?) {
    var reasserted = 0
  }

  private class Stack(val runtime: Any?, val log: MutableList<String>, val name: String)

  @Test
  fun anInnerOwnerReassertsAfterAnotherRuntimesCallbackButNotItsOwn() {
    val app = Any()
    val project = Any()
    val host = Host(project)
    AstryxBackOrder.registerInner(host, { (it as Host).runtime }) { (it as Host).reasserted++ }
    AstryxBackOrder.outerReinstalled(app)
    assertEquals(1, host.reasserted)
    // The project's own stack re-adding itself: the project host stays behind it.
    AstryxBackOrder.outerReinstalled(project)
    assertEquals(1, host.reasserted)
    // Before the project's runtime exists every re-add counts as outer.
    val starting = Host(null)
    AstryxBackOrder.registerInner(starting, { (it as Host).runtime }) { (it as Host).reasserted++ }
    AstryxBackOrder.outerReinstalled(project)
    assertEquals(1, starting.reasserted)
  }

  @Test
  fun aSelfReassertHasTheProjectsStacksReaddAfterItInRegistrationOrder() {
    val app = Any()
    val project = Any()
    val log = mutableListOf<String>()
    for (stack in listOf(Stack(app, log, "app"), Stack(project, log, "project-outer"), Stack(project, log, "project-nested"))) {
      AstryxBackOrder.registerOuter(stack, { (it as Stack).runtime }) { log += (it as Stack).name }
    }
    AstryxBackOrder.innerReasserted(project)
    assertEquals(listOf("project-outer", "project-nested"), log)
    log.clear()
    AstryxBackOrder.innerReasserted(null)
    assertEquals(emptyList<String>(), log)
  }

  // dc2682a0: an app stack re-adding itself while a project runs (its gate flipped by a sheet over the doc stack) must end
  // with the dispatcher order app stack < project host < the project's stacks, or back on a project page reaches the
  // Project host instead of the project's native stack.
  @Test
  fun anAppStackReaddEndsAppThenPreviewThenTheProjectsStacks() {
    val app = Any()
    val project = Any()
    val dispatcher = mutableListOf<String>() // newest last, as the dispatcher asks it first
    fun readd(name: String) {
      dispatcher.remove(name)
      dispatcher += name
    }
    val appStack = Stack(app, dispatcher, "app-stack")
    val projectStack = Stack(project, dispatcher, "project-stack")
    val host = Host(project)
    for (stack in listOf(appStack, projectStack)) {
      AstryxBackOrder.registerOuter(stack, { (it as Stack).runtime }) {
        readd((it as Stack).name)
        AstryxBackOrder.outerReinstalled(it.runtime)
      }
    }
    AstryxBackOrder.registerInner(host, { (it as Host).runtime }) { readd("preview") }
    dispatcher += listOf("preview", "project-stack")
    // The app stack's gate turns on again: it re-adds itself, then reports.
    readd("app-stack")
    AstryxBackOrder.outerReinstalled(app)
    assertEquals(listOf("app-stack", "preview", "project-stack"), dispatcher)
  }

  // dc2682a0: two project hosts of different runtimes, each re-asserting with its stacks re-adding after it (as a resume
  // does), would answer each other without end; a pass never re-enters, so each re-adds once.
  @Test
  fun twoInnerOwnersOfDifferentRuntimesNeverPingPong() {
    val app = Any()
    val projectA = Any()
    val projectB = Any()
    val counts = IntArray(2)
    val hostA = Host(projectA)
    val hostB = Host(projectB)
    // Each host's re-assert behaves as the worst case: it reports innerReasserted, and its stacks report outerReinstalled.
    AstryxBackOrder.registerInner(hostA, { (it as Host).runtime }) {
      counts[0]++
      AstryxBackOrder.innerReasserted(projectA)
    }
    AstryxBackOrder.registerInner(hostB, { (it as Host).runtime }) {
      counts[1]++
      AstryxBackOrder.innerReasserted(projectB)
    }
    for (stack in listOf(Stack(projectA, mutableListOf(), "a"), Stack(projectB, mutableListOf(), "b"))) {
      AstryxBackOrder.registerOuter(stack, { (it as Stack).runtime }) { AstryxBackOrder.outerReinstalled((it as Stack).runtime) }
    }
    AstryxBackOrder.outerReinstalled(app)
    assertEquals(listOf(1, 1), counts.toList())
    // And a later pass runs again (the guard is released).
    AstryxBackOrder.outerReinstalled(app)
    assertEquals(listOf(2, 2), counts.toList())
  }

  @Test
  fun anUnregisteredOrCollectedOwnerIsNeverAskedAgain() {
    val host = Host(Any())
    AstryxBackOrder.registerInner(host, { (it as Host).runtime }) { (it as Host).reasserted++ }
    AstryxBackOrder.unregisterInner(host)
    AstryxBackOrder.outerReinstalled(Any())
    assertEquals(0, host.reasserted)
    // A host torn down without unregistering (held weakly): once collected it is skipped, and nothing keeps it alive.
    var calls = 0
    var transient: Host? = Host(Any())
    AstryxBackOrder.registerInner(transient!!, { (it as Host).runtime }) { calls++ }
    val ref = java.lang.ref.WeakReference(transient)
    transient = null
    repeat(20) {
      if (ref.get() == null) return@repeat
      System.gc()
      Thread.sleep(20)
    }
    assertEquals(null, ref.get())
    AstryxBackOrder.outerReinstalled(Any())
    assertEquals(0, calls)
  }
}
