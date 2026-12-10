// Copyright (c) Meta Platforms, Inc. and affiliates.

// The zoom pager's release glide (AstryxZoomPager.kt), the twin of common/cpp/AstryxControls/AstryxZoomGlide.h and of the
// library's zoomGlideStart/zoomGlideStep (src/platform/gestures/zoomPager.ts); ZoomGlideTest holds the same cases. Per
// axis, UIScrollView's release: inside [-bound, bound] the velocity decays by `rate` per millisecond (`normal` 0.998,
// `fast` 0.99); past an edge a critically damped spring (ω 0.0173/ms, the pager's drag spring k = 300/s²) brings it back to
// the edge. An axis whose content fits (bound 0) does not glide. Distances dp, velocities dp/ms.
package org.astryx.platform.gestures

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.pow

internal object ZoomGlide {
  const val NORMAL = 0.998
  const val FAST = 0.99
  const val SPRING = 0.0173
  const val STOP = 0.01
  const val MAX_VELOCITY = 8.0

  data class Axis(val x: Double, val v: Double, val done: Boolean)

  /** The rate for the view's `decelerationRate` prop: "normal", else fast (the default). */
  fun rate(decelerationRate: String?): Double = if (decelerationRate == "normal") NORMAL else FAST

  /**
   * A glide's start on one axis: the release velocity (bounded), none on an axis whose content fits. Released past an
   * edge, the content was moving at `rubber` of the finger's speed (the pan's rubber band), so the spring starts at that.
   */
  fun start(x: Double, v: Double, bound: Double, rubber: Double = 1.0): Axis {
    val outside = x < -bound || x > bound
    return Axis(x, if (bound < 0.5) 0.0 else (if (outside) v * rubber else v).coerceIn(-MAX_VELOCITY, MAX_VELOCITY), false)
  }

  /** One step of `dtMs` (integrated in steps of at most 4 ms, so every frame rate lands on the same path). */
  fun step(axis: Axis, bound: Double, rate: Double, dtMs: Double): Axis {
    if (axis.done) return axis
    var x = axis.x
    var v = axis.v
    val lo = -bound
    val hi = bound
    val steps = max(1, ceil(dtMs / 4).toInt())
    val h = dtMs / steps
    val lnRate = ln(rate)
    repeat(steps) {
      if (x in lo..hi) {
        val kept = rate.pow(h)
        x += v * (kept - 1) / lnRate
        v *= kept
      } else {
        val edge = if (x < lo) lo else hi
        val before = x - edge
        v += (-SPRING * SPRING * before - 2 * SPRING * v) * h
        x += v * h
        // Back at the edge from outside: the spring has done its work (never carried on into the content).
        if ((x - edge) * before <= 0) {
          x = edge
          v = 0.0
        }
      }
    }
    val inside = x in lo..hi
    if (inside && abs(v) < STOP) return Axis(x, 0.0, true)
    if (!inside) {
      val edge = if (x < lo) lo else hi
      if (abs(x - edge) < 0.5 && abs(v) < STOP) return Axis(edge, 0.0, true)
    }
    return Axis(x, v, false)
  }
}
