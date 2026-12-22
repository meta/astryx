// Copyright (c) Meta Platforms, Inc. and affiliates.

// The system paste control (ios/controls/AstryxPasteControl.mm) as the library mounts it: in a row's trailing slot at a
// small button height, in a real window, light and dark. UIKit's size rule for its secure paste control (measured on
// iOS 26.2 and 27: a UIPasteControl laid out smaller than its own fitting size draws its content slot at 25% opacity,
// with no "Paste" words or glyph — an empty tinted rectangle — and ignores taps) means:
//   - the view must report its fitting size once it is in a window (sizeThatFits answers zero before), so JavaScript can
//     floor its height at it (NativePasteControl.tsx);
//   - at that size the content slot draws (fully opaque, non-empty) in light and dark; at the sm token height (28 pt)
//     it does not — the rule this fix works around, pinned so a UIKit change shows up here;
//   - a paste the control hands its target reaches onPaste (the event path; the person's tap itself is a secure system
//     event no unit test can send — an XCUITest taps it);
//   - revision 2: each display mode (icon and label, label only) reports its own fitting size (the word-only control is
//     narrower), draws at that floor, and a mode change builds a new control that is measured again; a negative radius
//     (PasteButton shape="capsule") is UIKit's capsule.
// Hosted (the control needs a window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/core/LayoutMetrics.h>
#include <react/renderer/graphics/Color.h>

#import "../../AstryxPasteControl.h"

using namespace facebook::react;

/** The library's sm button height on the default theme (Button.styles size.sm: elementSm). */
static const CGFloat kSmallTokenHeight = 28;

@interface AstryxPasteControlSizeTests : XCTestCase
@end

@implementation AstryxPasteControlSizeTests {
  UIWindow *_window;
  UIView *_row;
  LayoutMetrics _lastMetrics;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.rootViewController = [UIViewController new];
  _window.rootViewController.view.backgroundColor = UIColor.systemBackgroundColor;
  [_window makeKeyAndVisible];
  // An Item row: 64 pt tall, the label on the left, the control in the trailing slot.
  _row = [[UIView alloc] initWithFrame:CGRectMake(8, 120, 386, 64)];
  _row.backgroundColor = UIColor.secondarySystemBackgroundColor;
  _lastMetrics = EmptyLayoutMetrics;
  [_window.rootViewController.view addSubview:_row];
  // UIKit enables (and draws at full opacity) a paste control only while the pasteboard holds an accepted kind; on an
  // empty pasteboard every slot reads 25% and the size rule below could not be told apart from the disabled look
  // (a fresh simulator's pasteboard is empty). A URL is accepted by every control these tests mount.
  UIPasteboard.generalPasteboard.URL = [NSURL URLWithString:@"https://example.com/seeded"];
}

- (void)tearDown
{
  [AstryxPasteControl setTestPasteObserverForTesting:nil sizeObserver:nil];
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)spin:(NSTimeInterval)seconds
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];
}

/** PasteButton's props for `acceptedTypes={['url','text']}` with the secondary variant's colours and the theme radius. */
- (AstryxPasteControl *)mountedControlWithScheme:(NSString *)scheme
{
  return [self mountedControlWithScheme:scheme displayMode:@"" radius:8];
}

/** The same props with a display mode (`iconAndLabel`, `label`, '' for a revision 1 caller) and a radius (< 0: capsule). */
- (AstryxPasteControl *)mountedControlWithScheme:(NSString *)scheme displayMode:(NSString *)displayMode radius:(CGFloat)radius
{
  AstryxPasteControl *view = [[AstryxPasteControl alloc] initWithFrame:CGRectZero];
  [self apply:view scheme:scheme displayMode:displayMode radius:radius];
  return view;
}

- (void)apply:(AstryxPasteControl *)view scheme:(NSString *)scheme displayMode:(NSString *)displayMode radius:(CGFloat)radius
{
  auto props = std::make_shared<AstryxPasteControlProps>();
  props->acceptedTypes = {"url", "text"};
  props->enabled = true;
  props->foregroundTint = colorFromRGBA(26, 26, 31, 255);
  props->backgroundTint = colorFromRGBA(227, 230, 235, 255);
  props->cornerRadius = (Float)radius;
  props->displayMode = std::string(displayMode.UTF8String);
  props->appearance.colorScheme = std::string(scheme.UTF8String);
  Props::Shared shared = props;
  [view updateProps:shared oldProps:shared];
}

/** The view's content: the paste control's surface (AstryxPasteControlSurfaceView), which hosts the UIPasteControl. */
- (UIView *)hostedControlOf:(AstryxPasteControl *)view
{
  return view.subviews.firstObject.subviews.firstObject;
}

