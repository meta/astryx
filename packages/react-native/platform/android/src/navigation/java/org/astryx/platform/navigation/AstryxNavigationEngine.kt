// Copyright (c) Meta Platforms, Inc. and affiliates.

// What the Android navigation hosts (the stack host and the tabs host) ask of the engine that creates them, beyond the
// seam's props and events (platform/seam). The hosts are public views made from any Context (AstryxStackHostView,
// AstryxTabsHostView; their screens, header slots and accessory take only a Context), and each implements its seam
// interface itself; an engine hands the hosts this object, so nothing in them names React Native's context or UI
// manager. React Native's is ReactNavigationEngine (internal: made by the view managers from the view's
// ThemedReactContext).
package org.astryx.platform.navigation

import android.app.Activity

public interface AstryxNavigationEngine {
  /** The activity the engine's views are shown in now (null: none yet, or it is gone). */
  public val currentActivity: Activity?

  /** The runtime the host belongs to (one object per engine runtime): the back order compares it (AstryxBackOrder). */
  public val runtime: Any?

  /** The storage namespace of that runtime (StorageNamespace): a namespaced runtime's own fragment host is found by it. */
  public fun storageNamespace(): String

  /**
   * Calls [onBatchEnd] after each batch of the engine's view-tree changes (React Native: each Fabric mount batch), until
   * the returned handle is closed. Null when the engine cannot report batches yet: the host then reconciles on its next
   * main-thread turn.
   */
  public fun observeViewBatches(onBatchEnd: () -> Unit): AutoCloseable?
}
