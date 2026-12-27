// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A PDF view's open document (its PdfRenderer and file descriptor) as it passes between
// the main thread and the view's render lane. The main thread takes it away on a reload or release (`take`, which also
// starts a new generation) and the lane hands a newly opened one over (`handOver`), both under one lock with a
// generation check, so a release that lands while the lane is opening leaves the view empty and the lane closes what it
// opened. A render asks `current(token)` and gets the document only while its generation is the live one. `release` is
// a take that also marks the view as needing a reload on its next attach (`needsReload`); a load clears the mark — a
// re-attach reloads only after a release, because Fabric applies the first props (the first load) before it attaches
// the view, and "no document yet" alone would open every document twice per mount. Generic so the JVM tests run it
// without android.graphics.pdf (PdfRenderer and ParcelFileDescriptor are stubs there).
package org.astryx.platform.pdf

internal class PdfDocumentSlot<D : Any, F : Any> {
  /** What `take` removed: the new generation's token, and the previous document and descriptor to close (if any). */
  class Taken<D : Any, F : Any>(val token: Int, val document: D?, val descriptor: F?)

  private var generation = 0
  private var document: D? = null
  private var descriptor: F? = null
  private var released = false

  /** The live generation's token: a result posted with an older one is stale. */
  val token: Int
    get() = synchronized(this) { generation }

  /** A load: starts a new generation and takes the current document away, for the caller to close on the lane. */
  fun take(): Taken<D, F> =
      synchronized(this) {
        released = false
        taken()
      }

  /** A release (detach or drop): takes the document away like `take`, and marks the view for a reload on its next attach. */
  fun release(): Taken<D, F> =
      synchronized(this) {
        released = true
        taken()
      }

  /** Whether the view was released since its last load: attach reloads then, and only then. */
  val needsReload: Boolean
    get() = synchronized(this) { released }

  private fun taken(): Taken<D, F> {
    val taken = Taken(++generation, document, descriptor)
    document = null
    descriptor = null
    return taken
  }

  /** Hands an opened document over, unless the generation moved since `token`: then nothing changes and the caller closes it. */
  fun handOver(token: Int, document: D, descriptor: F?): Boolean =
      synchronized(this) {
        if (token != generation) return false
        this.document = document
        this.descriptor = descriptor
        true
      }

  /** The document, while `token` is the live generation; null once taken or superseded. */
  fun current(token: Int): D? = synchronized(this) { if (token == generation) document else null }

  /** Whether the view holds no document right now (taken, or still opening). */
  fun isEmpty(): Boolean = synchronized(this) { document == null }
}
