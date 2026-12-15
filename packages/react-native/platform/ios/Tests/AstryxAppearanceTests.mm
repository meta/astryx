// Copyright (c) Meta Platforms, Inc. and affiliates.

// The appearance override's store and the shell's launch step (ios/appearance/AstryxAppearance.h): the kept word round
// trips, `system` removes it, anything else reads `system`, and a saved choice is the window's style before it is shown
// (AstryxAppearanceApplySaved, which AstryxSceneDelegate calls). Hostless: a plain UIWindow is enough for the style.
#import <XCTest/XCTest.h>

#import "AstryxAppearance.h"
#import "AstryxSceneWindows.h"
#import "AstryxStatusBarForwarding.h"

@interface AstryxAppearanceTests : XCTestCase
@end

/** A screen controller that leaves the style to UIKit (a stack screen with `statusBarStyle` auto, React Native's own). */
@interface AstryxAppearanceAutoStyleController : UIViewController
@end
@implementation AstryxAppearanceAutoStyleController
- (UIStatusBarStyle)preferredStatusBarStyle
{
  return UIStatusBarStyleDefault;
}
@end

/** One that asks for light glyphs (a stack screen with `statusBarStyle: 'light'`). */
@interface AstryxAppearanceLightStyleController : UIViewController
@end
@implementation AstryxAppearanceLightStyleController
- (UIStatusBarStyle)preferredStatusBarStyle
{
  return UIStatusBarStyleLightContent;
}
@end

/** What UIKit shows: it follows childViewControllerForStatusBarStyle from the root and asks the last controller. */
static UIStatusBarStyle AstryxAppearanceTestShownStyle(UIViewController *root)
{
  UIViewController *decider = root;
  for (int i = 0; i < 32; i++) {
    UIViewController *child = decider.childViewControllerForStatusBarStyle;
    if (child == nil || child == decider) break;
    decider = child;
  }
  return decider.preferredStatusBarStyle;
}

@implementation AstryxAppearanceTests {
  NSURL *_folder;
  NSData *_savedBefore;
}

- (void)setUp
{
  [super setUp];
  _folder = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  // The real file (the shell's): kept aside so the launch-step test can write it and put it back.
  NSURL *real = AstryxAppearanceFileURL();
  _savedBefore = real != nil ? [NSData dataWithContentsOfURL:real] : nil;
}

- (void)tearDown
{
  AstryxAppearanceResetRunOverrideForTesting();
  [NSFileManager.defaultManager removeItemAtURL:_folder error:nil];
  NSURL *real = AstryxAppearanceFileURL();
  if (real != nil) {
    if (_savedBefore != nil) {
      [_savedBefore writeToURL:real atomically:YES];
    } else {
      [NSFileManager.defaultManager removeItemAtURL:real error:nil];
    }
  }
  [super tearDown];
}

- (NSURL *)file
{
  return [[_folder URLByAppendingPathComponent:@"AstryxAppearance" isDirectory:YES] URLByAppendingPathComponent:@"override"];
}

- (void)testNothingKeptReadsSystem
{
  XCTAssertEqualObjects(AstryxAppearanceReadOverride([self file]), AstryxAppearanceOverrideSystem);
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(nil), AstryxAppearanceOverrideSystem);
}

- (void)testLightAndDarkRoundTripAndSystemRemovesTheFile
{
  NSURL *file = [self file];
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideDark, file), @"the folder is created");
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideDark);
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideLight, file));
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideLight);
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideSystem, file));
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:file.path], @"system: nothing kept");
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideSystem);
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideSystem, file), @"forgetting nothing is fine");
}

- (void)testAnUnknownValueChangesNothing
{
  NSURL *file = [self file];
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideDark, file));
  XCTAssertFalse(AstryxAppearanceWriteOverride(@"sepia", file));
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideDark);
}

- (void)testAnUnknownOrDamagedFileReadsSystem
{
  NSURL *file = [self file];
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideDark, file));
  [[@"sepia" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:file atomically:YES];
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideSystem);
  [[@"dark\n" dataUsingEncoding:NSUTF8StringEncoding] writeToURL:file atomically:YES];
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideDark, @"surrounding whitespace is fine");
  NSMutableData *large = [NSMutableData dataWithLength:4096];
  [large writeToURL:file atomically:YES];
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(file), AstryxAppearanceOverrideSystem);
}

