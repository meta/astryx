// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The selectable text's build: its content (JSON, wire version 1) to one
// SpannableStringBuilder and the blocks as laid out. No view state: everything it reads is captured on the main thread
// first (BuildInputs), so a large document builds on a worker thread (AstryxSelectableText.rebuild) and only setText
// and the layout stay on the main thread.
package org.astryx.platform.selectableText

import android.content.res.AssetManager
import android.graphics.Paint
import android.graphics.Typeface
import android.text.Layout
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextPaint
import android.text.style.AlignmentSpan
import android.text.style.CharacterStyle
import android.text.style.LeadingMarginSpan
import android.text.style.MetricAffectingSpan
import android.text.style.UpdateAppearance
import android.util.DisplayMetrics
import android.util.TypedValue
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** What a build reads, captured on the main thread. */
internal class BuildInputs(
    val content: String,
    val metrics: DisplayMetrics,
    val allowFontScaling: Boolean,
    val maxFontSizeMultiplier: Double,
    /** The view's own font metrics: a block with no run is pinned to them. */
    val fallbackAscent: Int,
    val fallbackDescent: Int,
    val assets: AssetManager,
    /** The engine's faces (AstryxTypefaces without one). */
    val typefaces: AstryxTypefaceResolver,
)

/** A built text and its blocks as laid out. */
internal class Built(val text: SpannableStringBuilder, val blocks: List<LaidOutBlock>)

/**
 * The measured part of a run's style — size, face and letter spacing — over a stretch of adjacent runs of one block that
 * share it. The layout measures (shapes) a paragraph piece by piece between metric spans' edges, so a stretch of runs that
 * differ only in colour is one piece: a fence line of four coloured tokens measures as one (a third less main-thread time
 * at 20,000 lines on an emulator than a span per run).
 */
internal class RunMetricsSpan(private val sizePx: Int, private val face: Typeface, private val letterSpacingPx: Float?) : MetricAffectingSpan() {
  override fun updateMeasureState(paint: TextPaint) {
    paint.textSize = sizePx.toFloat()
    paint.typeface = face
    // React Native's rule: em = px / text size.
    if (letterSpacingPx != null && paint.textSize > 0) paint.letterSpacing = letterSpacingPx / paint.textSize
  }

  override fun updateDrawState(paint: TextPaint) = updateMeasureState(paint)

  /** Whether a run with these metrics continues this stretch. */
  fun sameMetrics(sizePx: Int, face: Typeface, letterSpacingPx: Float?): Boolean = sizePx == this.sizePx && face === this.face && letterSpacingPx == this.letterSpacingPx
}

/**
 * The drawn part of a run's style — colour, background, underline, strike-through (what ForegroundColorSpan,
 * BackgroundColorSpan, UnderlineSpan and StrikethroughSpan each set) — in one span per run that sets any of them.
 */
internal class RunDrawSpan(private val color: Int?, private val background: Int?, private val underline: Boolean, private val strike: Boolean) : CharacterStyle(), UpdateAppearance {
  override fun updateDrawState(paint: TextPaint) {
    color?.let { paint.color = it }
    background?.let { paint.bgColor = it }
    if (underline) paint.isUnderlineText = true
    if (strike) paint.isStrikeThruText = true
  }
}

