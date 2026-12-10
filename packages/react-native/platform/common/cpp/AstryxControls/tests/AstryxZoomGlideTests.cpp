// Copyright (c) Meta Platforms, Inc. and affiliates.

// Plain-program tests of the zoom pager's release glide (../AstryxZoomGlide.h), the same cases as the library's
// zoomPager.test.ts and the Kotlin ZoomGlideTest: a fling inside the bounds stops where UIScrollView projects it, the
// path does not depend on the frame rate, a fling that reaches an edge glides past it and springs back, a release past an
// edge springs back, an axis that fits does not glide, a slow release rests at once. Run by
// scripts/safe-area-test-native-cpp.sh (`npm run platform:test:native-cpp` in packages/react-native); exits non-zero on
// the first failure.
#include "../AstryxZoomGlide.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>

using namespace astryx::controls;

namespace {
int failures = 0;

void expect(bool condition, const char *what)
{
  if (!condition) {
    std::printf("FAIL: %s\n", what);
    failures++;
  }
}

struct Run {
  ZoomGlideAxis axis;
  double peak = 0;
};

Run run(ZoomGlideAxis axis, double bound, double rate, double frameMs = 16)
{
  Run r;
  r.peak = axis.x;
  double t = 0;
  while (!axis.done && t < 10000) {
    axis = zoomGlideStep(axis, bound, rate, frameMs);
    t += frameMs;
    if (std::fabs(axis.x) > std::fabs(r.peak)) {
      r.peak = axis.x;
    }
  }
  r.axis = axis;
  return r;
}
} // namespace

int main()
{
  const Run fast = run(zoomGlideStart(0, 1.5, 2000), 2000, kZoomDecelerationFast);
  expect(fast.axis.done && fast.axis.x > 145 && fast.axis.x < 150, "fast: stops near x0 - v0/ln 0.99");
  const Run normal = run(zoomGlideStart(0, 1.5, 2000), 2000, kZoomDecelerationNormal);
  expect(normal.axis.x > 740 && normal.axis.x < 750, "normal: stops near x0 - v0/ln 0.998");

  const Run at60 = run(zoomGlideStart(10, -2, 300), 300, kZoomDecelerationFast, 16.67);
  const Run at120 = run(zoomGlideStart(10, -2, 300), 300, kZoomDecelerationFast, 8.33);
  expect(std::fabs(at60.axis.x - at120.axis.x) < 1, "the path does not depend on the frame rate");

  const Run edge = run(zoomGlideStart(80, 3, 100), 100, kZoomDecelerationFast);
  expect(edge.peak > 100 && edge.peak < 200, "a fling reaching the edge glides past it");
  expect(edge.axis.done && edge.axis.x == 100 && edge.axis.v == 0, "and rests on the edge");

  const Run back = run(zoomGlideStart(-140, 0, 100), 100, kZoomDecelerationFast);
  expect(back.axis.x == -100, "a release past the edge springs back to it");
  const Run outward = run(zoomGlideStart(-140, -1, 100), 100, kZoomDecelerationFast);
  expect(outward.peak < -140 && outward.axis.x == -100, "a release past the edge moving out goes on a little, then back");
  const Run banded = run(zoomGlideStart(-140, -1, 100, 0.35), 100, kZoomDecelerationFast);
  expect(banded.peak > outward.peak && banded.peak < -140 && banded.axis.x == -100, "past the edge the spring starts at the rubber-banded speed: a smaller overshoot");
  expect(zoomGlideStart(50, 1, 100, 0.35).v == 1, "inside the bounds the release speed is the finger's");

  expect(zoomGlideStart(12, 2, 0).v == 0, "an axis that fits does not glide");
  const Run fits = run(zoomGlideStart(12, 2, 0), 0, kZoomDecelerationFast);
  expect(fits.peak == 12 && fits.axis.x == 0, "it springs back to the centre");

  const ZoomGlideAxis slow = zoomGlideStep(zoomGlideStart(5, 0.005, 100), 100, kZoomDecelerationFast, 16);
  expect(slow.done && slow.v == 0, "a slow release inside the bounds rests at once");

  if (failures > 0) {
    std::printf("%d failure(s)\n", failures);
    return EXIT_FAILURE;
  }
  std::printf("AstryxZoomGlideTests: all passed\n");
  return EXIT_SUCCESS;
}