- (void)testTheStyleForEachOverride
{
  XCTAssertEqual(AstryxAppearanceStyleForOverride(AstryxAppearanceOverrideLight), UIUserInterfaceStyleLight);
  XCTAssertEqual(AstryxAppearanceStyleForOverride(AstryxAppearanceOverrideDark), UIUserInterfaceStyleDark);
  XCTAssertEqual(AstryxAppearanceStyleForOverride(AstryxAppearanceOverrideSystem), UIUserInterfaceStyleUnspecified);
  XCTAssertEqual(AstryxAppearanceStyleForOverride(nil), UIUserInterfaceStyleUnspecified);
  XCTAssertEqual(AstryxAppearanceStyleForOverride(@"sepia"), UIUserInterfaceStyleUnspecified);
}

- (void)testTheChoiceIsWrittenOnTheAppsNormalLevelWindowsOnly
{
  UIWindow *app = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  XCTAssertTrue(AstryxAppearanceAppliesToWindow(app), @"the app's own window");
  AstryxProjectWindow *project = [[AstryxProjectWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  project.windowLevel = UIWindowLevelNormal + 1;
  XCTAssertFalse(AstryxAppearanceAppliesToWindow(project), @"a namespaced runtime's window keeps the project's appearance");
  AstryxProjectWindow *projectAtNormal = [[AstryxProjectWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  XCTAssertFalse(AstryxAppearanceAppliesToWindow(projectAtNormal), @"by its class, whatever its level");
  AstryxChromeWindow *chrome = [[AstryxChromeWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  XCTAssertFalse(AstryxAppearanceAppliesToWindow(chrome), @"the chrome window follows the app window under it");
  UIWindow *keyboardLike = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  keyboardLike.windowLevel = UIWindowLevelAlert;
  XCTAssertFalse(AstryxAppearanceAppliesToWindow(keyboardLike), @"another level: the system's or another framework's");
  // The launch step skips such a window too.
  NSURL *real = AstryxAppearanceFileURL();
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideDark, real));
  AstryxAppearanceApplySaved(project);
  XCTAssertEqual(project.overrideUserInterfaceStyle, UIUserInterfaceStyleUnspecified);
}

- (void)testTheRootsOwnStatusBarStyleIsTheWindowsContentColourNeverTheAutomaticDefault
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxRootViewController *root = [AstryxRootViewController new];
  window.rootViewController = root;
  // Hostless: the window is never shown, so put the root's view in it by hand (in the app the shown window holds it).
  [window addSubview:root.view];
  XCTAssertEqual(root.viewIfLoaded.window, window);
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  XCTAssertEqual(root.preferredStatusBarStyle, UIStatusBarStyleLightContent, @"saved dark: light glyphs");
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
  XCTAssertEqual(root.preferredStatusBarStyle, UIStatusBarStyleDarkContent, @"saved light: dark glyphs");
  // No override: the style the window inherits, still as an explicit colour (the automatic default faded at launch on 26.2).
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified;
  UIStatusBarStyle inherited = window.traitCollection.userInterfaceStyle == UIUserInterfaceStyleDark ? UIStatusBarStyleLightContent : UIStatusBarStyleDarkContent;
  XCTAssertEqual(root.preferredStatusBarStyle, inherited);
  // Not in a window yet: the current traits, still explicit.
  AstryxRootViewController *detached = [AstryxRootViewController new];
  XCTAssertNotEqual(detached.preferredStatusBarStyle, UIStatusBarStyleDefault);
}

// With a screen on (a stack, the JavaScript mounted), the screen decided and its
// automatic answer (UIStatusBarStyleDefault) drew UIKit's style for the SYSTEM appearance, not the window's: dark
// glyphs on the black page with the app set to Dark and the system Light (iPhone 17 Pro, iOS 26.2). The shown style is
// the window's own appearance in both directions; a screen's explicit request still wins.
- (void)testAScreenLeavingTheStyleToUIKitShowsTheAppsAppearanceNotTheSystems
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxRootViewController *root = [AstryxRootViewController new];
  window.rootViewController = root;
  [window addSubview:root.view];  // hostless: as the shown window holds it
  AstryxAppearanceAutoStyleController *screen = [AstryxAppearanceAutoStyleController new];
  [root.view addSubview:screen.view];
  AstryxStatusBarRegisterController(screen);
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  XCTAssertEqual(AstryxAppearanceTestShownStyle(root), UIStatusBarStyleLightContent, @"app Dark: light glyphs whatever the system");
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
  XCTAssertEqual(AstryxAppearanceTestShownStyle(root), UIStatusBarStyleDarkContent, @"app Light: dark glyphs whatever the system");
  AstryxStatusBarUnregisterController(screen);
  AstryxAppearanceLightStyleController *explicitScreen = [AstryxAppearanceLightStyleController new];
  [root.view addSubview:explicitScreen.view];
  AstryxStatusBarRegisterController(explicitScreen);
  XCTAssertEqual(AstryxAppearanceTestShownStyle(root), UIStatusBarStyleLightContent, @"a screen's own request wins");
  AstryxStatusBarUnregisterController(explicitScreen);
}

// The same for a controller that captures the status bar (a full-screen presentation): its automatic answer is the
// appearance it is drawn in — its own override (a route's `colorScheme`), else its window's.
- (void)testAnAutomaticAnswerResolvesToTheControllersOwnAppearance
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIViewController *presented = [UIViewController new];
  window.rootViewController = presented;
  [window addSubview:presented.view];
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  XCTAssertEqual(AstryxStatusBarExplicitStyle(UIStatusBarStyleDefault, presented), UIStatusBarStyleLightContent);
  presented.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
  XCTAssertEqual(AstryxStatusBarExplicitStyle(UIStatusBarStyleDefault, presented), UIStatusBarStyleDarkContent, @"its own override first");
  XCTAssertEqual(AstryxStatusBarExplicitStyle(UIStatusBarStyleLightContent, presented), UIStatusBarStyleLightContent, @"an explicit request stays");
  UIViewController *child = [UIViewController new];
  [presented addChildViewController:child];
  [presented.view addSubview:child.view];
  XCTAssertEqual(AstryxStatusBarExplicitStyle(UIStatusBarStyleDefault, child), UIStatusBarStyleDarkContent, @"a parent's override");
  XCTAssertEqual(AstryxStatusBarResolvedStyle(presented), UIStatusBarStyleDarkContent);
}

- (void)testTheStatusBarSettleStepIsSafeWithAndWithoutAnOverride
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxAppearanceSettleStatusBar(window);  // no root, no override: nothing to do
  window.rootViewController = [AstryxRootViewController new];
  [window addSubview:window.rootViewController.view];  // hostless: as the shown window holds it
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  AstryxAppearanceSettleStatusBar(window);
  XCTAssertEqual(window.rootViewController.preferredStatusBarStyle, UIStatusBarStyleLightContent);
}

