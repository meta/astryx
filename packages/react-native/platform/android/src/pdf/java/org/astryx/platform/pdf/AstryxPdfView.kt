// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfView on Android: a local PDF drawn page by page with
// android.graphics.pdf.PdfRenderer in a view that scrolls, flings and zooms (Fabric component AstryxPdfView; spec
// src/specs/AstryxPdfViewNativeComponent.ts). Android has no system PDF view before androidx.pdf (a separate library,
// API 31+ and a Fragment), so the view is ours:
//
// - Layout: `continuous` stacks the pages vertically, each sized by `fit` (`width`: the view's width; `page`: the whole
//   page inside the view) with `pageGap` between them; `single` lays them side by side, one viewport each, and a release
//   snaps to the nearest page.
// - Zoom: pinch around the fingers (ScaleGestureDetector) between the fitted scale and `maxZoom` times it; a double tap
//   zooms to 2.5× there or back to fit. While a pinch runs the pages are drawn from their last bitmaps scaled; when it
//   ends, the visible pages are rendered again at the new scale (at most 2× the view's width in pixels per page, so a
//   deep zoom cannot ask for an unbounded bitmap; beyond that the page is drawn scaled up).
// - Rendering: the PDF views share one bounded render pool (PdfRenderPool.kt); each view's work runs in order on its
//   own lane of it, because a PdfRenderer is not thread-safe and opens one page at a time. Rendered pages go to one
//   process-wide LRU cache sized to an eighth of the app's heap (PdfPageCache.kt), keyed by document, page and width;
//   a view's entries are dropped when it detaches, reloads or is dropped. The open document passes between the main
//   thread and the lane through PdfDocumentSlot.kt (a release during an open closes what the open made).
// - Events: onPdfLoad {pageCount}, onPdfPageChange {page, pageCount} (the page under the viewport's centre),
//   onPdfScaleChange {scale} (a multiple of the fitted scale), onPdfError {reason, message}: `missing-file`,
//   `unreadable` (not a PDF, or PdfRenderer refused it), `locked` (password protected; PdfRenderer cannot open those
//   before API 35), `not-allowed` (a namespaced runtime's path outside its own files, or the pdf capability blocked).
// - Find (revision 2): on API 35+ `find(requestId, query, caseSensitive)` searches each page with
//   PdfRenderer.Page.searchText on the view's lane, one page per task (renders interleave), keeps every match (no
//   limit; PdfFindCursor.kt), draws them over the pages (the current one stronger) and scrolls to the first on or after
//   the page shown; `findStep` moves through them, wrapping; `clearFind` drops them. searchText has no case-sensitive
//   mode, so `caseSensitive` is `unsupported`, as is every find below API 35 (PdfRenderer has no text there) and
//   `presentFindNavigator` (Android has no system find bar). Each command is answered once by onPdfFindResult; a newer
//   find answers an older one still searching `superseded`; a step asked during a search waits for it; `clearFind` and
//   a new document send requestId 0.
// Not built: text selection, links, annotations and markup, password entry.
// Engine-neutral: this file names no React Native type; React Native's manager and events are AstryxPdfViewManager.kt.
package org.astryx.platform.pdf

import org.astryx.platform.seam.AstryxPdfViewEvents
import org.astryx.platform.seam.AstryxPdfViewHost
import org.astryx.platform.seam.AstryxPdfViewSeamFit
import org.astryx.platform.seam.AstryxPdfViewSeamDisplayMode
import org.astryx.platform.seam.AstryxPdfViewSeamColorScheme

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.widget.OverScroller
import java.io.File
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import org.astryx.platform.LogRedaction

/**
 * Public: the view `AstryxPdfViewManager` creates; its type is in that manager's public signature (React Native's
 * component contract). Another engine creates it with its own Context and drives it through [seamHost] (it sets the
 * event sink first) and its engine hooks ([mayOpen], [documentLabel]); its document goes when it leaves the window.
 */
@SuppressLint("ViewConstructor")
public class AstryxPdfView(context: Context) : View(context) {
  /**
   * Engine hook: whether the view may open a source, asked with the source URI on the view's render lane before the file
   * is opened; false answers `onPdfError` `not-allowed`. The engine that creates the view sets it once: React Native's
   * manager answers from the view's runtime (a namespaced runtime's opens only files it may read). Null (the default): any
   * `file://` or `content://` source the app itself may read, so an engine that runs untrusted projects sets it.
   */
  public var mayOpen: ((String) -> Boolean)? = null

