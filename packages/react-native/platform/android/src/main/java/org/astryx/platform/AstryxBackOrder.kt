// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The order of the activity's back callbacks across React runtimes.
//
// The OnBackPressedDispatcher asks its newest enabled callback first. Callbacks owned by a lifecycle move to the end on
// every ON_START, and the stack host re-adds its own as the newest whenever its back gate turns on (a nested stack must be
// asked before the stack around it). A running hosted project's host registers its callback as an INNER owner: it must
// be asked before every callback of the app's runtime (the doc site's stack, with the host app's project route on top, would
// otherwise pop the host app's project route instead of letting the project's BackHandler and navigation take back), and after the
// project's own stacks (which pop their own pages natively, with the predictive gesture). So:
// - when an OUTER owner (a stack host) re-adds its callback, each inner owner of another runtime re-adds itself after it,
//   then that inner's own runtime's stacks after it (`outerReinstalled`);
// - when an inner owner re-adds itself on its own (the project host after a resume), the outer owners of ITS runtime (the
//   project's stacks) re-add theirs after it, in the order they registered — outer stacks before the stacks nested in
//   them (`innerReasserted`).
// A pass never re-enters: a re-add it causes that reports back is ignored (two project hosts would otherwise ping-pong).
//
// Owners are held weakly and their callbacks receive the owner (they capture nothing): a host torn down on a path that
// never unregisters it (an error, a recreated activity) is neither kept alive nor re-added. Main thread only.
//
// Process-wide state: `inner`, `outer`, the registered owners (each project host while a project runs, each attached
// stack host) — platform/scripts/host-state.json.
package org.astryx.platform

import java.lang.ref.WeakReference

internal object AstryxBackOrder {
  /** A registered owner: weakly held; its runtime (a React context; null until it exists) and how it re-adds its callback. */
  private class Owner(owner: Any, val runtime: (Any) -> Any?, val readd: (Any) -> Unit) {
    val ref = WeakReference(owner)
  }

  private val inner = ArrayList<Owner>()
  private val outer = ArrayList<Owner>()

  /**
   * True while a pass runs: a re-add it causes that reports back (two project hosts of different runtimes would answer
   * each other's re-adds without end) is ignored; the outermost pass's order is final.
   */
  private var dispatching = false

  private inline fun pass(block: () -> Unit) {
    if (dispatching) return
    dispatching = true
    try {
      block()
    } finally {
      dispatching = false
    }
  }

  private fun register(list: ArrayList<Owner>, owner: Any, runtime: (Any) -> Any?, readd: (Any) -> Unit) {
    list.removeAll { it.ref.get().let { held -> held == null || held === owner } }
    list.add(Owner(owner, runtime, readd))
  }

  private fun unregister(list: ArrayList<Owner>, owner: Any) {
    list.removeAll { it.ref.get().let { held -> held == null || held === owner } }
  }

  /** The live owners of [list] (collected ones dropped), with their owner objects. */
  private fun live(list: ArrayList<Owner>): List<Pair<Owner, Any>> {
    list.removeAll { it.ref.get() == null }
    return list.mapNotNull { entry -> entry.ref.get()?.let { entry to it } }
  }

  /** Registers (or replaces) an inner owner (a running hosted project's host). */
  fun registerInner(owner: Any, runtime: (Any) -> Any?, reassert: (Any) -> Unit) = register(inner, owner, runtime, reassert)

  fun unregisterInner(owner: Any) = unregister(inner, owner)

  /** Registers (or replaces) an outer owner (a stack host), after those already registered. */
  fun registerOuter(owner: Any, runtime: (Any) -> Any?, reinstall: (Any) -> Unit) = register(outer, owner, runtime, reinstall)

  fun unregisterOuter(owner: Any) = unregister(outer, owner)

  /**
   * A back callback of [runtime] was just re-added as the dispatcher's newest: every inner owner of another runtime
   * re-adds itself after it (an inner owner's own runtime — a project's stack — stays in front of it).
   */
  fun outerReinstalled(runtime: Any?) = pass {
    for ((entry, owner) in live(inner)) {
      val own = entry.runtime(owner)
      if (own != null && own === runtime) continue
      entry.readd(owner)
      // Then that inner's own runtime's stacks after it, in the same pass: the order always ends app stacks < the project
      // host < the project's stacks (their re-adds report back into this pass and are ignored).
      readdOuter(own)
    }
  }

  private fun readdOuter(runtime: Any?) {
    if (runtime != null) for ((entry, owner) in live(outer)) if (entry.runtime(owner) === runtime) entry.readd(owner)
  }

  /**
   * An inner owner of [runtime] re-added itself on its own: the outer owners of that runtime re-add theirs after it, in
   * registration order, so the project's stacks stay in front of its host's callback. (Their re-adds report
   * `outerReinstalled` with that same runtime, which no inner owner of it answers: no loop.)
   */
  fun innerReasserted(runtime: Any?) = pass { readdOuter(runtime) }

  /** When one of our back callbacks (a stack host's, a project host's) last took a press: uptime ms (AstryxDialogBack). */
  private var lastHandled: Long? = null

  /** The uptime clock (a seam: JVM tests have no SystemClock). */
  internal var clock: () -> Long = { android.os.SystemClock.uptimeMillis() }

  /** One of our callbacks took a back press now (so a React Native Modal's key listener does not take it again). */
  fun markHandled() {
    lastHandled = clock()
  }

  fun handledAt(): Long? = lastHandled

  /** Test seam (JVM tests only). */
  internal fun clearForTesting() {
    inner.clear()
    outer.clear()
    dispatching = false
    lastHandled = null
  }
}
