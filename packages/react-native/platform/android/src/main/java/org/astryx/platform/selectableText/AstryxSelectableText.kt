// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSelectableText: one native text view over styled blocks, free of any engine (React Native's manager,
// AstryxSelectableTextManager.kt, creates it and turns its events into direct events), the platform package's SelectableTextView
// (src/selectableText; docs/architecture/selectable-text.md). The iOS twin is
// ios/selectableText/AstryxSelectableText.mm.
//
// - `content` (JSON, wire version 1: src/selectableText/content.ts) becomes one Spannable: the blocks' texts joined by
//   "\n", so offsets are Java String (UTF-16) indices, the same as JavaScript's. It is built in one pass, linear in its
//   spans, a measured-style span per stretch of runs sharing size and face and a drawn-style span per run
//   (SelectableTextBuild.kt, SpanRecorder.kt), on the build thread for a large document
//   (the main thread then only sets it and lays it out), and kept as the view's text (no copy into a SpannableString).
// - Fonts through the engine's typeface resolver (`typefaces`; React Native's manager passes ReactTypefaceUtils and
//   ReactFontManager, the faces a React Native Text gets; without one, the platform's: AstryxTypefaces); sizes in sp
//   through TypedValue (the system's font scale curve, as React Native's Text), capped by `maxFontSizeMultiplier`, dp
//   with `allowFontScaling: false`. Runs without a colour take the theme's textColorPrimary. A block's
//   line height is centred on the font (React Native's CustomLineHeightSpan rule); its spacing is added below its last
//   line; indents are leading margins (later lines of a list item hang after its marker).
// - `setTextIsSelectable(true)`: the platform's selection handles, magnifier and text-selection action mode (Copy,
//   Share, Select all, web search); the selection crosses blocks because the text is one. Each change is reported
//   (topSelectableTextSelectionChange {start, end}) when it differs from the last one reported; an empty selection is
//   (0, 0).
// - Links: runs with `href` carry a LinkSpan (drawn with the run's own colour and decoration). A tap on one while
//   nothing is selected is reported (topSelectableTextLinkPress {href, blockIndex}); nothing is opened natively.
// - Height: the laid-out text's height at the view's width is reported (topSelectableTextContentSizeChange) when it
//   changes; the wrapper sets it.
// - Accessibility: an ExploreByTouchHelper gives one virtual node per block (its label or text, headings marked as
//   headings, the block's line box as bounds) so TalkBack moves block by block; a block's links are custom actions.
// - `colorScheme` has no Android effect (the action mode follows the activity's theme); `selectionColor` is the
//   highlight colour.
package org.astryx.platform.selectableText

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Spannable
import android.text.SpannableString
import android.text.Spanned
import android.text.TextPaint
import android.text.style.CharacterStyle
import android.text.style.LineHeightSpan
import android.util.DisplayMetrics
import android.view.MotionEvent
import android.view.ViewConfiguration
import androidx.appcompat.widget.AppCompatTextView
import androidx.core.view.ViewCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.customview.widget.ExploreByTouchHelper
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import java.lang.ref.WeakReference
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import org.astryx.platform.DetachedTextView
import org.astryx.platform.seam.AstryxSeamColor
import org.astryx.platform.seam.AstryxSelectableTextEvents
import org.astryx.platform.seam.AstryxSelectableTextHost
import org.astryx.platform.seam.AstryxSelectableTextSeamColorScheme

/**
 * TextView copies the Spannable it is given into a new SpannableString by default: span by span, each insert scanning
 * the copy so far (quadratic in spans), and the copy's span lookups scan every span (the layout queries each paragraph's).
 * The view keeps the SpannableStringBuilder it built instead (SpanRecorder.kt), an interval tree for those lookups.
 */
private object KeepSpannable : Spannable.Factory() {
  override fun newSpannable(source: CharSequence): Spannable = source as? Spannable ?: SpannableString(source)
}

/** A block as laid out: its range in the text, its role, what a screen reader reads and its links. */
internal data class LaidOutBlock(val start: Int, val end: Int, val role: String, val label: String, val links: List<LinkSpan>)

