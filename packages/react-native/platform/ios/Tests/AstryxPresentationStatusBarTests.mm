// Copyright (c) Meta Platforms, Inc. and affiliates.

// Who answers the status bar for a presentation host's controller (ios/presentation/AstryxPresentationStatusBar.h,
// revision 3): the presented route's own request (a full-screen viewer hiding the bar), else a navigation host inside
// the content, else UIKit's default. Pure rules.
#import <XCTest/XCTest.h>

#import "AstryxPresentationStatusBar.h"

@interface AstryxPresentationStatusBarTests : XCTestCase
@end

@implementation AstryxPresentationStatusBarTests

- (void)testTheRouteHidingTheBarWinsElseANavigationHostInsideElseTheDefault
{
  XCTAssertEqual(AstryxPresentationStatusBarHiddenSource(true, false), AstryxPresentationStatusBarSelf);
  XCTAssertEqual(AstryxPresentationStatusBarHiddenSource(true, true), AstryxPresentationStatusBarSelf);
  XCTAssertEqual(AstryxPresentationStatusBarHiddenSource(false, true), AstryxPresentationStatusBarChild);
  XCTAssertEqual(AstryxPresentationStatusBarHiddenSource(false, false), AstryxPresentationStatusBarDefault);
}

- (void)testTheRoutesOwnStyleAnswersElseTheContentElseTheDefault
{
  XCTAssertEqual(AstryxPresentationStatusBarStyleSource(true, true), AstryxPresentationStatusBarSelf);
  XCTAssertEqual(AstryxPresentationStatusBarStyleSource(true, false), AstryxPresentationStatusBarSelf);
  // The over-media viewer (build 57): no route style (the router no longer sends the theme's) → the viewer stack answers.
  XCTAssertEqual(AstryxPresentationStatusBarStyleSource(false, true), AstryxPresentationStatusBarChild);
  XCTAssertEqual(AstryxPresentationStatusBarStyleSource(false, false), AstryxPresentationStatusBarDefault);
}

- (void)testAStyleOnlyRouteLetsTheContentHideTheBar
{
  // Revision 3 answered both from the route once it asked anything: a route asking only a style kept the bar shown
  // over a viewer screen that hides it.
  XCTAssertEqual(AstryxPresentationStatusBarHiddenSource(false, true), AstryxPresentationStatusBarChild);
}

- (void)testTheHomeIndicatorFollowsANavigationHostInside
{
  XCTAssertEqual(AstryxPresentationHomeIndicatorSource(true), AstryxPresentationStatusBarChild);
  XCTAssertEqual(AstryxPresentationHomeIndicatorSource(false), AstryxPresentationStatusBarDefault);
}

- (void)testAnOverFullScreenPresentationCapturesTheStatusBarOnlyWhenTheRouteAsks
{
  XCTAssertTrue(AstryxPresentationCapturesStatusBar(true, true));
  XCTAssertFalse(AstryxPresentationCapturesStatusBar(true, false));
  XCTAssertFalse(AstryxPresentationCapturesStatusBar(false, true), @"full screen: UIKit asks it anyway");
}

@end