  /** TalkBack's name for the document, read before the current page ("PDF" when null or empty). */
  public var documentLabel: String? = null
    set(value) {
      field = value
      describe()
    }

  // ----- Props -----
  internal var source: String? = null
  internal var initialPage = 0
  internal var fit = "width"
  internal var single = false
  internal var maxZoom = 4.0f
  internal var pageGapDp = 8.0f
  internal var dark = false

  /**
   * The component's seam host (platform/seam): its props and commands, each applied as this view always applied them. An
   * engine sets only changed props, then calls didUpdateProps once. A nested object, so this public class gains no
   * public supertype.
   */
  internal val host: AstryxPdfViewHost = Host()

  /** The view's engine-neutral seam host ([AstryxPdfViewHost]): another engine sets its event sink, props and commands here. */
  public val seamHost: AstryxPdfViewHost
    get() = host

  private inner class Host : AstryxPdfViewHost {
    override var eventSink: AstryxPdfViewEvents? = null

    override var source: String? = null
      set(value) {
        field = value
        this@AstryxPdfView.source = value?.takeIf { it.isNotEmpty() }
      }

    override var initialPage: Int = 0
      set(value) {
        field = value
        this@AstryxPdfView.initialPage = max(0, value)
      }

    override var fit: AstryxPdfViewSeamFit = AstryxPdfViewSeamFit.WIDTH
      set(value) {
        field = value
        this@AstryxPdfView.fit = if (value == AstryxPdfViewSeamFit.PAGE) "page" else "width"
      }

    override var displayMode: AstryxPdfViewSeamDisplayMode = AstryxPdfViewSeamDisplayMode.CONTINUOUS
      set(value) {
        field = value
        single = value == AstryxPdfViewSeamDisplayMode.SINGLE
      }

    override var maxZoom: Double = 4.0
      set(value) {
        field = value
        this@AstryxPdfView.maxZoom = max(1.0, value).toFloat()
      }

    override var pageGap: Double = 8.0
      set(value) {
        field = value
        pageGapDp = max(0.0, value).toFloat()
      }

    override var colorScheme: AstryxPdfViewSeamColorScheme = AstryxPdfViewSeamColorScheme.LIGHT
      set(value) {
        field = value
        dark = value == AstryxPdfViewSeamColorScheme.DARK
      }

    /** iOS 16+'s system find bar; Android has none (revision 2): kept and ignored. */
    override var isFindInteractionEnabled: Boolean = true

    override fun goToPage(page: Int, animated: Boolean) = this@AstryxPdfView.goToPage(page, animated)

    override fun resetZoom(animated: Boolean) = this@AstryxPdfView.resetZoom(animated)

    override fun find(requestId: Int, query: String, caseSensitive: Boolean) = this@AstryxPdfView.find(requestId, query, caseSensitive)

    override fun findStep(requestId: Int, forward: Boolean) = this@AstryxPdfView.findStep(requestId, forward)

    override fun clearFind(requestId: Int) = this@AstryxPdfView.clearFind(requestId)

    override fun presentFindNavigator(requestId: Int) = this@AstryxPdfView.presentFindNavigator(requestId)

    override fun didUpdateProps() = afterProps()
  }

  // ----- Document state (main thread) -----
  private var loadedSource: String? = null
  private var pageSizes: List<Pair<Float, Float>> = emptyList()
  private var lastPage = -1
  private var lastZoom = 1.0f

  // ----- Viewport -----
  private var fitted = 1.0f
  private var zoom = 1.0f
  private var scrollXf = 0f
  private var scrollYf = 0f
  private val scroller = OverScroller(context)
  private val main = Handler(Looper.getMainLooper())

  // ----- Rendering (the view's lane of the shared pool) -----
  private val lane = AstryxPdfRenderPool.shared.lane()
  // The open document and its descriptor, handed between the lane's open and the main thread's load or release under
  // one lock with a generation check (PdfDocumentSlot.kt): a release during an open closes what the open made.
  private val slot = PdfDocumentSlot<PdfRenderer, ParcelFileDescriptor>()
  private val cache = AstryxPdfPageCache.shared
  private var document = AstryxPdfPageCache.newDocument()
  private val pending = HashSet<Int>()
  private val pagePaint = Paint().apply { color = Color.WHITE }
  private val bitmapPaint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val rect = RectF()