/** A link run (no ClickableSpan: the movement method stays the selection's). */
internal class LinkSpan(val href: String, val blockIndex: Int, val words: String) : CharacterStyle() {
  override fun updateDrawState(paint: TextPaint) {}
}

/**
 * A block's line box: every line `lineHeight` tall with the block's font centred in it (React Native's
 * CustomLineHeightSpan rule), and `spacingAfter` added below the line that holds the block's end.
 *
 * The box is computed from the block's own font metrics (`fontAscent`, `fontDescent`: the union of its runs' faces at
 * their sizes), never from the metrics the layout hands in. StaticLayout feeds each line's adjusted metrics into the
 * next line of the same run (`generate`'s "preserve metrics for current span": ascent `min(0, previous)`, descent
 * `max(0, previous)`, then the font's fallback metrics by min/max), so a span that re-centred whatever came in moved
 * the baseline line by line instead of keeping it: a descent pushed below zero snapped back to the font's while the
 * ascent carried, halving the error each line. On Android 16 the first line of every paragraph after the first
 * arrived with an inflated ascent and was drawn below its box, over the second line (an
 * emulator run). With the box a function of the block alone, every line of a block gets the same box, the layout's
 * line tops and the drawn baselines agree, and the result is the same however often the layout re-runs the span.
 * A glyph taller than the block's font (a fallback face) draws past the box, as a React Native `lineHeight` does.
 * A block that sets no `lineHeight` gets its font's own height as the box, pinned the same way (every Markdown block
 * sets one; this keeps a block without one out of the layout's carried metrics too).
 */
internal class BlockLineSpan(
    private val lineHeight: Int,
    private val spacingAfter: Int,
    private val blockEnd: Int,
    private val fontAscent: Int,
    private val fontDescent: Int,
) : LineHeightSpan {
  override fun chooseHeight(text: CharSequence, start: Int, end: Int, spanstartv: Int, lineHeightPx: Int, fm: Paint.FontMetricsInt) {
    val fontHeight = fontDescent - fontAscent
    val height = if (lineHeight > 0) lineHeight else fontHeight
    val extra = height - fontHeight
    val above = extra / 2
    fm.ascent = fontAscent - above
    fm.descent = fontDescent + (extra - above)
    fm.top = fm.ascent
    fm.bottom = fm.descent
    if (spacingAfter > 0 && end > blockEnd) {
      fm.descent += spacingAfter
      fm.bottom += spacingAfter
    }
  }
}

/**
 * Public: the selectable text view — the class another engine creates and binds through `host` (the generated seam), and
 * the view `AstryxSelectableTextManager` creates (React Native's component contract).
 */
@SuppressLint("ViewConstructor")
public class AstryxSelectableText(context: Context) : AppCompatTextView(context) {
  internal var content: String = ""
  internal var isSelectableText = true
  internal var selectionColor: Int? = null
  internal var allowFontScaling = true
  internal var maxFontSizeMultiplier = 0.0

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this view's state,
   * `didUpdateProps` applies it once per update, `setSelection` selects a range; the view sends its events to `eventSink`.
   */
  public val host: AstryxSelectableTextHost =
      object : AstryxSelectableTextHost {
        override var content: String?
          get() = this@AstryxSelectableText.content
          set(value) {
            this@AstryxSelectableText.content = value ?: ""
          }

        override var isSelectable: Boolean
          get() = isSelectableText
          set(value) {
            isSelectableText = value
          }

        override var selectionColor: Int?
          get() = this@AstryxSelectableText.selectionColor?.let { AstryxSeamColor.fromArgb(it) }
          set(value) {
            this@AstryxSelectableText.selectionColor = value?.let { AstryxSeamColor.toArgb(it) }
          }

        // No Android effect: the text-selection action mode follows the activity's theme (README "Selectable text").
        override var colorScheme: AstryxSelectableTextSeamColorScheme = AstryxSelectableTextSeamColorScheme.fromWire("system")

        override var allowFontScaling: Boolean
          get() = this@AstryxSelectableText.allowFontScaling
          set(value) {
            this@AstryxSelectableText.allowFontScaling = value
          }