- (void)testTheShellsLaunchStepSetsTheSavedStyleAndLeavesAWindowAloneWithNothingSaved
{
  NSURL *real = AstryxAppearanceFileURL();
  XCTAssertNotNil(real);
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideDark, real));
  AstryxAppearanceApplySaved(window);
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleDark, @"dark before the window is shown");
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideLight, real));
  AstryxAppearanceApplySaved(window);
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleLight);
  // Nothing saved: an app's own window style is not touched.
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideSystem, real));
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  AstryxAppearanceApplySaved(window);
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleDark);
}

// The `persist-false` feature, `persist: false` (the example app's `mode=` deep link: this run only): every window the choice applies to
// follows at once, exactly as a saved change, but nothing is written — the saved file keeps its word and user defaults
// gain nothing — and a window opened later in the run starts in the run's own override, while a new process (nothing in
// memory) reads the saved choice. A saved change afterwards forgets the run's own.
- (void)testARunOnlyOverrideAppliesToEveryWindowAndSavesNothing
{
  NSURL *real = AstryxAppearanceFileURL();
  XCTAssertNotNil(real);
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideLight, real));
  NSData *fileBefore = [NSData dataWithContentsOfURL:real];
  NSDictionary *defaultsBefore = [NSUserDefaults.standardUserDefaults dictionaryRepresentation];

  UIWindow *first = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIWindow *second = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxProjectWindow *project = [[AstryxProjectWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  XCTAssertTrue(AstryxAppearanceKeepOverride(AstryxAppearanceOverrideDark, NO, real));
  AstryxAppearanceApplyOverride(AstryxAppearanceOverrideDark, NO, @[ first, second, project ]);
  XCTAssertEqual(first.overrideUserInterfaceStyle, UIUserInterfaceStyleDark);
  XCTAssertEqual(second.overrideUserInterfaceStyle, UIUserInterfaceStyleDark, @"every window of the app's scenes");
  XCTAssertEqual(project.overrideUserInterfaceStyle, UIUserInterfaceStyleUnspecified, @"a namespaced runtime's window keeps its own");
  XCTAssertEqualObjects(AstryxAppearanceRunOverride(), AstryxAppearanceOverrideDark);

  XCTAssertEqualObjects([NSData dataWithContentsOfURL:real], fileBefore, @"the saved file is untouched");
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(real), AstryxAppearanceOverrideLight, @"the saved choice is still light");
  XCTAssertEqualObjects([NSUserDefaults.standardUserDefaults dictionaryRepresentation], defaultsBefore, @"user defaults untouched");

  UIWindow *later = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxAppearanceApplySaved(later);
  XCTAssertEqual(later.overrideUserInterfaceStyle, UIUserInterfaceStyleDark, @"a window opened later in the run follows the run's own");

  // A new process has no run-only override: the saved choice.
  AstryxAppearanceResetRunOverrideForTesting();
  UIWindow *coldStart = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxAppearanceApplySaved(coldStart);
  XCTAssertEqual(coldStart.overrideUserInterfaceStyle, UIUserInterfaceStyleLight, @"cold start: the saved choice");

  // Restoring (setOverride(getOverride()), saved): the saved word again, the run's own forgotten.
  AstryxAppearanceApplyOverride(AstryxAppearanceOverrideDark, NO, @[ first ]);
  XCTAssertTrue(AstryxAppearanceKeepOverride(AstryxAppearanceOverrideLight, YES, real));
  AstryxAppearanceApplyOverride(AstryxAppearanceOverrideLight, YES, @[ first, second ]);
  XCTAssertNil(AstryxAppearanceRunOverride());
  XCTAssertEqual(first.overrideUserInterfaceStyle, UIUserInterfaceStyleLight);
  XCTAssertEqual(second.overrideUserInterfaceStyle, UIUserInterfaceStyleLight);
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(real), AstryxAppearanceOverrideLight);
}

