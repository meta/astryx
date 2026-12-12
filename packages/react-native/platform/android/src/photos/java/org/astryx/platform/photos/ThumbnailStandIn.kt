// Copyright (c) Meta Platforms, Inc. and affiliates.

// The thumbnail view's stand-in rules (AstryxPhotoThumbnailView.kt; JVM tests: ThumbnailStandInTest): what a cell draws
// while its picture at a new size decodes, the memory cache of each asset's latest picture, and how much of the caches a
// memory trim releases. Pure Kotlin over the picture type, so the JVM tests need no Android bitmaps.
package org.astryx.platform.photos

internal object ThumbnailStandIn {
  /**
   * Whether a cell keeps the picture it shows (`shownAssetId`, null: none, decoded for `shownFill`) while the picture of
   * `assetId` at its new size decodes: only a picture of the same asset and fit. Any other picture goes at once (a cell
   * never shows another asset's photo); the cell then draws the asset's latest picture if one is held, else nothing.
   */
  fun keepsShown(shownAssetId: String?, shownFill: Boolean, assetId: String, fill: Boolean): Boolean =
      shownAssetId != null && shownAssetId == assetId && shownFill == fill

  /** What a memory trim releases. */
  enum class Trim {
    NONE,
    /** The stand-ins only (the size-keyed cache still answers a grid scrolled back). */
    STAND_INS,
    /** Every decoded thumbnail. */
    ALL,
  }

  // ComponentCallbacks2's levels, by value (several of the names are deprecated from API 34; the values still arrive).
  private const val RUNNING_LOW = 10
  private const val RUNNING_CRITICAL = 15
  private const val UI_HIDDEN = 20
  private const val BACKGROUND = 40

  /** The release for an `onTrimMemory` level: the stand-ins when memory runs low or the UI hides, everything when critical or in the background. */
  fun trimFor(level: Int): Trim =
      when {
        level >= BACKGROUND -> Trim.ALL
        level >= UI_HIDDEN -> Trim.STAND_INS
        level >= RUNNING_CRITICAL -> Trim.ALL
        level >= RUNNING_LOW -> Trim.STAND_INS
        else -> Trim.NONE
      }
}

/**
 * Each asset's latest decoded picture at any size, per fit: least recently used first out once the pictures' total cost
 * passes `maxCost` (decoded bytes). Thread-safe (decodes put from the pool, views read on the main thread).
 */
internal class LatestPictures<T : Any>(private val maxCost: Long, private val costOf: (T) -> Long) {
  private val pictures = LinkedHashMap<String, T>(16, 0.75f, true)
  private var total = 0L

  private fun key(assetId: String, fill: Boolean): String = "$assetId|${if (fill) 1 else 0}"

  @Synchronized
  fun put(assetId: String, fill: Boolean, picture: T) {
    val cost = costOf(picture)
    // A picture past the whole budget is not kept (nor is the older one of its key); it evicts nothing.
    if (cost > maxCost) {
      pictures.remove(key(assetId, fill))?.let { total -= costOf(it) }
      return
    }
    pictures.put(key(assetId, fill), picture)?.let { total -= costOf(it) }
    total += cost
    val oldest = pictures.entries.iterator()
    while (total > maxCost && oldest.hasNext()) {
      total -= costOf(oldest.next().value)
      oldest.remove()
    }
  }

  @Synchronized fun get(assetId: String, fill: Boolean): T? = pictures[key(assetId, fill)]

  @Synchronized
  fun clear() {
    pictures.clear()
    total = 0
  }

  @Synchronized fun cost(): Long = total

  @Synchronized fun count(): Int = pictures.size
}

/**
 * Each asset's latest picture that is still alive anywhere (a view shows it, a cache holds it), by asset and fit, with
 * weak references: it keeps nothing alive itself. Pictures views let go of during the current frame are held until it
 * ends (`endTurn`), so a cell given an asset another cell dropped in the same mount (a column change moves photos
 * between cells) still draws it, whatever the bounded caches let go. Thread-safe.
 */
internal class LivePictures<T : Any> {
  private val live = HashMap<String, java.lang.ref.WeakReference<T>>()
  private val dropped = ArrayList<T>()

  private fun key(assetId: String, fill: Boolean): String = "$assetId|${if (fill) 1 else 0}"

  @Synchronized
  fun remember(assetId: String, fill: Boolean, picture: T) {
    live[key(assetId, fill)] = java.lang.ref.WeakReference(picture)
  }

  /** Holds a dropped picture until `endTurn`; answers true for the first drop of a turn (the caller schedules it). */
  @Synchronized
  fun drop(assetId: String, fill: Boolean, picture: T): Boolean {
    remember(assetId, fill, picture)
    dropped.add(picture)
    return dropped.size == 1
  }

  @Synchronized fun get(assetId: String, fill: Boolean): T? = live[key(assetId, fill)]?.get()

  @Synchronized
  fun endTurn() {
    dropped.clear()
    live.values.removeAll { it.get() == null }
  }

  @Synchronized
  fun clear() {
    live.clear()
    dropped.clear()
  }

  @Synchronized fun heldCount(): Int = dropped.size
}