internal object SelectableTextBuild {
  /** The text and blocks for `inputs` (any thread). Recorded in one pass, handed to one builder (SpanRecorder.kt). */
  fun build(inputs: BuildInputs): Built {
    val metrics = inputs.metrics
    val density = metrics.density
    val dp = { value: Double -> (value * density).roundToInt() }
    // Text sizes as React Native's Text converts them (PixelUtil.toPixelFromSP): the platform's sp curve (non-linear on
    // Android 14+), capped at maxFontSizeMultiplier, plain dp when font scaling is off.
    val sp = { value: Double ->
      val v = value.toFloat()
      if (!inputs.allowFontScaling) {
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, metrics)
      } else {
        val scaled = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, v, metrics)
        if (inputs.maxFontSizeMultiplier >= 1.0) min(scaled, v * density * inputs.maxFontSizeMultiplier.toFloat()) else scaled
      }
    }
    val parsed = parseBlocks(inputs.content)
    val text = SpanRecorder()
    val laidOut = ArrayList<LaidOutBlock>()
    // One paint measures the runs' faces (marker widths and the block's font metrics for BlockLineSpan).
    val measure = TextPaint(Paint.ANTI_ALIAS_FLAG)
    val runMetrics = Paint.FontMetricsInt()
    // A document has few distinct faces and sizes and many runs: each face is resolved once per build (React Native's
    // font manager) and each face's metrics read once per size (both are native calls).
    val faces = HashMap<String, Typeface>()
    val faceMetrics = HashMap<Typeface, HashMap<Int, Long>>()
    for (index in 0 until parsed.length()) {
      val block = parsed.optJSONObject(index) ?: JSONObject()
      val runs = block.optJSONArray("runs") ?: JSONArray()
      val blockStart = text.length
      var markerWidth = 0f
      // The block's font: the union of its runs' faces (the tallest ascent, the deepest descent), the metrics its
      // line box centres; the view's own paint when the block has no run.
      var fontAscent = 0
      var fontDescent = 0
      var hasFont = false
      val plain = StringBuilder()
      val links = ArrayList<LinkSpan>()
      // The open stretch of runs that share their measured style, set when a run differs or the block ends.
      var stretch: RunMetricsSpan? = null
      var stretchStart = 0
      for (r in 0 until runs.length()) {
        val run = runs.optJSONObject(r) ?: continue
        val runText = run.optString("text", "")
        if (runText.isEmpty()) continue
        plain.append(runText)
        val start = text.length
        text.append(runText)
        val end = text.length
        val sizeInt = sp(run.optDouble("fontSize", 14.0)).roundToInt()
        val face = faces.getOrPut(faceKey(run)) { typefaceOf(run, inputs) }
        val spacing = if (run.has("letterSpacing")) sp(run.optDouble("letterSpacing", 0.0)) else null
        if (stretch == null || !stretch.sameMetrics(sizeInt, face, spacing)) {
          stretch?.let { text.setSpan(it, stretchStart, start, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }
          stretch = RunMetricsSpan(sizeInt, face, spacing)
          stretchStart = start
        }
        val decoration = run.optString("textDecorationLine", "none")
        val color = colorOf(run, "color")
        val background = colorOf(run, "backgroundColor")
        val underline = decoration.contains("underline")
        val strike = decoration.contains("line-through")
        if (color != null || background != null || underline || strike) {
          text.setSpan(RunDrawSpan(color, background, underline, strike), start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        val href = run.optString("href", "")
        if (href.isNotEmpty()) {
          val link = LinkSpan(href, index, runText)
          links.add(link)
          text.setSpan(link, start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        val packed = faceMetrics.getOrPut(face) { HashMap() }.getOrPut(sizeInt) {
          measure.textSize = sizeInt.toFloat()
          measure.typeface = face
          measure.getFontMetricsInt(runMetrics)
          (runMetrics.ascent.toLong() shl 32) or (runMetrics.descent.toLong() and 0xFFFFFFFFL)
        }
        val ascent = (packed shr 32).toInt()
        val descent = packed.toInt()
        if (!hasFont || ascent < fontAscent) fontAscent = ascent
        if (!hasFont || descent > fontDescent) fontDescent = descent
        hasFont = true
        if (run.optBoolean("isMarker", false)) {
          measure.textSize = sizeInt.toFloat()
          measure.typeface = face
          markerWidth += measure.measureText(runText)
        }
      }
      stretch?.let { text.setSpan(it, stretchStart, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }
      if (!hasFont) {
        fontAscent = inputs.fallbackAscent
        fontDescent = inputs.fallbackDescent
      }
      val blockEnd = text.length
      val isLast = index == parsed.length() - 1
      if (!isLast) text.append("\n")
      val paragraphEnd = text.length
      if (paragraphEnd > blockStart) {
        val indent = dp(max(0.0, block.optDouble("indent", 0.0)))
        if (indent > 0 || markerWidth > 0) {
          text.setSpan(LeadingMarginSpan.Standard(indent, indent + markerWidth.roundToInt()), blockStart, paragraphEnd, Spanned.SPAN_PARAGRAPH)
        }
        val align =
            when (block.optString("textAlign", "auto")) {
              "center" -> Layout.Alignment.ALIGN_CENTER
              "right" -> Layout.Alignment.ALIGN_OPPOSITE
              else -> null
            }
        align?.let { text.setSpan(AlignmentSpan.Standard(it), blockStart, paragraphEnd, Spanned.SPAN_PARAGRAPH) }
        val lineHeight = if (block.has("lineHeight")) sp(block.optDouble("lineHeight", 0.0)).roundToInt() else 0
        val spacing = if (isLast) 0 else dp(max(0.0, block.optDouble("spacingAfter", 0.0)))
        // Every block gets its span: a block without a line height (or spacing) is pinned to its font's box too.
        text.setSpan(BlockLineSpan(lineHeight, spacing, blockEnd, fontAscent, fontDescent), blockStart, paragraphEnd, Spanned.SPAN_PARAGRAPH)
      }
      val label = if (block.has("accessibilityLabel")) block.optString("accessibilityLabel", "") else plain.toString()
      laidOut.add(LaidOutBlock(blockStart, blockEnd, block.optString("role", "paragraph"), label, links))
    }
    return Built(SpannableStringBuilder(text.toSpanned()), laidOut)
  }

  private fun parseBlocks(json: String): JSONArray {
    if (json.isEmpty()) return JSONArray()
    return try {
      JSONObject(json).optJSONArray("blocks") ?: JSONArray()
    } catch (_: Exception) {
      JSONArray()
    }
  }

  /** What typefaceOf reads from a run, as one key (a key's absence apart from an empty value). */
  private fun faceKey(run: JSONObject): String =
      listOf("fontFamily", "fontWeight", "fontStyle").joinToString("\u0001") { key -> if (run.has(key)) run.optString(key) else "\u0000" }

  private fun typefaceOf(run: JSONObject, inputs: BuildInputs): Typeface {
    val family = if (run.has("fontFamily")) run.optString("fontFamily") else null
    val weight = if (run.has("fontWeight")) run.optString("fontWeight") else null
    val style = if (run.has("fontStyle")) run.optString("fontStyle") else null
    return inputs.typefaces.resolve(family, weight, style, inputs.assets)
  }

  private fun colorOf(run: JSONObject, key: String): Int? = if (run.has(key)) (run.optLong(key).toInt()) else null
}
