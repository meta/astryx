// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the first-load-after-layout rule's reason and its effect on the device's own WebView
// (docs/architecture: the Android web view loads during Fabric's preallocateView, before layout). A page loaded into a
// 0×0 WebView keeps a 0 viewport-unit basis after the view grows — `100vh` / `100dvh` elements stay 0 px while
// innerHeight reads the real height — and the same page loaded once the view has a size gets the right basis. The
// rule (AstryxWebLoadRule, what AstryxWebView.apply() asks) makes the second ordering the only one. Runs on an
// emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.web

import android.content.Intent
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

internal class AstryxWebFirstLoadSizeTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()

  // The page: three probes sized by viewport units and one by percent; it reports their heights and the window's.
  private val page =
      """<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%}#vh{height:100vh}#dvh{height:100dvh}#pct{height:100%}</style></head><body><div id="vh"></div><div id="dvh"></div><div id="pct"></div><script>
        function report(){ var o={vh:document.getElementById('vh').getBoundingClientRect().height,dvh:document.getElementById('dvh').getBoundingClientRect().height,pct:document.getElementById('pct').getBoundingClientRect().height,inner:window.innerHeight,client:document.documentElement.clientHeight}; probe.post(JSON.stringify(o)); }
        window.addEventListener('load', report); window.addEventListener('resize', function(){ setTimeout(report, 50); }); window.__report = report;
      </script></body></html>"""

  private class Sink {
    val latest = AtomicReference<JSONObject?>(null)
    @Volatile var latch = CountDownLatch(1)
    @JavascriptInterface
    fun post(json: String) {
      latest.set(JSONObject(json))
      latch.countDown()
    }
    fun next(): JSONObject {
      latch = CountDownLatch(1)
      return await()
    }
    fun await(): JSONObject {
      assertTrue("the page reported within 15 s", latch.await(15, TimeUnit.SECONDS))
      return latest.get()!!
    }
    /** A report that may never come (a 0×0 WebView on WebView 133 runs no load event until it has a size): null after `seconds`. */
    fun awaitOrNull(seconds: Long): JSONObject? = if (latch.await(seconds, TimeUnit.SECONDS)) latest.get() else null
  }

  private fun activity(): AstryxWebTestActivity {
    // The platform's process-start hooks watch every activity (the safe-area snapshot converts through React Native's
    // DisplayMetricsHolder); a test process has no React host, so the holder is initialized here as a host would.
    com.facebook.react.uimanager.DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return instrumentation.startActivitySync(intent) as AstryxWebTestActivity
  }

  private fun webView(activity: AstryxWebTestActivity, sink: Sink, width: Int, height: Int): WebView {
    lateinit var view: WebView
    instrumentation.runOnMainSync {
      view = WebView(activity)
      view.settings.javaScriptEnabled = true
      view.addJavascriptInterface(sink, "probe")
      activity.root.addView(view, FrameLayout.LayoutParams(width, height))
    }
    return view
  }

  private fun resize(view: WebView, width: Int, height: Int) {
    instrumentation.runOnMainSync {
      view.layoutParams = FrameLayout.LayoutParams(width, height)
      view.requestLayout()
    }
    instrumentation.waitForIdleSync()
  }

  private fun load(view: WebView) {
    instrumentation.runOnMainSync { view.loadDataWithBaseURL(null, page, "text/html", "utf-8", null) }
  }

  @Test
  fun aPageLoadedIntoAZeroSizedWebViewKeepsAZeroViewportBasisAfterItGrows() {
    // The bug Fabric's preallocateView triggers: the load happens at 0×0.
    val activity = activity()
    val sink = Sink()
    val view = webView(activity, sink, 0, 0)
    load(view)
    // WebView 124 (API 35) runs the page at 0×0 and reports zeros; WebView 133 (API 36) holds the load until a size.
    val atZero = sink.awaitOrNull(5)
    resize(view, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    val afterGrow = if (atZero == null) sink.await() else sink.next()
    android.util.Log.i("AstryxWebFirstLoadSizeTest", "loaded at 0x0: $atZero; after grow: $afterGrow")
    assertTrue("the window reads a real height after the grow", afterGrow.getDouble("inner") > 100)
    // The finding this rule exists for: viewport units did not follow (recorded, not asserted as a must — a future WebView
    // may fix it; the rule stays correct either way).
    if (afterGrow.getDouble("vh") == 0.0) android.util.Log.i("AstryxWebFirstLoadSizeTest", "100vh stayed 0 after the grow (the viewport-unit basis of a 0x0 load): WebView ${android.webkit.WebView.getCurrentWebViewPackage()?.versionName}")
    instrumentation.runOnMainSync { activity.finish() }
  }

  /** A React Native parent: a plain ViewGroup (default child params WRAP_CONTENT) that lays its child out at an exact frame, as Yoga does. */
  private class ReactLikeParent(context: android.content.Context) : ViewGroup(context) {
    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
      for (i in 0 until childCount) {
        val child = getChildAt(i)
        child.measure(android.view.View.MeasureSpec.makeMeasureSpec(1080, android.view.View.MeasureSpec.EXACTLY), android.view.View.MeasureSpec.makeMeasureSpec(1500, android.view.View.MeasureSpec.EXACTLY))
        child.layout(0, 0, 1080, 1500)
      }
    }
  }

  /** A WebView that keeps its params as AstryxWebView does (AstryxWebLoadRule.layoutParams: never a WRAP_CONTENT height). */
  private class PinnedWebView(context: android.content.Context) : WebView(context) {
    init {
      layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }
    override fun setLayoutParams(params: ViewGroup.LayoutParams?) {
      super.setLayoutParams(AstryxWebLoadRule.layoutParams(params))
    }
  }

  private fun underReactLikeParent(activity: AstryxWebTestActivity, sink: Sink, pinned: Boolean): WebView {
    lateinit var view: WebView
    instrumentation.runOnMainSync {
      val parent = ReactLikeParent(activity)
      activity.root.addView(parent, FrameLayout.LayoutParams(1080, 1500))
      view = if (pinned) PinnedWebView(activity) else WebView(activity)
      view.settings.javaScriptEnabled = true
      view.addJavascriptInterface(sink, "probe")
      parent.addView(view) // a React Native parent adds a child with no params: the default WRAP_CONTENT ones
    }
    instrumentation.waitForIdleSync()
    return view
  }

  @Test
  fun underAReactNativeParentTheDefaultWrapContentParamsZeroTheViewportAndThePinnedParamsDoNot() {
    // Chromium's AwLayoutSizer: setForceZeroLayoutHeight(layoutParams.height == WRAP_CONTENT) on every size change, so a
    // page under a React Native parent (default WRAP_CONTENT child params; Yoga lays the child out at an exact frame) gets
    // a 0-tall initial containing block — 100vh / 100dvh / a root 100% = 0 while innerHeight reads the view's height
    // (blank HTML, SVG and Excalidraw pages). AstryxWebView pins MATCH_PARENT; this is that A/B on the device.
    val activity = activity()
    val plain = Sink()
    val plainView = underReactLikeParent(activity, plain, pinned = false)
    assertEquals(ViewGroup.LayoutParams.WRAP_CONTENT, plainView.layoutParams.height)
    load(plainView)
    val before = plain.await()
    android.util.Log.i("AstryxWebFirstLoadSizeTest", "plain WebView under a React-like parent (WRAP_CONTENT): $before")
    val pinnedSink = Sink()
    val pinnedView = underReactLikeParent(activity, pinnedSink, pinned = true)
    assertEquals(ViewGroup.LayoutParams.MATCH_PARENT, pinnedView.layoutParams.height)
    load(pinnedView)
    val after = pinnedSink.await()
    android.util.Log.i("AstryxWebFirstLoadSizeTest", "pinned WebView under a React-like parent (MATCH_PARENT): $after")
    assertTrue("innerHeight is the view's height in both", before.getDouble("inner") > 100 && after.getDouble("inner") > 100)
    assertEquals("the plain view's 100vh is 0 (the finding this rule exists for)", 0.0, before.getDouble("vh"), 0.5)
    assertEquals("the plain view's root 100% is 0", 0.0, before.getDouble("pct"), 0.5)
    assertEquals("the pinned view's 100vh is the window's height", after.getDouble("inner"), after.getDouble("vh"), 2.0)
    assertEquals("the pinned view's 100dvh too", after.getDouble("inner"), after.getDouble("dvh"), 2.0)
    assertEquals("and a root 100%", after.getDouble("inner"), after.getDouble("pct"), 2.0)
    instrumentation.runOnMainSync { activity.finish() }
  }

  @Test
  fun aPageLoadedOnceTheWebViewHasASizeGetsTheRightViewportBasis() {
    // What AstryxWebLoadRule enforces: the first load waits for the first non-zero size.
    val activity = activity()
    val sink = Sink()
    val view = webView(activity, sink, 0, 0)
    assertTrue(AstryxWebLoadRule.waitsForSize(view.width, view.height))
    resize(view, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    assertTrue("the view has a size", AstryxWebLoadRule.sizeArrived(view.width, view.height))
    load(view)
    val sized = sink.await()
    android.util.Log.i("AstryxWebFirstLoadSizeTest", "loaded after size: $sized")
    val inner = sized.getDouble("inner")
    assertTrue("the window reads a real height", inner > 100)
    assertEquals("100vh is the window's height", inner, sized.getDouble("vh"), 2.0)
    assertEquals("100dvh is the window's height", inner, sized.getDouble("dvh"), 2.0)
    assertTrue("a 100% body child is sized", sized.getDouble("pct") > 100)
    instrumentation.runOnMainSync { activity.finish() }
  }
}