        override var maxFontSizeMultiplier: Double
          get() = this@AstryxSelectableText.maxFontSizeMultiplier
          set(value) {
            this@AstryxSelectableText.maxFontSizeMultiplier = max(0.0, value)
          }

        override var eventSink: AstryxSelectableTextEvents? = null

        override fun setSelection(start: Int, end: Int) = selectRange(start, end)

        override fun didUpdateProps() = afterProps()
      }

  /**
   * Public: how a run's family, weight and style become a Typeface (React Native's manager passes its own); null: the
   * platform's (AstryxTypefaces). Set before the first props.
   */
  public var typefaces: AstryxTypefaceResolver? = null

  private var builtContent: String? = null
  private var builtScale = -1f
  private var blocks: List<LaidOutBlock> = emptyList()
  private var reportedStart = -1
  private var reportedEnd = -1
  private var reportedWidth = -1
  private var reportedHeight = -1
  private var downX = 0f
  private var downY = 0f
  private var downAt = 0L
  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop
  private val access = BlockAccessibility()
  private val defaultHighlight: Int

  init {
    // Before the first setText (setTextIsSelectable sets the text again): the built text is kept, never copied.
    setSpannableFactory(KeepSpannable)
    setTextIsSelectable(true)
    background = null
    includeFontPadding = false
    setPadding(0, 0, 0, 0)
    setHorizontallyScrolling(false)
    // Runs without a colour take the theme's primary text colour (light or dark), as iOS takes labelColor.
    setTextColor(themeTextColor())
    defaultHighlight = highlightColor
    ViewCompat.setAccessibilityDelegate(this, access)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    // Light ↔ dark or a new font scale without the activity being recreated: the default colour follows the theme
    // again, and the text is rebuilt when the font scale changed.
    setTextColor(themeTextColor())
    afterProps()
  }

  private fun themeTextColor(): Int {
    val attrs = context.obtainStyledAttributes(intArrayOf(android.R.attr.textColorPrimary))
    val color = attrs.getColor(0, Color.BLACK)
    attrs.recycle()
    return color
  }

  /** Applies the props of one transaction (rebuilds the text only when its inputs changed). */
  internal fun afterProps() {
    // A changed selectability sets the text again (TextView's relayout check; DetachedTextView).
    DetachedTextView.ensureLayoutParams(this)
    setTextIsSelectable(isSelectableText)
    highlightColor = selectionColor ?: defaultHighlight
    val scale = fontScale()
    if (content != builtContent || scale != builtScale) {
      builtContent = content
      builtScale = scale
      rebuild()
    }
    if (!isSelectableText) reportSelection(0, 0)
  }

  private fun fontScale(): Float {
    if (!allowFontScaling) return 1f
    var scale = resources.configuration.fontScale
    if (maxFontSizeMultiplier >= 1.0) scale = min(scale, maxFontSizeMultiplier.toFloat())
    return scale
  }

  /** The generation of the last build asked for: a build that finishes after a newer one was asked for is dropped. */
  private var buildGeneration = 0

  /** The same, for the build thread: a queued build that a newer one replaced before it started is skipped. */
  @Volatile private var requestedGeneration = 0

  /**
   * Builds the text for the current props (SelectableTextBuild): on the main thread for a small document, on the build
   * thread for a large one (its parse, spans and builder copy were a quarter or more of a 20,000-line fence's time on the
   * main thread), then sets it on the main thread. Meanwhile the view keeps the text it has.
   */
  private fun rebuild() {
    val fallback = Paint.FontMetricsInt()
    paint.getFontMetricsInt(fallback)
    val inputs = BuildInputs(content, DisplayMetrics().apply { setTo(resources.displayMetrics) }, allowFontScaling, maxFontSizeMultiplier, fallback.ascent, fallback.descent, context.assets, typefaces ?: AstryxTypefaces)
    val generation = ++buildGeneration
    requestedGeneration = generation
    if (content.length < OFF_MAIN_MIN_CHARS) {
      applyBuilt(SelectableTextBuild.build(inputs))
      return
    }
    // The build and its hand-back hold the view weakly: a view dropped mid-build is not kept alive (with its old text and
    // spans) until the build ends.
    val view = WeakReference(this)
    builder.execute {
      // Streaming into a large document asks for builds faster than they finish: only the newest is built (and none
      // for a view that is gone).
      if (view.get()?.let { it.requestedGeneration == generation } != true) return@execute
      val built =
          try {
            SelectableTextBuild.build(inputs)
          } catch (error: Throwable) {
            // As a build on the main thread would: the error surfaces there, view or not.
            mainThread.post { throw error }
            return@execute
          }
      // The main looper, not the view's post: a view not yet attached (React Native preallocates views before they
      // mount) would hold its post until it attaches; the text is set as soon as it is built.
      mainThread.post { view.get()?.let { if (generation == it.buildGeneration) it.applyBuilt(built) } }
    }
  }

