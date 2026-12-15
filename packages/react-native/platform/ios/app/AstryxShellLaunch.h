// Copyright (c) Meta Platforms, Inc. and affiliates.

// The launch steps of an app shell, one implementation for both shells that run them (platform-private header):
//
// - AstryxSceneDelegate, the platform's own generated shell, calls them from `scene:willConnectToSession:`;
// - AstryxForeignShellHooks (AstryxForeignShellHooks.h) calls them for a shell the platform did not write — an app's
//   own AppDelegate / SceneDelegate — from the shell's AstryxAppLifecycle `+applicationWillLaunch`, keyed on
//   the app window becoming visible and key, which happens inside the same main-thread turn as the shell's own
//   `makeKeyAndVisible`, before Core Animation commits the first frame.
//
// Each step is what AstryxSceneDelegate did inline before (revision 2); moving it here changes no order and no
// behaviour of the generated shell.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Before React Native starts: the launch font warm-up (AstryxFontWarmup.h; `-AstryxFontWarmup 0` leaves it out) and the
 * test harnesses' launch-argument probes (AstryxTestProbes.h; inert without their arguments). `info` is the Info.plist
 * dictionary, `arguments` the launch arguments (AstryxLaunchArguments). Main thread.
 */
FOUNDATION_EXPORT void AstryxShellLaunchBegin(NSDictionary *info, NSDictionary<NSString *, NSString *> *arguments);

/**
 * Before the app window is shown: the app's saved light / dark choice becomes the window's style (AstryxAppearance), so
 * the first frame and the status bar glyphs start in it. Main thread.
 */
FOUNDATION_EXPORT void AstryxShellWindowWillShow(UIWindow *window);

/**
 * Once the window is key: the status bar reads the root controller again under the saved choice (no fade from the launch
 * screen's glyphs), and the navigation capability's launch warm-up is scheduled in the main thread's idle time (by
 * name: an app without the navigation capability links nothing). Main thread.
 */
FOUNDATION_EXPORT void AstryxShellWindowDidShow(UIWindow *window);

NS_ASSUME_NONNULL_END