  // ----- Find (main thread; the search runs on the lane) -----
  private var findCursor: PdfFindCursor? = null
  // Each match's bounds in page points (top-left origin), by match index.
  private var findBounds: List<List<RectF>> = emptyList()
  // Read on the lane too: a superseded search stops at its next page.
  @Volatile private var findGeneration = 0
  private var searchingRequestId = 0
  private var searching = false
  private val queuedSteps = ArrayList<Pair<Int, Boolean>>()
  private val matchPaint = Paint().apply { color = Color.argb(90, 255, 214, 10) }
  private val currentMatchPaint = Paint().apply { color = Color.argb(150, 255, 149, 0) }
  private val matchRect = RectF()

  private val gap: Float
    get() = pageGapDp * resources.displayMetrics.density

  internal fun afterProps() {
    setBackgroundColor(if (dark) Color.BLACK else Color.rgb(242, 242, 247))
    val layout = listOf(fit, single, maxZoom, pageGapDp)
    val layoutChanged = layout != appliedLayout
    appliedLayout = layout
    if (source != loadedSource) {
      loadedSource = source
      load()
    } else if (layoutChanged) {
      // Only a layout prop resets the zoom: any other transaction (the colour scheme, a re-render) keeps the reader's place.
      relayout(keepZoom = false)
    }
  }

  private var appliedLayout: List<Any> = emptyList()

  // ----- Loading -----

  private fun load() {
    resetFind(report = true)
    val previous = slot.take()
    val token = previous.token
    pageSizes = emptyList()
    lastPage = -1
    zoom = 1f
    scrollXf = 0f
    scrollYf = 0f
    cache.dropDocument(document)
    document = AstryxPdfPageCache.newDocument()
    pending.clear()
    invalidate()
    val target = source
    if (target == null) {
      // No source: the previous document closes on the lane; its queued renders are dropped.
      if (previous.document != null || previous.descriptor != null) lane.drain { close(previous.document, previous.descriptor) }
      return
    }
    // Queued renders of the previous document are dropped; its renderer closes before the new one opens.
    lane.drain {
      close(previous.document, previous.descriptor)
      var fd: ParcelFileDescriptor? = null
      val opened =
          try {
            val uri = Uri.parse(target)
            // A namespaced runtime's view opens only files it may read (the creating engine decides: [mayOpen]).
            if (mayOpen?.invoke(target) == false) {
              return@drain post(token) { emitError("not-allowed", "This project may not read that file") }
            }
            val descriptorOpened =
                when (uri.scheme) {
                  "file" -> {
                    val file = File(uri.path ?: "")
                    if (!file.isFile) return@drain post(token) { emitError("missing-file", "No file at ${file.name}") }
                    ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                  }
                  "content" -> context.contentResolver.openFileDescriptor(uri, "r")
                  else -> null
                } ?: return@drain post(token) { emitError("missing-file", "source must be a file:// or content:// URI") }
            fd = descriptorOpened
            PdfRenderer(descriptorOpened)
          } catch (error: SecurityException) {
            close(null, fd)
            return@drain post(token) { emitError("locked", "The document needs a password") }
          } catch (error: Exception) {
            close(null, fd)
            return@drain post(token) { emitError("unreadable", LogRedaction.result(error.message ?: "Not a PDF document")) }
          }
      val sizes =
          try {
            (0 until opened.pageCount).map { index ->
              opened.openPage(index).use { page -> page.width.toFloat() to page.height.toFloat() }
            }
          } catch (error: Exception) {
            close(opened, fd)
            return@drain post(token) { emitError("unreadable", LogRedaction.result(error.message ?: "Not a PDF document")) }
          }
      // Released or reloaded while opening: this document is nobody's now.
      if (!slot.handOver(token, opened, fd)) return@drain close(opened, fd)
      post(token) {
        pageSizes = sizes
        relayout(keepZoom = false)
        if (initialPage > 0) goToPage(initialPage, animated = false)
        host.eventSink?.onPdfLoad(sizes.size)
        reportPage()
      }
    }
  }

  private fun post(token: Int, block: () -> Unit) {
    main.post { if (token == slot.token) block() }
  }

  /** Closes a document and its descriptor (on the lane, after any render using them). */
  private fun close(pdf: PdfRenderer?, fd: ParcelFileDescriptor?) {
    try {
      pdf?.close()
    } catch (error: Exception) {}
    try {
      fd?.close()
    } catch (error: Exception) {}
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    release()
  }

