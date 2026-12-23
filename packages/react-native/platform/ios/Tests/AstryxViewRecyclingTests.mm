// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the view-recycling opt-out of the natives that keep per-instance interaction state: the swipe row (its
// offset, velocity and a settle in flight on the display link), selectable text (the selection), the drag item (a drag
// session) and the system menu (its button and menu). Fabric pools a component view whose class answers
// `shouldBeRecycled` YES when it unmounts and hands the same instance to the next mount of that component, with whatever
// `prepareForRecycle` did not reset. These classes answer NO: each test puts the class through React Native's own
// registry — mount (dequeue), unmount (enqueue), mount again — and checks that a fresh instance comes back, so no state
// of an earlier row can show on a later one. A plain RCTViewComponentView in the same registry comes back recycled: the
// contrast that shows the registry pools what it is allowed to. Runs in the platform pod's XCTest target
// (AstryxPlatform-Unit-Tests; scripts/ios-unit-tests.sh).
#import <XCTest/XCTest.h>

#import <React/RCTComponentViewFactory.h>
#import <React/RCTComponentViewRegistry.h>
#import <React/RCTViewComponentView.h>

#import "AstryxDragItem.h"
#import "AstryxSelectableText.h"
#import "AstryxSwipeRow.h"
#import "AstryxSystemMenu.h"

/**
 * `+shouldBeRecycled` is a convention React Native's factory asks for by selector (RCTComponentViewFactory.mm), not a
 * member of RCTComponentViewProtocol: this declaration lets the tests ask the classes directly, with the real return type.
 */
@interface NSObject (AstryxRecyclingAnswer)
+ (BOOL)shouldBeRecycled;
@end

/** React Native's registry over a factory of this test's own (the shared factory is the app's). */
@interface AstryxRecyclingTestRegistry : RCTComponentViewRegistry
@property (nonatomic, strong) RCTComponentViewFactory *testFactory;
@end

@implementation AstryxRecyclingTestRegistry
- (RCTComponentViewFactory *)componentViewFactory
{
  return self.testFactory;
}
@end

@interface AstryxViewRecyclingTests : XCTestCase
@end

@implementation AstryxViewRecyclingTests {
  AstryxRecyclingTestRegistry *_registry;
  facebook::react::Tag _nextTag;
}

- (void)setUp
{
  [super setUp];
  _registry = [AstryxRecyclingTestRegistry new];
  _registry.testFactory = [RCTComponentViewFactory new];
  for (Class<RCTComponentViewProtocol> cls in @[ RCTViewComponentView.class, AstryxSwipeRow.class, AstryxSelectableText.class, AstryxDragItem.class, AstryxSystemMenu.class ]) {
    [_registry.testFactory registerComponentViewClass:cls];
  }
  _nextTag = 1000;
}

/** Mounts a view of `cls`, unmounts it (the pool takes it when the class recycles) and mounts another: the same instance? */
- (BOOL)remountReusesTheInstanceOf:(Class<RCTComponentViewProtocol>)cls
{
  facebook::react::ComponentHandle handle = [cls componentDescriptorProvider].handle;
  facebook::react::Tag tag = _nextTag++;
  // A copy: the registry's own descriptor goes away with the unmount.
  RCTComponentViewDescriptor first = [_registry dequeueComponentViewWithComponentHandle:handle tag:tag];
  UIView *firstView = first.view;
  XCTAssertTrue([firstView isKindOfClass:(Class)cls]);
  [_registry enqueueComponentViewWithComponentHandle:handle tag:tag componentViewDescriptor:first];
  RCTComponentViewDescriptor second = [_registry dequeueComponentViewWithComponentHandle:handle tag:_nextTag++];
  XCTAssertTrue([second.view isKindOfClass:(Class)cls]);
  return second.view == firstView;
}

/** What the factory records for `cls` (a class without `+shouldBeRecycled`, React Native's own view, recycles). */
- (BOOL)factoryRecycles:(Class<RCTComponentViewProtocol>)cls
{
  return [_registry.testFactory createComponentViewWithComponentHandle:[cls componentDescriptorProvider].handle].shouldBeRecycled;
}

/** The class's own answer. */
- (BOOL)classRecycles:(Class)cls
{
  XCTAssertTrue([cls respondsToSelector:@selector(shouldBeRecycled)], @"%@ does not answer shouldBeRecycled", NSStringFromClass(cls));
  return [cls shouldBeRecycled];
}

- (void)testTheRegistryRecyclesAPlainViewHere
{
  // The contrast: React Native's own view class recycles, so a reused instance is what the pool hands out.
  XCTAssertTrue([self factoryRecycles:RCTViewComponentView.class]);
  XCTAssertTrue([self remountReusesTheInstanceOf:RCTViewComponentView.class], @"the registry did not recycle a plain view: the contrast the tests below rest on");
}

- (void)testASwipeRowIsAFreshViewOnEveryMount
{
  XCTAssertFalse([self classRecycles:AstryxSwipeRow.class]);
  XCTAssertFalse([self factoryRecycles:AstryxSwipeRow.class]);
  XCTAssertFalse([self remountReusesTheInstanceOf:AstryxSwipeRow.class], @"a recycled swipe row would carry another row's offset, velocity or settle");
}

- (void)testASelectableTextIsAFreshViewOnEveryMount
{
  XCTAssertFalse([self classRecycles:AstryxSelectableText.class]);
  XCTAssertFalse([self factoryRecycles:AstryxSelectableText.class]);
  XCTAssertFalse([self remountReusesTheInstanceOf:AstryxSelectableText.class], @"a recycled selectable text would carry another block's selection");
}

- (void)testADragItemIsAFreshViewOnEveryMount
{
  XCTAssertFalse([self classRecycles:AstryxDragItem.class]);
  XCTAssertFalse([self factoryRecycles:AstryxDragItem.class]);
  XCTAssertFalse([self remountReusesTheInstanceOf:AstryxDragItem.class], @"a recycled drag item would carry another item's session");
}

- (void)testASystemMenuIsAFreshViewOnEveryMount
{
  XCTAssertFalse([self classRecycles:AstryxSystemMenu.class]);
  XCTAssertFalse([self factoryRecycles:AstryxSystemMenu.class]);
  XCTAssertFalse([self remountReusesTheInstanceOf:AstryxSystemMenu.class], @"a recycled system menu would carry another menu's button state");
}

@end
