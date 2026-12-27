// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxKeyboardDockSurfaceView: the keyboard dock's UIKit half, free of any engine (AstryxKeyboardDockSurfaceView.mm
// describes the behaviour). It adopts the generated AstryxKeyboardDockHost: an engine sets the changed props, then
// calls didUpdateProps once per update; the view's events go to `eventSink`. The engine mounts the dock's children into
// `childHost` (the carrier), lays this view out at its own view's bounds whenever that view is laid out, reports its
// commits (-engineDidMountChanges:, and -engineWillMountSideInsetChange before a commit that changes the dock's side
// padding), and resolves the transcript `transcriptNativeID` names (viewMatchesID, scrollViewOfView).
#import <UIKit/UIKit.h>

#import "AstryxKeyboardDockHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxKeyboardDockSurfaceView : UIView <AstryxKeyboardDockHost>

/** Where the engine mounts the dock's children (the carrier that rides the keyboard). */
@property (nonatomic, readonly) UIView *childHost;
/** The engine's view that holds this one (nil: this view): the transcript is searched from its ancestors. */
@property (nonatomic, weak, nullable) UIView *hostView;
/** Whether `view` carries the engine id `identifier` (React Native's nativeID); nil: no transcript is found. */
@property (nonatomic, copy, nullable) BOOL (^viewMatchesID)(UIView *view, NSString *identifier);
/** The scroll view an engine view stands for (React Native's scroll view component's), else nil (a UIScrollView is itself). */
@property (nonatomic, copy, nullable) UIScrollView *_Nullable (^scrollViewOfView)(UIView *view);

/** The carrier's current downward offset from its laid-out place, in points (0 at rest). */
@property (nonatomic, readonly) CGFloat carrierOffset;

/** Before an engine commit that changes the dock's own left/right padding is mounted (`animatesSideInsets`). */
- (void)engineWillMountSideInsetChange;
/** After each engine commit is mounted (`changed`: it carried view changes). */
- (void)engineDidMountChanges:(BOOL)changed;

@end


/**
 * The carrier's downward offset, the one rule the view applies at every layout (pure; the XCTest covers it):
 * - 0 unless the dock follows the keyboard, the keyboard is docked (`hasSettledTop`) and no notification-driven
 *   animation is running (`isAnimating`: UIKit moves the keyboard itself then, and the JavaScript layout rides it);
 * - else how far the keyboard's current top (`currentTop`, from the keyboard layout guide, window points) sits below
 *   the top it settled at (`settledTop`, the last keyboard notification's end frame), never negative — an interactive
 *   drag only ever moves the keyboard down from its settled place.
 */
FOUNDATION_EXPORT CGFloat AstryxKeyboardDockOffset(BOOL followsKeyboard, BOOL isAnimating, BOOL hasSettledTop, CGFloat settledTop, CGFloat currentTop);

/**
 * The carrier's offset while a docked keyboard is settled, when the dock itself may have moved in the window since the
 * keyboard settled (pure; the XCTest covers it). `drift` is how far the dock's bottom edge sits below where it was when
 * the keyboard settled (window points): a form sheet dragged down by its content carries the dock down. UIKit solves the
 * keyboard layout guide in window space while the sheet moves (iOS 26.2: the guide's window top stays on the keyboard as
 * the dock drifts, and follows the keyboard once the finger drags it too, 24/24 Social comments drag-closes),
 * so `currentTop` is the keyboard's own top: the children stay on it — `currentTop − settledTop` below their
 * settled place, less the drift that carried their laid-out place down — whether the keyboard stays (held up against
 * the drift) or follows the finger down (an interactive dismissal in a still sheet is drift 0: AstryxKeyboardDockOffset).
 * (An earlier build also subtracted the drift from the guide's top, reading the guide as carried with the dock: once the keyboard
 * followed the finger the children stayed at the keyboard's settled top, rose over the sheet's content and were clipped
 * by the sheet's top edge while the keyboard was still up, 7–12 frames.) A dock moved up (a sheet UIKit lifts) is no
 * drift. 0 under the same conditions as AstryxKeyboardDockOffset.
 */
FOUNDATION_EXPORT CGFloat AstryxKeyboardDockFollowOffset(BOOL followsKeyboard, BOOL isAnimating, BOOL hasSettledTop, CGFloat settledTop, CGFloat currentTop, CGFloat drift);