- (void)testARunOnlySystemOverrideLeavesTheSavedChoiceAndAnUnknownValueIsRefused
{
  NSURL *real = AstryxAppearanceFileURL();
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideDark, real));
  XCTAssertTrue(AstryxAppearanceKeepOverride(AstryxAppearanceOverrideSystem, NO, real));
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  window.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  AstryxAppearanceApplyOverride(AstryxAppearanceOverrideSystem, NO, @[ window ]);
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleUnspecified, @"this run follows the system");
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(real), AstryxAppearanceOverrideDark, @"the saved file was not removed");
  XCTAssertFalse(AstryxAppearanceKeepOverride(@"sepia", NO, real));
  XCTAssertFalse(AstryxAppearanceKeepOverride(@"sepia", YES, real));
  XCTAssertFalse(AstryxAppearanceKeepOverride(AstryxAppearanceOverrideDark, YES, nil), @"saving needs a file");
  XCTAssertTrue(AstryxAppearanceKeepOverride(AstryxAppearanceOverrideDark, NO, nil), @"a run-only change needs none");
}

// ---- The opt-in launch link --------------------------------------------------------------------------------------------

/** An app's Info.plist with its own URL schemes and, when `parameter` is given, the launch link opt-in. */
static NSDictionary *AstryxAppearanceTestInfo(NSString *_Nullable parameter)
{
  NSMutableDictionary *info = [@{@"CFBundleURLTypes" : @[ @{@"CFBundleURLName" : @"app", @"CFBundleURLSchemes" : @[ @"myapp", @"MyAppAlt" ]}, @{@"CFBundleURLName" : @"broken"} ]} mutableCopy];
  if (parameter != nil) info[AstryxAppearanceLaunchLinkParameterKey] = parameter;
  return info;
}

- (void)testALaunchLinkNeedsTheOptIn
{
  NSURL *url = [NSURL URLWithString:@"myapp://storybook?mode=dark"];
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride(url, AstryxAppearanceTestInfo(nil)), @"no opt-in: nothing");
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride(url, AstryxAppearanceTestInfo(@"")), @"a blank opt-in: nothing");
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride(url, @{AstryxAppearanceLaunchLinkParameterKey : @YES, @"CFBundleURLTypes" : AstryxAppearanceTestInfo(nil)[@"CFBundleURLTypes"]}), @"a non-string opt-in: nothing");
  XCTAssertEqualObjects(AstryxAppearanceLaunchLinkOverride(url, AstryxAppearanceTestInfo(@"mode")), AstryxAppearanceOverrideDark);
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride(url, AstryxAppearanceTestInfo(@"theme")), @"another parameter is not the app's");
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride(nil, AstryxAppearanceTestInfo(@"mode")));
}

- (void)testALaunchLinkCountsOnlyOnTheAppsOwnSchemes
{
  NSDictionary *info = AstryxAppearanceTestInfo(@"mode");
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"otherapp://storybook?mode=dark"], info));
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"https://example.com/?mode=dark"], info));
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"/storybook?mode=dark"], info));
  XCTAssertEqualObjects(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"MYAPP://storybook?mode=light"], info), AstryxAppearanceOverrideLight, @"schemes compare without case");
  XCTAssertEqualObjects(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"myappalt://x?mode=system"], info), AstryxAppearanceOverrideSystem);
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"myapp://x?mode=dark"], @{AstryxAppearanceLaunchLinkParameterKey : @"mode"}), @"an app with no URL types owns no scheme");
}

