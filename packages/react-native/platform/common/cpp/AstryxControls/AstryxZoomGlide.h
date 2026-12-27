// Copyright (c) Meta Platforms, Inc. and affiliates.

// The zoom pager's release glide (ios/controls/AstryxZoomPager.mm) as pure functions with no UIKit dependency, so a plain
// C++ test holds them (tests/AstryxZoomGlideTests.cpp, `npm run platform:test:native-cpp`); the Kotlin twin is
// android/src/controls/java/…/gestures/ZoomGlide.kt and the library's rules are zoomGlideStart/zoomGlideStep
// (src/platform/gestures/zoomPager.ts). All three hold the same numbers.
//
// UIScrollView's release, per axis: inside [-bound, bound] the velocity decays by `rate` per millisecond (the offset moves
// by v·(rateᵗ − 1)/ln rate: UIScrollView.DecelerationRate's `normal` 0.998, `fast` 0.99); past an edge a critically damped
// spring (ω 0.0173/ms, the pager's drag spring k = 300/s²) brings it back to the edge, so a fling that reaches an edge
// glides past it and springs back, and a release already past it springs back with the content's velocity (the finger's
// times the pan's rubber band). An axis whose content
// fits (bound 0) does not glide: it only springs back from a rubber-banded drag. Distances dp, velocities dp/ms.
#pragma once

#include <algorithm>
#include <cmath>

namespace astryx::controls {

constexpr double kZoomDecelerationNormal = 0.998;
constexpr double kZoomDecelerationFast = 0.99;
constexpr double kZoomGlideSpring = 0.0173;
constexpr double kZoomGlideStop = 0.01;
constexpr double kZoomGlideMaxVelocity = 8;

struct ZoomGlideAxis {
  double x = 0;
  double v = 0;
  bool done = true;
};

/** The deceleration rate for the view's `decelerationRate` prop ("normal" or "fast"; anything else is fast). */
inline double zoomDecelerationRate(bool normal)
{
  return normal ? kZoomDecelerationNormal : kZoomDecelerationFast;
}

/**
 * A glide's start on one axis: the release velocity (bounded), none on an axis whose content fits. Released past an edge,
 * the content was moving at `rubber` of the finger's speed (the pan's rubber band), so the spring starts at that.
 */
inline ZoomGlideAxis zoomGlideStart(double x, double v, double bound, double rubber = 1)
{
  ZoomGlideAxis axis;
  axis.x = x;
  const bool outside = x < -bound || x > bound;
  axis.v = bound < 0.5 ? 0 : std::clamp(outside ? v * rubber : v, -kZoomGlideMaxVelocity, kZoomGlideMaxVelocity);
  axis.done = false;
  return axis;
}

/** One step of `dtMs` (integrated in steps of at most 4 ms, so every frame rate lands on the same path). */
inline ZoomGlideAxis zoomGlideStep(ZoomGlideAxis axis, double bound, double rate, double dtMs)
{
  if (axis.done) {
    return axis;
  }
  double x = axis.x;
  double v = axis.v;
  const double lo = -bound;
  const double hi = bound;
  const int steps = std::max(1, static_cast<int>(std::ceil(dtMs / 4)));
  const double h = dtMs / steps;
  const double ln = std::log(rate);
  for (int i = 0; i < steps; i++) {
    if (x >= lo && x <= hi) {
      const double kept = std::pow(rate, h);
      x += v * (kept - 1) / ln;
      v *= kept;
    } else {
      const double edge = x < lo ? lo : hi;
      const double before = x - edge;
      v += (-kZoomGlideSpring * kZoomGlideSpring * before - 2 * kZoomGlideSpring * v) * h;
      x += v * h;
      // Back at the edge from outside: the spring has done its work (never carried on into the content).
      if ((x - edge) * before <= 0) {
        x = edge;
        v = 0;
      }
    }
  }
  const bool inside = x >= lo && x <= hi;
  if (inside && std::fabs(v) < kZoomGlideStop) {
    return {x, 0, true};
  }
  if (!inside) {
    const double edge = x < lo ? lo : hi;
    if (std::fabs(x - edge) < 0.5 && std::fabs(v) < kZoomGlideStop) {
      return {edge, 0, true};
    }
  }
  return {x, v, false};
}

} // namespace astryx::controls
