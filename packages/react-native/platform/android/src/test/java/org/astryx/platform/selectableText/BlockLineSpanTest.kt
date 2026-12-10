// Copyright (c) Meta Platforms, Inc. and affiliates.

// BlockLineSpan (selectableText/AstryxSelectableText.kt), the line box of one block of selectable text, driven the way
// android.text.StaticLayout drives a LineHeightSpan. The model of StaticLayout below is Android 16's
// (frameworks/base/core/java/android/text/StaticLayout.java, generate() and out()): the span sees one
// Paint.FontMetricsInt per line, starting from the run's font metrics, and the line after a wrapped line of the same run
// starts from the previous line's *adjusted* metrics ("preserve metrics for current span": ascent `min(0, previous)`,
// descent `max(0, previous)`), each then widened by the line's fallback metrics (`min(…, font ascent)`,
// `max(…, font descent)`). Every line's top is the previous line's bottom; the glyphs sit at `bottom - descent`.
//
// The device case is an Android 16 emulator run (pixel_7, 420 dpi, body 16 sp = 42 px, line
// height 24 sp = 63 px, block gap 16 dp = 42 px): in each multi-line paragraph after the first, the first line drew over
// the second and the pitch recovered by halves (40, 51, 57, 60, 62, 63 px). Those baselines pin what the span received
// on the first line of each paragraph: the font's descent and an ascent of about -145, -229 and -269 px for the three
// paragraphs (the dump in the lane report). The cases here replay that input.
package org.astryx.platform.selectableText