/** The UIPasteControl the view currently hosts. */
- (UIPasteControl *)controlOf:(AstryxPasteControl *)view NS_AVAILABLE_IOS(16_0)
{
  UIView *control = [self hostedControlOf:view];
  return [control isKindOfClass:UIPasteControl.class] ? (UIPasteControl *)control : nil;
}

/** UIKit's content slot inside the paste control (the system draws the words and glyph into it). */
- (UIView *)slotOf:(AstryxPasteControl *)view
{
  UIView *control = [self hostedControlOf:view];
  for (UIView *child in control.subviews) {
    if ([NSStringFromClass(child.class) containsString:@"Slot"]) return child;
  }
  return control.subviews.firstObject;
}

/** Mounts the control in the row's trailing slot at `size`, then reads the slot after UIKit has validated it. */
- (UIView *)slotAt:(CGSize)size view:(AstryxPasteControl *)view
{
  [self layoutAt:size view:view];
  [self spin:1.0];
  return [self slotOf:view];
}

/** Fabric's layout of the view in the row's trailing slot at `size` (frame + the content frame the control fills). */
- (void)layoutAt:(CGSize)size view:(AstryxPasteControl *)view
{
  // As Fabric lays it out: the view's layout metrics (its frame in the row and the content frame the control fills).
  LayoutMetrics metrics;
  metrics.frame = facebook::react::Rect{
      facebook::react::Point{(Float)(_row.bounds.size.width - 12 - size.width), (Float)((_row.bounds.size.height - size.height) / 2)},
      facebook::react::Size{(Float)size.width, (Float)size.height}};
  metrics.displayType = DisplayType::Flex;
  metrics.pointScaleFactor = (Float)UIScreen.mainScreen.scale;
  [view updateLayoutMetrics:metrics oldLayoutMetrics:_lastMetrics];
  _lastMetrics = metrics;
  [view setNeedsLayout];
  [view layoutIfNeeded];
}

- (void)checkScheme:(NSString *)scheme
{
  __block CGSize reported = CGSizeZero;
  __block NSInteger reports = 0;
  XCTestExpectation *measured = [self expectationWithDescription:[NSString stringWithFormat:@"%@: fitting size reported", scheme]];
  measured.assertForOverFulfill = NO;
  [AstryxPasteControl setTestPasteObserverForTesting:nil
                                        sizeObserver:^(AstryxPasteControl *view, CGSize size) {
                                          reported = size;
                                          reports += 1;
                                          [measured fulfill];
                                        }];
  AstryxPasteControl *view = [self mountedControlWithScheme:scheme];
  // The bug's layout: the sm token height in the row's trailing slot (what the library sent before this fix).
  [self layoutAt:CGSizeMake(88, kSmallTokenHeight) view:view];
  XCTAssertEqual(reports, 0, @"%@: nothing to report outside a window (UIPasteControl measures zero there)", scheme);
  [_row addSubview:view];
  // UIKit sizes the control a moment after it enters the window (its content comes from the paste service).
  [self waitForExpectations:@[ measured ] timeout:10];
  XCTAssertGreaterThan(reports, 0, @"%@: the fitting size is reported once the control is in a window", scheme);
  XCTAssertGreaterThanOrEqual(reported.height, 34, @"%@: UIKit's fitting height with icon and label", scheme);
  XCTAssertGreaterThan(reported.height, kSmallTokenHeight, @"%@: the sm token is below the control's minimum, so JS must floor it", scheme);
  XCTAssertGreaterThanOrEqual(reported.width, 80, @"%@", scheme);

  // At the reported (floored) size: drawn and valid.
  UIView *slot = [self slotAt:reported view:view];
  XCTAssertNotNil(slot, @"%@", scheme);
  XCTAssertFalse(CGRectIsEmpty(slot.frame), @"%@: the words-and-glyph slot has a frame", scheme);
  XCTAssertEqualWithAccuracy(slot.alpha, 1.0, 0.01, @"%@: at its fitting size the control draws its words and glyph", scheme);

  // UIKit's rule this works around: below the fitting size the slot dims to 25% (no words, taps ignored).
  UIView *small = [self slotAt:CGSizeMake(reported.width, kSmallTokenHeight) view:view];
  XCTAssertLessThan(small.alpha, 0.5, @"%@: UIKit invalidates a paste control below its fitting size (if this fails, UIKit changed the rule)", scheme);

  // Larger than fitting (lg, a fill width): still valid.
  UIView *large = [self slotAt:CGSizeMake(200, 48) view:view];
  XCTAssertEqualWithAccuracy(large.alpha, 1.0, 0.01, @"%@: a larger control stays valid", scheme);
  [view removeFromSuperview];
}

