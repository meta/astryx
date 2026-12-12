// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the tabs host's long press without the gesture (ios/navigation/AstryxTabHoldAction.mm): the one VoiceOver
// custom action a tab button element carries, what performing it runs, and that setting it again never accumulates.
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import "AstryxTabHoldAction.h"

@interface AstryxTabHoldActionTests : XCTestCase
@end

@implementation AstryxTabHoldActionTests

- (void)testAButtonGetsExactlyOneHoldActionThatRunsTheHandler
{
  UIView *button = [[UIView alloc] initWithFrame:CGRectZero];
  __block int reported = 0;
  AstryxSetTabHoldAction(button, ^BOOL {
    reported += 1;
    return YES;
  });
  XCTAssertEqual(button.accessibilityCustomActions.count, 1u);
  UIAccessibilityCustomAction *action = button.accessibilityCustomActions.firstObject;
  XCTAssertEqualObjects(action.name, AstryxTabLongPressActionName());
  XCTAssertEqualObjects(action.name, @"Hold");
  XCTAssertNotNil(action.actionHandler);
  XCTAssertTrue(action.actionHandler(action));
  XCTAssertEqual(reported, 1);
}

- (void)testSettingAgainReplacesTheActionInsteadOfAccumulating
{
  UIAccessibilityElement *element = [[UIAccessibilityElement alloc] initWithAccessibilityContainer:[[UIView alloc] init]];
  __block NSString *last = nil;
  AstryxSetTabHoldAction(element, ^BOOL {
    last = @"first";
    return YES;
  });
  AstryxSetTabHoldAction(element, ^BOOL {
    last = @"second";
    return YES;
  });
  XCTAssertEqual(element.accessibilityCustomActions.count, 1u);
  UIAccessibilityCustomAction *action = element.accessibilityCustomActions.firstObject;
  action.actionHandler(action);
  XCTAssertEqualObjects(last, @"second");
}

- (void)testAForeignActionSurvivesInstallReplaceAndClear
{
  // iOS 26 puts its own custom actions on some tab bar elements (search, accessory, "More", sidebar): the pass must
  // add and remove only the Hold action, never touch theirs.
  UIView *button = [[UIView alloc] initWithFrame:CGRectZero];
  UIAccessibilityCustomAction *foreign = [[UIAccessibilityCustomAction alloc] initWithName:@"Show sidebar"
                                                                               actionHandler:^BOOL(UIAccessibilityCustomAction *performed) {
                                                                                 return YES;
                                                                               }];
  button.accessibilityCustomActions = @[foreign];
  AstryxSetTabHoldAction(button, ^BOOL {
    return YES;
  });
  XCTAssertEqual(button.accessibilityCustomActions.count, 2u);
  XCTAssertEqual(button.accessibilityCustomActions.firstObject, foreign);
  XCTAssertTrue(AstryxIsTabHoldAction(button.accessibilityCustomActions.lastObject));
  XCTAssertFalse(AstryxIsTabHoldAction(foreign));
  AstryxSetTabHoldAction(button, ^BOOL {
    return NO;
  });
  XCTAssertEqual(button.accessibilityCustomActions.count, 2u, @"replaced, not accumulated");
  XCTAssertEqual(button.accessibilityCustomActions.firstObject, foreign);
  AstryxSetTabHoldAction(button, nil);
  XCTAssertEqualObjects(button.accessibilityCustomActions, @[foreign]);
}

- (void)testANilHandlerClearsAndAnUnrelatedElementIsLeftAlone
{
  UIView *button = [[UIView alloc] initWithFrame:CGRectZero];
  AstryxSetTabHoldAction(button, ^BOOL {
    return YES;
  });
  AstryxSetTabHoldAction(button, nil);
  XCTAssertNil(button.accessibilityCustomActions);
  // Clearing an element that never had the Hold action changes nothing.
  AstryxSetTabHoldAction(button, nil);
  XCTAssertNil(button.accessibilityCustomActions);
  // Any NSObject carries UIAccessibility (the tab bar's button elements are views or UIAccessibilityElements): a plain
  // object takes the action too, so the host never has to know UIKit's button class.
  NSObject *plain = [NSObject new];
  AstryxSetTabHoldAction(plain, ^BOOL {
    return YES;
  });
  XCTAssertEqual(plain.accessibilityCustomActions.count, 1u);
}

- (void)testAHandlerAnsweringNoIsReportedAsNotPerformed
{
  UIView *button = [[UIView alloc] initWithFrame:CGRectZero];
  AstryxSetTabHoldAction(button, ^BOOL {
    return NO;
  });
  UIAccessibilityCustomAction *action = button.accessibilityCustomActions.firstObject;
  XCTAssertFalse(action.actionHandler(action));
}

@end
