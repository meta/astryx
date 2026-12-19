// Copyright (c) Meta Platforms, Inc. and affiliates.

// Status bar, home indicator and vertical bar behaviour for view controllers React Native does not own (the navigation
// design §3.2): React Native's root view controller is a plain UIViewController, so a navigation controller the platform
// adds as its child never decides the status bar style, the home indicator or (iOS 27.1) whether the system may present
// its bars vertically (UIViewControllerBasedStatusBarAppearance = YES; UIKit's containers forward each of these to
// their active child, but only through view-controller containment, which React Native's root has none of). Hosts
// register their controller here; AstryxRootViewController — the app's root controller (the app's React Native factory
// delegate returns it from createRootViewController) — forwards to the frontmost registered controller on its window.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** A host's controller decides the status bar and home indicator while it is on screen (weakly held). */
FOUNDATION_EXTERN void AstryxStatusBarRegisterController(UIViewController *controller);
FOUNDATION_EXTERN void AstryxStatusBarUnregisterController(UIViewController *controller);
/**
 * The registered controller that decides for `window`: the most recently registered one on it, visible, and outside
 * every view-controller boundary (AstryxViewControllerBoundary.h: a namespaced runtime's hosts never decide).
 */
FOUNDATION_EXTERN UIViewController *_Nullable AstryxStatusBarControllerForWindow(UIWindow *_Nullable window);
/** Asks `view`'s window's root controller to read the status bar and home indicator again. */
FOUNDATION_EXTERN void AstryxStatusBarSetNeedsUpdate(UIView *_Nullable view);
/**
 * Runs `update` (a host's AstryxStatusBarSetNeedsUpdate after its status bar request changed) the way that change shows:
 * a change of the bar's visibility (`statusBarHidden`) or the home indicator's (`autoHideHomeIndicator`) inside a 0.25 s
 * animation block, so UIKit plays the requested `statusBarAnimation` (slide or fade); a change of the STYLE alone
 * without animation, so the glyphs take their new colour in the frame the page changes in. A light/dark switch changes
 * the style in the same commit as the page and the header; inside the animation block UIKit faded the glyphs for
 * ~140–160 ms after the page had flipped (iOS 26.2). Both together animate: the visibility change wins.
 */
FOUNDATION_EXTERN void AstryxStatusBarApplyChange(BOOL visibilityChanged, void (^_Nullable update)(void));

/**
 * `requested`, or for UIKit's automatic answer (UIStatusBarStyleDefault) the explicit content colour of the appearance
 * `controller` is drawn in: its own or a parent's `overrideUserInterfaceStyle` (a presentation's `colorScheme`), else
 * its window's (AstryxAppearance's choice, there from the first frame), else the style it inherits. UIKit resolves its
 * automatic answer from the SYSTEM's appearance, so with the app set opposite the system the glyphs drew on the wrong
 * page (dark on black: app Dark, system Light; iOS 26.2).
 */
FOUNDATION_EXTERN UIStatusBarStyle AstryxStatusBarExplicitStyle(UIStatusBarStyle requested, UIViewController *controller);
/**
 * The style `controller` shows, never automatic: it follows childViewControllerForStatusBarStyle down as UIKit does and
 * resolves the last controller's answer with AstryxStatusBarExplicitStyle.
 */
FOUNDATION_EXTERN UIStatusBarStyle AstryxStatusBarResolvedStyle(UIViewController *controller);
/** The controller UIKit would ask for `controller`'s status bar style (childViewControllerForStatusBarStyle, followed down). */
FOUNDATION_EXTERN UIViewController *AstryxStatusBarStyleDecider(UIViewController *controller);

/**
 * The app's root view controller: forwards the status bar visibility, the home indicator and (iOS 27.1) the preferred
 * vertical bar behaviour to AstryxStatusBarControllerForWindow (else UIKit's default answer); never past a project
 * boundary. It answers the status bar STYLE itself (no child for it): the registered controller's answer resolved by
 * AstryxStatusBarResolvedStyle, so a screen that leaves the style automatic shows the app's appearance, not the
 * system's; with nothing registered on screen yet, the explicit content colour for the window's style — never UIKit's
 * automatic default, which on iOS 26.2 kept the launch screen's glyphs and faded them for ~0.5 s at launch.
 */
@interface AstryxRootViewController : UIViewController
@end

NS_ASSUME_NONNULL_END
