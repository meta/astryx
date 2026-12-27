// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform's spring integrator, shared by its spring-driven views (the drag-and-snap view, the swipe row, the
// zoomable pager's drag-back) through AstryxSpringDriver (ios/controls), and free of UIKit, React Native and Yoga so it is
// tested as a plain program (tests/AstryxSpringTests.cpp, scripts/spring-test-native-cpp.sh) against the trajectories the
// views' own loops produced before they shared it.
//
// A frame advances the spring by its frame time (capped at 50 ms: a hitch does not teleport it) in ceil(dt · 240)
// semi-implicit Euler substeps (velocity first, then position), mass-spring-damper:
//   a = (−k (x − goal) − c v) / m
// The physics come from the library's motion springs (theme/springs: stiffness (2π/d)², damping 4π(1 − bounce)/d, mass 1),
// sent as props, or from `physicsFor(duration, bounce)` here for a view with no JavaScript numbers.
#pragma once

#include <algorithm>
#include <cmath>

namespace astryx::motion {

/** Stiffness, damping, mass: React Native's `Animated.spring` triple and the views' `spring*` props. */
struct SpringPhysics {
  double stiffness;
  double damping;
  double mass;
};

/** A one-axis spring's state: position (pt) and velocity (pt/s). */
struct SpringState {
  double position;
  double velocity;
};

/** The longest frame a step integrates (s): a hitch longer than this moves the spring as if it lasted this long. */
constexpr double kMaxFrame = 0.05;
/** Substeps per second. */
constexpr double kSubstepRate = 240;
/** At rest: within this distance of the goal (pt) and slower than this (pt/s). */
constexpr double kRestDistance = 0.5;
constexpr double kRestSpeed = 20;

/** Apple's (duration, bounce) as physics (mass 1): ω = 2π / duration, damping ratio 1 − bounce, or 1 / (1 + bounce) below 0. */
inline SpringPhysics physicsFor(double duration, double bounce)
{
  const double pi = 3.14159265358979323846;
  const double omega = (2 * pi) / std::max(0.01, duration);
  const double b = std::clamp(bounce, -0.99, 0.99);
  const double zeta = b >= 0 ? 1 - b : 1 / (1 + b);
  return {omega * omega, 2 * zeta * omega, 1};
}

/** Advances `state` toward `goal` by one frame of `frameSeconds`. */
inline void integrate(SpringState &state, double goal, SpringPhysics physics, double frameSeconds)
{
  const double dt = std::min(kMaxFrame, std::max(0.0, frameSeconds));
  const int steps = std::max(1, static_cast<int>(std::ceil(dt * kSubstepRate)));
  const double h = dt / steps;
  const double mass = std::max(0.01, physics.mass);
  for (int i = 0; i < steps; i++) {
    const double a = (-physics.stiffness * (state.position - goal) - physics.damping * state.velocity) / mass;
    state.velocity += a * h;
    state.position += state.velocity * h;
  }
}

/** Near enough to the goal and slow enough to stop. */
inline bool isAtRest(const SpringState &state, double goal)
{
  return std::fabs(state.position - goal) < kRestDistance && std::fabs(state.velocity) < kRestSpeed;
}

/**
 * One frame of a clamped spring (the drag-and-snap view's and the swipe row's settle): integrates, and lands it on the
 * goal (velocity 0) when it passed the goal this frame or came to rest. Returns true when it landed.
 */
inline bool stepClamped(SpringState &state, double goal, SpringPhysics physics, double frameSeconds)
{
  const double from = state.position;
  integrate(state, goal, physics, frameSeconds);
  const bool crossed = (from - goal) * (state.position - goal) < 0;
  if (crossed || isAtRest(state, goal)) {
    state.position = goal;
    state.velocity = 0;
    return true;
  }
  return false;
}

} // namespace astryx::motion
