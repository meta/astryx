// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The keyboard dock's side-inset animation (AstryxKeyboardDock revision 4,
// `animatesSideInsets`): a commit that changes the dock's own left/right padding lands in one frame in React's layout;
// this animates what that one commit changed under the dock — every layer's position and size, and the paths and corner
// radius React Native's view drawing derives from a size (background, border and box-shadow layers, shadow paths,
// masks) — from the geometry captured just before the commit to the model after it, on the render server. See
// AstryxKeyboardDockView.mm.
#import <QuartzCore/QuartzCore.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether a dock's padding change is a side-inset change worth animating (pure; the XCTest covers it): the left or the
 * right content inset moved by more than a hundredth of a point. Non-finite inputs are no change.
 */
FOUNDATION_EXPORT BOOL AstryxDockSideInsetsChanged(CGFloat oldLeft, CGFloat oldRight, CGFloat newLeft, CGFloat newRight);

/**
 * The timing iOS 26.2 Messages gives its composer's 16 → 28 pt side-inset change at an interactive dismissal's touch-up
 * (captured on an iPhone 17 Pro simulator, per frame: 25 % at 42 ms, 52 % at 75 ms, 83 % at 143 ms, 94 % at
 * 193 ms): a critically damped spring, ω ≈ 23.3 /s (mass 1, stiffness 543, damping 46.6), no initial velocity, its
 * duration the spring's settling duration. A fresh copy each call (the caller sets key path and values).
 */
FOUNDATION_EXPORT CASpringAnimation *AstryxDockSideSpring(void);

/**
 * How far `timing` (a CASpringAnimation's spring, else a CABasicAnimation's duration and timing function) has carried
 * its value `elapsed` seconds after it began, 0 at the start and 1 at the end (pure; the XCTest covers it). A spring may
 * pass 1 before it settles. 0 for a non-positive or non-finite `elapsed`.
 */
FOUNDATION_EXPORT CGFloat AstryxDockSideProgress(CABasicAnimation *timing, CFTimeInterval elapsed);

/**
 * Captures a layer tree's geometry before a commit and animates what the commit changed. One capture at a time: a
 * second capture replaces the first. Every animation it adds is keyed `astryx.dockSide.*` (unique per generation, so a
 * new change composes with one still running instead of replacing it); positions, sizes and corner radii are ADDITIVE
 * (from old − new to zero over the model), so the model is the new layout at once and a later commit that moves a layer
 * again keeps its remaining motion relative to the new model — nothing is ever left offset once the animations end.
 * Paths (which cannot be additive) animate from the drawn path to the model's.
 */
@interface AstryxDockSideAnimator : NSObject
/** Records the geometry of every layer under `root` (root itself excluded: its place is the caller's). */
- (void)captureLayersUnder:(CALayer *)root;
/** Whether a capture is waiting for its commit. */
@property (nonatomic, readonly) BOOL hasCapture;
/**
 * Animates every layer under `root` whose geometry differs from the capture, from the captured geometry to its model now,
 * with `timing`'s class and timing (copied per animation); a layer the commit replaced (React Native rebuilds its
 * box-shadow layers) is matched to the one it replaced by kind and order among its superlayer's non-view sublayers.
 * `reduceMotion` (UIAccessibilityIsReduceMotionEnabled): nothing is animated, the commit's frame stands, as without the
 * prop. Clears the capture. Returns how many layers it animated.
 */
- (NSUInteger)animateLayersUnder:(CALayer *)root timing:(CABasicAnimation *)timing reduceMotion:(BOOL)reduceMotion;
/**
 * As animateLayersUnder:timing:reduceMotion:, on a timeline that began at `timelineStart` (CACurrentMediaTime; NaN or
 * the future: now): the motion Messages starts at the keyboard's own start (a show) or at the touch-up (a dismissal)
 * stays on that timeline although the commit lands a frame or two later. Nothing jumps: what the timeline has already
 * covered (AstryxDockSideProgress at the commit) is a second additive animation from that much to zero over a short
 * catch-up, so the drawn geometry starts exactly where it was. Paths start at the commit on the same timing.
 */
- (NSUInteger)animateLayersUnder:(CALayer *)root timing:(CABasicAnimation *)timing timelineStart:(CFTimeInterval)timelineStart reduceMotion:(BOOL)reduceMotion;
/**
 * As animateLayersUnder:timing:timelineStart:reduceMotion:, but the captured geometry stays DRAWN (each changed layer
 * holds its old place, size and paths over the new model) until releaseHoldWithTiming: — iOS 26.2 Messages keeps its
 * composer's keyboard-up width while a finger still holds an interactive dismissal after the keyboard has left, and
 * changes it from the touch-up. A hold ends on its own only after a long failsafe.
 */
- (NSUInteger)holdLayersUnder:(CALayer *)root reduceMotion:(BOOL)reduceMotion;
/** Whether a hold is drawn now (a held layer still carries its hold). */
@property (nonatomic, readonly) BOOL isHolding;
/** Animates every held change from its held geometry to the model as it is now, with `timing`. Returns how many layers. */
- (NSUInteger)releaseHoldWithTiming:(CABasicAnimation *)timing;
/** Drops the capture without animating. */
- (void)discardCapture;
/**
 * Removes this animator's animations from every layer it animated that is no longer under `root` (a view unmounted —
 * and so perhaps recycled into another place — while its animation ran): a recycled view never carries an offset.
 */
- (void)sweepLayersNotUnder:(CALayer *)root;
/** Removes every animation this animator added, wherever its layer is now. */
- (void)removeAllAnimations;
/** How many layers carry one of its animations still running now (the XCTest's count; a hold counts). */
@property (nonatomic, readonly) NSUInteger animatedLayerCount;
@end

NS_ASSUME_NONNULL_END
