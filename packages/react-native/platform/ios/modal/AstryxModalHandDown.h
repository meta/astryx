// Copyright (c) Meta Platforms, Inc. and affiliates.

// Closing one window of a presentation stack while windows above it survive (the modal host's "hand-down"). UIKit only,
// no React Native: the modal host (AstryxModalHostView.mm) supplies which controllers are its windows and what happens
// to them; ios/Tests/AstryxModalHandDownTests.mm drives it with plain controllers in a real window. Main queue only.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

typedef struct {
  /** Controllers presented above the closing one, bottom to top. */
  NSUInteger above;
  /** Of those, the ones the closing window owns (presented while it was the top window: an alert it showed): they go. */
  NSUInteger owned;
  /** The rest, from the first other modal-host window up (with anything presented over them): presented again. */
  NSUInteger survivors;
} AstryxModalHandDownCounts;

/** Hooks of one close. Every survivor ends in exactly one of `willPresentAgain` (then presented) or `ended`. */
@interface AstryxModalHandDownHooks : NSObject
/** Whether `controller` is a modal-host window (decides where the closing window's own controllers end). */
@property (nonatomic, copy) BOOL (^isHost)(UIViewController *controller);
/** A survivor is about to be presented again (re-attach its delegate, registry entry). */
@property (nonatomic, copy, nullable) void (^willPresentAgain)(UIViewController *controller);
/** A survivor could not be presented again (it stayed attached past the bound): it is gone for good. */
@property (nonatomic, copy, nullable) void (^ended)(UIViewController *controller);
@end

/**
 * Close `closing`. Nothing above: `[closing dismissViewControllerAnimated:]` (`direct`). Only its own controllers above:
 * its presenter dismisses it with them. Survivors above: the screen is covered with a snapshot, the presenter dismisses
 * the whole chain without animation, the survivors are presented again in order without animation (each once its old
 * presentation has detached; bounded), the closing window's snapshot fades out under them, and VoiceOver moves to the
 * top survivor. `completion` runs once the closing window is gone (before survivors return). `direct` performs the
 * nothing-above case (React Native's own dismissal). Returns the counts it acted on.
 */
/**
 * Whether `controller` is being handed down right now (dismissed with a window below it and about to be presented again).
 * A presenter that watches its controller's disappearance (viewDidDisappear) must not treat that as "gone" meanwhile.
 */
FOUNDATION_EXPORT BOOL AstryxModalIsHandingDown(UIViewController *controller);

/** Runs `block` once the hand-down of `controller` is over (presented again, or not), or at once when none is running. */
FOUNDATION_EXPORT void AstryxModalWhenHandDownEnds(UIViewController *controller, void (^block)(void));

/**
 * The owner closed `controller` while it is being handed down (JavaScript set it not visible): it is not presented again,
 * and no `ended` hook runs for it (the owner already handled the close); its when-over blocks run as usual.
 */
FOUNDATION_EXPORT void AstryxModalCancelHandDown(UIViewController *controller);

/**
 * `controller`'s window is closed for the person (its owner closed it, or is gone) while UIKit still holds it (a
 * dismissal waiting for a transition, an orphan under a live window): every touch goes to what is below it, as after a
 * finished dismissal. Its view stops taking touches, and so does its presentation's container: UIKit's
 * container view (UITransitionView) hit-tests itself when nothing inside it does, so a hidden or non-interactive window
 * alone still takes every tap. The container is left alone when a window presented above lives inside it (that window
 * keeps its touches). Re-applied when a hand-down presents the controller again; undone by AstryxModalTakeTouchesAgain.
 */
FOUNDATION_EXPORT void AstryxModalLetTouchesThrough(UIViewController *controller);

/** Before a new presentation of `controller` (its owner shows it again): it takes touches again. No-op if never let through. */
FOUNDATION_EXPORT void AstryxModalTakeTouchesAgain(UIViewController *controller);

/**
 * While a transition runs on `closing` or above it (a window above still being dismissed, `closing` still entering),
 * the close waits for it to settle (on the transition coordinator, never spinning; UIKit would refuse the dismissal and
 * leave the window presented). Meanwhile the window lets every touch through (AstryxModalLetTouchesThrough), from the
 * close on, and it is hidden if the chain still moves after a few seconds. A deferred close returns zero counts: callers
 * only log the counts, and tests read them from settled chains.
 */
FOUNDATION_EXPORT AstryxModalHandDownCounts AstryxModalCloseWindow(UIViewController *closing, BOOL animated, AstryxModalHandDownHooks *hooks,
                                                                   void (^direct)(void (^_Nullable completion)(void)), void (^_Nullable completion)(void));

NS_ASSUME_NONNULL_END
