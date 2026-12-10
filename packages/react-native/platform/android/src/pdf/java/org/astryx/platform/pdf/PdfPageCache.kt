// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. The PDF views' rendered pages, in one cache per process instead of one per view. Each view used
// to hold an LruCache sized to an eighth of the heap, so two attached PDF screens could hold a quarter of it; now the
// eighth is the ceiling for every PDF view together. Entries are keyed by (document, page, width): a document is one
// load of one view (`AstryxPdfPageCache.newDocument`), the width is the bitmap's, so a page re-rendered at a new zoom
// replaces its old bitmap (`put` drops the other widths of that page) and a view asks `latest` for whatever it has for
// a page to draw scaled while the new render runs. A view drops its document's entries when it detaches, reloads or
// is dropped, so nothing of a gone view stays cached. Least recently used first, bounded by `maxSize` in the caller's
// units (kilobytes here): a page is never refused, the cache evicts to make room. Plain Kotlin over LinkedHashMap
// rather than android.util.LruCache so the JVM tests run it (the Android stubs answer defaults).
package org.astryx.platform.pdf

import android.graphics.Bitmap
import java.util.concurrent.atomic.AtomicLong

internal data class PdfPageKey(val document: Long, val page: Int, val width: Int)

internal class PdfPageCache<V : Any>(private val maxSize: Int, private val sizeOf: (V) -> Int) {
  private val entries = LinkedHashMap<PdfPageKey, V>(16, 0.75f, true)
  private val byDocument = HashMap<Long, HashMap<Int, PdfPageKey>>()
  private var size = 0

  /** The entry for exactly this key, most recently used from now on. */
  fun get(key: PdfPageKey): V? = synchronized(this) { entries[key] }

  /** The bitmap a document has for a page at any width (at most one), or null. */
  fun latest(document: Long, page: Int): Pair<PdfPageKey, V>? =
      synchronized(this) {
        val key = byDocument[document]?.get(page) ?: return null
        val value = entries[key] ?: return null
        key to value
      }

  /** Stores `value` under `key`, replacing that page's bitmap at any other width, then evicts the least recently used until within `maxSize`. */
  fun put(key: PdfPageKey, value: V) {
    synchronized(this) {
      byDocument[key.document]?.get(key.page)?.let { previous -> removeKey(previous) }
      entries[key] = value
      byDocument.getOrPut(key.document) { HashMap() }[key.page] = key
      size += sizeOf(value)
      trim()
    }
  }

  /** Forgets every page of `document` (the view detached, reloaded or was dropped). */
  fun dropDocument(document: Long) {
    synchronized(this) {
      val pages = byDocument.remove(document) ?: return
      for (key in pages.values) {
        entries.remove(key)?.let { size -= sizeOf(it) }
      }
    }
  }

  fun evictAll() {
    synchronized(this) {
      entries.clear()
      byDocument.clear()
      size = 0
    }
  }

  /** The sum of `sizeOf` over the entries. */
  fun size(): Int = synchronized(this) { size }

  fun count(): Int = synchronized(this) { entries.size }

  private fun removeKey(key: PdfPageKey) {
    entries.remove(key)?.let { size -= sizeOf(it) }
    byDocument[key.document]?.let { pages ->
      pages.remove(key.page)
      if (pages.isEmpty()) byDocument.remove(key.document)
    }
  }

  private fun trim() {
    while (size > maxSize && entries.size > 1) {
      val eldest = entries.keys.iterator().next()
      removeKey(eldest)
    }
  }
}

/** The process's one page cache, an eighth of the heap in kilobytes, and the document ids the views draw from. */
internal object AstryxPdfPageCache {
  val shared: PdfPageCache<Bitmap> = PdfPageCache((Runtime.getRuntime().maxMemory() / 8 / 1024).toInt()) { bitmap -> bitmap.byteCount / 1024 }
  private val documents = AtomicLong()

  /** A fresh document id for one load of one view. */
  fun newDocument(): Long = documents.incrementAndGet()
}
