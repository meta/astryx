// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAppearanceRelay: tells React Native's Appearance module (`Appearance`, `useColorScheme`) that a window turned
// light or dark, for a presented controller that is on screen.
//
// React Native learns of a switch only from its root view: RCTSurfaceHostingView's traitCollectionDidChange posts
// RCTUserInterfaceStyleDidChangeNotification with its traits, and the Appearance module turns a changed scheme into an
// event. UIKit takes a full-screen presenter's view out of the window (UIModalPresentationFullScreen), so while a
// full-screen presentation is up nothing told JavaScript: a route's mode was never sent again and its React content kept
// the old theme, a page sheet presented over it included (an app's Showcase apps after a live
// switch to dark). The presentation host's controller follows its window's style while it is on screen and posts the
// same notification with the window's traits when the style changes. React Native ignores a scheme it already has, so
// over a page sheet (whose presenter's root view still posts) nothing changes.
//
// The window's traits, not the controller's: a route that pins a style (`colorScheme`) pins only its controller;
// JavaScript still needs the window's (the system's, or the one `Appearance.setColorScheme` set on the window).
// iOS 17+ follows the window through trait-change registration on it. Before iOS 17 a window can't be registered on, so
// a zero-size, empty probe view (no touches, no accessibility) is added to the window itself (never to a React view): the window's own subview
// inherits the window's style whatever a route pins, and its traitCollectionDidChange stands in; it is removed when
// following stops. Nothing is posted while the app is in the background, as React Native's root view does (iOS flips
// the traits to take its snapshots); the style is compared again when the app becomes active.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxAppearanceRelay : NSObject
/** Follows `window`'s light/dark style from now on (its current style is the baseline; nothing is posted for it); nil stops. */
- (void)followWindow:(nullable UIWindow *)window;
/** Compares the followed window's style with the last one reported and posts if it changed. */
- (void)windowTraitsMayHaveChanged;
@end

#if ASTRYX_TEST_SEAMS
/**
 * Test seam: follow through the pre-iOS 17 probe view on any iOS, so an XCTest proves that path on a current simulator.
 * Compiled only into the XCTest build (ASTRYX_TEST_SEAMS: the podspec defines it only for `ASTRYX_POD_TESTS=1` pod
 * installs); an app binary has no override path (scripts/check-release-test-seams.sh).
 */
FOUNDATION_EXPORT void AstryxAppearanceRelaySetWindowProbeForTesting(BOOL usesProbe);
#endif

NS_ASSUME_NONNULL_END
