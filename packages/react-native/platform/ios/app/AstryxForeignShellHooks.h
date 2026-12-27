// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform's launch steps (AstryxShellLaunch.h) for an app shell the platform did not write: an app's own
// AppDelegate and SceneDelegate (a hand-made project, or one a framework generates), which replace the generated
// AstryxSceneDelegate and so would skip the font warm-up, the saved appearance before the first frame, the status bar
// settle and the navigation launch warm-up. Platform-private: the shell calls it through the public app-lifecycle entry
// (AstryxAppLifecycle.h).
//
// - `+install` (idempotent; main thread), from the shell's AstryxAppLifecycle `+applicationWillLaunch`, before its launch code:
//   when the app does not run the platform's own shell (AstryxForeignShellHooksApply), it runs AstryxShellLaunchBegin
//   and watches the app windows becoming visible and key (UIWindowDidBecomeVisibleNotification /
//   UIWindowDidBecomeKeyNotification, posted inside the shell's own `makeKeyAndVisible`, before the first frame is
//   committed): visible → AstryxShellWindowWillShow, key → AstryxShellWindowDidShow, once per window; a window whose
//   scene runs AstryxSceneDelegate is skipped, so nothing ever runs twice.
// - `+rootViewController`: AstryxRootViewController (status bar, home indicator and vertical bar forwarding) when the
//   app's Info.plist asks for view-controller-based status bar appearance (the config plugin writes it with the shell
//   settings), else nil, so the shell's own controller stays.
// - `+launchModule`: the module a launch argument picks for a foreign shell (AstryxForeignShellLaunchModule), the same
//   selection AstryxSceneDelegate makes for the platform's shell (AstryxShellConfiguration.h): a test build's Info.plist
//   lists the modules (`AstryxLaunchModules`, written by the config plugin with a profile applied) and the argument names
//   (`AstryxLaunchModuleArguments`). The shell starts that module instead of its own; nil (no
//   argument, an unlisted module, a shipped build with no list, the platform's own shell) keeps the shell's module.
// - Opened URLs are not handled here: the shell's own delegates make the registered claim before they hand a URL on to
//   anything else or to React Native's Linking (AstryxOpenURLClaim.h: AstryxOpenURLUnclaimedContexts in the scene
//   delegate, AstryxOpenURLClaimURL in the app delegate); a framework's adapter package writes both into the delegates
//   it generates.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether the hooks apply to the app `info` describes: NO when the Info.plist's application scene configuration names a
 * scene delegate class that is AstryxSceneDelegate or a subclass (the platform's own shell runs the steps itself), YES
 * otherwise (no scene manifest, an unknown class, an app's own SceneDelegate). Pure but for the class lookup (XCTest).
 */
FOUNDATION_EXPORT BOOL AstryxForeignShellHooksApply(NSDictionary *info);

/**
 * The module a launch argument picks in a foreign shell: the requested module (AstryxLaunchModuleRequested: the
 * `-AstryxLaunchModule <name>` argument, or an alias `info[AstryxLaunchModuleArguments]` lists) when
 * `info[AstryxLaunchModules]` lists it; nil otherwise, and always nil when the hooks do not apply to `info` (the
 * platform's own shell selects its module itself). Launch arguments last one launch. Pure but for the class lookup (XCTest).
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxForeignShellLaunchModule(NSDictionary *info, NSDictionary<NSString *, NSString *> *_Nullable arguments);

@interface AstryxForeignShellHooks : NSObject

/** See the file comment. Idempotent; does nothing under the platform's own shell. Main thread. */
+ (void)install;

/** Whether `install` installed the hooks (NO before it ran and under the platform's own shell). */
+ (BOOL)isInstalled;

/** AstryxForeignShellLaunchModule for this app's Info.plist and process arguments (nil: keep the shell's module). */
+ (nullable NSString *)launchModule;

/** AstryxRootViewController when Info.plist UIViewControllerBasedStatusBarAppearance is YES, else nil. Main thread. */
+ (nullable UIViewController *)rootViewController;

@end

NS_ASSUME_NONNULL_END
