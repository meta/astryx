// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The open players of every runtime's AstryxAudioModule, by id and by the module
// (runtime) that owns each: the Android twin of AstryxAudioRegistry's player index. One
// module exists per runtime (the app's, and one per project an embedder runs) but the table AstryxVideoView reads is
// one per process, so it is keyed by owner as well as id: an id another live runtime holds is refused, never shadowed
// (the first registration stays), and a runtime's close or teardown removes only its own entries — a namespaced runtime
// that reuses or forges the app's id can neither re-point the app's video view to its player nor blank it. A view
// resolves a player through its own runtime ([playerFor] with the owner test): a project's video view naming the app's
// player id gets nothing, never the app's picture. Pure logic, main thread only; JVM-tested (src/media/test).
package org.astryx.platform.media

internal class PlayerTable<P : Any, O : Any> {
  private class Entry<P, O>(val player: P, val owner: O)

  private val entries = LinkedHashMap<String, Entry<P, O>>()

  /**
   * The open player named `id`, whichever runtime opened it, or null. For the process-wide questions only (the
   * picture-in-picture window's player, the foreground service); a view asks with its own runtime's owner test.
   */
  fun playerFor(id: String): P? = entries[id]?.player

  /**
   * The open player named `id` when `ownedBy` accepts the runtime that opened it, else null: the one lookup a view uses,
   * so another runtime's player under that id (the app's, from a namespaced runtime) is never attached.
   */
  fun playerFor(id: String, ownedBy: (O) -> Boolean): P? = entries[id]?.takeIf { ownedBy(it.owner) }?.player

  /** The runtime whose player is under `id`, or null. */
  fun ownerOf(id: String): O? = entries[id]?.owner

  /** Whether a runtime other than `owner` holds `id` (then `owner`'s open of that id is refused `busy`). */
  fun isHeldByAnother(id: String, owner: O): Boolean = entries[id]?.let { it.owner !== owner } ?: false

  /**
   * Registers `owner`'s `player` under `id`; its own earlier player under that id is replaced. False, and nothing
   * changes, when another live owner holds the id.
   */
  fun add(id: String, player: P, owner: O): Boolean {
    if (isHeldByAnother(id, owner)) return false
    entries[id] = Entry(player, owner)
    return true
  }

  /** Forgets `owner`'s player under `id`; another owner's player under that id is left alone. True when one was removed. */
  fun remove(id: String, owner: O): Boolean {
    val entry = entries[id] ?: return false
    if (entry.owner !== owner) return false
    entries.remove(id)
    return true
  }

  /** Forgets every player of `owner` (its runtime is invalidated); the ids removed, in registration order. */
  fun removeAll(owner: O): List<String> {
    val ids = entries.filterValues { it.owner === owner }.keys.toList()
    ids.forEach { entries.remove(it) }
    return ids
  }

  /** Open players across every runtime. */
  val size: Int
    get() = entries.size
}
