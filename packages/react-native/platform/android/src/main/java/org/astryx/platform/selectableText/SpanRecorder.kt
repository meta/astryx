// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The selectable text's styled text, built in one pass (AstryxSelectableText.rebuild).
//
// Why not append to a SpannableStringBuilder run by run: every append moves the text's gap and adjusts every span
// already there, and every setSpan re-sorts and re-indexes the whole span table (restoreInvariants), so a document of n
// spans cost O(n²) on the UI thread (a 20,000-line fence: ~26 s, an ANR on a debug build). Here
// the text and the spans are recorded into plain arrays (O(1) each), then handed over once: SpannableStringBuilder's
// copy constructor reads a Spanned's spans and inserts them all without re-indexing between them (one sort at the end,
// already in order but for each block's few paragraph spans), and the result keeps the builder's interval tree for the
// layout's span queries. The view keeps that builder as its text (AstryxSelectableText's spannable factory) rather than
// letting TextView copy it into a SpannableString, whose copy is quadratic too and whose lookups scan every span.
package org.astryx.platform.selectableText

import android.text.GetChars
import android.text.Spanned
import java.util.IdentityHashMap

/** Text and spans recorded in order; `toSpanned()` hands them over as one read-only Spanned. */
internal class SpanRecorder {
  private val text = StringBuilder()
  private var spans = arrayOfNulls<Any>(16)
  private var starts = IntArray(16)
  private var ends = IntArray(16)
  private var flags = IntArray(16)

  /** How many spans are recorded. */
  var spanCount = 0
    private set

  val length: Int
    get() = text.length

  fun append(value: CharSequence): SpanRecorder {
    text.append(value)
    return this
  }

  /** Records `what` over [start, end) with `flags` (Spanned's flag bits), in the order spans are set. */
  fun setSpan(what: Any, start: Int, end: Int, flags: Int) {
    require(start in 0..end && end <= text.length) { "span [$start, $end) outside the text (length ${text.length})" }
    if (spanCount == spans.size) {
      val size = spanCount * 2
      spans = spans.copyOf(size)
      starts = starts.copyOf(size)
      ends = ends.copyOf(size)
      this.flags = this.flags.copyOf(size)
    }
    spans[spanCount] = what
    starts[spanCount] = start
    ends[spanCount] = end
    this.flags[spanCount] = flags
    spanCount += 1
  }

  /** The recorded text and spans (the recorder may go on recording; the result does not change). */
  fun toSpanned(): Spanned =
      RecordedSpanned(text.toString(), spans.copyOf(spanCount).requireNoNulls(), starts.copyOf(spanCount), ends.copyOf(spanCount), flags.copyOf(spanCount))
}

/**
 * A read-only Spanned over recorded arrays: what SpannableStringBuilder's copy constructor reads (the characters, then
 * getSpans over the whole text and each span's start, end and flags, span after span in that order: answered from a
 * cursor that follows it, an identity index only for a lookup out of that order).
 */
internal class RecordedSpanned(
    private val string: String,
    private val spans: Array<Any>,
    private val starts: IntArray,
    private val ends: IntArray,
    private val flags: IntArray,
) : Spanned, GetChars {
  private val index: IdentityHashMap<Any, Int> by lazy { IdentityHashMap<Any, Int>(spans.size * 2).also { map -> spans.forEachIndexed { i, span -> map[span] = i } } }

  /**
   * Where the last lookup found its span: the copy asks for each span's start, end and flags in the order it got them.
   * Mutable state on a Spanned: one thread only (it is read once, by the copy on the main thread, and then dropped).
   */
  private var cursor = 0

  /** `tag`'s position, or -1: at the cursor or just after it (the copy's order), else through the index. */
  private fun position(tag: Any?): Int {
    if (tag == null) return -1
    val at = cursor
    if (at < spans.size && spans[at] === tag) return at
    if (at + 1 < spans.size && spans[at + 1] === tag) {
      cursor = at + 1
      return at + 1
    }
    val found = index[tag] ?: return -1
    cursor = found
    return found
  }

  override val length: Int
    get() = string.length

  override fun get(index: Int): Char = string[index]

  override fun subSequence(startIndex: Int, endIndex: Int): CharSequence = string.subSequence(startIndex, endIndex)

  override fun toString(): String = string

  override fun getChars(start: Int, end: Int, dest: CharArray, destoff: Int) {
    string.toCharArray(dest, destoff, start, end)
  }

  /**
   * The spans of `type` that touch [queryStart, queryEnd], in the order they were set (Spanned's rule: a span ending
   * where a non-empty query starts, or starting where it ends, is left out unless one of them is empty).
   */
  override fun <T> getSpans(queryStart: Int, queryEnd: Int, type: Class<T>): Array<T> {
    val found = ArrayList<Any>()
    for (i in spans.indices) {
      if (!touches(starts[i], ends[i], queryStart, queryEnd)) continue
      if (type.isInstance(spans[i])) found.add(spans[i])
    }
    @Suppress("UNCHECKED_CAST") val out = java.lang.reflect.Array.newInstance(type, found.size) as Array<T>
    found.forEachIndexed { i, span -> @Suppress("UNCHECKED_CAST") out[i] = span as T }
    return out
  }

  override fun getSpanStart(tag: Any?): Int = position(tag).let { if (it < 0) -1 else starts[it] }

  override fun getSpanEnd(tag: Any?): Int = position(tag).let { if (it < 0) -1 else ends[it] }

  override fun getSpanFlags(tag: Any?): Int = position(tag).let { if (it < 0) 0 else flags[it] }

  override fun nextSpanTransition(start: Int, limit: Int, type: Class<*>?): Int {
    val wanted: Class<*> = type ?: Any::class.java
    var next = limit
    for (i in spans.indices) {
      if (!wanted.isInstance(spans[i])) continue
      if (starts[i] in (start + 1) until next) next = starts[i]
      if (ends[i] in (start + 1) until next) next = ends[i]
    }
    return next
  }

  private companion object {
    fun touches(spanStart: Int, spanEnd: Int, queryStart: Int, queryEnd: Int): Boolean {
      if (spanStart > queryEnd || spanEnd < queryStart) return false
      if (spanStart != spanEnd && queryStart != queryEnd) {
        if (spanStart == queryEnd || spanEnd == queryStart) return false
      }
      return true
    }
  }
}
