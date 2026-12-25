// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pan and zoom surface's camera maths (AstryxPanZoomView.mm), pure and testable; the Android twin is
// android/…/gestures/PanZoomCamera.kt. The camera is the content point at the viewport's centre (x, y; pt at scale 1)
// and the scale. A viewport offset (UIScrollView's contentOffset) is camera * scale - viewport / 2.
#pragma once

#include <algorithm>
#include <cmath>
#include <string>

namespace astryx::panzoom {

struct Camera {
  double x;
  double y;
  double scale;
};

enum class Easing { EaseInOut, EaseOut, Linear };

inline Easing easingNamed(const std::string &name)
{
  if (name == "linear") return Easing::Linear;
  if (name == "easeOut") return Easing::EaseOut;
  return Easing::EaseInOut;
}

/** A unit cubic Bézier (0,0)-(x1,y1)-(x2,y2)-(1,1) at time t (Newton, then bisection), as CAMediaTimingFunction does. */
inline double cubicBezier(double x1, double y1, double x2, double y2, double t)
{
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  auto sample = [](double a1, double a2, double u) {
    double v = 1 - u;
    return 3 * v * v * u * a1 + 3 * v * u * u * a2 + u * u * u;
  };
  auto slope = [](double a1, double a2, double u) {
    double v = 1 - u;
    return 3 * v * v * a1 + 6 * v * u * (a2 - a1) + 3 * u * u * (1 - a2);
  };
  double u = t;
  for (int i = 0; i < 8; i++) {
    double x = sample(x1, x2, u) - t;
    if (std::fabs(x) < 1e-7) return sample(y1, y2, u);
    double d = slope(x1, x2, u);
    if (std::fabs(d) < 1e-6) break;
    u -= x / d;
  }
  double lo = 0, hi = 1;
  u = t;
  for (int i = 0; i < 40; i++) {
    double x = sample(x1, x2, u);
    if (std::fabs(x - t) < 1e-7) break;
    if (x < t) lo = u; else hi = u;
    u = (lo + hi) / 2;
  }
  return sample(y1, y2, u);
}

/** Progress (0–1) at time share t: easeInOut = UIKit's (0.42, 0, 0.58, 1); easeOut = (0, 0, 0.58, 1). */
inline double ease(Easing easing, double t)
{
  t = std::clamp(t, 0.0, 1.0);
  switch (easing) {
  case Easing::Linear:
    return t;
  case Easing::EaseOut:
    return cubicBezier(0, 0, 0.58, 1, t);
  case Easing::EaseInOut:
    return cubicBezier(0.42, 0, 0.58, 1, t);
  }
  return t;
}

/** One axis: the centre clamped so the viewport stays on the content (a content narrower than the viewport stays centred). */
inline double clampAxis(double centre, double content, double viewport, double scale)
{
  if (viewport <= 0 || scale <= 0) return std::clamp(centre, 0.0, std::max(0.0, content));
  double half = viewport / (2 * scale);
  if (content <= 2 * half) return content / 2;
  return std::clamp(centre, half, content - half);
}

inline Camera clampCamera(Camera c, double contentW, double contentH, double viewW, double viewH, double minScale, double maxScale)
{
  double s = std::clamp(c.scale, minScale, std::max(minScale, maxScale));
  return {clampAxis(c.x, contentW, viewW, s), clampAxis(c.y, contentH, viewH, s), s};
}

/** The camera between `from` and `to` at progress p: the centre linearly, the scale geometrically (even zoom speed). */
inline Camera interpolate(Camera from, Camera to, double p)
{
  double s = (from.scale > 0 && to.scale > 0) ? from.scale * std::pow(to.scale / from.scale, p) : from.scale + (to.scale - from.scale) * p;
  return {from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p, s};
}

/**
 * A zoom to `scale` about a viewport point (fx, fy) that keeps the content point under it in place: the content point
 * under the focal is (offset + f) / s, and after the zoom the offset is that point * s' - f.
 */
inline Camera zoomAbout(Camera c, double viewW, double viewH, double fx, double fy, double scale)
{
  double ox = c.x * c.scale - viewW / 2, oy = c.y * c.scale - viewH / 2;
  double px = (ox + fx) / c.scale, py = (oy + fy) / c.scale;
  double nox = px * scale - fx, noy = py * scale - fy;
  return {(nox + viewW / 2) / scale, (noy + viewH / 2) / scale, scale};
}

/** Past [lo, hi] the value moves at a fraction of the finger (UIScrollView's zoom bounce feel): a log-space rubber band. */
inline double rubberScale(double s, double lo, double hi)
{
  if (s < lo) return lo * std::pow(s / lo, 0.35);
  if (s > hi) return hi * std::pow(s / hi, 0.35);
  return s;
}

} // namespace astryx::panzoom
