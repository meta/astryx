// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the drag-and-snap view's dismiss event carries the release velocity (named contract feature
// AstryxDragSnap.dismiss-velocity; DragRelease in AstryxDragSnap.kt, the iOS twin AstryxDragReleaseTests.mm), driven
// with real MotionEvents on the main looper through the view's own claim and VelocityTracker: a fast throw past the line
// reports its speed in dp/ms along the axis, signed; a finger that stopped past the line before lifting reports about 0.
// Runs on an emulator (needs the `controls` capability): `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.gestures

import android.content.Intent
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.RootView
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

internal class DragSnapDismissVelocityTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var view: AstryxDragSnapView
  private val dismissals = mutableListOf<Triple<String, Int, Double>>()
  private val frames = mutableListOf<Double>()
  private var density = 1f

  private val sink =
      object : AstryxDragSnapEvents {
        override fun onDragFrame(x: Double, y: Double, progress: Double) {
          frames.add(x)
        }

        override fun onDragStateChange(state: String, axis: String) = Unit

        override fun onDragSnap(index: Int, chosen: Boolean) = Unit

        override fun onDragDismiss(axis: String, direction: Int, velocity: Double) {
          dismissals.add(Triple(axis, direction, velocity))
        }

        override fun onDragDismissAttempt() = Unit

        override fun onDragThreshold(target: Int, axis: String) = Unit
      }

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    density = instrumentation.targetContext.resources.displayMetrics.density
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.runOnMainSync {
      val themed = ThemedReactContext(BridgelessTestContext(activity.applicationContext), activity, "Main", 1)
      view = AstryxDragSnapView(themed)
      view.host.apply {
        // A Toast's sideways swipe: one rest, free past it both ways, dismiss lines at ±100 dp.
        dragAxis = AstryxDragSnapSeamDragAxis.HORIZONTAL
        detents = listOf(0.0)
        horizontalBefore = -1.0
        horizontalAfter = -1.0
        horizontalDismissBefore = -100.0
        horizontalDismissAfter = 100.0
        canDismiss = true
        dragEnabled = true
        claim = 6.0
        eventSink = sink
        didUpdateProps()
      }
      // A touchable child takes the touch down, so the view claims the drag from its intercept, as over a Toast's face.
      view.addView(View(activity).apply { isClickable = true }, ViewGroup.LayoutParams(px(320f), px(80f)))
      // A React root above the view, as in an app: the view tells it a native gesture started (NativeGestureUtil).
      val root = TestRoot(activity)
      root.addView(view, FrameLayout.LayoutParams(px(320f), px(80f)))
      (activity.findViewById<android.view.ViewGroup>(android.R.id.content)).addView(root, FrameLayout.LayoutParams(px(320f), px(80f)))
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
  }

  private fun px(dp: Float): Int = (dp * density).toInt()

  private fun send(downTime: Long, eventTime: Long, action: Int, xDp: Float) {
    val event = MotionEvent.obtain(downTime, eventTime, action, xDp * density, 40f * density, 0)
    instrumentation.runOnMainSync { view.dispatchTouchEvent(event) }
    event.recycle()
  }

  /** A drag from [fromDp] to [toDp] in [steps] moves [stepMs] apart, then (after [holdMs] still) the lift. */
  private fun drag(fromDp: Float, toDp: Float, steps: Int, stepMs: Long, holdMs: Long) {
    val down = SystemClock.uptimeMillis()
    send(down, down, MotionEvent.ACTION_DOWN, fromDp)
    var t = down
    for (i in 1..steps) {
      t += stepMs
      send(down, t, MotionEvent.ACTION_MOVE, fromDp + (toDp - fromDp) * i / steps)
    }
    if (holdMs > 0) {
      t += holdMs
      send(down, t, MotionEvent.ACTION_MOVE, toDp)
    }
    send(down, t + 8, MotionEvent.ACTION_UP, toDp)
    instrumentation.waitForIdleSync()
  }

  @Test
  fun aThrowPastTheLineReportsItsSpeedInDpPerMillisecond() {
    // 200 dp in 100 ms: about 2 dp/ms toward the after end.
    drag(40f, 240f, 10, 10, 0)
    assertEquals(1, dismissals.size)
    val (axis, direction, velocity) = dismissals.single()
    assertEquals("x", axis)
    assertEquals(1, direction)
    assertTrue("velocity $velocity dp/ms is the throw's (about 2)", velocity in 1.0..3.5)
  }

  @Test
  fun aThrowTowardTheBeforeEndIsNegative() {
    drag(280f, 80f, 10, 10, 0)
    val (_, direction, velocity) = dismissals.single()
    assertEquals(-1, direction)
    assertTrue("velocity $velocity dp/ms is negative", velocity < -1.0)
  }

  @Test
  fun afterADismissalTheViewHoldsUntilTheNextDragThenStartsFromItsRest() {
    // AstryxDragSnap.dismiss-hold: the component runs its exit on the values the view drives.
    drag(40f, 240f, 10, 10, 0)
    assertEquals(1, dismissals.size)
    frames.clear()
    instrumentation.runOnMainSync {
      view.host.detents = listOf(30.0)
      view.host.didUpdateProps()
    }
    SystemClock.sleep(200)
    instrumentation.waitForIdleSync()
    assertEquals("no frame while the view holds: $frames", emptyList<Double>(), frames.toList())
    // The next drag starts from the (new) rest: 30 dp plus the finger's travel, not from where the dismissal left it.
    val down = SystemClock.uptimeMillis()
    send(down, down, MotionEvent.ACTION_DOWN, 40f)
    send(down, down + 16, MotionEvent.ACTION_MOVE, 60f)
    send(down, down + 32, MotionEvent.ACTION_MOVE, 70f)
    instrumentation.waitForIdleSync()
    assertTrue("the drag starts from the rest: $frames", frames.isNotEmpty() && kotlin.math.abs(frames.last() - 60.0) < 2.0)
    send(down, down + 48, MotionEvent.ACTION_CANCEL, 70f)
  }

  @Test
  fun aFingerThatStoppedPastTheLineReportsAboutNoSpeed() {
    // Past the line slowly, then still for 200 ms before lifting: the tracker reads the finger as stopped.
    drag(40f, 200f, 16, 30, 200)
    val (_, direction, velocity) = dismissals.single()
    assertEquals(1, direction)
    assertTrue("velocity $velocity dp/ms is about 0", kotlin.math.abs(velocity) < 0.2)
  }
}

/** A React root view for the test: it hears the native gesture start and end, and rethrows. */
private class TestRoot(context: android.content.Context) : FrameLayout(context), RootView {
  override fun onChildStartedNativeGesture(childView: View?, ev: MotionEvent) = Unit

  override fun onChildEndedNativeGesture(childView: View, ev: MotionEvent) = Unit

  override fun handleException(t: Throwable) = throw t
}
