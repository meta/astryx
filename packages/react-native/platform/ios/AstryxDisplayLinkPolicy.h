// Copyright (c) Meta Platforms, Inc. and affiliates.

// The one frame-rate policy for every CADisplayLink the platform drives (settles, springs, auto-scroll). ProMotion
// iPhones run 10–120 Hz; a display link with no preferred range is held to 60 Hz on iPhone, so platform-driven
// motion would run at half the rate of the system transitions beside it. Every owner of a display link calls
// `AstryxDisplayLinkApplyPolicy` right after creating it (a source guard holds every construction under ios/ to this)
// and names the phase the link serves:
//
//   interacting  a finger drives the motion (a drag's auto-scroll, a gesture follower): preferred 120 Hz, 80–120
//   animating    a settle, spring or timed curve runs on its own: the same range
//   idle         the link is kept alive while nothing moves: 60 Hz (the system may go lower)
//
// Low Power Mode caps every phase at 60 Hz (Apple's ProMotion guidance); the policy observes the power state and
// re-applies itself to every live link when it changes, so an owner sets the phase once. Below iOS 15 (no
// `preferredFrameRateRange`) the call is a no-op. The app opts in with `CADisableMinimumFrameDurationOnPhone` in its
// Info.plist (both apps do; the shell generator writes it): without the key iPhone ignores ranges above 60.
//
// Objective-C only (a public header of the pod: the capabilities import it as <AstryxPlatform/…>).
#import <Foundation/Foundation.h>
#import <QuartzCore/QuartzCore.h>

NS_ASSUME_NONNULL_BEGIN

typedef NS_ENUM(NSInteger, AstryxDisplayLinkPhase) {
  /** The link is kept alive while nothing moves. */
  AstryxDisplayLinkPhaseIdle = 0,
  /** A finger drives the motion: a drag's auto-scroll, a gesture follower. */
  AstryxDisplayLinkPhaseInteracting = 1,
  /** A settle, spring or timed curve runs on its own. */
  AstryxDisplayLinkPhaseAnimating = 2,
};

/** A frame-rate range in Hz (`CAFrameRateRange`'s shape, available on every iOS so the policy is testable as a pure function). */
typedef struct AstryxDisplayLinkRates {
  float minimum;
  float maximum;
  float preferred;
} AstryxDisplayLinkRates;

/** The policy as a pure function: the rates for a phase, under Low Power Mode or not. */
FOUNDATION_EXPORT AstryxDisplayLinkRates AstryxDisplayLinkRatesForPhase(AstryxDisplayLinkPhase phase, BOOL lowPowerMode);

/**
 * Applies the policy to `link` for `phase` (main thread) and keeps the link, weakly, for re-application when Low Power
 * Mode changes; a later call with another phase replaces the phase. A paused link keeps its policy; the owner
 * invalidates the link as before, and invalidate + release ends it (the entry drops out on its own). A no-op below
 * iOS 15 and for a nil link.
 */
FOUNDATION_EXPORT void AstryxDisplayLinkApplyPolicy(CADisplayLink *_Nullable link, AstryxDisplayLinkPhase phase);

/** The phase the policy last applied to `link`, or `nil` when the link is not under the policy (tests, diagnostics). */
FOUNDATION_EXPORT NSNumber *_Nullable AstryxDisplayLinkPolicyPhase(CADisplayLink *_Nullable link);

/** Re-applies the policy to every live link for `lowPowerMode` (what the power-state observer does; exposed for tests). */
FOUNDATION_EXPORT void AstryxDisplayLinkPolicyReapply(BOOL lowPowerMode);

NS_ASSUME_NONNULL_END