- (void)testLightRowTrailingSlotDrawsAtTheFloor
{
  [self checkScheme:@"light"];
}

- (void)testDarkRowTrailingSlotDrawsAtTheFloor
{
  [self checkScheme:@"dark"];
}

/** A paste the control hands its target (what UIKit does after the person's tap) reaches onPaste as a URL. */
- (void)testPasteFromTheControlReachesOnPaste
{
  __block NSString *type = nil;
  __block NSString *text = nil;
  XCTestExpectation *pasted = [self expectationWithDescription:@"onPaste"];
  [AstryxPasteControl setTestPasteObserverForTesting:^(AstryxPasteControl *view, NSString *t, NSString *x) {
    type = t;
    text = x;
    [pasted fulfill];
  }
                                        sizeObserver:nil];
  AstryxPasteControl *view = [self mountedControlWithScheme:@"light"];
  [_row addSubview:view];
  [self slotAt:CGSizeMake(88, 35) view:view];
  UIControl *control = (UIControl *)[self hostedControlOf:view];
  XCTAssertTrue([control isKindOfClass:UIPasteControl.class]);
  // UIKit enables the control only while the pasteboard holds an accepted kind (what a tap would paste).
  UIPasteboard.generalPasteboard.URL = [NSURL URLWithString:@"https://example.com/pasted"];
  [self spin:0.5];
  control.enabled = YES;
  id<UIPasteConfigurationSupporting> target = ((UIPasteControl *)control).target;
  XCTAssertNotNil(target, @"the control has its paste target");
  NSItemProvider *provider = [[NSItemProvider alloc] initWithObject:[NSURL URLWithString:@"https://example.com/pasted"]];
  XCTAssertTrue([target canPasteItemProviders:@[ provider ]]);
  [target pasteItemProviders:@[ provider ]];
  [self waitForExpectations:@[ pasted ] timeout:5];
  XCTAssertEqualObjects(type, @"url");
  XCTAssertEqualObjects(text, @"https://example.com/pasted");
  [view removeFromSuperview];
}

/** Mounts a control for `mode` in the row, waits for its fitting-size report, and returns it. */
- (CGSize)reportedSizeFor:(AstryxPasteControl *)view label:(NSString *)label
{
  __block CGSize reported = CGSizeZero;
  XCTestExpectation *measured = [self expectationWithDescription:[NSString stringWithFormat:@"%@: fitting size reported", label]];
  measured.assertForOverFulfill = NO;
  [AstryxPasteControl setTestPasteObserverForTesting:nil
                                        sizeObserver:^(AstryxPasteControl *observed, CGSize size) {
                                          if (observed != view) return;
                                          reported = size;
                                          [measured fulfill];
                                        }];
  if (view.superview == nil) {
    [_row addSubview:view];
  } else {
    // Already in the window (a props change): a layout pass measures again (the view reports from layoutSubviews too).
    [view setNeedsLayout];
    [view layoutIfNeeded];
  }
  [self waitForExpectations:@[ measured ] timeout:10];
  return reported;
}

/**
 * Each display mode, light and dark, with the capsule (PasteButton shape="capsule"): the mode's own fitting size is
 * reported, the slot draws at that floor (alpha 1) and dims below it, and the configuration is the mode's and a capsule.
 */
- (void)checkMode:(NSString *)mode scheme:(NSString *)scheme
{
  if (@available(iOS 16.0, *)) {
    AstryxPasteControl *view = [self mountedControlWithScheme:scheme displayMode:mode radius:-1];
    NSString *label = [NSString stringWithFormat:@"%@ %@", mode, scheme];
    [self layoutAt:CGSizeMake(88, 35) view:view];
    CGSize reported = [self reportedSizeFor:view label:label];
    XCTAssertGreaterThanOrEqual(reported.height, 34, @"%@: UIKit's fitting height", label);
    XCTAssertGreaterThan(reported.width, 0, @"%@", label);
    UIPasteControl *control = [self controlOf:view];
    XCTAssertNotNil(control, @"%@", label);
    UIPasteControlDisplayMode expected = [mode isEqualToString:@"label"] ? UIPasteControlDisplayModeLabelOnly : UIPasteControlDisplayModeIconAndLabel;
    XCTAssertEqual(control.configuration.displayMode, expected, @"%@: the mode's display mode", label);
    XCTAssertEqual(control.configuration.cornerStyle, UIButtonConfigurationCornerStyleCapsule, @"%@: a negative radius is UIKit's capsule", label);
    UIView *slot = [self slotAt:reported view:view];
    XCTAssertFalse(CGRectIsEmpty(slot.frame), @"%@: the slot has a frame", label);
    XCTAssertEqualWithAccuracy(slot.alpha, 1.0, 0.01, @"%@: at the mode's floor the control draws its words", label);
    // Below the fitting height UIKit invalidates either mode (the rule the floor works around).
    UIView *shorter = [self slotAt:CGSizeMake(reported.width, kSmallTokenHeight) view:view];
    XCTAssertLessThan(shorter.alpha, 0.5, @"%@: below the fitting height UIKit invalidates it", label);
    // Below the fitting width: icon and label is invalidated (measured iOS 26.2), the word-only control was not at 8 pt
    // narrower (also iOS 26.2) — so the word-only floor is conservative, never too small; the width is logged, not pinned.
    UIView *narrow = [self slotAt:CGSizeMake(reported.width - 8, reported.height) view:view];
    if ([mode isEqualToString:@"iconAndLabel"]) {
      XCTAssertLessThan(narrow.alpha, 0.5, @"%@: below its fitting width UIKit invalidates the icon-and-label control", label);
    }
    NSLog(@"AstryxPasteControlSizeTests %@ fitting %.2f x %.2f; 8 pt narrower alpha %.2f", label, reported.width, reported.height, narrow.alpha);
    [view removeFromSuperview];
  }
}

