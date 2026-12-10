// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of a stack screen's own `appearance` (
// ios/navigation/AstryxScreenAppearance.mm): when the chrome follows a new top screen, which controller the status bar
// asks during an interactive back (the leaving screen while its page covers the time), the tab bar controller's style
// and the pins that keep each tab's content in the host's style, the top-screen lookup through a tab's controller, and
// the screen's style reaching a text field inside it (its trait collection, which UIKit's default keyboard follows).
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import "AstryxScreenAppearance.h"

@interface AstryxScreenAppearanceTests : XCTestCase
@end

@interface AstryxTestCarrier : UIViewController <AstryxScreenAppearanceCarrier>
@property (nonatomic) UIUserInterfaceStyle appearance;
@end

@implementation AstryxTestCarrier
- (UIUserInterfaceStyle)astryx_screenAppearanceStyle
{
  return self.appearance;
}
@end

@implementation AstryxScreenAppearanceTests

- (void)testTheChromeMovesAtOnceAlongsideOrOnlyWhenAnInteractiveBackCommits
{
  XCTAssertEqual(AstryxScreenStyleMomentFor(NO, NO), AstryxScreenStyleMomentNow);
  XCTAssertEqual(AstryxScreenStyleMomentFor(YES, NO), AstryxScreenStyleMomentAlongside);
  // Measured on iOS 26.2: switched at an interactive back's start, the back button showed the
  // destination's style for the whole gesture and 20+ frames after a cancel. (The status bar hands over by position.)
  XCTAssertEqual(AstryxScreenStyleMomentFor(YES, YES), AstryxScreenStyleMomentOnCommit);
}

- (void)testTheAppearanceName
{
  XCTAssertEqual(AstryxScreenStyleFromName(@"dark"), UIUserInterfaceStyleDark);
  XCTAssertEqual(AstryxScreenStyleFromName(@"light"), UIUserInterfaceStyleLight);
  XCTAssertEqual(AstryxScreenStyleFromName(@"unspecified"), UIUserInterfaceStyleUnspecified);
  XCTAssertEqual(AstryxScreenStyleFromName(nil), UIUserInterfaceStyleUnspecified);
}

- (void)testTheStatusBarAsksTheLeavingScreenWhileItsPageCoversTheTime
{
  UIViewController *top = [UIViewController new];
  UIViewController *leaving = [UIViewController new];
  XCTAssertEqual(AstryxStackStatusBarChild(top, nil), top);
  XCTAssertEqual(AstryxStackStatusBarChild(top, leaving), leaving);
  XCTAssertNil(AstryxStackStatusBarChild(nil, nil));
  // Handed over once the leaving page's corner has cleared the time glyph: 14% of the width (56 pt of 402).
  XCTAssertTrue(AstryxStackStatusBarHoldsLeaving(0, 402));
  XCTAssertTrue(AstryxStackStatusBarHoldsLeaving(49, 402));
  XCTAssertTrue(AstryxStackStatusBarHoldsLeaving(56, 402));
  XCTAssertFalse(AstryxStackStatusBarHoldsLeaving(57, 402));
  XCTAssertFalse(AstryxStackStatusBarHoldsLeaving(300, 402));
  // Right to left the page moves the other way.
  XCTAssertTrue(AstryxStackStatusBarHoldsLeaving(-49, 402));
  XCTAssertFalse(AstryxStackStatusBarHoldsLeaving(-60, 402));
  // No width yet: nothing to hold.
  XCTAssertFalse(AstryxStackStatusBarHoldsLeaving(0, 0));
}

/**
 * A screen's controller with its own style, pushed in a window of the other style: a text field nested in the view the
 * screen's content sits in (AstryxStackScreenSurfaceView inside the controller's view; React Native's text input backing views
 * below it) resolves the screen's style and keeps the default keyboard appearance (nothing forces the window's); the
 * screen under it is in the window's.
 */
- (void)assertTextFieldFollowsScreenStyle:(UIUserInterfaceStyle)screenStyle inWindowOf:(UIUserInterfaceStyle)windowStyle
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 402, 874)];
  window.overrideUserInterfaceStyle = windowStyle;
  UIViewController *root = [UIViewController new];
  UITextField *rootField = [[UITextField alloc] initWithFrame:CGRectMake(16, 120, 200, 36)];
  [root.view addSubview:rootField];
  UINavigationController *navigation = [[UINavigationController alloc] initWithRootViewController:root];
  window.rootViewController = navigation;
  window.hidden = NO;
  [window layoutIfNeeded];
  // The screen under it (asked while it is on screen: a page out of the window keeps the traits it last had).
  XCTAssertEqual(rootField.traitCollection.userInterfaceStyle, windowStyle);

  UIViewController *screen = [UIViewController new];
  screen.overrideUserInterfaceStyle = screenStyle;
  UIView *screenView = [[UIView alloc] initWithFrame:screen.view.bounds];  // the component view, at (0, 0)
  UIView *content = [[UIView alloc] initWithFrame:screenView.bounds];      // React's views below it
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 120, 200, 36)];
  UITextView *area = [[UITextView alloc] initWithFrame:CGRectMake(16, 180, 200, 80)];
  [content addSubview:field];
  [content addSubview:area];
  [screenView addSubview:content];
  [screen.view addSubview:screenView];
  [navigation pushViewController:screen animated:NO];
  [window layoutIfNeeded];

  XCTAssertEqual(field.traitCollection.userInterfaceStyle, screenStyle);
  XCTAssertEqual(area.traitCollection.userInterfaceStyle, screenStyle);
  XCTAssertEqual(field.keyboardAppearance, UIKeyboardAppearanceDefault);
  XCTAssertEqual(area.keyboardAppearance, UIKeyboardAppearanceDefault);
  window.hidden = YES;
}

