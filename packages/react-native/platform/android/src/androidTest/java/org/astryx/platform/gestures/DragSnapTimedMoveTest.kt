// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the drag-and-snap view's timed moves (named contract feature AstryxDragSnap.timed-move). A rest index
// change while idle moves the view on the timed curve; a second change while that move runs retargets it at once (a
// switch toggled twice quickly ends where its value says). Runs on an emulator (needs the `controls` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.gestures

import android.content.Intent
import android.os.SystemClock
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.soloader.SoLoader
import com.facebook.react.uimanager.ThemedReactContext
import org.astryx.platform.seam.AstryxDragSnapEvents
import org.astryx.platform.seam.AstryxDragSnapSeamDragAxis
import org.astryx.platform.web.AstryxWebTestActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class DragSnapTimedMoveTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var view: AstryxDragSnapView
  private val frames = mutableListOf<Double>()
  private val snaps = mutableListOf<Pair<Int, Boolean>>()

  private val sink =
      object : AstryxDragSnapEvents {
        override fun onDragFrame(x: Double, y: Double, progress: Double) {
          frames.add(x)
        }

        override fun onDragStateChange(state: String, axis: String) = Unit

        override fun onDragSnap(index: Int, chosen: Boolean) {
          snaps.add(index to chosen)
        }

        override fun onDragDismiss(axis: String, direction: Int, velocity: Double) = Unit

        override fun onDragDismissAttempt() = Unit

        override fun onDragThreshold(target: Int, axis: String) = Unit
      }

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val density = instrumentation.targetContext.resources.displayMetrics.density
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.runOnMainSync {
      val themed = ThemedReactContext(BridgelessTestContext(activity.applicationContext), activity, "Main", 1)
      view = AstryxDragSnapView(themed)
      view.host.apply {
        // A switch's thumb: two rests 20 dp apart, held at both ends, moves on a 150 ms ease.
        dragAxis = AstryxDragSnapSeamDragAxis.HORIZONTAL
        detents = listOf(0.0, 20.0)
        restIndex = 0
        horizontalBefore = 0.0
        horizontalAfter = 0.0
        horizontalDismissBefore = Double.NaN
        horizontalDismissAfter = Double.NaN
        canDismiss = false
        dragEnabled = true
        moveDuration = 150.0
        moveEasing = listOf(0.24, 1.0, 0.4, 1.0)
        eventSink = sink
        didUpdateProps()
      }
      (activity.findViewById<android.view.ViewGroup>(android.R.id.content)).addView(view, FrameLayout.LayoutParams((40 * density).toInt(), (24 * density).toInt()))
    }
    instrumentation.waitForIdleSync()
    SystemClock.sleep(100)
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
  }

  /** The view's private state, for a failure message. */
  private fun state(): String {
    val names = listOf("position", "moving", "timed", "restIndex", "restIndexProp", "anchored", "moveDuration", "dismissHold", "dragging")
    var out = ""
    instrumentation.runOnMainSync {
      out = names.joinToString(" ") { name ->
        try {
          val field = AstryxDragSnapView::class.java.getDeclaredField(name).apply { isAccessible = true }
          "$name=${field.get(view)}"
        } catch (error: Exception) {
          "$name=?"
        }
      } + " detents=" + view.host.detents + " frames=" + frames.takeLast(12)
    }
    return out
  }

  private fun rest(index: Int) =
      instrumentation.runOnMainSync {
        view.host.restIndex = index
        view.host.didUpdateProps()
      }

  @Test
  fun anIdleRestChangeMovesOnTheTimedCurve() {
    frames.clear()
    rest(1)
    SystemClock.sleep(400)
    instrumentation.waitForIdleSync()
    assertEquals(state(), 20.0, frames.last(), 0.01)
    // Frames between the ends: a move, not a jump.
    assertTrue("frames $frames pass between the ends", frames.any { it > 0.5 && it < 19.5 })
    assertEquals(1 to false, snaps.last())
  }

  @Test
  fun aSecondChangeDuringTheMoveRetargetsIt() {
    frames.clear()
    rest(1)
    SystemClock.sleep(40)
    rest(0)
    SystemClock.sleep(400)
    instrumentation.waitForIdleSync()
    assertEquals(state(), 0.0, frames.last(), 0.01)
    assertTrue(state(), frames.any { it > 0.5 })
    assertEquals(0 to false, snaps.last())
  }
}
