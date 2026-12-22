// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the pan and zoom surface's taps (AstryxPanZoomView revision 3, PanZoomTaps in AstryxPanZoomView.kt) on
// the device's own GestureDetector, driven with real MotionEvents on the main looper. A single tap is reported once the
// double-tap timeout has passed (never at the lift); a double tap zooms (onDoubleTap) and reports no single tap; a pan past
// the slop (the surface takes it) and a two-finger touch (a pinch) report none. The iOS twin is the hosted XCTest
// (controls/tests/hosted/AstryxPanZoomViewTests.mm). Runs on an emulator (needs the `controls` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.gestures

import android.os.SystemClock
import android.view.MotionEvent
import android.view.ViewConfiguration
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

internal class PanZoomTapsTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private val context = instrumentation.targetContext
  private val doubleTapTimeout = ViewConfiguration.getDoubleTapTimeout().toLong()
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private lateinit var taps: PanZoomTaps
  private val singles = mutableListOf<Pair<Float, Float>>()
  private var doubles = 0

  @Before
  fun setUp() {
    instrumentation.runOnMainSync {
      taps = PanZoomTaps(context, onDoubleTap = { _, _ -> doubles++; true }, onTap = { x, y -> singles.add(x to y) })
    }
  }

  private fun send(downTime: Long, action: Int, x: Float, y: Float) {
    val event = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, x, y, 0)
    instrumentation.runOnMainSync { taps.onTouchEvent(event) }
    event.recycle()
  }

  private fun tap(x: Float, y: Float) {
    val down = SystemClock.uptimeMillis()
    send(down, MotionEvent.ACTION_DOWN, x, y)
    SystemClock.sleep(40)
    send(down, MotionEvent.ACTION_UP, x, y)
  }

  private fun settle() {
    SystemClock.sleep(doubleTapTimeout + 150)
    instrumentation.waitForIdleSync()
  }

  @Test
  fun aSingleTapIsReportedAfterTheDoubleTapWindow() {
    tap(120f, 340f)
    instrumentation.waitForIdleSync()
    assertEquals("not at the lift", 0, singles.size)
    settle()
    assertEquals(listOf(120f to 340f), singles)
    assertEquals(0, doubles)
  }

  @Test
  fun aDoubleTapZoomsAndReportsNoSingleTap() {
    tap(200f, 200f)
    SystemClock.sleep(80)
    tap(204f, 202f)
    settle()
    assertEquals(1, doubles)
    assertEquals(0, singles.size)
  }

  @Test
  fun aPanTakenBySurfaceReportsNoTap() {
    val down = SystemClock.uptimeMillis()
    send(down, MotionEvent.ACTION_DOWN, 100f, 100f)
    // The surface takes the touch past the slop (AstryxPanZoomSurface.take → drop()).
    send(down, MotionEvent.ACTION_MOVE, 100f + slop * 3, 100f)
    instrumentation.runOnMainSync { taps.drop() }
    send(down, MotionEvent.ACTION_UP, 100f + slop * 3, 100f)
    settle()
    assertEquals(0, singles.size)
    assertEquals(0, doubles)
  }

  @Test
  fun aTwoFingerTouchReportsNoTap() {
    val down = SystemClock.uptimeMillis()
    send(down, MotionEvent.ACTION_DOWN, 100f, 100f)
    val props = arrayOf(MotionEvent.PointerProperties().apply { id = 0; toolType = MotionEvent.TOOL_TYPE_FINGER }, MotionEvent.PointerProperties().apply { id = 1; toolType = MotionEvent.TOOL_TYPE_FINGER })
    val coords = arrayOf(MotionEvent.PointerCoords().apply { x = 100f; y = 100f; pressure = 1f; size = 1f }, MotionEvent.PointerCoords().apply { x = 160f; y = 100f; pressure = 1f; size = 1f })
    for (action in listOf(MotionEvent.ACTION_POINTER_DOWN or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), MotionEvent.ACTION_POINTER_UP or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT))) {
      val event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, 2, props, coords, 0, 0, 1f, 1f, 0, 0, 0, 0)
      instrumentation.runOnMainSync { taps.onTouchEvent(event) }
      event.recycle()
      SystemClock.sleep(30)
    }
    send(down, MotionEvent.ACTION_UP, 100f, 100f)
    settle()
    assertEquals(0, singles.size)
  }
}