  /**
   * Detached or dropped: pending renders are discarded, the document is taken from the view at once (so a re-attach
   * reloads instead of finding a renderer about to close) and closed on the lane after the render in flight, and the
   * cache forgets this document.
   */
  internal fun release() {
    val previous = slot.release()
    pending.clear()
    lane.drain { close(previous.document, previous.descriptor) }
    cache.dropDocument(document)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // Only after a release: Fabric's first load runs before the attach, and that open must not be started twice.
    if (slot.needsReload && loadedSource != null) load()
  }

  // ----- Layout -----

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    relayout(keepZoom = true)
  }

  /** The scale (px per PDF point) at which the widest page fits by `fit`. */
  private fun fittedScale(): Float {
    if (pageSizes.isEmpty() || width == 0 || height == 0) return 1f
    val (pw, ph) = pageSizes.maxByOrNull { it.first } ?: return 1f
    val across = width / pw
    return if (fit == "page") min(across, height / ph) else across
  }

  private fun relayout(keepZoom: Boolean) {
    fitted = fittedScale()
    if (!keepZoom) zoom = 1f
    zoom = zoom.coerceIn(1f, maxZoom)
    clampScroll()
    // The pages keep drawing at their last width, scaled, until each is rendered again at the new one (onDraw).
    invalidate()
  }

  private val scale: Float
    get() = fitted * zoom

  /** Page frames in content pixels. */
  private fun frame(index: Int, out: RectF) {
    val (pw, ph) = pageSizes[index]
    val w = pw * scale
    val h = ph * scale
    if (single) {
      val slot = width * zoom
      val left = index * slot + max(0f, (slot - w) / 2)
      val top = max(0f, (height * zoom - h) / 2)
      out.set(left, top, left + w, top + h)
    } else {
      val top = tops()[index]
      val left = max(0f, (width - w) / 2)
      out.set(left, top, left + w, top + h)
    }
  }

  private var topsKey = Float.NaN
  private var topsCache = FloatArray(0)

  /** Each page's top in continuous layout at the current scale (prefix sums, rebuilt when the scale or gap changes). */
  private fun tops(): FloatArray {
    val key = scale * 1000f + gap
    if (key == topsKey && topsCache.size == pageSizes.size) return topsCache
    val out = FloatArray(pageSizes.size)
    var top = gap
    for (i in pageSizes.indices) {
      out[i] = top
      top += pageSizes[i].second * scale + gap
    }
    topsKey = key
    topsCache = out
    return out
  }

  private fun contentWidth(): Float =
      if (single) pageSizes.size * width * zoom else max(width.toFloat(), (pageSizes.maxOfOrNull { it.first } ?: 0f) * scale)

  private fun contentHeight(): Float =
      if (single) max(height.toFloat(), height * zoom) else pageSizes.fold(gap) { sum, size -> sum + size.second * scale + gap }

  private fun clampScroll() {
    scrollXf = scrollXf.coerceIn(0f, max(0f, contentWidth() - width))
    scrollYf = scrollYf.coerceIn(0f, max(0f, contentHeight() - height))
  }

  // ----- Drawing -----

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (pageSizes.isEmpty()) return
    val viewport = RectF(scrollXf, scrollYf, scrollXf + width, scrollYf + height)
    for (index in pageSizes.indices) {
      frame(index, rect)
      if (!RectF.intersects(rect, viewport)) continue
      rect.offset(-scrollXf, -scrollYf)
      canvas.drawRect(rect, pagePaint)
      val cached = cache.latest(document, index)
      if (cached != null) canvas.drawBitmap(cached.second, null, rect, bitmapPaint)
      drawMatches(canvas, index, rect)
      if (cached == null || abs(cached.first.width - targetWidth(index)) > 2) requestRender(index)
    }
  }

  private fun targetWidth(index: Int): Int = min((pageSizes[index].first * scale).roundToInt(), width * 2).coerceAtLeast(1)

  private fun requestRender(index: Int) {
    if (pinching || !pending.add(index)) return
    val token = slot.token
    val targetW = targetWidth(index)
    val (pw, ph) = pageSizes[index]
    val targetH = (targetW * ph / pw).roundToInt().coerceAtLeast(1)
    val key = PdfPageKey(document, index, targetW)
    lane.execute {
      // A release that follows is queued behind this task on the lane, so the document stays open until the page is
      // drawn. Always posts, so `pending` clears even when the document is gone.
      val pdf = slot.current(token)
      val bitmap =
          try {
            if (pdf == null) null
            else
                Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888).also { out ->
                  out.eraseColor(Color.WHITE)
                  pdf.openPage(index).use { page -> page.render(out, Rect(0, 0, targetW, targetH), null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY) }
                }
          } catch (error: Throwable) {
            null
          }
      main.post {
        pending.remove(index)
        if (token != slot.token || bitmap == null) return@post
        cache.put(key, bitmap)
        invalidate()
      }
    }
  }

  // ----- Gestures -----

  private var pinching = false

  private val scaleDetector =
      ScaleGestureDetector(
          context,
          object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
              pinching = true
              parent?.requestDisallowInterceptTouchEvent(true)
              return true
            }

            override fun onScale(detector: ScaleGestureDetector): Boolean {
              zoomAround(zoom * detector.scaleFactor, detector.focusX, detector.focusY)
              return true
            }

            override fun onScaleEnd(detector: ScaleGestureDetector) {
              pinching = false
              invalidate()
            }
          })

  private val gestureDetector =
      GestureDetector(
          context,
          object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent): Boolean {
              scroller.forceFinished(true)
              return true
            }

            override fun onScroll(e1: MotionEvent?, e2: MotionEvent, dx: Float, dy: Float): Boolean {
              if (pinching) return true
              // At the top or bottom edge, a drag further that way belongs to the scrolling page around the view.
              val vertical = abs(dy) > abs(dx)
              val atEdge = (dy < 0 && scrollYf <= 0f) || (dy > 0 && scrollYf >= max(0f, contentHeight() - height))
              if (vertical && atEdge) {
                parent?.requestDisallowInterceptTouchEvent(false)
                return false
              }
              scrollXf += dx
              scrollYf += dy
              clampScroll()
              invalidate()
              reportPage()
              return true
            }

            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
              if (single && zoom <= 1.01f) {
                snapTo(currentPage() + if (vx < 0) 1 else if (vx > 0) -1 else 0)
                return true
              }
              scroller.fling(scrollXf.toInt(), scrollYf.toInt(), -vx.toInt(), -vy.toInt(), 0, max(0f, contentWidth() - width).toInt(), 0, max(0f, contentHeight() - height).toInt())
              postInvalidateOnAnimation()
              return true
            }

            override fun onDoubleTap(e: MotionEvent): Boolean {
              animateZoom(if (zoom > 1.01f) 1f else min(2.5f, maxZoom), e.x, e.y)
              return true
            }
          })

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    // Claim the gesture before a scrolling parent does: a parent intercepts a drag as soon as it passes the touch slop,
    // which is before the gesture detector's first onScroll (measured: in a ScrollView the pages never moved). onScroll
    // hands a drag past the top or bottom edge back.
    if (event.actionMasked == MotionEvent.ACTION_DOWN) parent?.requestDisallowInterceptTouchEvent(true)
    scaleDetector.onTouchEvent(event)
    gestureDetector.onTouchEvent(event)
    if ((event.actionMasked == MotionEvent.ACTION_UP || event.actionMasked == MotionEvent.ACTION_CANCEL) && single && zoom <= 1.01f && scroller.isFinished) {
      snapTo(currentPage())
    }
    return true
  }

  override fun computeScroll() {
    if (scroller.computeScrollOffset()) {
      scrollXf = scroller.currX.toFloat()
      scrollYf = scroller.currY.toFloat()
      clampScroll()
      reportPage()
      postInvalidateOnAnimation()
    }
  }

  private fun zoomAround(next: Float, fx: Float, fy: Float) {
    val clamped = next.coerceIn(1f, maxZoom)
    if (clamped == zoom) return
    // Keep the content point under the focus where it is.
    val contentX = (scrollXf + fx) / zoom
    val contentY = (scrollYf + fy) / zoom
    zoom = clamped
    scrollXf = contentX * zoom - fx
    scrollYf = contentY * zoom - fy
    clampScroll()
    invalidate()
    reportScale()
  }

  private fun animateZoom(target: Float, fx: Float, fy: Float) {
    val start = zoom
    val started = System.nanoTime()
    val step =
        object : Runnable {
          override fun run() {
            val t = min(1f, (System.nanoTime() - started) / 250_000_000f)
            val eased = 1 - (1 - t) * (1 - t)
            pinching = t < 1f
            zoomAround(start + (target - start) * eased, fx, fy)
            if (t < 1f) postOnAnimation(this) else invalidate()
          }
        }
    postOnAnimation(step)
  }

  private fun snapTo(page: Int) {
    if (pageSizes.isEmpty()) return
    val index = page.coerceIn(0, pageSizes.size - 1)
    scroller.startScroll(scrollXf.toInt(), scrollYf.toInt(), (index * width * zoom - scrollXf).toInt(), 0, 250)
    postInvalidateOnAnimation()
  }

  // ----- Commands -----

  internal fun goToPage(page: Int, animated: Boolean) {
    if (pageSizes.isEmpty()) return
    val index = page.coerceIn(0, pageSizes.size - 1)
    frame(index, rect)
    val targetX = if (single) index * width * zoom else scrollXf
    val targetY = if (single) scrollYf else rect.top - gap
    if (animated) {
      scroller.startScroll(scrollXf.toInt(), scrollYf.toInt(), (targetX - scrollXf).toInt(), (targetY - scrollYf).toInt(), 300)
      postInvalidateOnAnimation()
    } else {
      scroller.forceFinished(true)
      scrollXf = targetX
      scrollYf = targetY
      clampScroll()
      invalidate()
      reportPage()
    }
  }

  internal fun resetZoom(animated: Boolean) {
    if (animated) animateZoom(1f, width / 2f, height / 2f) else zoomAround(1f, width / 2f, height / 2f)
  }

  // ----- Find (revision 2) -----

  /** The matches on `page`, drawn over its frame (`frame`, in view pixels): every match, the current one stronger. */
  private fun drawMatches(canvas: Canvas, page: Int, frame: RectF) {
    val cursor = findCursor ?: return
    if (cursor.count == 0) return
    val (pw, _) = pageSizes[page]
    val s = frame.width() / pw
    for (match in findBounds.indices) {
      val bounds = findBounds[match]
      if (bounds.isEmpty() || matchPage(match) != page) continue
      val paint = if (match == cursor.index) currentMatchPaint else matchPaint
      for (box in bounds) {
        matchRect.set(frame.left + box.left * s, frame.top + box.top * s, frame.left + box.right * s, frame.top + box.bottom * s)
        canvas.drawRect(matchRect, paint)
      }
    }
  }

  private var matchPages = IntArray(0)

  private fun matchPage(match: Int): Int = matchPages[match]

  private fun answerFind(requestId: Int, status: String, reason: String = "", message: String = "") {
    val cursor = findCursor
    host.eventSink?.onPdfFindResult(requestId, status, reason, message, cursor?.query ?: "", cursor?.count ?: 0, cursor?.index ?: -1, cursor?.pageIndex ?: -1)
  }

  /** Ends any find: a search in flight is answered `superseded`, queued steps the empty state; with `report`, requestId 0. */
  private fun resetFind(report: Boolean) {
    val hadFind = findCursor != null || searching
    findGeneration++
    if (searching) {
      searching = false
      answerFind(searchingRequestId, "error", "superseded", "A newer find replaced it")
    }
    findCursor = null
    findBounds = emptyList()
    matchPages = IntArray(0)
    val steps = ArrayList(queuedSteps)
    queuedSteps.clear()
    for ((requestId, _) in steps) answerFind(requestId, "ok")
    invalidate()
    if (report && hadFind) answerFind(0, "ok")
  }

  internal fun find(requestId: Int, query: String?, caseSensitive: Boolean) {
    if (query.isNullOrEmpty()) return answerFind(requestId, "error", "invalid-option", "The query is empty")
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
      return answerFind(requestId, "error", "unsupported", "PDF text search needs Android 15 (API 35); PdfRenderer has no text before it")
    }
    if (caseSensitive) return answerFind(requestId, "error", "unsupported", "Android's PDF text search has no case-sensitive mode")
    if (pageSizes.isEmpty()) return answerFind(requestId, "error", "not-loaded", "No document is shown")
    if (searching) answerFind(searchingRequestId, "error", "superseded", "A newer find replaced it")
    val generation = ++findGeneration
    searching = true
    searchingRequestId = requestId
    val token = slot.token
    val pageCount = pageSizes.size
    val pages = ArrayList<Int>()
    val bounds = ArrayList<List<RectF>>()
    // One lane task per page, so the visible pages' renders interleave with a long document's search.
    for (page in 0 until pageCount) {
      lane.execute {
        val pdf = slot.current(token) ?: return@execute
        if (generation != findGeneration) return@execute
        val found =
            try {
              pdf.openPage(page).use { opened -> searchPage(opened, query) }
            } catch (error: Throwable) {
              emptyList()
            }
        synchronized(pages) {
          for (match in found) {
            pages.add(page)
            bounds.add(match)
          }
        }
        if (page == pageCount - 1) {
          val donePages = synchronized(pages) { pages.toIntArray() }
          val doneBounds = synchronized(pages) { ArrayList(bounds) }
          main.post {
            if (generation != findGeneration || token != slot.token) return@post
            finishFind(requestId, query, donePages, doneBounds)
          }
        }
      }
    }
  }

  /** One page's matches, each as its bounds in page points (a match can span lines). API 35+. */
  @androidx.annotation.RequiresApi(Build.VERSION_CODES.VANILLA_ICE_CREAM)
  private fun searchPage(page: PdfRenderer.Page, query: String): List<List<RectF>> = page.searchText(query).map { match -> match.bounds.map { RectF(it) } }

  private fun finishFind(requestId: Int, query: String, pages: IntArray, bounds: List<List<RectF>>) {
    searching = false
    val cursor = PdfFindCursor(query, pages, currentPage())
    findCursor = cursor
    findBounds = bounds
    matchPages = pages
    showCurrentMatch()
    answerFind(requestId, "ok")
    val steps = ArrayList(queuedSteps)
    queuedSteps.clear()
    for ((stepId, forward) in steps) findStep(stepId, forward)
  }

  /** Scrolls the current match into view (a third from the top in continuous mode; its page in single mode). */
  private fun showCurrentMatch() {
    invalidate()
    val cursor = findCursor ?: return
    if (cursor.index < 0) return
    val page = cursor.pageIndex
    if (single) return snapTo(page)
    frame(page, rect)
    val box = findBounds[cursor.index].firstOrNull()
    val targetY = if (box == null) rect.top - gap else rect.top + box.top * scale - height / 3f
    scroller.forceFinished(true)
    scroller.startScroll(scrollXf.toInt(), scrollYf.toInt(), 0, (targetY.coerceIn(0f, max(0f, contentHeight() - height)) - scrollYf).toInt(), 250)
    postInvalidateOnAnimation()
  }

  internal fun findStep(requestId: Int, forward: Boolean) {
    if (searching) {
      queuedSteps.add(requestId to forward)
      return
    }
    findCursor?.let {
      it.step(forward)
      showCurrentMatch()
    }
    answerFind(requestId, "ok")
  }

  internal fun clearFind(requestId: Int) {
    val hadFind = findCursor != null || searching
    resetFind(report = false)
    if (requestId != 0 || hadFind) answerFind(requestId, "ok")
  }

  internal fun presentFindNavigator(requestId: Int) {
    answerFind(requestId, "error", "unsupported", "Android has no system find bar")
  }

  // ----- Events -----

  private fun currentPage(): Int {
    if (pageSizes.isEmpty()) return 0
    val cx = scrollXf + width / 2f
    val cy = scrollYf + height / 2f
    for (index in pageSizes.indices) {
      frame(index, rect)
      if (single && cx < rect.right + width * zoom / 2) return index
      if (!single && cy < rect.bottom + gap) return index
    }
    return pageSizes.size - 1
  }

  private fun reportPage() {
    if (pageSizes.isEmpty()) return
    val page = currentPage()
    if (page == lastPage) return
    lastPage = page
    describe()
    host.eventSink?.onPdfPageChange(page, pageSizes.size)
  }

  /** TalkBack: the `accessibilityLabel` prop (default "PDF") and the current page. */
  internal fun describe() {
    val label = documentLabel?.takeIf { it.isNotEmpty() } ?: "PDF"
    contentDescription = if (pageSizes.isEmpty()) label else "$label, page ${max(0, lastPage) + 1} of ${pageSizes.size}"
  }

  private fun reportScale() {
    if (abs(zoom - lastZoom) < 0.01f) return
    lastZoom = zoom
    host.eventSink?.onPdfScaleChange(zoom.toDouble())
  }

  private fun emitError(reason: String, message: String) {
    host.eventSink?.onPdfError(reason, message)
  }
}
