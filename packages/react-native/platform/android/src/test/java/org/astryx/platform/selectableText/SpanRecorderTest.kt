// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.selectableText

import android.text.Spanned
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * SpanRecorder: what SpannableStringBuilder's copy constructor reads from it, and that recording and reading grow
 * linearly with the spans (the framework half — the builder's copy and the TextView's layout — is timed on a device by
 * the instrumented AstryxSelectableTextScalingTest; plain JVM tests have no android.text implementation).
 */
class SpanRecorderTest {
  private class Style(val name: String) {
    override fun toString() = name
  }

  private class Paragraph(val name: String) {
    override fun toString() = name
  }

  @Test
  fun theSpannedHoldsTheTextAndEverySpanWithItsRangeAndFlagsInTheOrderSet() {
    val recorder = SpanRecorder()
    recorder.append("abc")
    val a = Style("a")
    recorder.setSpan(a, 0, 3, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    recorder.append("\n").append("de")
    val b = Style("b")
    recorder.setSpan(b, 4, 6, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    val p = Paragraph("p")
    recorder.setSpan(p, 0, 4, Spanned.SPAN_PARAGRAPH)
    val spanned = recorder.toSpanned()

    assertEquals("abc\nde", spanned.toString())
    assertEquals(6, spanned.length)
    assertEquals('d', spanned[4])
    assertEquals("c\nd", spanned.subSequence(2, 5).toString())
    assertArrayEquals(arrayOf<Any>(a, b, p), spanned.getSpans(0, spanned.length, Any::class.java))
    assertArrayEquals(arrayOf(a, b), spanned.getSpans(0, spanned.length, Style::class.java))
    assertEquals(4, spanned.getSpanStart(b))
    assertEquals(6, spanned.getSpanEnd(b))
    assertEquals(Spanned.SPAN_PARAGRAPH, spanned.getSpanFlags(p))
    assertEquals(-1, spanned.getSpanStart(Style("absent")))
    assertEquals(-1, spanned.getSpanEnd(Style("absent")))
    assertEquals(0, spanned.getSpanFlags(Style("absent")))
    val chars = CharArray(4)
    (spanned as android.text.GetChars).getChars(1, 5, chars, 0)
    assertEquals("bc\nd", String(chars))
    // Recording more afterwards does not change what was handed over.
    recorder.append("f")
    recorder.setSpan(Style("late"), 6, 7, 0)
    assertEquals(6, spanned.length)
    assertEquals(3, spanned.getSpans(0, 6, Any::class.java).size)
  }

  @Test
  fun aQueryFollowsSpannedsBoundaryRule() {
    val recorder = SpanRecorder().append("abcdef")
    val first = Style("first")
    val second = Style("second")
    val empty = Style("empty")
    recorder.setSpan(first, 0, 3, 0)
    recorder.setSpan(second, 3, 6, 0)
    recorder.setSpan(empty, 3, 3, 0)
    val spanned = recorder.toSpanned()
    // A span ending where a non-empty query starts (or starting where it ends) is left out; an empty one touches.
    assertArrayEquals(arrayOf(second, empty), spanned.getSpans(3, 6, Style::class.java))
    assertArrayEquals(arrayOf(first, empty), spanned.getSpans(0, 3, Style::class.java))
    assertArrayEquals(arrayOf(first, second, empty), spanned.getSpans(3, 3, Style::class.java))
    assertEquals(3, spanned.nextSpanTransition(0, 6, Style::class.java))
    assertEquals(6, spanned.nextSpanTransition(3, 6, Style::class.java))
    assertEquals(6, spanned.nextSpanTransition(0, 6, Paragraph::class.java))
  }

  @Test
  fun lookupsOutOfTheCopysOrderAreAnsweredToo() {
    val recorder = SpanRecorder().append("abcdef")
    val spans = (0 until 6).map { Style("s$it") }
    spans.forEachIndexed { i, span -> recorder.setSpan(span, i, i + 1, i) }
    val spanned = recorder.toSpanned()
    assertEquals(listOf(5, 0, 3, 3, 4, 1), listOf(5, 0, 3, 3, 4, 1).map { spanned.getSpanStart(spans[it]) })
    assertEquals(listOf(6, 1, 4), listOf(5, 0, 3).map { spanned.getSpanEnd(spans[it]) })
    assertEquals(listOf(2, 2, 5), listOf(2, 2, 5).map { spanned.getSpanFlags(spans[it]) })
  }

  @Test(expected = IllegalArgumentException::class)
  fun aSpanOutsideTheTextIsRefused() {
    SpanRecorder().append("ab").setSpan(Style("x"), 1, 3, 0)
  }

  /** The least-squares slope of log(time) on log(size): time ∝ size^k. */
  private fun growthExponent(sizes: IntArray, times: List<Double>): Double {
    val xs = sizes.map { Math.log(it.toDouble()) }
    val ys = times.map { Math.log(it) }
    val mx = xs.average()
    val my = ys.average()
    val num = xs.indices.sumOf { (xs[it] - mx) * (ys[it] - my) }
    val den = xs.indices.sumOf { (xs[it] - mx) * (xs[it] - mx) }
    return num / den
  }

  /** The span objects for `lines` lines (13 a line), made before the clock starts: the time is the recorder's. */
  private fun spansFor(lines: Int): Array<Any> = Array(lines * 13) { if (it % 13 == 12) Paragraph("p") else Style("s") }

  /** Records `lines` code lines (4 runs of 3 spans each, a paragraph span per line), then reads them as the builder's copy does. */
  private fun recordAndRead(lines: Int, objects: Array<Any>): Int {
    val recorder = SpanRecorder()
    var next = 0
    for (line in 0 until lines) {
      val start = recorder.length
      for (run in 0 until 4) {
        val runStart = recorder.length
        recorder.append(if (run == 3) "\"text\";" else "token ")
        for (style in 0 until 3) recorder.setSpan(objects[next++], runStart, recorder.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      }
      recorder.append("\n")
      recorder.setSpan(objects[next++], start, recorder.length, Spanned.SPAN_PARAGRAPH)
    }
    val spanned = recorder.toSpanned()
    var sum = 0
    for (span in spanned.getSpans(0, spanned.length, Any::class.java)) sum += spanned.getSpanStart(span) + spanned.getSpanEnd(span) + spanned.getSpanFlags(span)
    return sum
  }

  @Test
  fun recordingAndReadingGrowLinearlyWithTheSpans() {
    // Time ∝ nᵏ: k is the least-squares slope of log(median time) on log(size) over 5,000, 20,000 and 80,000 lines (65k to
    // 1M spans; each size warmed up, then the median of seven rounds). It must stay under 1.5, between linear (1) and the
    // quadratic signature of the builder appended run by run (≈2 on a device). A slope, not a ratio between two sizes: a
    // host whose caches favour one size (one Linux build host ran the 5,000-line point fast) moves one point, not the fit.
    val sizes = intArrayOf(5_000, 20_000, 80_000)
    val medians = sizes.map { lines ->
      val objects = spansFor(lines)
      repeat(2) { recordAndRead(lines, objects) }
      val rounds = (0 until 7).map {
        val started = System.nanoTime()
        recordAndRead(lines, objects)
        (System.nanoTime() - started).toDouble()
      }
      rounds.sorted()[rounds.size / 2]
    }
    val k = growthExponent(sizes, medians)
    println("SpanRecorderTest: medians ${sizes.indices.joinToString { "${sizes[it]} lines ${"%.1f".format(medians[it] / 1e6)} ms" }}; growth exponent k = ${"%.2f".format(k)}")
    assertTrue("time grows as n^${"%.2f".format(k)} over ${sizes.joinToString()} lines (medians ${medians.map { "%.1f".format(it / 1e6) }} ms)", k < 1.5)
  }

  @Test
  fun theGrowthExponentIsTheLogLogSlope() {
    assertEquals(1.0, growthExponent(intArrayOf(1, 2, 4), listOf(3.0, 6.0, 12.0)), 1e-9)
    assertEquals(2.0, growthExponent(intArrayOf(1, 2, 4), listOf(1.0, 4.0, 16.0)), 1e-9)
    // One fast middle point moves the slope a little, not past the bound (that host's shape).
    assertTrue(growthExponent(intArrayOf(5_000, 20_000, 80_000), listOf(5.0, 6.0, 80.0)) < 1.5)
  }
}
