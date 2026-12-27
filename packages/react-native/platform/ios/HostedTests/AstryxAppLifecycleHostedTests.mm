// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app-lifecycle entry (app/AstryxAppLifecycle.h) in an app process whose shell the platform did not write: CocoaPods'
// test host adopts a scene with no scene delegate, as any app's own SceneDelegate is not AstryxSceneDelegate. A shell's
// AppDelegate makes exactly these calls (the config plugin and a hand-made project write them). The steps install, stay
// installed once, run on a window the app shows (the run's appearance before its first frame), and keep the shell's
// module and root view controller when nothing asks otherwise.
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxAppearance.h>
#import <AstryxPlatform/AstryxAppLifecycle.h>
#import <AstryxPlatform/AstryxForeignShellHooks.h>

@interface AstryxAppLifecycleHostedTests : XCTestCase
@end

@implementation AstryxAppLifecycleHostedTests

- (void)testTheShellsCallInstallsTheLaunchStepsOnce
{
  [AstryxAppLifecycle applicationWillLaunch];
  XCTAssertTrue([AstryxAppLifecycle launchStepsInstalled], @"a shell without AstryxSceneDelegate gets the launch steps");
  XCTAssertEqual([AstryxAppLifecycle launchStepsInstalled], [AstryxForeignShellHooks isInstalled]);
  // A second call (another launch hook of the shell's): a no-op.
  [AstryxAppLifecycle applicationWillLaunch];
  XCTAssertTrue([AstryxAppLifecycle launchStepsInstalled]);
}

- (void)testAWindowTheAppShowsStartsInTheRunsAppearance
{
  [AstryxAppLifecycle applicationWillLaunch];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  if (scene == nil) XCTSkip(@"no window scene in this host");
  // This run's own choice (setOverride with persist: false), set before the window exists: the launch step applies it
  // when the window becomes visible, before its first frame, as it does for the shell's window.
  AstryxAppearanceApplyOverride(AstryxAppearanceOverrideDark, NO, @[]);
  UIWindow *window = [[UIWindow alloc] initWithWindowScene:scene];
  window.rootViewController = [UIViewController new];
  @try {
    XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleUnspecified);
    window.hidden = NO;
    XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleDark, @"the will-show step ran through the entry's steps");
  } @finally {
    window.hidden = YES;
    AstryxAppearanceResetRunOverrideForTesting();
  }
}

- (void)testTheShellKeepsItsModuleAndRootControllerUnlessAsked
{
  // No launch argument names a module and the host's Info.plist lists none: the shell's own module runs.
  XCTAssertNil([AstryxAppLifecycle launchModule]);
  XCTAssertEqualObjects([AstryxAppLifecycle launchModuleOrDefault:@"main"], @"main");
  // The root view controller follows Info.plist UIViewControllerBasedStatusBarAppearance (the shell settings write YES;
  // this host has no such key: the shell's own root controller stays).
  id based = [NSBundle.mainBundle objectForInfoDictionaryKey:@"UIViewControllerBasedStatusBarAppearance"];
  UIViewController *root = [AstryxAppLifecycle rootViewController];
  if ([based respondsToSelector:@selector(boolValue)] && [based boolValue]) {
    XCTAssertNotNil(root);
    XCTAssertEqualObjects(NSStringFromClass([root class]), @"AstryxRootViewController");
  } else {
    XCTAssertNil(root);
  }
}

@end