/**
 * Which keyboard-guide top the drag rule follows (window points; pure, the XCTest covers it): the guide's model top
 * (`modelTop`), which this layout pass puts on screen in the same commit as the keyboard, rather than the presentation
 * (`presentedTop`), which still holds the previous frame's top while UIKit lays the dock out for a drag step. The
 * presentation stands in only where the model is not this frame's keyboard: a guide change animated by an animation the
 * pass does not run inside (`guideAnimatesOnItsOwn`), and the guide back at its rest (`restTop`, no keyboard) while the
 * drawn keyboard is still up — a hide UIKit solves before its will-change-frame notification, which places the children
 * itself. A non-finite top yields the other.
 */
FOUNDATION_EXPORT CGFloat AstryxKeyboardDockFollowTop(CGFloat modelTop, CGFloat presentedTop, CGFloat restTop, BOOL guideAnimatesOnItsOwn);

/**
 * Where the children's bottom edge goes when a keyboard notification's show, hide or height change is ridden (window
 * points; the carrier is animated there on the render server with the notification's duration and curve, in the
 * keyboard's own transaction): `gap` above a docked keyboard's settled top (`settledTop`, the end frame's) while the
 * keyboard covers the band the children rest in, at their rest (`restBottom`) otherwise and after a hide. With no rest
 * known (the dock never laid out with the keyboard hidden: its first hide) the laid-out bottom stands in for it, so the
 * children go to where the layout puts them and never below. The carrier's offset is this minus the children's laid-out
 * bottom at every layout pass of the ride: a padding commit that moves the laid-out bottom moves the carrier's model by
 * the opposite, and nothing on screen moves. NaN when the laid-out bottom is not finite.
 */
FOUNDATION_EXPORT CGFloat AstryxKeyboardDockRideTarget(BOOL docked, CGFloat settledTop, CGFloat gap, CGFloat restBottom, CGFloat laidOutBottom);

/**
 * The bottom content inset a transcript riding the dock gets: what the dock's children cover of the list, from the
 * list's bottom edge up to the children's top as drawn (`listBottom − drawnTop`, window points, never negative) — the
 * composer and the bottom inset it rests on with the keyboard hidden, the composer and the keyboard with it up, and
 * every value in between on the same frames the children move. The whole inset is the dock's, so a list React Native
 * scrolls to its end (`scrollToEnd` counts the content inset) lands above the composer, and an inset that arrives after
 * such a scroll moves the list with it (AstryxKeyboardDockTranscriptOffset). Non-finite inputs give 0.
 */
FOUNDATION_EXPORT CGFloat AstryxKeyboardDockTranscriptInset(CGFloat listBottom, CGFloat drawnTop);

/**
 * Where a scroll view's offset goes when its bottom content inset changes from `oldInset` to `newInset`: a list at its
 * end — within `threshold` of the end as React Native's `scrollToEnd` rests it, `contentHeight + oldInset −
 * viewportHeight` (UIKit's automatic safe-area inset, `automaticBottom`, only adds room past it) — moves by the inset's
 * change, so the newest row keeps its place on the composer (and a list scrolled past that end keeps its overshoot);
 * any other offset is kept (the reader left the end; the content stays where it was read). The result stays within
 * `−topInset` and the new scrollable maximum (`contentHeight + newInset + automaticBottom − viewportHeight`).
 */
FOUNDATION_EXPORT CGFloat AstryxKeyboardDockTranscriptOffset(CGFloat offsetY, CGFloat contentHeight, CGFloat viewportHeight, CGFloat topInset, CGFloat automaticBottom, CGFloat oldInset, CGFloat newInset, CGFloat threshold);

/**
 * Whether a keyboard end frame (window points) is a docked keyboard covering the window's bottom band: a positive
 * height whose top is above the window's bottom and whose bottom reaches it within a point. A hidden keyboard
 * (`screenY` at or past the window's bottom), an iPad floating or split keyboard (ending above it) and an empty frame
 * are not docked, the rule the JavaScript keyboard frame uses.
 */
FOUNDATION_EXPORT BOOL AstryxKeyboardDockIsDocked(CGRect endFrame, CGFloat windowHeight);

NS_ASSUME_NONNULL_END
