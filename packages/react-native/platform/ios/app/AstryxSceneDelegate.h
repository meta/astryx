// Copyright (c) Meta Platforms, Inc. and affiliates.

// The scene delegate of a generated app shell (docs/architecture/app-shell.md §2.4): everything the hand-written
// SceneDelegate of a React Native 0.88 template app did, as a platform class a shell subclasses with one generated line
// (`class SceneDelegate: AstryxSceneDelegate {}`). Revision 1 (and 2):
//
// - connects the scene: React Native's factory and dependency provider, a window on the scene with the system background
//   colour, the Debug dev menu (shake, keyboard shortcuts), then starts the app's module in the window;
// - revision 2: the app's saved appearance override (AstryxAppearance.setOverride) is the window's
//   overrideUserInterfaceStyle before the window is shown, so the first frame and the status bar glyphs are in it
//   (before configureWindow:, which can still change it);
// - the module: Info.plist `AstryxLaunchModule`, or the `-AstryxLaunchModule <name>` launch argument when
//   `AstryxLaunchModules` lists it (a testing profile's shell; a shipped shell has no list, so the argument is ignored);
// - opened URLs: the platform's registered claim first (a capability that needs one registers it; nothing
//   registered means nothing claimed), the rest to React Native's Linking; universal links to Linking;
// - the root view controller: AstryxRootViewController, which forwards the status bar and home indicator to the
//   navigation host on screen;
// - the bundle: Debug — Metro for Info.plist `AstryxBundleRoot` (`index`), on the simulator at `localhost:<AstryxMetroPort>`;
//   Release — `main.jsbundle`.
//
// Each step is an override point (call super where the method does work). The header imports UIKit only, so Swift and
// Objective-C shells import it through the pod's module; React Native's factory lives behind it. Public header of the
// core pod.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The behaviour revision of the shell classes (AstryxPlatformInfo.components: `AstryxSceneDelegate`). */
FOUNDATION_EXPORT const NSInteger AstryxSceneDelegateRevision;

@interface AstryxSceneDelegate : UIResponder <UIWindowSceneDelegate>

@property (nonatomic, strong, nullable) UIWindow *window;

/** The AppRegistry module this launch runs (AstryxShellConfiguration: the Info.plist keys and the launch argument). */
- (NSString *)launchModuleName;

/** The window before React Native starts in it: the system background colour. Override to adjust; call super. */
- (void)configureWindow:(UIWindow *)window;

/** The root view controller: AstryxRootViewController. */
- (UIViewController *)createRootViewController;

/** The JavaScript bundle URL: Metro in Debug (the Info.plist bundle root and, on the simulator, the Metro port), the bundled main.jsbundle in Release. */
- (nullable NSURL *)bundleURL;

/**
 * Adds a step that runs on the app's JavaScript runtime once React Native has created it, before React Native loads the
 * app's bundle: for an app's own native code that must run first (a prelude its build produces, a runtime probe).
 * `runtime` is that host's `facebook::jsi::Runtime *`. Steps run in the order added, on every app runtime the scene
 * delegate starts, in Debug and Release alike; add them before the first scene connects (from `+load`). A step that
 * throws stops the ones after it and React Native's load reports the error.
 */
+ (void)addRuntimeInitializer:(void (^)(void *runtime))initializer;

@end

NS_ASSUME_NONNULL_END
