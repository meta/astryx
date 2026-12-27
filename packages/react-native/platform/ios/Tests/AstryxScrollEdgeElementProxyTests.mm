// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of AstryxScrollEdgeView's element proxy (iOS 26+). UIKit shapes a scroll-edge effect only around its own views
// in the element container (UILabel, UIButton, glass); React Native's text view draws its own words, so a drawn bar
// holding only a title gave UIKit nothing to shape (iOS 26.2: a 0×0 edge view, no fade under the title). While
// attached, the bar lays an empty, inert, unread UILabel over its bounds as its element; it stays the last subview of the
// bar's surface (AstryxScrollEdgeSurfaceView, where React Native mounts the children at their own indices), and goes
// when the bar detaches. Runs in the platform pod's XCTest
// target (AstryxPlatform-Unit-Tests; scripts/ios-unit-tests.sh).
#import <XCTest/XCTest.h>

#import <React/RCTScrollViewComponentView.h>
#import <React/RCTViewComponentView.h>

#import "AstryxScrollEdgeView.h"

@interface AstryxScrollEdgeElementProxyTests : XCTestCase
@end

/** Runs the main run loop until `condition` holds (2 s at most): the bar resolves its target on a later main-queue turn. */
static BOOL AstryxSpinEdgeUntil(BOOL (^condition)(void))
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:2];
  while (!condition() && [deadline timeIntervalSinceNow] > 0) [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  return condition();
}

@implementation AstryxScrollEdgeElementProxyTests {
  UIWindow *_window;
  AstryxScrollEdgeView *_edge;
  RCTViewComponentView *_title;
}

- (void)setUp
{
  _window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 402, 874)];
  UIView *screen = [[UIView alloc] initWithFrame:_window.bounds];
  RCTScrollViewComponentView *list = [[RCTScrollViewComponentView alloc] initWithFrame:screen.bounds];
  list.scrollView.contentSize = CGSizeMake(402, 3000);
  [screen addSubview:list];
  _edge = [[AstryxScrollEdgeView alloc] initWithFrame:CGRectMake(0, 0, 402, 104)];
  // A title-only bar: one React Native child (stands for the header's text), no UIKit element of its own.
  _title = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(130, 62, 142, 24)];
  [_edge mountChildComponentView:_title index:0];
  [screen addSubview:_edge];
  [_window addSubview:screen];
  _window.hidden = NO;
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
}

- (void)testATitleOnlyBarGivesUIKitAnInertUnreadElementOverItsBounds
{
  if (@available(iOS 26.0, *)) {
    XCTAssertTrue(AstryxSpinEdgeUntil(^BOOL { return self->_edge.attachedScrollView != nil; }), @"the bar attaches to the list beside it");
    UIView *proxy = _edge.elementProxy;
    XCTAssertNotNil(proxy);
    XCTAssertTrue([proxy isKindOfClass:UILabel.class], @"a view UIKit counts as an element");
    XCTAssertEqualObjects(((UILabel *)proxy).text, @"", @"draws nothing");
    XCTAssertTrue(CGRectEqualToRect(proxy.frame, _edge.surfaceView.bounds), @"covers the bar, as a system bar's effect does");
    XCTAssertFalse(proxy.userInteractionEnabled, @"hit-testing skips it");
    XCTAssertFalse(proxy.isAccessibilityElement);
    XCTAssertTrue(proxy.accessibilityElementsHidden, @"VoiceOver never reads it");
    XCTAssertEqual(_edge.surfaceView.subviews.lastObject, proxy, @"on top of the bar's own children");
    XCTAssertEqual(_edge.surfaceView.subviews.firstObject, _title);
  } else {
    XCTSkip(@"the scroll-edge effect is iOS 26+");
  }
}

- (void)testReactNativeChildrenMountedLaterStayBelowItInOrder
{
  if (@available(iOS 26.0, *)) {
    XCTAssertTrue(AstryxSpinEdgeUntil(^BOOL { return self->_edge.elementProxy != nil; }));
    RCTViewComponentView *leading = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(16, 62, 44, 44)];
    RCTViewComponentView *trailing = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(342, 62, 44, 44)];
    [_edge mountChildComponentView:leading index:0];
    [_edge mountChildComponentView:trailing index:2];
    NSArray<UIView *> *expected = @[ leading, _title, trailing, _edge.elementProxy ];
    XCTAssertEqualObjects(_edge.surfaceView.subviews, expected);
    [_edge unmountChildComponentView:_title index:1];
    XCTAssertEqualObjects(_edge.surfaceView.subviews, (@[ leading, trailing, _edge.elementProxy ]));
  } else {
    XCTSkip(@"the scroll-edge effect is iOS 26+");
  }
}

- (void)testTheElementGoesWhenTheBarDetaches
{
  if (@available(iOS 26.0, *)) {
    XCTAssertTrue(AstryxSpinEdgeUntil(^BOOL { return self->_edge.elementProxy != nil; }));
    [_edge removeFromSuperview];  // leaving the window detaches
    XCTAssertNil(_edge.attachedScrollView);
    XCTAssertNil(_edge.elementProxy);
    XCTAssertEqualObjects(_edge.surfaceView.subviews, @[ _title ], @"only React Native's own children remain");
  } else {
    XCTSkip(@"the scroll-edge effect is iOS 26+");
  }
}

- (void)testAReattachLeavesExactlyOneElement
{
  if (@available(iOS 26.0, *)) {
    XCTAssertTrue(AstryxSpinEdgeUntil(^BOOL { return self->_edge.elementProxy != nil; }));
    UIView *screen = _edge.superview;
    [_edge removeFromSuperview];
    [screen addSubview:_edge];  // back in the window: detaches, then attaches again on a later turn
    XCTAssertTrue(AstryxSpinEdgeUntil(^BOOL { return self->_edge.elementProxy != nil; }));
    NSUInteger labels = 0;
    for (UIView *view in _edge.surfaceView.subviews) labels += [view isKindOfClass:UILabel.class] ? 1 : 0;
    XCTAssertEqual(labels, 1u, @"one element, never a second after a retarget");
    XCTAssertEqual(_edge.surfaceView.subviews.lastObject, _edge.elementProxy);
  } else {
    XCTSkip(@"the scroll-edge effect is iOS 26+");
  }
}

- (void)testAClippingBarKeepsTheElementOnItselfOnTop
{
  if (@available(iOS 26.0, *)) {
    _edge.clipsToBounds = YES;
    XCTAssertTrue(AstryxSpinEdgeUntil(^BOOL { return self->_edge.elementProxy != nil; }));
    XCTAssertEqual(_edge.elementProxy.superview, _edge.surfaceView, @"on the bar's surface itself, wherever React Native's children go");
    XCTAssertEqual(_edge.surfaceView.subviews.lastObject, _edge.elementProxy);
  } else {
    XCTSkip(@"the scroll-edge effect is iOS 26+");
  }
}

@end
