// Copyright (c) Meta Platforms, Inc. and affiliates.

// Plain-program tests of the shared spring integrator (../AstryxSpring.h) against the trajectories the views' own loops
// produced before they shared it (AstryxSpringGolden.h): the drag-and-snap / swipe-row settle (clamped) for the sheet's
// smooth spring, a quick fling, a fling against the goal and the old 400/40 row spring, and the pager's drag-back, each at
// 60 Hz, 120 Hz and with hitches. Also `physicsFor` against the library's (duration, bounce) conversion. Run by
// scripts/spring-test-native-cpp.sh (`npm run platform:test:native-cpp`); exits non-zero on the first failure.
#include "../AstryxSpring.h"
#include "AstryxSpringGolden.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iterator>
#include <vector>

using namespace astryx::motion;

namespace {
int failures = 0;

void expect(bool condition, const char *what)
{
  if (!condition) {
    std::printf("FAIL: %s\n", what);
    failures++;
  }
}

/** The frame times a display link delivers: 60 Hz, 120 Hz, or 120 Hz with hitches (33 ms and 70 ms frames). */
std::vector<double> frames(char kind)
{
  std::vector<double> times;
  const double jitter[] = {1.0 / 60, 1.0 / 120, 1.0 / 60, 0.033, 1.0 / 120, 0.07};
  for (int i = 0; i < 200; i++) times.push_back(kind == '6' ? 1.0 / 60 : kind == '1' ? 1.0 / 120 : jitter[i % 6]);
  return times;
}

/** A clamped settle from (from, v0) to goal, frame by frame until it lands, against a golden trajectory (6 decimals). */
template <std::size_t N>
void expectSettle(const char *name, const double (&golden)[N], double from, double v0, double goal, SpringPhysics physics, char rate)
{
  SpringState state{from, v0};
  std::size_t frame = 0;
  bool landed = false;
  for (double dt : frames(rate)) {
    landed = stepClamped(state, goal, physics, dt);
    if (frame >= N || std::fabs(state.position - golden[frame]) > 1e-6) {
      std::printf("FAIL: %s frame %zu: %.6f (golden %.6f)\n", name, frame, state.position, frame < N ? golden[frame] : NAN);
      failures++;
      return;
    }
    frame++;
    if (landed) break;
  }
  if (frame != N || !landed) {
    std::printf("FAIL: %s landed after %zu frames (golden %zu)\n", name, frame, N);
    failures++;
  }
}

/** The pager's drag-back (two axes to 0, unclamped, at rest when both are) against its golden trajectory. */
template <std::size_t N>
void expectDragBack(const char *name, const double (&gx)[N], const double (&gy)[N], char rate, double tolerance)
{
  SpringState x{120, 0}, y{-80, 0};
  const SpringPhysics physics{300, 2 * std::sqrt(300.0), 1};
  std::size_t frame = 0;
  bool rested = false;
  for (double dt : frames(rate)) {
    integrate(x, 0, physics, dt);
    integrate(y, 0, physics, dt);
    rested = isAtRest(x, 0) && isAtRest(y, 0);
    if (rested) x.position = y.position = 0;
    if (frame >= N || std::fabs(x.position - gx[frame]) > tolerance || std::fabs(y.position - gy[frame]) > tolerance) {
      std::printf("FAIL: %s frame %zu: (%.6f, %.6f)\n", name, frame, x.position, y.position);
      failures++;
      return;
    }
    frame++;
    if (rested) break;
  }
  if (frame != N || !rested) {
    std::printf("FAIL: %s rested after %zu frames (golden %zu)\n", name, frame, N);
    failures++;
  }
}
} // namespace