  private fun applyBuilt(built: Built) {
    blocks = built.blocks
    val previousStart = selectionStart
    val previousEnd = selectionEnd
    // A text in a clipped list row can be laid out while unparented (no layout params): setText then threw in TextView's
    // relayout check (DetachedTextView).
    DetachedTextView.ensureLayoutParams(this)
    setText(built.text, BufferType.SPANNABLE)
    val length = built.text.length
    if (isSelectableText && previousStart in 0..length && previousEnd in 0..length && previousStart != previousEnd) {
      android.text.Selection.setSelection(this.text as android.text.Spannable, previousStart, previousEnd)
    }
    access.invalidateRoot()
    requestLayout()
    post { reportSize() }
  }

  // ---- Size --------------------------------------------------------------------------------------------------------

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    reportSize()
  }

  private fun reportSize() {
    val width = this.width
    if (width <= 0) return
    val laid = layout ?: return
    val height = if (text.isEmpty()) 0 else laid.height + paddingTop + paddingBottom
    if (width == reportedWidth && height == reportedHeight) return
    reportedWidth = width
    reportedHeight = height
    val density = resources.displayMetrics.density
    host.eventSink?.onSelectableTextContentSizeChange(width / density.toDouble(), ceil(height / density.toDouble()))
  }

  override fun scrollTo(x: Int, y: Int) {
    // Never scrolls: the wrapper sizes the view to its text, so a selection near an edge must not shift it.
    super.scrollTo(0, 0)
  }

  // ---- Selection ---------------------------------------------------------------------------------------------------

  override fun onSelectionChanged(selStart: Int, selEnd: Int) {
    super.onSelectionChanged(selStart, selEnd)
    if (!isSelectableText) return
    reportSelection(min(selStart, selEnd), max(selStart, selEnd))
  }

  private fun reportSelection(start: Int, end: Int) {
    var a = max(0, start)
    var b = max(0, end)
    if (a == b) {
      a = 0
      b = 0
    }
    if (a == reportedStart && b == reportedEnd) return
    reportedStart = a
    reportedEnd = b
    host.eventSink?.onSelectableTextSelectionChange(a, b)
  }

  internal fun selectRange(start: Int, end: Int) {
    if (!isSelectableText) return
    val length = text.length
    val a = start.coerceIn(0, length)
    val b = end.coerceIn(0, length)
    val spannable = text as? android.text.Spannable ?: return
    if (a == b) {
      android.text.Selection.removeSelection(spannable)
      reportSelection(0, 0)
    } else {
      android.text.Selection.setSelection(spannable, min(a, b), max(a, b))
      reportSelection(min(a, b), max(a, b))
    }
  }

  // ---- Links -------------------------------------------------------------------------------------------------------

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.x
        downY = event.y
        downAt = event.eventTime
      }
      MotionEvent.ACTION_UP -> {
        val isTap = abs(event.x - downX) < touchSlop && abs(event.y - downY) < touchSlop && event.eventTime - downAt < ViewConfiguration.getLongPressTimeout()
        if (isTap && selectionStart == selectionEnd) {
          linkAt(event.x, event.y)?.let { link ->
            emitLink(link)
            return true
          }
        }
      }
    }
    return super.onTouchEvent(event)
  }

  private fun linkAt(x: Float, y: Float): LinkSpan? {
    val laid = layout ?: return null
    val line = laid.getLineForVertical((y - totalPaddingTop + scrollY).toInt())
    val offset = laid.getOffsetForHorizontal(line, x - totalPaddingLeft + scrollX)
    val spanned = text as? Spanned ?: return null
    val left = laid.getLineLeft(line)
    val right = laid.getLineRight(line)
    if (x < left || x > right) return null
    return spanned.getSpans(offset, offset, LinkSpan::class.java).firstOrNull()
        ?: (if (offset > 0) spanned.getSpans(offset - 1, offset, LinkSpan::class.java).firstOrNull() else null)
  }

  private fun emitLink(link: LinkSpan) {
    host.eventSink?.onSelectableTextLinkPress(link.href, link.blockIndex)
  }

  // ---- Accessibility: one node per block ---------------------------------------------------------------------------

  override fun dispatchHoverEvent(event: MotionEvent): Boolean = access.dispatchHoverEvent(event) || super.dispatchHoverEvent(event)

  private inner class BlockAccessibility : ExploreByTouchHelper(this@AstryxSelectableText) {
    // The host itself reads nothing: TalkBack reads the blocks (the virtual nodes), not the whole document at once.
    override fun onPopulateNodeForHost(node: AccessibilityNodeInfoCompat) {
      node.text = null
      node.contentDescription = null
    }

    override fun getVirtualViewAt(x: Float, y: Float): Int {
      val laid = layout ?: return INVALID_ID
      val line = laid.getLineForVertical((y - totalPaddingTop).toInt())
      val offset = laid.getOffsetForHorizontal(line, x - totalPaddingLeft)
      val index = blocks.indexOfFirst { offset in it.start..it.end }
      return if (index >= 0) index else INVALID_ID
    }

    override fun getVisibleVirtualViews(virtualViewIds: MutableList<Int>) {
      blocks.forEachIndexed { index, block -> if (block.label.isNotEmpty()) virtualViewIds.add(index) }
    }

    // ExploreByTouchHelper requires bounds in parent coordinates (it derives the screen bounds from them).
    @Suppress("DEPRECATION")
    override fun onPopulateNodeForVirtualView(virtualViewId: Int, node: AccessibilityNodeInfoCompat) {
      val block = blocks.getOrNull(virtualViewId)
      if (block == null) {
        node.contentDescription = ""
        node.setBoundsInParent(Rect(0, 0, 1, 1))
        return
      }
      node.text = block.label
      node.className = "android.widget.TextView"
      node.isHeading = block.role == "heading"
      node.setBoundsInParent(boundsOf(block))
      block.links.forEachIndexed { linkIndex, link ->
        node.addAction(AccessibilityNodeInfoCompat.AccessibilityActionCompat(LINK_ACTION_BASE + linkIndex, "Open ${link.words.ifEmpty { link.href }}"))
      }
    }

    override fun onPerformActionForVirtualView(virtualViewId: Int, action: Int, arguments: Bundle?): Boolean {
      val block = blocks.getOrNull(virtualViewId) ?: return false
      val link = block.links.getOrNull(action - LINK_ACTION_BASE) ?: return false
      emitLink(link)
      return true
    }

    private fun boundsOf(block: LaidOutBlock): Rect {
      val laid = layout ?: return Rect(0, 0, width, max(1, height))
      val first = laid.getLineForOffset(block.start)
      val last = laid.getLineForOffset(max(block.start, block.end - 1))
      val top = laid.getLineTop(first) + totalPaddingTop
      val bottom = max(top + 1, laid.getLineBottom(last) + totalPaddingTop)
      return Rect(0, top, max(1, width), bottom)
    }
  }

  private companion object {
    const val LINK_ACTION_BASE = 0x41500

    /** A document whose content is this long or longer builds on the build thread (a shorter one sets its text at once). */
    const val OFF_MAIN_MIN_CHARS = 16_384

    /** Where a finished build is handed back. */
    val mainThread: Handler by lazy { Handler(Looper.getMainLooper()) }

    /** The build thread: one for every view (builds are short and in order; a newer one for a view drops an older one's result). */
    val builder: ExecutorService by lazy {
      Executors.newSingleThreadExecutor { task -> Thread(task, "AstryxSelectableText-build").apply { isDaemon = true } }
    }
  }
}