import android.graphics.Paint
import android.text.style.LineHeightSpan
import java.io.File
import kotlin.math.max
import kotlin.math.min
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BlockLineSpanTest {
  /** A face at a size: Roboto 42 px (16 sp at 420 dpi) is (-39, 10); the h2 face 55 px is (-51, 13). */
  private data class Font(val ascent: Int, val descent: Int)

  /** A block as the view builds it: `lineCount` wrapped lines of one run, `text` positions as offsets. */
  private data class Block(val font: Font, val lineHeight: Int, val spacingAfter: Int, val lineCount: Int, val firstLineAscent: Int? = null)

  private data class Line(val block: Int, val index: Int, val top: Int, val bottom: Int, val baseline: Int) {
    val height: Int get() = bottom - top
    val descent: Int get() = bottom - baseline
  }

  private val body = Font(-39, 10)
  private val heading = Font(-51, 13)
  private val bodyLine = 63
  private val gap = 42

  /** Three multi-line paragraphs under a heading, as the device document: 7, 6 and 11 lines. */
  private fun document(firstLineAscents: List<Int?> = listOf(null, null, null, null)): List<Block> =
      listOf(
          Block(heading, 84, gap, 2, firstLineAscents[0]),
          Block(body, bodyLine, gap, 7, firstLineAscents[1]),
          Block(body, bodyLine, gap, 6, firstLineAscents[2]),
          Block(body, bodyLine, 0, 11, firstLineAscents[3]),
      )

  /** The device's measured first-line inputs (the paragraphs' ascents; the heading's is its own font). */
  private val measuredFirstLineAscents = listOf<Int?>(null, -145, -229, -269)

  private fun spanFor(block: Block, blockEnd: Int): LineHeightSpan = BlockLineSpan(block.lineHeight, block.spacingAfter, blockEnd, block.font.ascent, block.font.descent)

  /**
   * StaticLayout's drive of the spans. Each block is one paragraph whose text is `lineCount` characters followed by
   * "\n" (every character one line, the last line holding the newline), so `end > blockEnd` on the last line only.
   */
  private fun layOut(blocks: List<Block>, spanOf: (Block, Int) -> LineHeightSpan): List<Line> {
    val lines = ArrayList<Line>()
    var v = 0
    var offset = 0
    val fm = Paint.FontMetricsInt()
    blocks.forEachIndexed { b, block ->
      val blockEnd = offset + block.lineCount
      val paragraphEnd = blockEnd + 1
      val span = spanOf(block, blockEnd)
      var carriedAscent = 0 // defaultAscent: no minimum font metrics
      var carriedDescent = 0
      for (i in 0 until block.lineCount) {
        val fontAscent = if (i == 0 && block.firstLineAscent != null) block.firstLineAscent else block.font.ascent
        val ascent = min(carriedAscent, fontAscent)
        val descent = max(carriedDescent, block.font.descent)
        fm.ascent = ascent
        fm.descent = descent
        fm.top = ascent
        fm.bottom = descent
        val start = offset + i
        val end = if (i == block.lineCount - 1) paragraphEnd else start + 1
        span.chooseHeight("", start, end, v, v, fm)
        val top = v
        v += fm.descent - fm.ascent
        lines.add(Line(b, i, top, v, v - fm.descent))
        // "preserve metrics for current span" for the next line of the same run; reset at the paragraph's end.
        carriedAscent = min(0, fm.ascent)
        carriedDescent = max(0, fm.descent)
      }
      offset = paragraphEnd
    }
    return lines
  }

  private fun assertRegular(lines: List<Line>, blocks: List<Block>) {
    var previousBottom = 0
    lines.forEach { line ->
      val block = blocks[line.block]
      val lastLine = line.index == block.lineCount - 1
      assertTrue("line ${line.block}/${line.index}: top ${line.top} below the previous bottom $previousBottom", line.top >= previousBottom)
      previousBottom = line.bottom
      val expectedHeight = block.lineHeight + if (lastLine) block.spacingAfter else 0
      assertEquals("line ${line.block}/${line.index}: box height", expectedHeight, line.height)
      // The glyphs sit inside the box: the baseline below the top by at least the font's ascent, above the bottom by at
      // least the font's descent (the block's extra leading is split around the font).
      val extra = block.lineHeight - (block.font.descent - block.font.ascent)
      val expectedDescent = block.font.descent + (extra - extra / 2) + if (lastLine) block.spacingAfter else 0
      assertEquals("line ${line.block}/${line.index}: baseline distance from the box bottom", expectedDescent, line.descent)
    }
    // Within a block, consecutive baselines are exactly one line height apart (no drift).
    lines.zipWithNext().filter { (a, b) -> a.block == b.block }.forEach { (a, b) ->
      assertEquals("lines ${a.block}/${a.index}→${b.index}: baseline pitch", blocks[a.block].lineHeight, b.baseline - a.baseline)
    }
  }

  @Test
  fun lineBoxesAreRegularUnderStaticLayoutFeedback() {
    val blocks = document()
    assertRegular(layOut(blocks, ::spanFor), blocks)
  }

  @Test
  fun firstLinesStayInTheirBoxesWithTheDeviceInput() {
    val blocks = document(measuredFirstLineAscents)
    val lines = layOut(blocks, ::spanFor)
    dump("android16-first-line-input", lines, blocks)
    assertRegular(lines, blocks)
  }

  @Test
  fun theBoxDependsOnTheBlockAloneNotOnWhatTheLayoutHandsIn() {
    val span = BlockLineSpan(bodyLine, gap, 10, body.ascent, body.descent)
    val inputs = listOf(Font(-39, 10), Font(-46, 17), Font(-145, 10), Font(0, 0), Font(-5, 58), Font(19, 82), Font(-39, -36))
    val outputs = inputs.map { input ->
      val fm = Paint.FontMetricsInt().apply {
        ascent = input.ascent
        descent = input.descent
        top = input.ascent
        bottom = input.descent
      }
      span.chooseHeight("", 0, 5, 0, 0, fm)
      Font(fm.ascent, fm.descent) to Font(fm.top, fm.bottom)
    }
    outputs.forEach { (metrics, padding) ->
      assertEquals("one box for every input", outputs[0].first, metrics)
      assertEquals("top/bottom follow ascent/descent (includeFontPadding = false)", metrics, padding)
    }
    val extra = bodyLine - (body.descent - body.ascent)
    assertEquals(Font(body.ascent - extra / 2, body.descent + (extra - extra / 2)), outputs[0].first)
    assertEquals(bodyLine, outputs[0].first.descent - outputs[0].first.ascent)
  }

  @Test
  fun theGapFollowsTheBlocksLastLineOnly() {
    val span = BlockLineSpan(bodyLine, gap, 10, body.ascent, body.descent)
    fun after(start: Int, end: Int): Font {
      val fm = Paint.FontMetricsInt().apply {
        ascent = body.ascent
        descent = body.descent
      }
      span.chooseHeight("", start, end, 0, 0, fm)
      return Font(fm.ascent, fm.descent)
    }
    val middle = after(0, 5)
    val lastOfBlock = after(5, 11) // the line holding the block's newline: end (11) > blockEnd (10)
    val endsAtBlockEnd = after(5, 10) // a line that ends exactly at the block's end carries no gap
    assertEquals(bodyLine, middle.descent - middle.ascent)
    assertEquals(bodyLine, endsAtBlockEnd.descent - endsAtBlockEnd.ascent)
    assertEquals(bodyLine + gap, lastOfBlock.descent - lastOfBlock.ascent)
    assertEquals(middle.ascent, lastOfBlock.ascent)
  }

  @Test
  fun aBlockWithoutLineHeightTakesItsFontsBox() {
    val span = BlockLineSpan(0, gap, 10, body.ascent, body.descent)
    val fm = Paint.FontMetricsInt().apply {
      ascent = -145
      descent = 17
      top = -150
      bottom = 20
    }
    span.chooseHeight("", 0, 5, 0, 0, fm)
    assertEquals(body, Font(fm.ascent, fm.descent))
    assertEquals(body, Font(fm.top, fm.bottom))
    span.chooseHeight("", 5, 11, 0, 0, fm)
    assertEquals(Font(body.ascent, body.descent + gap), Font(fm.ascent, fm.descent))
    assertEquals(Font(body.ascent, body.descent + gap), Font(fm.top, fm.bottom))
    // Laid out under StaticLayout's feedback with the device's first-line input, a paragraph without a line height is
    // as regular as one with it: the box is the font's height.
    val blocks = listOf(Block(body, 0, gap, 5, -145), Block(body, 0, 0, 4, -229))
    val lines = layOut(blocks, ::spanFor)
    val fontHeight = body.descent - body.ascent
    lines.forEach { line ->
      val lastLine = line.index == blocks[line.block].lineCount - 1
      assertEquals("line ${line.block}/${line.index}: box height", fontHeight + if (lastLine) blocks[line.block].spacingAfter else 0, line.height)
      assertEquals("line ${line.block}/${line.index}: descent", body.descent + if (lastLine) blocks[line.block].spacingAfter else 0, line.descent)
    }
  }

  /**
   * The screenshot-free evidence: the line bounds the span produces for the device input, beside what a span that
   * re-centres the incoming metrics (the previous rule) produces for the same input. Written under the module's
   * build/reports/astryx/ when the module directory is known (the Gradle test task sets `astryx.moduleDir`).
   */
  @Test
  fun lineBoundsDumpForTheReport() {
    val blocks = document(measuredFirstLineAscents)
    val fixed = layOut(blocks, ::spanFor)
    val recentred = layOut(blocks) { block, blockEnd -> RecentringSpan(block.lineHeight, block.spacingAfter, blockEnd) }
    val text = StringBuilder()
    text.appendLine("# AstryxSelectableText line bounds, Android 16 first-line input (px at 420 dpi)")
    text.appendLine("# blocks: h2 (84 px lines, 2 lines, gap 42), p1 (63 px, 7 lines, gap 42), p2 (63 px, 6 lines, gap 42), p3 (63 px, 11 lines)")
    text.appendLine("# first-line ascent handed in: h2 font, p1 -145, p2 -229, p3 -269; every later line: StaticLayout's carried metrics")
    text.appendLine()
    text.appendLine("block line | recentring (previous rule): top bottom baseline descent pitch | block font (this change): top bottom baseline descent pitch")
    fixed.indices.forEach { i ->
      val r = recentred[i]
      val f = fixed[i]
      val rPitch = if (i > 0 && recentred[i - 1].block == r.block) r.baseline - recentred[i - 1].baseline else 0
      val fPitch = if (i > 0 && fixed[i - 1].block == f.block) f.baseline - fixed[i - 1].baseline else 0
      text.appendLine("%d %2d | %5d %5d %5d %4d %3d | %5d %5d %5d %4d %3d".format(r.block, r.index, r.top, r.bottom, r.baseline, r.descent, rPitch, f.top, f.bottom, f.baseline, f.descent, fPitch))
    }
    val overlapping = recentred.count { it.descent < 0 }
    text.appendLine()
    text.appendLine("recentring: $overlapping line(s) with the baseline below the box (drawn over the next line); block font: ${fixed.count { it.descent < 0 }}")
    print(text)
    val moduleDir = System.getProperty("astryx.moduleDir") ?: return
    val out = File(moduleDir, "build/reports/astryx/selectable-text-line-bounds.txt")
    out.parentFile.mkdirs()
    out.writeText(text.toString())
    assertTrue("the previous rule reproduces the overlap", overlapping > 0)
    assertEquals("this change draws every baseline inside its box", 0, fixed.count { it.descent < 0 })
  }

  private fun dump(name: String, lines: List<Line>, blocks: List<Block>) {
    println("[$name] block line top bottom baseline descent height")
    lines.forEach { println("[$name] ${it.block} ${it.index} ${it.top} ${it.bottom} ${it.baseline} ${it.descent} ${it.height} (${blocks[it.block].lineHeight})") }
  }

  /** The rule before this change: centre `lineHeight` on whatever metrics the layout hands in. */
  private class RecentringSpan(private val lineHeight: Int, private val spacingAfter: Int, private val blockEnd: Int) : LineHeightSpan {
    override fun chooseHeight(text: CharSequence, start: Int, end: Int, spanstartv: Int, lineHeightPx: Int, fm: Paint.FontMetricsInt) {
      if (lineHeight > 0) {
        val current = fm.descent - fm.ascent
        val extra = lineHeight - current
        val top = extra / 2
        fm.ascent -= top
        fm.top = fm.ascent
        fm.descent += extra - top
        fm.bottom = fm.descent
      }
      if (spacingAfter > 0 && end > blockEnd) {
        fm.descent += spacingAfter
        fm.bottom += spacingAfter
      }
    }
  }
}
