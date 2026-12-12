// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app delegate of a generated app shell (docs/architecture/app-shell.md §2.4): what React Native's template app
// delegate does — nothing beyond answering launch — as a platform class, so a shell's own AppDelegate is one generated
// line (`@main class AppDelegate: AstryxAppDelegate {}`) and app-level hooks that may come (push, background work) have
// a home that is not an app file. The work of a UIScene app is the scene delegate's: AstryxSceneDelegate.h. Public
// header of the core pod (Objective-C only, so Swift imports it through the pod's module).
//
// Opened URLs reach a UIScene app's scene delegate, not this class; `application:openURL:options:` is here for a shell run
// without a scene manifest, and makes the same call AstryxSceneDelegate makes (AstryxOpenURLClaim.h).
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxAppDelegate : UIResponder <UIApplicationDelegate>

/** Answers YES. A subclass that overrides it calls super. */
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(nullable NSDictionary<UIApplicationLaunchOptionsKey, id> *)launchOptions;

/**
 * The open sign-in's claim first (`AstryxOpenURLClaimURL` with the options' source application: YES, swallowed), then
 * React Native's Linking (`RCTLinkingManager`). A subclass that overrides it calls super first.
 */
- (BOOL)application:(UIApplication *)application openURL:(NSURL *)url options:(NSDictionary<UIApplicationOpenURLOptionsKey, id> *)options;

@end

NS_ASSUME_NONNULL_END
