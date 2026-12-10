// Copyright (c) Meta Platforms, Inc. and affiliates.

// The colour band behind an expanded large title on an opaque coloured bar (ios/navigation/AstryxLargeTitleBand.mm):
// placed below every other subview of the content scroll view (React Native's content container, a refresh control),
// from far above the content down to its top; none in a flipped (inverted) scroll view; never touchable or focusable;
// removed cleanly. Plain views, no window.
#import <XCTest/XCTest.h>
#import <React/RCTScrollViewComponentView.h>

#import "AstryxLargeTitleBand.h"
#import "AstryxScreenLayoutRule.h"

@interface AstryxLargeTitleBandTests : XCTestCase
@end

@implementation AstryxLargeTitleBandTests

/** A UIScrollView inside a React Native scroll view component (as Fabric mounts it), with content and a refresh control. */
- (UIScrollView *)scrollViewWithContentAndRefresh
{
  RCTScrollViewComponentView *component = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  UIScrollView *scrollView = component.scrollView;
  scrollView.frame = component.bounds;
  [scrollView addSubview:[[UIView alloc] initWithFrame:CGRectMake(0, 0, 390, 2000)]];  // stands for the content container
  scrollView.refreshControl = [UIRefreshControl new];
  return scrollView;
}

- (void)testANonReactNativeScrollViewGetsNoBand
{
  // A web view's or another library's scroll view (not an RCTScrollViewComponentView's) found as the scroll target.
  UIScrollView *foreign = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  UIView *container = [[UIView alloc] initWithFrame:foreign.frame];
  [container addSubview:foreign];
  XCTAssertNil(AstryxPlaceScrollingLargeTitleBand(foreign, UIColor.blueColor, nil));
  XCTAssertEqual(foreign.subviews.count, 0u);
}

- (void)testTheScrollingBandSitsBehindTheContentAndTheRefreshControlAboveTheContentTop
{
  UIScrollView *scrollView = [self scrollViewWithContentAndRefresh];
  UIColor *navy = [UIColor colorWithRed:0.12 green:0.23 blue:0.37 alpha:1];
  AstryxLargeTitleBandView *band = AstryxPlaceScrollingLargeTitleBand(scrollView, navy, nil);
  XCTAssertNotNil(band);
  XCTAssertEqual(scrollView.subviews.firstObject, band, @"below the content container and the refresh control");
  XCTAssertEqualWithAccuracy(CGRectGetMaxY(band.frame), 0, 0.01, @"its bottom is the content's top");
  XCTAssertGreaterThanOrEqual(band.frame.size.height, scrollView.bounds.size.height, @"tall enough for a pull-down");
  XCTAssertEqualObjects(band.backgroundColor, navy);
  XCTAssertFalse(band.userInteractionEnabled);
  XCTAssertTrue(band.accessibilityElementsHidden);
  // A refresh control re-added above it: placing again restores the order, and never adds a second band.
  [scrollView insertSubview:scrollView.refreshControl atIndex:0];
  AstryxLargeTitleBandView *again = AstryxPlaceScrollingLargeTitleBand(scrollView, navy, nil);
  XCTAssertEqual(again, band);
  XCTAssertEqual(scrollView.subviews.firstObject, band);
  NSUInteger bands = 0;
  for (UIView *subview in scrollView.subviews) bands += [subview isKindOfClass:AstryxLargeTitleBandView.class] ? 1 : 0;
  XCTAssertEqual(bands, 1u);
  AstryxRemoveLargeTitleBand(scrollView);
  XCTAssertNil(band.superview);
}

- (void)testAnInvertedListGetsNoBand
{
  UIScrollView *scrollView = [self scrollViewWithContentAndRefresh];
  scrollView.transform = CGAffineTransformMakeScale(1, -1);
  XCTAssertNil(AstryxPlaceScrollingLargeTitleBand(scrollView, UIColor.blueColor, nil));
  for (UIView *subview in scrollView.subviews) XCTAssertFalse([subview isKindOfClass:AstryxLargeTitleBandView.class]);
}

- (void)testAnInvertedListFlippedOnItsContainerGetsNoBand
{
  // React Native's `inverted` flips the scroll view component's container, not the UIScrollView inside it.
  UIView *screen = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  UIScrollView *scrollView = [self scrollViewWithContentAndRefresh];
  UIView *component = scrollView.superview;
  component.transform = CGAffineTransformMakeScale(1, -1);
  [screen addSubview:component];
  XCTAssertNil(AstryxPlaceScrollingLargeTitleBand(scrollView, UIColor.blueColor, screen));
  // A flip above the screen view (not part of this screen) does not count.
  UIView *outer = [[UIView alloc] initWithFrame:screen.bounds];
  outer.transform = CGAffineTransformMakeScale(1, -1);
  UIView *plainScreen = [[UIView alloc] initWithFrame:screen.bounds];
  [outer addSubview:plainScreen];
  UIScrollView *plain = [self scrollViewWithContentAndRefresh];
  [plainScreen addSubview:plain.superview];
  XCTAssertNotNil(AstryxPlaceScrollingLargeTitleBand(plain, UIColor.blueColor, plainScreen));
}

- (void)testTheExpandedBarIsTransparentOnlyForALargeTitleOnAnOpaqueShownHeader
{
  XCTAssertTrue(AstryxExpandedBarIsTransparent(true, false, true, true));
  XCTAssertFalse(AstryxExpandedBarIsTransparent(true, false, true, false), @"inline title on an opaque bar: opaque");
  XCTAssertFalse(AstryxExpandedBarIsTransparent(true, false, false, true), @"glass: unchanged");
  XCTAssertFalse(AstryxExpandedBarIsTransparent(true, true, true, true), @"transparent header: unchanged");
  XCTAssertFalse(AstryxExpandedBarIsTransparent(false, false, true, true), @"hidden header");
}

- (void)testFirstShowExpandCoversAColdStartStackTopNotAnAnimatedPush
{
  // A tab's root: always (top + root), whatever its appearance.
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(true, true, -1), 1);
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(true, true, 1), 1);
  // A stack mounted with two screens (a cold-start deep link): the top screen appeared without an animation.
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(true, false, 0), 1);
  // Pushed (or popped back to) with an animation: UIKit lays it out; no nudge.
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(true, false, 1), 0);
  // Not appeared yet: undecided, a later layout looks again.
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(true, false, -1), -1);
  // Not the top screen: never.
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(false, true, 0), 0);
  XCTAssertEqual(AstryxLargeTitleFirstShowEligible(false, false, 0), 0);
}

@end
