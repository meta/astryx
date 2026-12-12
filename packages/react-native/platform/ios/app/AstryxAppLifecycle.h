// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform's app-lifecycle entry on iOS, for an app shell the platform did not write: a hand-made native project, or
// one a framework generates (its AppDelegate / SceneDelegate instead of the generated shell's AstryxAppDelegate /
// AstryxSceneDelegate, which run the same steps themselves). Public header of the core pod, Objective-C only, so Swift
// imports it through the pod's module (`import AstryxPlatform`). Main thread. What a shell calls, and when:
//
//   1. `+applicationWillLaunch`, first thing in `application(_:didFinishLaunchingWithOptions:)` (before the shell creates
//      a window or starts React Native): installs the launch steps — the font warm-up, the saved appearance on every app
//      window before its first frame, the status bar settle, the navigation warm-up. Idempotent; does nothing under the
//      generated shell (its scene delegate runs the steps).
//   2. `+launchModuleOrDefault:`, for the module name the shell starts React Native with: in a test build whose Info.plist
//      lists launch modules (`AstryxLaunchModules`, written with a profile applied), the listed module a launch argument
//      names (`-AstryxLaunchModule <name>` or an alias `AstryxLaunchModuleArguments` lists); otherwise the shell's own.
//   3. `+rootViewController`, where the shell's React Native factory delegate creates the root view controller:
//      AstryxRootViewController (status bar, home indicator and vertical bar forwarding to the navigation host on screen)
//      when Info.plist UIViewControllerBasedStatusBarAppearance is YES, else nil (keep the shell's own controller).
//
// The host's own code may set a window's interface style after launch (a library applying an app config's style): the
// launch steps set the saved appearance when each window becomes visible and key, after the shell's own set-up, so the
// saved choice wins on the first frame. Opened URLs: the shell's scene delegate hands on only
// AstryxOpenURLUnclaimedContexts(contexts) and its app delegate calls AstryxOpenURLClaimURL first (AstryxOpenURLClaim.h),
// so the sign-in's callback never reaches Linking.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The app-lifecycle entry (see the file comment). Main thread. */
@interface AstryxAppLifecycle : NSObject

/** Installs the launch steps for this app's shell, before its launch code; idempotent; a no-op under the generated shell. */
+ (void)applicationWillLaunch;

/** Whether `applicationWillLaunch` installed the steps (NO before it ran and under the generated shell). */
+ (BOOL)launchStepsInstalled;

/** The listed module a launch argument picks in a test build, or nil: keep the shell's module. */
+ (nullable NSString *)launchModule;

/** `launchModule`, else `defaultModule`: the name to start React Native with. */
+ (NSString *)launchModuleOrDefault:(NSString *)defaultModule NS_SWIFT_NAME(launchModule(orDefault:));

/**
 * AstryxRootViewController when Info.plist UIViewControllerBasedStatusBarAppearance is YES, else nil (keep the shell's
 * own root view controller).
 */
+ (nullable UIViewController *)rootViewController;

@end

NS_ASSUME_NONNULL_END
