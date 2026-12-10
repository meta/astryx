// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.selectableText

import android.text.Selection
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.AbsoluteSizeSpan
import android.text.style.ForegroundColorSpan
import android.os.Looper
import android.util.Log
import android.util.Printer
import android.view.ContextThemeWrapper
import android.view.View
import android.view.View.MeasureSpec
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The selectable text's rebuild on a device's own text framework (the JVM has no android.text): a code fence of 1,000,
 * 5,000 and 20,000 lines (four coloured monospace runs a line: one measured-style span, a colour span each, a line box) set as the view's
 * content, built (on the build thread when large), set and measured at a phone's width — the path React Native's
 * preallocateView starts. The main thread's share is timed from the main looper's dispatch log. Its time ∝ nᵏ (k: the least-squares
 * slope of log time on log size) must keep k under 1.5, between linear (1) and the run-by-run appends this replaced (≈2,
 * a 26 s freeze at 20,000 lines on a debug emulator). No absolute threshold: the device's speed does not matter, the shape
 * does.
 *
 *   ./gradlew :astryxdesign_react-native:connectedDebugAndroidTest   (an emulator or device attached)
 *
 * Times are logged (tag AstryxSelectableTextScaling) for a report; the old shape is timed beside it at 1,000 to 4,000
 * lines for comparison (logged, not asserted: it is the framework's cost, not this view's).
 */
internal class AstryxSelectableTextScalingTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private val context = ContextThemeWrapper(instrumentation.targetContext, androidx.appcompat.R.style.Theme_AppCompat_Light)

  /** The view's content for a fence of `lines` lines (wire version 1, src/selectableText/content.ts) and its text length. */
  private fun fence(lines: Int): Pair<String, Int> {
    val colours = longArrayOf(0xFF0033B3, 0xFF000000, 0xFF871094, 0xFF067D17)
    val blocks = StringBuilder()
    var length = 0
    for (line in 0 until lines) {
      if (line > 0) blocks.append(',')
      val texts = arrayOf("  const ", "value$line", " = ", "\"line $line of the fence\";")
      blocks.append("{\"role\":\"paragraph\",\"lineHeight\":18,\"runs\":[")
      texts.forEachIndexed { run, text ->
        if (run > 0) blocks.append(',')
        blocks.append("{\"text\":").append(JSONObject.quote(text)).append(",\"fontSize\":13,\"fontFamily\":\"monospace\",\"color\":").append(colours[run]).append('}')
        length += text.length
      }
      blocks.append("]}")
    }
    return "{\"blocks\":[$blocks]}" to length + (lines - 1)
  }

  /** A fresh view as a parent would hold it (a TextView whose layout changes reads its layout params). */
  private fun newView(): AstryxSelectableText = AstryxSelectableText(context).apply { layoutParams = ViewGroup.LayoutParams(1080, ViewGroup.LayoutParams.WRAP_CONTENT) }

  /** One content set on a fresh view and measured: the main thread's busy time and the time until it was laid out, ms. */
  private class Timing(val uiMs: Double, val readyMs: Double, val measureMs: Double)

  /** The main looper's busy time, from its dispatch log (">>>>> Dispatching" … "<<<<< Finished"). */
  private class MainBusy : Printer {
    @Volatile var busyNs = 0L
    private var since = 0L

    override fun println(line: String) {
      if (line.startsWith(">>>>>")) since = System.nanoTime()
      else if (line.startsWith("<<<<<") && since != 0L) {
        busyNs += System.nanoTime() - since
        since = 0L
      }
    }
  }

  /**
   * Sets `content` on a fresh view, waits for its text (a large document builds on the build thread), and measures it at
   * 1080 px wide. The main thread's time is every main-looper dispatch meanwhile: the props, the text set, the measure.
   */
  private fun timeRebuild(content: String, expectedLength: Int): Timing {
    val busy = MainBusy()
    Looper.getMainLooper().setMessageLogging(busy)
    var view: AstryxSelectableText? = null
    val started = System.nanoTime()
    instrumentation.runOnMainSync {
      view = newView().also {
        it.content = content
        it.afterProps()
      }
    }
    var length = -1
    val deadline = System.nanoTime() + 120_000_000_000L
    while (System.nanoTime() < deadline) {
      instrumentation.runOnMainSync { length = view!!.text.length }
      if (length == expectedLength) break
      Thread.sleep(5)
    }
    val ready = (System.nanoTime() - started) / 1e6
    var measureMs = 0.0
    var kept = false
    var height = 0
    instrumentation.runOnMainSync {
      val measureStarted = System.nanoTime()
      view!!.measure(MeasureSpec.makeMeasureSpec(1080, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED))
      measureMs = (System.nanoTime() - measureStarted) / 1e6
      kept = view!!.text is SpannableStringBuilder
      height = view!!.measuredHeight
    }
    // runOnMainSync returns once its runnable ran, before the looper logs that dispatch's end: one more (empty) message
    // makes sure the measure's dispatch was counted.
    instrumentation.runOnMainSync {}
    Looper.getMainLooper().setMessageLogging(null)
    assertEquals(expectedLength, length)
    assertTrue("the view's text keeps the built spans (no copy into a SpannableString)", kept)
    assertTrue(height > 0)
    return Timing(busy.busyNs / 1e6, ready + measureMs, measureMs)
  }

  /** The least-squares slope of log(time) on log(size): time ∝ size^k. */
  private fun growthExponent(sizes: IntArray, times: List<Double>): Double {
    val xs = sizes.map { Math.log(it.toDouble()) }
    val ys = times.map { Math.log(it) }
    val mx = xs.average()
    val my = ys.average()
    return xs.indices.sumOf { (xs[it] - mx) * (ys[it] - my) } / xs.indices.sumOf { (xs[it] - mx) * (xs[it] - mx) }
  }

  private fun perDoubling(sizes: IntArray, perLine: List<Double>, i: Int): Double {
    val doublings = Math.log(sizes[i].toDouble() / sizes[i - 1]) / Math.log(2.0)
    return Math.pow(perLine[i] / perLine[i - 1], 1 / doublings)
  }

  @Test
  fun aLongFenceRebuildsInTimeLinearInItsLines() {
    val sizes = intArrayOf(1_000, 5_000, 20_000)
    val contents = sizes.map { fence(it) }
    repeat(2) { timeRebuild(contents[0].first, contents[0].second) }
    // Per size, the round with the least main-thread time.
    val best = sizes.indices.map { i -> (0 until if (sizes[i] >= 20_000) 2 else 3).map { timeRebuild(contents[i].first, contents[i].second) }.minByOrNull { it.uiMs }!! }
    for (i in sizes.indices) {
      val t = best[i]
      Log.i(TAG, "${sizes[i]} lines: UI thread ${"%.1f".format(t.uiMs)} ms (measure ${"%.1f".format(t.measureMs)}), laid out after ${"%.1f".format(t.readyMs)} ms")
    }
    val uiPerLine = best.indices.map { best[it].uiMs / sizes[it] }
    for (i in 1 until sizes.size) Log.i(TAG, "${sizes[i - 1]} → ${sizes[i]} lines: UI time per line ×${"%.2f".format(perDoubling(sizes, uiPerLine, i))} per doubling")
    val k = growthExponent(sizes, best.map { it.uiMs })
    val kReady = growthExponent(sizes, best.map { it.readyMs })
    Log.i(TAG, "growth exponent k = ${"%.2f".format(k)} on the UI thread, ${"%.2f".format(kReady)} until laid out (linear 1, quadratic 2)")
    assertTrue("UI time grows as n^${"%.2f".format(k)} over ${sizes.joinToString()} lines (${best.map { "%.1f".format(it.uiMs) }} ms)", k < 1.5)
    assertTrue("the time until laid out grows as n^${"%.2f".format(kReady)} (${best.map { "%.1f".format(it.readyMs) }} ms)", kReady < 1.5)
  }

  /** Polls (from the test thread) until the view's text is `length` long; returns every length seen meanwhile. */
  private fun awaitLength(view: AstryxSelectableText, length: Int): List<Int> {
    val seen = ArrayList<Int>()
    val deadline = System.nanoTime() + 60_000_000_000L
    while (System.nanoTime() < deadline) {
      var now = -1
      instrumentation.runOnMainSync { now = view.text.length }
      if (seen.lastOrNull() != now) seen.add(now)
      if (now == length) return seen
      Thread.sleep(5)
    }
    return seen
  }

  @Test
  fun anAsyncBuildKeepsTheSelectionAndRefreshesAccessibility() {
    // 2,000 lines is far past the inline threshold: both contents build on the build thread.
    val (first, firstLength) = fence(2_000)
    val (second, secondLength) = fence(2_001)
    var view: AstryxSelectableText? = null
    instrumentation.runOnMainSync {
      view = newView().also {
        it.content = first
        it.afterProps()
      }
    }
    assertEquals(firstLength, awaitLength(view!!, firstLength).last())
    instrumentation.runOnMainSync { Selection.setSelection(view!!.text as Spannable, 10, 20) }
    instrumentation.runOnMainSync {
      view!!.content = second
      view!!.afterProps()
    }
    assertEquals(secondLength, awaitLength(view!!, secondLength).last())
    var selection = ""
    var children = -1
    instrumentation.runOnMainSync {
      selection = "${view!!.selectionStart}-${view!!.selectionEnd}"
      children = view!!.accessibilityNodeProvider?.createAccessibilityNodeInfo(View.NO_ID)?.childCount ?: -1
    }
    assertEquals("the selection is kept across an async apply", "10-20", selection)
    assertEquals("accessibility lists the new text's blocks", 2_001, children)
  }

  @Test
  fun streamingIntoALargeDocumentNeverShowsOlderText() {
    // Five ever-longer contents, one right after another (a stream): the view's text only grows, and ends at the last.
    val contents = (0 until 5).map { fence(2_000 + it * 50) }
    var view: AstryxSelectableText? = null
    instrumentation.runOnMainSync { view = newView() }
    for ((content, _) in contents) {
      instrumentation.runOnMainSync {
        view!!.content = content
        view!!.afterProps()
      }
    }
    val seen = awaitLength(view!!, contents.last().second)
    assertEquals(contents.last().second, seen.last())
    assertEquals("the text never goes back to an older content: $seen", seen.sorted(), seen)
  }

  @Test
  fun aNewerContentWinsOverABuildStillRunning() {
    val (large, _) = fence(20_000)
    val small = "{\"blocks\":[{\"runs\":[{\"text\":\"Newer\",\"fontSize\":17}]}]}"
    var view: AstryxSelectableText? = null
    instrumentation.runOnMainSync {
      view = newView().also {
        it.content = large
        it.afterProps()
        // Before the large build is done: a short content, set at once.
        it.content = small
        it.afterProps()
      }
    }
    var text = ""
    instrumentation.runOnMainSync { text = view!!.text.toString() }
    assertEquals("Newer", text)
    // The large build finishes later and is dropped.
    Thread.sleep(8_000)
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { text = view!!.text.toString() }
    assertEquals("Newer", text)
  }

  /** The replaced shape: one SpannableStringBuilder appended to run by run, three spans a run and one a line. */
  private fun appendRunByRun(lines: Int): Double {
    val started = System.nanoTime()
    val text = SpannableStringBuilder()
    for (line in 0 until lines) {
      val lineStart = text.length
      for (run in arrayOf("  const ", "value$line", " = ", "\"line $line of the fence\";")) {
        val start = text.length
        text.append(run)
        text.setSpan(AbsoluteSizeSpan(13), start, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        text.setSpan(ForegroundColorSpan(0), start, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        text.setSpan(AbsoluteSizeSpan(14), start, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      }
      if (line < lines - 1) text.append('\n')
      text.setSpan(AbsoluteSizeSpan(15), lineStart, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
    return (System.nanoTime() - started) / 1e6
  }

  @Test
  fun theReplacedShapeIsTimedForComparison() {
    val sizes = intArrayOf(1_000, 2_000, 4_000)
    appendRunByRun(500)
    val best = sizes.map { lines -> (0 until 2).minOf { appendRunByRun(lines) } }
    val perLine = best.indices.map { best[it] / sizes[it] }
    for (i in sizes.indices) Log.i(TAG, "replaced shape (appends only, no layout), ${sizes[i]} lines: ${"%.1f".format(best[i])} ms")
    for (i in 1 until sizes.size) Log.i(TAG, "replaced shape ${sizes[i - 1]} → ${sizes[i]} lines: time per line ×${"%.2f".format(perDoubling(sizes, perLine, i))} per doubling")
  }

  @Test
  fun theKeptTextStaysSelectableAndCopyableHoldsItsLinksAndIsNotEditable() {
    val content = "{\"blocks\":[{\"role\":\"heading\",\"runs\":[{\"text\":\"Title\",\"fontSize\":22}]}," +
        "{\"runs\":[{\"text\":\"Read \",\"fontSize\":17},{\"text\":\"the docs\",\"fontSize\":17,\"href\":\"https://example.com/docs\"},{\"text\":\" now.\",\"fontSize\":17}]}]}"
    val results = HashMap<String, Any>()
    instrumentation.runOnMainSync {
      val view = newView()
      view.content = content
      view.afterProps()
      view.measure(MeasureSpec.makeMeasureSpec(1080, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED))
      val text = view.text
      results["text"] = text.toString()
      results["links"] = (text as Spanned).getSpans(0, text.length, LinkSpan::class.java).map { "${it.href}@${text.getSpanStart(it)}-${text.getSpanEnd(it)}" }
      Selection.setSelection(text as Spannable, 0, 5)
      results["selection"] = "${view.selectionStart}-${view.selectionEnd}"
      results["copied"] = view.onTextContextMenuItem(android.R.id.copy)
      results["textEditor"] = view.onCheckIsTextEditor()
      val info = AccessibilityNodeInfo.obtain()
      view.onInitializeAccessibilityNodeInfo(info)
      results["a11yEditable"] = info.isEditable
      results["a11yEditActions"] = info.actionList.map { it.id }.filter { it == AccessibilityNodeInfo.ACTION_SET_TEXT || it == AccessibilityNodeInfo.ACTION_PASTE || it == AccessibilityNodeInfo.ACTION_CUT }
      results["selectable"] = view.isTextSelectable
    }
    assertEquals("Title\nRead the docs now.", results["text"])
    assertEquals(listOf("https://example.com/docs@11-19"), results["links"])
    assertEquals("0-5", results["selection"])
    assertEquals("Copy acts on the selection", true, results["copied"])
    assertEquals(true, results["selectable"])
    assertFalse("not a text editor", results["textEditor"] as Boolean)
    assertFalse("accessibility reports it not editable", results["a11yEditable"] as Boolean)
    assertEquals("no edit actions offered", emptyList<Int>(), results["a11yEditActions"])
  }

  private companion object {
    const val TAG = "AstryxSelectableTextScaling"
  }
}
