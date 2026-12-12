// Copyright (c) Meta Platforms, Inc. and affiliates.

// The keyboard dock in a UIKit sheet (BottomSheet's native path: its footer rides a KeyboardAccessoryView): a dock that
// enters the window while the sheet is being presented must report no keyboard when there is none, so the footer stays
// on the sheet (carrier offset 0); a real keyboard still docks it.
//
// The bug (iOS 26.2, hug/fit detents, about half of cold first opens): didMoveToWindow asked the
// keyboard layout guide whether a keyboard was already up (emitChangeFromGuideIfKeyboardUp) while the sheet was still
// moving in; the guide read above the dock's rest, the dock took it as a docked keyboard (settled top ~866) and nothing
// cleared it, so every later layout pushed the footer 186–200 pt below the screen.
//
// Hosted (presenting needs an app window and a scene). Simulator evidence only.
#import <XCTest/XCTest.h>

#include <cmath>

#import <AstryxPlatform/AstryxKeyboardDockView.h>
#import <React/RCTViewComponentView.h>

/** The dock's testing hooks (implemented beside the view, declared here rather than in its shipped header). */
@interface AstryxKeyboardDockView (AstryxTesting)
- (BOOL)reportsDockedKeyboardForTesting;
- (NSUInteger)guideReportsForTesting;
- (void)markSettledTopFromGuideForTesting:(CGFloat)top;
- (NSDictionary<NSString *, NSNumber *> *)keyboardGeometryForTesting;
@end

/** Where the dock sits in the sheet's view: at the bottom of a hug-height content root, or pinned to the view's bottom. */
typedef NS_ENUM(NSInteger, AstryxDockPlacement) {
  AstryxDockPlacementHugRoot,
  AstryxDockPlacementViewBottom,
};

static const CGFloat kFitHeight = 320;
static const CGFloat kDockHeight = 72;

@interface AstryxKeyboardDockSheetTests : XCTestCase
@end

@implementation AstryxKeyboardDockSheetTests {
  UIWindow *_window;
  UIViewController *_root;
  BOOL _keyboardDocked;
  NSUInteger _keyboardNotifications;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _root = [UIViewController new];
  _root.view.backgroundColor = UIColor.whiteColor;
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(keyboardDidChange:) name:UIKeyboardDidChangeFrameNotification object:nil];
  [self spin:0.2];
}

- (void)tearDown
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_window endEditing:YES];
  [self dismissSheet];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)keyboardDidChange:(NSNotification *)notification
{
  CGRect end = [notification.userInfo[UIKeyboardFrameEndUserInfoKey] CGRectValue];
  CGFloat height = CGRectGetHeight(UIScreen.mainScreen.bounds);
  _keyboardDocked = AstryxKeyboardDockIsDocked(end, height);
  _keyboardNotifications += 1;
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

- (void)dismissSheet
{
  if (_root.presentedViewController == nil) return;
  XCTestExpectation *gone = [self expectationWithDescription:@"dismissal"];
  [_root dismissViewControllerAnimated:NO completion:^{
    [gone fulfill];
  }];
  [self waitForExpectations:@[ gone ] timeout:5];
  [self spin:0.1];
}

/** A dock with one child (a footer's content) at `frame`. */
- (AstryxKeyboardDockView *)dockWithFrame:(CGRect)frame
{
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:frame];
  RCTViewComponentView *child = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, CGRectGetWidth(frame), CGRectGetHeight(frame))];
  [dock mountChildComponentView:child index:0];
  return dock;
}

/** A page sheet at a fit (custom, `kFitHeight`) or medium detent, the way BottomSheet's native path asks UIKit for one. */
- (UIViewController *)sheetWithFitDetent:(BOOL)fit
{
  UIViewController *sheet = [UIViewController new];
  sheet.view.backgroundColor = UIColor.systemBackgroundColor;
  sheet.modalPresentationStyle = UIModalPresentationPageSheet;
  UISheetPresentationController *presentation = sheet.sheetPresentationController;
  if (fit) {
    presentation.detents = @[ [UISheetPresentationControllerDetent customDetentWithIdentifier:@"fit" resolver:^CGFloat(id<UISheetPresentationControllerDetentResolutionContext> context) {
      return kFitHeight;
    }] ];
  } else {
    presentation.detents = @[ UISheetPresentationControllerDetent.mediumDetent ];
  }
  presentation.prefersGrabberVisible = YES;
  return sheet;
}

