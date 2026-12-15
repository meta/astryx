// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. No modal window outlives its owner. The library's Modal hosts (the platform's
// AstryxModalHostView and the project host's project host, subclasses of React Native's RCTModalHostViewComponentView) present
// a controller that UIKit keeps on screen independently of the view tree. When the host unmounts while its window
// is still up, React Native only starts a dismissal (with a snapshot of the content added to animate it) and its recycling
// then forgets the controller; nothing makes sure the window actually leaves. A window that stays (a snapshot of the last
// frame over the app) blocks every tap under it. See AstryxModalOwnerGone.mm. Main queue only.
#import <React/RCTModalHostViewComponentView.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * The host left the view tree (unmounted) or is being recycled or invalidated: whatever window it presented goes now.
 * - Still presented and not leaving: dismissed without animation through the host's own dismissal (the platform host's
 *   hand-down keeps the windows above it); a presentation still entering is dismissed when its transition ends.
 * - React Native's dismissal snapshot (added over the content to animate the exit) is removed at once, so nothing of the
 *   departed owner shows while the dismissal completes.
 * - A window still attached shortly after (a dismissal UIKit refused, or one never started) is dismissed directly from its
 *   presenter, unless a hand-down is presenting it again.
 * Returns whether a window was still up. The library's Modal hosts call it from their own didMoveToSuperview (when it
 * leaves), prepareForRecycle and invalidate; React Native's own class is not changed at runtime.
 */
FOUNDATION_EXPORT BOOL AstryxModalHostOwnerGone(RCTModalHostViewComponentView *host);

/**
 * The window `controller` stands for is up and its owner is gone: it leaves. Not presented: nothing. Leaving already:
 * it finishes. Entering: dismissed when its transition ends. Otherwise dismissed now without animation, through `dismiss`
 * (the owner's own dismissal, while the owner still exists) or from its presenter.
 * Never takes a live window down with it: with a window presented above (a sheet opened from it, another Modal, an
 * alert) and a dismissal that would take it along (`dismissKeepsWindowsAbove` NO, or no `dismiss`), the orphan is made
 * inert instead (hidden, untouchable, silent to VoiceOver) and dismissed once nothing live is above it.
 * It is looked at again (0.5 s, then every 2 s) until it is gone, holding it weakly. Returns whether it was up.
 */
FOUNDATION_EXPORT BOOL AstryxWindowOwnerGone(UIViewController *_Nullable controller, BOOL dismissKeepsWindowsAbove, void (^_Nullable dismiss)(UIViewController *controller));

/** The controller the host presents, if React Native made one (nil before the first presentation and after recycling). */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxModalHostController(RCTModalHostViewComponentView *host);

/**
 * Tests only: look React Native's controller ivar up under another name (NULL: the real one), as a React Native that
 * renamed it would leave the guard — which must then do nothing (and say so once with an os_log fault).
 */
FOUNDATION_EXPORT void AstryxModalOwnerGoneSetControllerIvarNameForTesting(const char *_Nullable name);

NS_ASSUME_NONNULL_END
