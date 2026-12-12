// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented (revision 13): a web view whose renderer goes never ends the app. WebView's debug pages end the renderer
// for real — `chrome://crash` (a crash: didCrash) and `chrome://kill` (a kill) — loaded straight into the engine view (an
// app-initiated load, which the view's own navigation rules never see). The frame drops the dead WebView, reports
// onWebContentProcessEnded and, opted out, stays empty until the `reload` command makes a fresh engine; by default the
// fresh engine loads the page by itself. Runs on an emulator: `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.web

import android.content.Context
import android.content.Intent
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.bridge.Callback
import com.facebook.react.bridge.CatalystInstance
import com.facebook.react.bridge.JavaScriptContextHolder
import com.facebook.react.bridge.JavaScriptModule
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.RuntimeExecutor
import com.facebook.react.bridge.UIManager
import com.facebook.react.turbomodule.core.interfaces.CallInvokerHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.events.Event
import java.util.Collections
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A React Native host with no instance behind it (the view's events go to the test: AstryxWebView.eventsForTesting). */
internal class NoInstanceReactHost(base: Context) : ReactApplicationContext(base) {
  override fun <T : JavaScriptModule> getJSModule(jsInterface: Class<T>): T = throw UnsupportedOperationException("no instance")
  override fun <T : NativeModule> hasNativeModule(nativeModuleInterface: Class<T>): Boolean = false
  override fun getNativeModules(): Collection<NativeModule> = emptyList()
  override fun <T : NativeModule> getNativeModule(nativeModuleInterface: Class<T>): T? = null
  override fun getNativeModule(moduleName: String): NativeModule? = null
  override fun getCatalystInstance(): CatalystInstance = throw UnsupportedOperationException("no instance")
  @Deprecated("the legacy question") override fun hasActiveCatalystInstance(): Boolean = false
  override fun hasActiveReactInstance(): Boolean = false
  @Deprecated("the legacy question") override fun hasCatalystInstance(): Boolean = false
  override fun hasReactInstance(): Boolean = false
  override fun getRuntimeExecutor(): RuntimeExecutor? = null
  override fun destroy() {}
  override fun handleException(e: Exception) {
    throw e
  }
  @Deprecated("the legacy question") override fun isBridgeless(): Boolean = true
  override fun getJavaScriptContextHolder(): JavaScriptContextHolder? = null
  override fun getJSCallInvokerHolder(): CallInvokerHolder? = null
  @Deprecated("the legacy question") override fun getFabricUIManager(): UIManager? = null
  override fun getSourceURL(): String? = null
  override fun registerSegment(segmentId: Int, path: String, callback: Callback) {}
}

internal class AstryxWebRenderProcessGoneTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private val manager = AstryxWebViewManager()

  private fun activity(): AstryxWebTestActivity {
    com.facebook.react.uimanager.DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return instrumentation.startActivitySync(intent) as AstryxWebTestActivity
  }

  private fun waitFor(seconds: Long, condition: () -> Boolean): Boolean {
    val end = System.currentTimeMillis() + seconds * 1000
    while (System.currentTimeMillis() < end) {
      var met = false
      instrumentation.runOnMainSync { met = condition() }
      if (met) return true
      Thread.sleep(100)
    }
    return false
  }

  /** A mounted web view showing an inline page, its events recorded; loaded once. */
  private fun mount(activity: AstryxWebTestActivity, reloads: Boolean, events: MutableList<Event<*>>): AstryxWebView {
    lateinit var view: AstryxWebView
    instrumentation.runOnMainSync {
      val context = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      view = AstryxWebView(context)
      view.id = 7
      view.eventsForTesting = { events.add(it) }
      manager.setHtml(view, "<!doctype html><html><body><p>page</p></body></html>")
      manager.setReloadsOnContentProcessEnd(view, reloads)
      activity.root.addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
      view.apply()
    }
    assertTrue("the page loads", waitFor(20) { view.loadsForTesting >= 1 })
    return view
  }

  private fun endRenderer(view: AstryxWebView, url: String) {
    instrumentation.runOnMainSync { view.engineForTesting()!!.loadUrl(url) }
  }

  @Test
  fun optedOutACrashedRendererIsReportedTheAppLivesAndTheReloadCommandMakesAFreshEngine() {
    val activity = activity()
    val events = Collections.synchronizedList(ArrayList<Event<*>>())
    val view = mount(activity, reloads = false, events = events)
    val first = view.engineForTesting()
    endRenderer(view, "chrome://crash")
    assertTrue("onRenderProcessGone reached the view", waitFor(20) { view.processEndsForTesting.isNotEmpty() })
    var end: Pair<String, Boolean>? = null
    instrumentation.runOnMainSync { end = view.processEndsForTesting.first() }
    android.util.Log.i("AstryxWebRenderProcessGoneTest", "crash: $end")
    assertEquals("crashed", end!!.first)
    assertEquals(false, end!!.second)
    assertTrue("the event went to JavaScript", events.any { it.eventName == "topWebContentProcessEnded" })
    instrumentation.runOnMainSync {
      assertNull("the dead engine is gone", view.engineForTesting())
      assertEquals("and detached", 0, view.childCount)
    }
    Thread.sleep(1500)
    instrumentation.runOnMainSync { assertNull("opted out: no fresh engine by itself", view.engineForTesting()) }
    // The app's card asks for the page again.
    instrumentation.runOnMainSync { manager.reload(view) }
    assertTrue("a fresh engine loads the page", waitFor(20) { view.loadsForTesting >= 2 })
    instrumentation.runOnMainSync {
      assertNotNull(view.engineForTesting())
      assertNotSame("never the dead WebView", first, view.engineForTesting())
      assertEquals(1, view.childCount)
    }
    instrumentation.runOnMainSync {
      view.drop()
      activity.finish()
    }
  }

  /** A React Native parent: lays its child out by layout() alone at a frame it sets (Fabric's bounds change), never measuring it again. */
  private class FabricLikeParent(context: Context) : android.view.ViewGroup(context) {
    var frameWidth = 1080
    var frameHeight = 1500
    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
      for (i in 0 until childCount) getChildAt(i).layout(0, 0, frameWidth, frameHeight)
    }
    /** A new Yoga frame applied as Fabric applies it: layout() on the child with the new bounds, no measure, no requestLayout. */
    fun resize(width: Int, height: Int) {
      frameWidth = width
      frameHeight = height
      for (i in 0 until childCount) getChildAt(i).layout(0, 0, width, height)
    }
  }

  @Test
  fun theEngineFollowsTheFramesBoundsWhenFabricResizesIt() {
    // A rotation, the keyboard or a sheet resize: Fabric calls layout() on the frame with new bounds. The frame lays its
    // engine out at the new size itself (onLayout), and again for a fresh engine after a renderer end.
    val activity = activity()
    lateinit var view: AstryxWebView
    lateinit var parent: FabricLikeParent
    instrumentation.runOnMainSync {
      parent = FabricLikeParent(activity)
      activity.root.addView(parent, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
      val context = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      view = AstryxWebView(context)
      view.eventsForTesting = {}
      manager.setHtml(view, "<!doctype html><html><body><p>page</p></body></html>")
      manager.setReloadsOnContentProcessEnd(view, false)
      parent.addView(view)
      view.apply()
    }
    instrumentation.waitForIdleSync()
    assertTrue("the engine has the first frame", waitFor(10) { view.engineForTesting()!!.width == 1080 && view.engineForTesting()!!.height == 1500 })
    instrumentation.runOnMainSync { parent.resize(1500, 900) } // rotated
    instrumentation.runOnMainSync {
      assertEquals("width follows at once", 1500, view.engineForTesting()!!.width)
      assertEquals("height follows at once", 900, view.engineForTesting()!!.height)
    }
    instrumentation.runOnMainSync { parent.resize(1500, 500) } // the keyboard up
    instrumentation.runOnMainSync { assertEquals(500, view.engineForTesting()!!.height) }
    assertTrue("the page loads", waitFor(20) { view.loadsForTesting >= 1 })
    // A fresh engine after a renderer end is laid out at the frame's current size, not 0×0.
    endRenderer(view, "chrome://crash")
    assertTrue(waitFor(20) { view.processEndsForTesting.isNotEmpty() })
    instrumentation.runOnMainSync { manager.reload(view) }
    instrumentation.runOnMainSync {
      assertEquals(1500, view.engineForTesting()!!.width)
      assertEquals(500, view.engineForTesting()!!.height)
    }
    assertTrue("and loads", waitFor(20) { view.loadsForTesting >= 2 })
    instrumentation.runOnMainSync {
      view.drop()
      activity.finish()
    }
  }

  @Test
  fun byDefaultAKilledRendererIsReportedAndAFreshEngineLoadsThePageByItself() {
    val activity = activity()
    val events = Collections.synchronizedList(ArrayList<Event<*>>())
    val view = mount(activity, reloads = true, events = events)
    val first = view.engineForTesting()
    endRenderer(view, "chrome://kill")
    assertTrue("onRenderProcessGone reached the view", waitFor(20) { view.processEndsForTesting.isNotEmpty() })
    var end: Pair<String, Boolean>? = null
    instrumentation.runOnMainSync { end = view.processEndsForTesting.first() }
    android.util.Log.i("AstryxWebRenderProcessGoneTest", "kill: $end")
    assertTrue("a kill, not a crash: ${end!!.first}", end!!.first == "terminated" || end!!.first == "killed-for-memory")
    assertEquals(true, end!!.second)
    assertTrue("the fresh engine loads the page by itself", waitFor(20) { view.loadsForTesting >= 2 })
    instrumentation.runOnMainSync {
      assertNotNull(view.engineForTesting())
      assertNotSame(first, view.engineForTesting())
      view.drop()
      activity.finish()
    }
  }
}
