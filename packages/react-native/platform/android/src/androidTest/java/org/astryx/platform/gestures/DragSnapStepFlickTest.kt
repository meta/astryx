// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the drag-and-snap view's step flick (named contract feature AstryxDragSnap.step-flick) with real touch
// streams: a release on the far side of the midpoint, moving back fast, settles on the detent beyond it in the fling's
// direction (a switch thrown back toward off turns off); the same release moving slowly settles on the nearest detent.
// A finger held still before lifting carries no flick: the landing is by position (DragRelease.releaseVelocity).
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
import org.junit.Before
import org.junit.Test

internal class DragSnapStepFlickTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var view: AstryxDragSnapView
  private val snaps = mutableListOf<Pair<Int, Boolean>>()
  private var density = 1f

  private val sink =
      object : AstryxDragSnapEvents {
        override fun onDragFrame(x: Double, y: Double, progress: Double) = Unit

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
    density = instrumentation.targetContext.resources.displayMetrics.density
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.runOnMainSync {
      val themed = ThemedReactContext(BridgelessTestContext(activity.applicationContext), activity, "Main", 1)
      view = AstryxDragSnapView(themed)
      view.host.apply {
        // Two rests 100 dp apart, held at both ends, the Switch's step flick (0.125 dp/ms), Reduce-Motion-free spring.
        dragAxis = AstryxDragSnapSeamDragAxis.HORIZONTAL
        detents = listOf(0.0, 100.0)
        restIndex = 0
        horizontalBefore = 0.0
        horizontalAfter = 0.0
        horizontalDismissBefore = Double.NaN
        horizontalDismissAfter = Double.NaN
        canDismiss = false
        dragEnabled = true
        claim = 6.0
        stepFlickVelocity = 0.125
        stepFlickMinTravel = 0.0
        eventSink = sink
        didUpdateProps()
      }
      view.addView(View(activity).apply { isClickable = true }, ViewGroup.LayoutParams(px(200f), px(60f)))
      val root = StepFlickTestRoot(activity)
      root.addView(view, FrameLayout.LayoutParams(px(200f), px(60f)))
      (activity.findViewById<android.view.ViewGroup>(android.R.id.content)).addView(root, FrameLayout.LayoutParams(px(200f), px(60f)))
    }
    instrumentation.waitForIdleSync()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync { activity.finish() }
  }

  private fun px(dp: Float): Int = (dp * density).toInt()

  private fun send(downTime: Long, eventTime: Long, action: Int, xDp: Float) {
    val event = MotionEvent.obtain(downTime, eventTime, action, xDp * density, 30f * density, 0)
    instrumentation.runOnMainSync { view.dispatchTouchEvent(event) }
    event.recycle()
  }

  /** Out to [farDp] slowly, then back to [releaseDp] in [backSteps] moves [backMs] apart, and lift. */
  private fun outAndBack(farDp: Float, releaseDp: Float, backSteps: Int, backMs: Long) {
    val down = SystemClock.uptimeMillis()
    send(down, down, MotionEvent.ACTION_DOWN, 10f)
    var t = down
    for (i in 1..20) {
      t += 20
      send(down, t, MotionEvent.ACTION_MOVE, 10f + (farDp - 10f) * i / 20)
    }
    for (i in 1..backSteps) {
      t += backMs
      send(down, t, MotionEvent.ACTION_MOVE, farDp + (releaseDp - farDp) * i / backSteps)
    }
    send(down, t + 4, MotionEvent.ACTION_UP, releaseDp)
    instrumentation.waitForIdleSync()
    SystemClock.sleep(1200)
    instrumentation.waitForIdleSync()
  }

  @Test
  fun aFastThrowBackFromPastTheMidpointStepsToTheDetentBeyondThatWay() {
    // The view travels with the finger from 10 dp: out to 80 dp, then fast back to 70 dp. Still past the midpoint (50),
    // so the nearest detent is the far one; the step flick takes it to the detent beyond in the fling's direction.
    outAndBack(farDp = 90f, releaseDp = 80f, backSteps = 4, backMs = 8)
    assertEquals("snaps $snaps", 0 to true, snaps.last())
  }

  @Test
  fun theSameReleaseMovingSlowlySettlesOnTheNearestDetent() {
    outAndBack(farDp = 90f, releaseDp = 80f, backSteps = 10, backMs = 60)
    assertEquals("snaps $snaps", 1 to true, snaps.last())
  }

  private fun rest(index: Int) {
    instrumentation.runOnMainSync {
      view.host.restIndex = index
      view.host.didUpdateProps()
    }
    instrumentation.waitForIdleSync()
    SystemClock.sleep(600)
    instrumentation.waitForIdleSync()
  }

  /** A fast move from [fromDp] to [toDp] (5 moves 8 ms apart), then [holdMs] still (a move every 16 ms at the same point), and lift. */
  private fun throwThenHold(fromDp: Float, toDp: Float, holdMs: Long) {
    val down = SystemClock.uptimeMillis()
    send(down, down, MotionEvent.ACTION_DOWN, fromDp)
    var t = down
    for (i in 1..5) {
      t += 8
      send(down, t, MotionEvent.ACTION_MOVE, fromDp + (toDp - fromDp) * i / 5)
    }
    var held = 0L
    while (held < holdMs) {
      t += 16
      held += 16
      send(down, t, MotionEvent.ACTION_MOVE, toDp)
    }
    send(down, t + 4, MotionEvent.ACTION_UP, toDp)
    instrumentation.waitForIdleSync()
    SystemClock.sleep(1200)
    instrumentation.waitForIdleSync()
  }

  @Test
  fun aFastMoveTowardOnStoppedShortOfTheMidpointLandsByPositionNotByTheFlick() {
    // The view travels with the finger: from 10 dp to 50 dp puts it at 40 (short of the midpoint, 50), moving fast toward
    // the far detent. Held still 200 ms before lifting: no flick is left, so it lands on the nearest (0).
    throwThenHold(fromDp = 10f, toDp = 50f, holdMs = 200)
    assertEquals("snaps $snaps", 0 to true, snaps.last())
  }

  @Test
  fun theSameFastMoveLiftedWithoutAStopStepsOnByTheFlick() {
    throwThenHold(fromDp = 10f, toDp = 50f, holdMs = 0)
    assertEquals("snaps $snaps", 1 to true, snaps.last())
  }

  @Test
  fun aFastMoveBackStoppedAboveTheMidpointStaysByPosition() {
    rest(1)
    snaps.clear()
    // From the far detent (100): the finger back 40 dp puts the view at 60, past the midpoint toward 100; held still 200 ms.
    throwThenHold(fromDp = 110f, toDp = 70f, holdMs = 200)
    assertEquals("snaps $snaps", 1 to true, snaps.last())
  }

  @Test
  fun theSameFastMoveBackLiftedWithoutAStopStepsBackByTheFlick() {
    rest(1)
    snaps.clear()
    throwThenHold(fromDp = 110f, toDp = 70f, holdMs = 0)
    assertEquals("snaps $snaps", 0 to true, snaps.last())
  }
}

/** A React root view for the test: it hears the native gesture start and end, and rethrows. */
private class StepFlickTestRoot(context: android.content.Context) : FrameLayout(context), RootView {
  override fun onChildStartedNativeGesture(childView: View?, ev: MotionEvent) = Unit

  override fun onChildEndedNativeGesture(childView: View, ev: MotionEvent) = Unit

  override fun handleException(t: Throwable) = throw t
}