/** Adds the dock to the sheet's view at `placement`. */
- (AstryxKeyboardDockView *)addDockTo:(UIViewController *)sheet placement:(AstryxDockPlacement)placement
{
  CGRect bounds = sheet.view.bounds;
  CGFloat width = CGRectGetWidth(bounds) > 0 ? CGRectGetWidth(bounds) : CGRectGetWidth(_window.bounds);
  AstryxKeyboardDockView *dock = nil;
  if (placement == AstryxDockPlacementHugRoot) {
    UIView *content = [[UIView alloc] initWithFrame:CGRectMake(0, 0, width, kFitHeight)];
    content.autoresizingMask = UIViewAutoresizingFlexibleWidth;
    [sheet.view addSubview:content];
    dock = [self dockWithFrame:CGRectMake(0, kFitHeight - kDockHeight, width, kDockHeight)];
    dock.autoresizingMask = UIViewAutoresizingFlexibleWidth;
    [content addSubview:dock];
  } else {
    CGFloat height = CGRectGetHeight(bounds) > 0 ? CGRectGetHeight(bounds) : CGRectGetHeight(_window.bounds);
    dock = [self dockWithFrame:CGRectMake(0, height - kDockHeight, width, kDockHeight)];
    dock.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleTopMargin;
    [sheet.view addSubview:dock];
  }
  return dock;
}

/** Presents animated; `midway` (if any) runs `delay` seconds after the present call, while the transition still runs. */
- (void)present:(UIViewController *)sheet midway:(void (^)(void))midway delay:(NSTimeInterval)delay
{
  XCTestExpectation *shown = [self expectationWithDescription:@"presentation"];
  [_root presentViewController:sheet animated:YES completion:^{
    [shown fulfill];
  }];
  if (midway != nil) {
    if (delay <= 0) {
      midway();
    } else {
      dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), midway);
    }
  }
  [self waitForExpectations:@[ shown ] timeout:5];
  // The settled layout after the transition (the sheet's own layout passes, the dock's guide re-solved).
  [self spin:0.4];
}

- (NSString *)describe:(AstryxKeyboardDockView *)dock
{
  NSDictionary *geometry = [dock keyboardGeometryForTesting];
  return [NSString stringWithFormat:@"guideTop=%@ restTop=%@ currentTop=%@ settledTop=%@ offset=%@ window=%@ docked=%d guideReports=%lu",
                                    geometry[@"guideTop"], geometry[@"restTop"], geometry[@"currentTop"], geometry[@"settledTop"], geometry[@"offset"],
                                    geometry[@"windowHeight"], [dock reportsDockedKeyboardForTesting], (unsigned long)[dock guideReportsForTesting]];
}

/** No keyboard anywhere: the dock reports none and its footer sits where the layout put it. */
- (void)assertNoKeyboard:(AstryxKeyboardDockView *)dock context:(NSString *)context
{
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  NSString *state = [self describe:dock];
  NSLog(@"[kbdock-sheet] %@: %@", context, state);
  XCTAssertFalse(_keyboardDocked, @"%@: a real keyboard came up; the case needs none", context);
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 0.5, @"%@: the footer left the sheet (%@)", context, state);
  XCTAssertFalse([dock reportsDockedKeyboardForTesting], @"%@: a docked keyboard reported with none up (%@)", context, state);
}

#pragma mark - No keyboard: the footer stays on the sheet

- (void)testADockEnteringTheWindowWithAFitDetentSheetReportsNoKeyboard
{
  // Cold first opens failed about half the time on device: repeat, both placements, fresh sheet each time.
  for (NSInteger run = 0; run < 8; run++) {
    UIViewController *sheet = [self sheetWithFitDetent:YES];
    AstryxKeyboardDockView *dock = [self addDockTo:sheet placement:run % 2 == 0 ? AstryxDockPlacementHugRoot : AstryxDockPlacementViewBottom];
    [self present:sheet midway:nil delay:0];
    [self assertNoKeyboard:dock context:[NSString stringWithFormat:@"fit, mounted before present, run %ld", (long)run]];
    XCTAssertEqual([dock guideReportsForTesting], (NSUInteger)0, @"run %ld: the guide was read as a keyboard during the presentation", (long)run);
    [self dismissSheet];
  }
}