- (void)testIconAndLabelCapsuleDrawsAtItsFloorLight
{
  [self checkMode:@"iconAndLabel" scheme:@"light"];
}

- (void)testIconAndLabelCapsuleDrawsAtItsFloorDark
{
  [self checkMode:@"iconAndLabel" scheme:@"dark"];
}

- (void)testLabelOnlyCapsuleDrawsAtItsFloorLight
{
  [self checkMode:@"label" scheme:@"light"];
}

- (void)testLabelOnlyCapsuleDrawsAtItsFloorDark
{
  [self checkMode:@"label" scheme:@"dark"];
}

/** A mode change builds a new control and measures it again: label only is narrower, and back again is wider. */
- (void)testModeChangeIsMeasuredAgain
{
  if (@available(iOS 16.0, *)) {
    AstryxPasteControl *view = [self mountedControlWithScheme:@"light" displayMode:@"iconAndLabel" radius:8];
    [self layoutAt:CGSizeMake(88, 35) view:view];
    CGSize both = [self reportedSizeFor:view label:@"iconAndLabel"];
    UIPasteControl *first = [self controlOf:view];
    [self apply:view scheme:@"light" displayMode:@"label" radius:8];
    CGSize word = [self reportedSizeFor:view label:@"label after iconAndLabel"];
    XCTAssertNotEqual([self controlOf:view], first, @"a mode change builds a new control (its configuration is read-only)");
    XCTAssertLessThan(word.width, both.width, @"the word-only control is narrower, and its size is reported again");
    UIView *slot = [self slotAt:word view:view];
    XCTAssertEqualWithAccuracy(slot.alpha, 1.0, 0.01, @"the rebuilt control draws at its new floor");
    [self apply:view scheme:@"light" displayMode:@"iconAndLabel" radius:8];
    CGSize again = [self reportedSizeFor:view label:@"iconAndLabel after label"];
    XCTAssertEqualWithAccuracy(again.width, both.width, 0.5, @"back to icon and label: the wider size is reported again");
    // The same props again build nothing (no needless rebuild, no new report).
    UIPasteControl *current = [self controlOf:view];
    [self apply:view scheme:@"light" displayMode:@"iconAndLabel" radius:8];
    XCTAssertEqual([self controlOf:view], current);
    [view removeFromSuperview];
  }
}

/** A paste reaches onPaste from the word-only capsule too (the mode changes only the drawing). */
- (void)testLabelOnlyPasteReachesOnPaste
{
  __block NSString *type = nil;
  XCTestExpectation *pasted = [self expectationWithDescription:@"onPaste"];
  [AstryxPasteControl setTestPasteObserverForTesting:^(AstryxPasteControl *view, NSString *t, NSString *x) {
    type = t;
    [pasted fulfill];
  }
                                        sizeObserver:nil];
  AstryxPasteControl *view = [self mountedControlWithScheme:@"light" displayMode:@"label" radius:-1];
  [_row addSubview:view];
  [self slotAt:CGSizeMake(88, 35) view:view];
  UIPasteControl *control = (UIPasteControl *)[self hostedControlOf:view];
  control.enabled = YES;
  NSItemProvider *provider = [[NSItemProvider alloc] initWithObject:@"pasted words"];
  [control.target pasteItemProviders:@[ provider ]];
  [self waitForExpectations:@[ pasted ] timeout:5];
  XCTAssertEqualObjects(type, @"text");
  [view removeFromSuperview];
}

@end
