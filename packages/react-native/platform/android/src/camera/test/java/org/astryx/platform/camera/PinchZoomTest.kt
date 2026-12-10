// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM tests of the camera view's pinch rule (AstryxCameraView.kt `pinchZoom`): each step's scale times the current zoom,
// within the camera's ZoomState range. The gesture itself and CameraX need a device.
package org.astryx.platform.camera

import org.junit.Assert.assertEquals
import org.junit.Test

class PinchZoomTest {
  @Test
  fun stepsMultiplyTheCurrentZoom() {
    var zoom = 1.0
    for (step in listOf(1.1, 1.1, 1.1)) zoom = pinchZoom(zoom, step, 0.5, 10.0)
    assertEquals(1.331, zoom, 1e-9)
    zoom = pinchZoom(zoom, 0.5, 0.5, 10.0)
    assertEquals(0.6655, zoom, 1e-9)
  }

  @Test
  fun clampsToTheCameraRange() {
    assertEquals(0.5, pinchZoom(1.0, 0.1, 0.5, 10.0), 1e-9)
    assertEquals(10.0, pinchZoom(8.0, 3.0, 0.5, 10.0), 1e-9)
    assertEquals(1.0, pinchZoom(1.0, 2.0, 1.0, 1.0), 1e-9)
  }

  @Test
  fun unusableInputsStayAtOne() {
    assertEquals(1.0, pinchZoom(0.0, 0.0, 0.0, 0.0), 1e-9)
    assertEquals(2.0, pinchZoom(2.0, -1.0, 1.0, 4.0), 1e-9)
  }
}