- (void)testADockMountedWhileAFitDetentSheetMovesInReportsNoKeyboard
{
  // React mounts the footer while UIKit already runs the presentation: the dock enters the window mid-transition.
  NSArray<NSNumber *> *delays = @[ @0, @0.016, @0.05, @0.12, @0.2 ];
  for (NSInteger run = 0; run < 10; run++) {
    UIViewController *sheet = [self sheetWithFitDetent:YES];
    [sheet loadViewIfNeeded];
    __block AstryxKeyboardDockView *dock = nil;
    __block BOOL inTransition = NO;
    AstryxDockPlacement placement = run % 2 == 0 ? AstryxDockPlacementHugRoot : AstryxDockPlacementViewBottom;
    NSTimeInterval delay = delays[(NSUInteger)run % delays.count].doubleValue;
    [self present:sheet midway:^{
      inTransition = sheet.transitionCoordinator != nil;
      dock = [self addDockTo:sheet placement:placement];
    } delay:delay];
    XCTAssertNotNil(dock);
    [self assertNoKeyboard:dock context:[NSString stringWithFormat:@"fit, mounted %.3fs into the presentation (in transition: %d), run %ld", delay, inTransition, (long)run]];
    [self dismissSheet];
  }
}

- (void)testADockInAMediumDetentSheetReportsNoKeyboard
{
  for (NSInteger run = 0; run < 4; run++) {
    UIViewController *sheet = [self sheetWithFitDetent:NO];
    AstryxKeyboardDockView *dock = [self addDockTo:sheet placement:AstryxDockPlacementViewBottom];
    [self present:sheet midway:nil delay:0];
    [self assertNoKeyboard:dock context:[NSString stringWithFormat:@"medium, run %ld", (long)run]];
    [self dismissSheet];
  }
}

- (void)testAGuideReportWithTheGuideBackAtRestIsClearedOnTheNextLayout
{
  // The device failure's state, made directly: the guide was read as a keyboard at a top ~190 pt above the dock's rest
  // (lldb: settledTop 866, offset 186–200), no keyboard notification followed, and the guide is back at rest.
  AstryxKeyboardDockView *dock = [self dockWithFrame:CGRectMake(0, CGRectGetHeight(_root.view.bounds) - kDockHeight, CGRectGetWidth(_root.view.bounds), kDockHeight)];
  [_root.view addSubview:dock];
  [self spin:0.1];
  [dock layoutIfNeeded];
  CGFloat restTop = [[dock keyboardGeometryForTesting][@"restTop"] doubleValue];
  XCTAssertTrue(std::isfinite(restTop));
  [dock markSettledTopFromGuideForTesting:restTop - 190];
  [self assertNoKeyboard:dock context:@"guide report, guide back at rest"];
}

#pragma mark - A keyboard still docks

- (void)testANotifiedDockedKeyboardIsKeptByLayout
{
  // The guide-at-rest clearing applies only to what the guide reported: a keyboard UIKit announced stays settled.
  AstryxKeyboardDockView *dock = [self dockWithFrame:CGRectMake(0, CGRectGetHeight(_root.view.bounds) - kDockHeight, CGRectGetWidth(_root.view.bounds), kDockHeight)];
  [_root.view addSubview:dock];
  [self spin:0.1];
  CGRect screen = UIScreen.mainScreen.bounds;
  CGRect end = CGRectMake(0, CGRectGetHeight(screen) - 336, CGRectGetWidth(screen), 336);
  NSDictionary *info = @{
    UIKeyboardFrameEndUserInfoKey : [NSValue valueWithCGRect:end],
    UIKeyboardAnimationDurationUserInfoKey : @0,
    UIKeyboardAnimationCurveUserInfoKey : @(UIViewAnimationCurveEaseInOut),
  };
  [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillChangeFrameNotification object:nil userInfo:info];
  [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardDidChangeFrameNotification object:nil userInfo:info];
  _keyboardDocked = NO; // the synthetic notification is not a real keyboard for this test's own bookkeeping
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  [self spin:0.1];
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  NSLog(@"[kbdock-sheet] notified keyboard: %@", [self describe:dock]);
  XCTAssertTrue([dock reportsDockedKeyboardForTesting], @"a notified docked keyboard was dropped by a layout (%@)", [self describe:dock]);
}

/** Waits for a docked software keyboard; skips when the simulator shows none (a hardware keyboard connected). */
- (void)waitForSoftwareKeyboard
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
  while (!_keyboardDocked && deadline.timeIntervalSinceNow > 0) [self spin:0.05];
  if (!_keyboardDocked) {
    XCTSkip(@"no software keyboard came up (hardware keyboard connected on this simulator)");
  }
  [self spin:0.4];
}

