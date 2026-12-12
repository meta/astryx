// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The PDF view's find state (AstryxPdfView.kt, spec revision 2): the pages of every
// match of the query in reading order (no limit on how many), the current one, where a find starts (the first match on
// or after the page shown, else the first) and the wrapping step. Pure, so the JVM tests run it (PdfFindCursorTest.kt);
// the view keeps each match's bounds beside it.
package org.astryx.platform.pdf

internal class PdfFindCursor(val query: String, private val pages: IntArray, shownPage: Int) {
  /** How many matches. */
  val count: Int
    get() = pages.size

  /** The current match (0-based), -1 when there is none. */
  var index: Int = if (pages.isEmpty()) -1 else pages.indexOfFirst { it >= shownPage }.let { if (it == -1) 0 else it }
    private set

  /** The current match's page, -1 when there is none. */
  val pageIndex: Int
    get() = if (index < 0) -1 else pages[index]

  /** The next (`forward`) or previous match, wrapping; nothing to move with no match. */
  fun step(forward: Boolean) {
    if (pages.isEmpty()) return
    index = ((index + if (forward) 1 else -1) % pages.size + pages.size) % pages.size
  }
}
