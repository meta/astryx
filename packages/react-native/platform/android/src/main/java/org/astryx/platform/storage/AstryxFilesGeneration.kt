// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A namespace's AstryxFiles cache clear generation, for native writers outside the files
// module (a picture an object renders into the cache: AstryxPageSnapshots, AstryxPdf's page images; the iOS twin is
// ios/files/AstryxFilesCache.h). Every path that empties the namespace's cache folder, or part of it, bumps the counter
// BEFORE it removes anything: AstryxFilesWork.clearCache (with or without a prefix) and AstryxProjectData.clear. A
// writer reads the generation when its job starts, writes to a hidden temporary file in the folder (`temporaryFile`:
// listCache skips hidden names, and the folder's clear removes it with the rest), and commits it under its name only if
// the generation is unchanged (`commitIf`): a clear (a sign-out) that ran while it worked drops the result instead of the
// file appearing after the clear. The check and the rename hold the lock the bump takes, so a commit either lands before
// the bump (and the clear that follows removes it) or is refused. Any thread.
package org.astryx.platform.storage

import java.io.File
import java.util.UUID

internal object AstryxFilesGeneration {
  private val lock = Any()

  // Each namespace's count of cache clears this process has seen (rule H1: per-namespace; it carries no data of the namespace's).
  private val generations = HashMap<String, Long>()

  /** How many clears of the namespace's cache folder this process has seen (0 before the first). */
  fun current(namespace: String): Long = synchronized(lock) { generations[namespace] ?: 0L }

  /** Records a clear of the namespace's cache folder: call before removing any of its files. */
  fun bump(namespace: String): Unit = synchronized(lock) { generations[namespace] = (generations[namespace] ?: 0L) + 1L }

  /** A new hidden temporary file in `directory` (the namespace's cache folder, created here) for the eventual name `name`. */
  fun temporaryFile(directory: File, name: String): File {
    directory.mkdirs()
    return File(directory, ".$name.tmp-${UUID.randomUUID()}")
  }

  /**
   * Moves `temporary` to `destination` (replacing a file of that name: rename(2)) only if the namespace's generation is
   * still `generation`; otherwise, or when the move fails, deletes `temporary`. True when committed.
   */
  fun commitIf(namespace: String, generation: Long, temporary: File, destination: File): Boolean {
    val moved = synchronized(lock) { (generations[namespace] ?: 0L) == generation && temporary.renameTo(destination) }
    if (!moved) temporary.delete()
    return moved
  }
}