- (void)testARealKeyboardStillDocksTheDockInAFitDetentSheet
{
  UIViewController *sheet = [self sheetWithFitDetent:YES];
  AstryxKeyboardDockView *dock = [self addDockTo:sheet placement:AstryxDockPlacementHugRoot];
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 40, 200, 40)];
  [sheet.view addSubview:field];
  [self present:sheet midway:nil delay:0];
  [self assertNoKeyboard:dock context:@"before the keyboard"];
  [field becomeFirstResponder];
  [self waitForSoftwareKeyboard];
  // UIKit lifts a fit sheet above the keyboard: the dock's settle hold (after did-change-frame) ends a moment past the
  // keyboard's animation and eases the children back to the layout's place; read the dock once that is over.
  [self spin:1.0];
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  NSLog(@"[kbdock-sheet] real keyboard in sheet: %@", [self describe:dock]);
  XCTAssertTrue([dock reportsDockedKeyboardForTesting], @"a real keyboard did not dock (%@)", [self describe:dock]);
  XCTAssertEqualWithAccuracy(dock.carrierOffset, 0, 0.5, @"settled keyboard, no drag: the carrier rests (%@)", [self describe:dock]);
  [field resignFirstResponder];
}

- (void)testTheGuideIsNotReadWhileTheSheetIsStillBeingPresented
{
  // A keyboard already up on the page (its field keeps focus) and a fit sheet presenting over it; the footer mounts
  // mid-transition. The guide is solved against a view still moving in, so the dock must not read it then (that read was
  // the device's phantom keyboard); once the sheet has settled it reads it, and reports the keyboard if it covers it.
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 120, 200, 40)];
  [_root.view addSubview:field];
  [field becomeFirstResponder];
  [self waitForSoftwareKeyboard];
  UIViewController *sheet = [self sheetWithFitDetent:YES];
  [sheet loadViewIfNeeded];
  __block AstryxKeyboardDockView *dock = nil;
  __block BOOL inTransition = NO;
  __block NSUInteger reportsInTransition = 0;
  __block NSString *stateInTransition = nil;
  [self present:sheet midway:^{
    inTransition = sheet.transitionCoordinator != nil;
    dock = [self addDockTo:sheet placement:AstryxDockPlacementViewBottom];
    reportsInTransition = [dock guideReportsForTesting];
    stateInTransition = [self describe:dock];
  } delay:0.05];
  NSLog(@"[kbdock-sheet] mounted in transition (%d): %@; settled: %@", inTransition, stateInTransition, [self describe:dock]);
  if (!inTransition) XCTSkip(@"the presentation finished before the footer mounted");
  XCTAssertEqual(reportsInTransition, (NSUInteger)0, @"the guide was read during the presentation (%@)", stateInTransition);
  if (!_keyboardDocked) XCTSkip(@"the keyboard went down with the presentation (%@)", [self describe:dock]);
  NSDictionary *geometry = [dock keyboardGeometryForTesting];
  if ([geometry[@"guideTop"] doubleValue] < [geometry[@"restTop"] doubleValue] - 0.5) {
    XCTAssertGreaterThanOrEqual([dock guideReportsForTesting], (NSUInteger)1, @"the settled sheet's guide was never read (%@)", [self describe:dock]);
    XCTAssertTrue([dock reportsDockedKeyboardForTesting], @"%@", [self describe:dock]);
  } else {
    XCTAssertFalse([dock reportsDockedKeyboardForTesting], @"the keyboard does not cover the settled dock (%@)", [self describe:dock]);
  }
  [field resignFirstResponder];
}

- (void)testAKeyboardAlreadyUpIsReportedByADockMountedAfterItsSheetSettles
{
  // A dock mounted with a keyboard already up hears no notification: the guide still reports it once nothing moves.
  UIViewController *sheet = [self sheetWithFitDetent:NO];
  UITextField *field = [[UITextField alloc] initWithFrame:CGRectMake(16, 40, 200, 40)];
  [sheet.view addSubview:field];
  [self present:sheet midway:nil delay:0];
  [field becomeFirstResponder];
  [self waitForSoftwareKeyboard];
  AstryxKeyboardDockView *dock = [self addDockTo:sheet placement:AstryxDockPlacementViewBottom];
  [self spin:0.3];
  [dock setNeedsLayout];
  [dock layoutIfNeeded];
  NSLog(@"[kbdock-sheet] keyboard already up, dock mounted: %@", [self describe:dock]);
  NSDictionary *geometry = [dock keyboardGeometryForTesting];
  if (!([geometry[@"guideTop"] doubleValue] < [geometry[@"restTop"] doubleValue] - 0.5)) {
    XCTSkip(@"the keyboard does not cover this dock (%@)", [self describe:dock]);
  }
  XCTAssertTrue([dock reportsDockedKeyboardForTesting], @"a keyboard already up was not reported (%@)", [self describe:dock]);
  XCTAssertGreaterThanOrEqual([dock guideReportsForTesting], (NSUInteger)1);
  [field resignFirstResponder];
}

@end