- (void)testATextFieldInAScreenWithItsOwnStyleResolvesThatStyle
{
  [self assertTextFieldFollowsScreenStyle:UIUserInterfaceStyleDark inWindowOf:UIUserInterfaceStyleLight];
  [self assertTextFieldFollowsScreenStyle:UIUserInterfaceStyleLight inWindowOf:UIUserInterfaceStyleDark];
}

- (void)testTheTabBarTakesTheScreensStyleElseTheHosts
{
  XCTAssertEqual(AstryxTabBarStyleFor(UIUserInterfaceStyleLight, UIUserInterfaceStyleDark), UIUserInterfaceStyleDark);
  XCTAssertEqual(AstryxTabBarStyleFor(UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleLight), UIUserInterfaceStyleLight);
  // No screen style: exactly the host's, Unspecified included (UIKit then follows the system as before).
  XCTAssertEqual(AstryxTabBarStyleFor(UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleUnspecified), UIUserInterfaceStyleUnspecified);
  XCTAssertEqual(AstryxTabBarStyleFor(UIUserInterfaceStyleDark, UIUserInterfaceStyleUnspecified), UIUserInterfaceStyleDark);
}

- (void)testATabsOwnControllerIsPinnedToTheHostsStyleOnlyWhileAScreenStyleIsOnTheBar
{
  // A screen style on the bar: a tab controller without a style of its own keeps the host's (resolved for the context).
  XCTAssertEqual(AstryxTabChildPinFor(UIUserInterfaceStyleDark, UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleLight), UIUserInterfaceStyleLight);
  // Its own style (a stack host's colorScheme) is left alone.
  XCTAssertEqual(AstryxTabChildPinFor(UIUserInterfaceStyleDark, UIUserInterfaceStyleLight, UIUserInterfaceStyleLight), UIUserInterfaceStyleUnspecified);
  // No screen style: nothing pinned.
  XCTAssertEqual(AstryxTabChildPinFor(UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleLight), UIUserInterfaceStyleUnspecified);
}

- (void)testTheTopScreenStyleIsFoundThroughATabsController
{
  UIViewController *root = [UIViewController new];
  UIViewController *dark = [UIViewController new];
  dark.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  UINavigationController *navigation = [[UINavigationController alloc] initWithRootViewController:root];
  XCTAssertEqual(AstryxTopScreenStyleIn(navigation), UIUserInterfaceStyleUnspecified);
  [navigation pushViewController:dark animated:NO];
  XCTAssertEqual(AstryxTopScreenStyleIn(navigation), UIUserInterfaceStyleDark);
  // A tab that holds its stack in a container (not adopted yet).
  UIViewController *container = [UIViewController new];
  [container addChildViewController:navigation];
  [navigation didMoveToParentViewController:container];
  XCTAssertEqual(AstryxTopScreenStyleIn(container), UIUserInterfaceStyleDark);
  XCTAssertEqual(AstryxTopScreenStyleIn([UIViewController new]), UIUserInterfaceStyleUnspecified);
  XCTAssertEqual(AstryxTopScreenStyleIn(nil), UIUserInterfaceStyleUnspecified);
}

- (void)testACarrierAnswersItsOwnAppearanceNotItsPin
{
  AstryxTestCarrier *pinned = [AstryxTestCarrier new];
  pinned.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;  // a pin to the host's style
  XCTAssertEqual(AstryxScreenStyleOf(pinned), UIUserInterfaceStyleUnspecified);
  pinned.appearance = UIUserInterfaceStyleDark;
  XCTAssertEqual(AstryxScreenStyleOf(pinned), UIUserInterfaceStyleDark);
  UIViewController *plain = [UIViewController new];
  plain.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
  XCTAssertEqual(AstryxScreenStyleOf(plain), UIUserInterfaceStyleDark);
  XCTAssertEqual(AstryxScreenStyleOf(nil), UIUserInterfaceStyleUnspecified);
}

- (void)testStackScreensWithoutAnAppearanceArePinnedToTheHostWhileAnotherCarriesOne
{
  XCTAssertEqual(AstryxStackScreenPinFor(UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleLight), UIUserInterfaceStyleUnspecified);
  XCTAssertEqual(AstryxStackScreenPinFor(UIUserInterfaceStyleDark, UIUserInterfaceStyleUnspecified, UIUserInterfaceStyleLight), UIUserInterfaceStyleLight);
  XCTAssertEqual(AstryxStackScreenPinFor(UIUserInterfaceStyleDark, UIUserInterfaceStyleDark, UIUserInterfaceStyleLight), UIUserInterfaceStyleUnspecified);
}

@end
