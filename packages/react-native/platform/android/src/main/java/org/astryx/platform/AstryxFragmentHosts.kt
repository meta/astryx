// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Where a runtime's root stack hosts keep their fragments.
//
// A stack host (navigation/stack/AstryxStackHostView.kt) adds its headless host fragment to the nearest FragmentManager
// above it: an enclosing stack screen's child manager, else — for a root stack — the activity's. A runtime that owns a
// fragment host of its own registers it here by namespace (StorageNamespace): a Preview project (its host view adds one
// headless fragment to the activity's manager while the project runs, preview/AstryxPreviewHostView.kt), so the
// project's stacks sit under the Preview's fragment — removed with it when the project stops, never in the app's own
// back stack, and never restored after a process death (that fragment removes itself on restore).
//
// Main thread only. Process-wide state: `hosts`, one provider per registered namespace (each project host while its project
// runs) — platform/scripts/host-state.json.
package org.astryx.platform

import androidx.fragment.app.FragmentManager
import java.lang.ref.WeakReference

internal object AstryxFragmentHosts {
  /** A registration: its owner (weakly; only that owner's unregister removes it) and the manager's provider. */
  private class Entry(owner: Any, val manager: () -> FragmentManager?) {
    val owner = WeakReference(owner)
  }

  private val hosts = HashMap<String, Entry>()

  /**
   * [namespace]'s runtime keeps its root stacks under [manager]'s answer (null while that host is not added yet),
   * registered by [owner]: a later registration of the same namespace (a second project host for the same project, or a new
   * host starting while an old one stops) replaces it, and only the current owner's unregister removes it. Known limit:
   * with two live hosts on one namespace, the later one answers for both, so a root stack the earlier host mounts after
   * that attaches under the later host's fragment host (stacks already mounted keep theirs).
   */
  fun register(namespace: String, owner: Any, manager: () -> FragmentManager?) {
    hosts[namespace] = Entry(owner, manager)
  }

  /** Removes [namespace]'s registration if [owner] made it (an older owner's teardown leaves a newer one's in place). */
  fun unregister(namespace: String, owner: Any) {
    val entry = hosts[namespace] ?: return
    val held = entry.owner.get()
    if (held == null || held === owner) hosts.remove(namespace)
  }

  /** Whether [namespace] owns a fragment host (its root stacks never fall back to the activity's manager). */
  fun hosts(namespace: String): Boolean = hosts[namespace]?.owner?.get() != null

  /** The manager [namespace]'s root stacks attach under, or null (not registered, or its host not added yet). */
  fun managerFor(namespace: String): FragmentManager? = hosts[namespace]?.takeIf { it.owner.get() != null }?.manager?.invoke()

  /** Test seam (JVM tests only). */
  internal fun clearForTesting() {
    hosts.clear()
  }
}
