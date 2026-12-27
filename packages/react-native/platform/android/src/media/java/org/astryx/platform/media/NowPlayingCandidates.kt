// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The players handed to AstryxAudioService's media session, in the order they last
// started: the last is the session's. When it is detached (its player closes or its runtime — the app's or a namespaced
// runtime's — is invalidated) the session is re-pointed to the one that started last among those left, and stops only
// with none left, so one runtime's teardown never takes another runtime's media controls away (the iOS
// twin is AstryxAudioRegistry's Now Playing claims). Pure logic, main thread only; JVM-tested (src/test).
package org.astryx.platform.media

internal class NowPlayingCandidates<T : Any> {
  private val order = mutableListOf<T>()

  /** The candidate the session shows, or null. */
  val current: T?
    get() = order.lastOrNull()

  val isEmpty: Boolean
    get() = order.isEmpty()

  /** Whether any candidate (not only the current one) satisfies `test` — e.g. still plays. */
  fun any(test: (T) -> Boolean): Boolean = order.any(test)

  /** `item` starts (or starts again): it becomes current, once. */
  fun start(item: T) {
    order.removeAll { it === item }
    order.add(item)
  }

  /** Forgets `item`; true when it was current, so the caller re-points the session to `current` (or stops with null). */
  fun remove(item: T): Boolean {
    val wasCurrent = order.lastOrNull() === item
    order.removeAll { it === item }
    return wasCurrent
  }
}
