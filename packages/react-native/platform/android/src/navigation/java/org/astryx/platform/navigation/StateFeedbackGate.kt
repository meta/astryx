// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation

/**
 * Decides when a view sends a measured value to its shadow node's state (`StateWrapper.updateState`).
 *
 * Fabric hands the view a new StateWrapper on every UPDATE_STATE mount, including the one that echoes the view's own
 * update. Sending again on each new wrapper closes a loop (update → commit → UPDATE_STATE mount → new wrapper → update)
 * that keeps an idle screen committing about a thousand times a second. So a value is sent only on the first wrapper
 * since the view had none (a fresh shadow node), or when the measured value really changed (rotation, insets,
 * keyboard). Later wrappers keep what was last sent.
 */
internal class StateFeedbackGate<T : Any>(private val changed: (sent: T, next: T) -> Boolean) {
  private var attached = false
  private var sent: T? = null

  /**
   * A mount delivered the view's wrapper ([present] false: it was dropped). Returns true when the caller should send
   * its latest value now: only on the first wrapper since the view had none.
   */
  fun wrapperArrived(present: Boolean): Boolean {
    val first = present && !attached
    attached = present
    if (!present || first) sent = null
    return first
  }

  /** Returns true when [value] is to be sent now (a wrapper is attached and it differs from what was last sent); it is then recorded as sent. */
  fun offer(value: T): Boolean {
    if (!attached) return false
    val last = sent
    if (last != null && !changed(last, value)) return false
    sent = value
    return true
  }

  /**
   * The wrapper's state data shows [value]: record it as sent without sending, and return true — only while nothing was
   * sent since this shadow node's first wrapper. After a send, a wrapper's data may be older than an update still in
   * flight (each UPDATE_STATE mount hands a wrapper with ITS update's data, and later updates commit after it), so it
   * proves nothing: returns false and the caller goes through [offer], which compares with what was last sent.
   */
  fun alreadyHolds(value: T): Boolean {
    if (!attached || sent != null) return false
    sent = value
    return true
  }
}