int main()
{
  using namespace astryx::motion::golden;
  const double pi = 3.14159265358979323846;
  const SpringPhysics smooth{std::pow(2 * pi / 0.5, 2), 4 * pi / 0.5, 1};
  const SpringPhysics quick{std::pow(2 * pi / 0.3, 2), 4 * pi / 0.3, 1};
  const SpringPhysics legacyRow{400, 40, 1};

  // The drag-and-snap view and the swipe row: bit-for-bit (to the golden's 6 decimals) at every frame rate.
  expectSettle("smooth rest 60", snap_smooth_rest_60, 0, 0, 300, smooth, '6');
  expectSettle("smooth rest 120", snap_smooth_rest_120, 0, 0, 300, smooth, '1');
  expectSettle("smooth rest jitter", snap_smooth_rest_jitter, 0, 0, 300, smooth, 'j');
  expectSettle("smooth fling 60", snap_smooth_fling_60, 0, 1500, 300, smooth, '6');
  expectSettle("smooth fling 120", snap_smooth_fling_120, 0, 1500, 300, smooth, '1');
  expectSettle("smooth fling jitter", snap_smooth_fling_jitter, 0, 1500, 300, smooth, 'j');
  expectSettle("smooth against 60", snap_smooth_against_60, 0, -800, 300, smooth, '6');
  expectSettle("smooth against 120", snap_smooth_against_120, 0, -800, 300, smooth, '1');
  expectSettle("smooth against jitter", snap_smooth_against_jitter, 0, -800, 300, smooth, 'j');
  expectSettle("quick fling 60", snap_quick_fling_60, 144, -600, 0, quick, '6');
  expectSettle("quick fling 120", snap_quick_fling_120, 144, -600, 0, quick, '1');
  expectSettle("quick fling jitter", snap_quick_fling_jitter, 144, -600, 0, quick, 'j');
  expectSettle("legacy row 60", snap_legacy_400_40_60, 144, 0, 0, legacyRow, '6');
  expectSettle("legacy row 120", snap_legacy_400_40_120, 144, 0, 0, legacyRow, '1');
  expectSettle("legacy row jitter", snap_legacy_400_40_jitter, 144, 0, 0, legacyRow, 'j');

  // The pager's drag-back: identical at 60 and 120 Hz. Under hitches the old loop rounded a long frame's substeps down
  // (7 of 4.7 ms for a 33 ms frame) where the shared integrator keeps 1/240 s substeps (8): within 0.05 pt.
  expectDragBack("pager 60", pager_60_x, pager_60_y, '6', 1e-6);
  expectDragBack("pager 120", pager_120_x, pager_120_y, '1', 1e-6);
  expectDragBack("pager jitter", pager_jitter_x, pager_jitter_y, 'j', 0.05);

  // physicsFor: the library's conversion (theme/springs springPhysics).
  const SpringPhysics fromTokens = physicsFor(0.5, 0);
  expect(std::fabs(fromTokens.stiffness - smooth.stiffness) < 1e-9 && std::fabs(fromTokens.damping - smooth.damping) < 1e-9 && fromTokens.mass == 1, "physicsFor(0.5, 0) is smooth");
  const SpringPhysics snappy = physicsFor(0.5, 0.15);
  expect(std::fabs(snappy.damping - 4 * pi * 0.85 / 0.5) < 1e-9, "physicsFor(0.5, 0.15): damping 4π(1 − bounce)/d");
  const SpringPhysics flatter = physicsFor(0.5, -0.5);
  expect(flatter.damping * flatter.damping > 4 * flatter.stiffness, "a negative bounce is overdamped");

  // A hitch is capped at 50 ms; a zero frame does not move it.
  SpringState capped{0, 0}, capped2{0, 0};
  integrate(capped, 300, smooth, 0.5);
  integrate(capped2, 300, smooth, kMaxFrame);
  expect(capped.position == capped2.position, "a frame longer than 50 ms integrates 50 ms");
  SpringState still{10, 5};
  integrate(still, 300, smooth, 0);
  expect(still.position == 10 && still.velocity == 5, "a zero frame moves nothing");

  if (failures > 0) {
    std::printf("%d failure(s)\n", failures);
    return EXIT_FAILURE;
  }
  std::printf("AstryxSpring: all cases passed\n");
  return EXIT_SUCCESS;
}