- (void)testALaunchLinkTakesTheThreeValuesOnly
{
  NSDictionary *info = AstryxAppearanceTestInfo(@"mode");
  for (NSString *value in @[ @"light", @"dark", @"system" ]) {
    NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"myapp://x?mode=%@", value]];
    XCTAssertEqualObjects(AstryxAppearanceLaunchLinkOverride(url, info), value);
  }
  for (NSString *query in @[ @"mode=Dark", @"mode=auto", @"mode=", @"mode", @"modes=dark", @"x=1", @"mode=dark%20" ]) {
    NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"myapp://x?%@", query]];
    XCTAssertNil(AstryxAppearanceLaunchLinkOverride(url, info), @"%@", query);
  }
  XCTAssertEqualObjects(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"myapp://x?path=a%2Fb&mode=%64ark"], info), AstryxAppearanceOverrideDark, @"percent-decoded");
  XCTAssertEqualObjects(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"myapp://x?mode=light&mode=dark"], info), AstryxAppearanceOverrideLight, @"the first value");
  XCTAssertNil(AstryxAppearanceLaunchLinkOverride([NSURL URLWithString:@"myapp://x#mode=dark"], info), @"the fragment is not the query");
}

- (void)testALaunchLinkAppliesForTheRunOnlyAndSavesNothing
{
  NSURL *real = AstryxAppearanceFileURL();
  XCTAssertNotNil(real);
  XCTAssertTrue(AstryxAppearanceWriteOverride(AstryxAppearanceOverrideLight, real));
  NSData *fileBefore = [NSData dataWithContentsOfURL:real];
  NSDictionary *defaultsBefore = [NSUserDefaults.standardUserDefaults dictionaryRepresentation];
  NSDictionary *info = AstryxAppearanceTestInfo(@"mode");

  // Cold: the scene's connection URLs before any window exists, then the shell's launch step on the new window.
  XCTAssertEqualObjects(AstryxAppearanceApplyLaunchLinks(@[ [NSURL URLWithString:@"myapp://storybook?mode=dark"] ], info, @[]), AstryxAppearanceOverrideDark);
  XCTAssertEqualObjects(AstryxAppearanceRunOverride(), AstryxAppearanceOverrideDark);
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxAppearanceApplySaved(window);
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleDark, @"the first window starts in the link's mode");
  XCTAssertEqualObjects([NSData dataWithContentsOfURL:real], fileBefore, @"the saved file is untouched");
  XCTAssertEqualObjects(AstryxAppearanceReadOverride(real), AstryxAppearanceOverrideLight);
  XCTAssertEqualObjects([NSUserDefaults.standardUserDefaults dictionaryRepresentation], defaultsBefore, @"user defaults untouched");

  // Warm: applied to the windows at once; links that ask nothing change nothing; the last asking link wins.
  XCTAssertNil(AstryxAppearanceApplyLaunchLinks(@[ [NSURL URLWithString:@"otherapp://x?mode=light"], [NSURL URLWithString:@"myapp://x"] ], info, @[ window ]));
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleDark);
  XCTAssertEqualObjects(AstryxAppearanceApplyLaunchLinks(@[ [NSURL URLWithString:@"myapp://x?mode=dark"], [NSURL URLWithString:@"myapp://x?mode=light"] ], info, @[ window ]), AstryxAppearanceOverrideLight);
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleLight);
  XCTAssertEqualObjects(AstryxAppearanceRunOverride(), AstryxAppearanceOverrideLight);

  // Without the opt-in nothing changes, warm or cold.
  AstryxAppearanceResetRunOverrideForTesting();
  XCTAssertNil(AstryxAppearanceApplyLaunchLinks(@[ [NSURL URLWithString:@"myapp://x?mode=dark"] ], AstryxAppearanceTestInfo(nil), @[ window ]));
  XCTAssertNil(AstryxAppearanceRunOverride());
  XCTAssertEqual(window.overrideUserInterfaceStyle, UIUserInterfaceStyleLight);

  // A new process (no link): the saved choice.
  UIWindow *plain = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  AstryxAppearanceApplySaved(plain);
  XCTAssertEqual(plain.overrideUserInterfaceStyle, UIUserInterfaceStyleLight);
  XCTAssertEqualObjects([NSData dataWithContentsOfURL:real], fileBefore);
  XCTAssertEqualObjects([NSUserDefaults.standardUserDefaults dictionaryRepresentation], defaultsBefore);
}

@end
