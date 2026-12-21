// Copyright (c) Meta Platforms, Inc. and affiliates.

// The accessibility tree of a drawn header whose bar holds a menu item (AppHeader: a DropdownMenu with a tap trigger,
// mounted in the system menu host AstryxSystemMenu, platform/ios/menu), in every combination of its scroll edge (the
// iOS scroll-edge view AstryxScrollEdgeView with a soft or hard effect over the page's list, or none) and title (a large
// title row under the bar, or an inline title in it), with a plain bar item beside the menu as the control.
//
// The rule it pins: no accessibility element sits below a UIControl unless the control is that element. The menu host
// mounts its trigger inside a UIButton (the pull-down button that carries the UIMenu); when that button offered its
// React children as its accessibilityElements, XCUITest's whole-app snapshot failed with kAXErrorIllegalArgument on a
// screen with this header (iOS 27.0 simulator; every query and gesture there failed with it), while idb's flat walk and
// VoiceOver still read the page. With a tap trigger the button is now the element and reads as the trigger.
//
// VoiceOver stays the same: the menu reads as its trigger (label, button trait, identifier, custom actions, path), in
// the bar's order (after the plain item), and activating it activates the trigger (which opens the menu, as before);
// increment, decrement, magic tap and escape reach the trigger too, the last two answering as the trigger does. A
// long-press trigger (a ContextMenu area) keeps the container shape (its children are its elements).
//
// What this does not show: XCUITest's own snapshot (an XCUITest needs a separate runner, which takes it on the
// AppHeader pages). Hosted (the scroll edge needs a window). Simulator evidence only.
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import <React/RCTScrollViewComponentView.h>
#import <React/RCTViewComponentView.h>

#import <AstryxPlatform/AstryxSystemMenu.h>
#import "../material/AstryxScrollEdgeView.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

/**
 * A Pressable as React Native mounts it: an accessible view with the button role; counts accessibility activations,
 * increments and decrements (the adjustable role), magic taps and escapes, answering the magic tap and escape it is set to.
 */
@interface AstryxHeaderAXTrigger : RCTViewComponentView
@property (nonatomic, assign) NSInteger activations;
@property (nonatomic, assign) NSInteger increments;
@property (nonatomic, assign) NSInteger decrements;
@property (nonatomic, assign) NSInteger magicTaps;
@property (nonatomic, assign) NSInteger escapes;
@property (nonatomic, assign) BOOL magicTapAnswer;
@property (nonatomic, assign) BOOL escapeAnswer;
@end

@implementation AstryxHeaderAXTrigger
- (BOOL)accessibilityActivate
{
  self.activations += 1;
  return YES;
}
- (void)accessibilityIncrement
{
  self.increments += 1;
}
- (void)accessibilityDecrement
{
  self.decrements += 1;
}
- (BOOL)accessibilityPerformMagicTap
{
  self.magicTaps += 1;
  return self.magicTapAnswer;
}
- (BOOL)accessibilityPerformEscape
{
  self.escapes += 1;
  return self.escapeAnswer;
}
@end

typedef NS_ENUM(NSInteger, AstryxHeaderAXEdge) { AstryxHeaderAXEdgeSoft, AstryxHeaderAXEdgeHard, AstryxHeaderAXEdgeNone };

static NSString *AstryxHeaderAXEdgeName(AstryxHeaderAXEdge edge)
{
  return edge == AstryxHeaderAXEdgeSoft ? @"soft" : edge == AstryxHeaderAXEdgeHard ? @"hard" : @"none";
}

/** One accessibility element as a client walking the tree finds it, with the view it hangs from. */
@interface AstryxHeaderAXFound : NSObject
@property (nonatomic, strong) id element;
@property (nonatomic, copy) NSString *path;
@end
@implementation AstryxHeaderAXFound
@end

/**
 * Walks the tree the way an accessibility client does: an element is a leaf; otherwise its accessibilityElements, else
 * its subviews (hidden views and accessibilityElementsHidden subtrees are skipped). Records each element in reading order.
 */
static void AstryxHeaderAXWalk(id node, NSString *path, NSMutableArray<AstryxHeaderAXFound *> *out)
{
  if ([node isKindOfClass:UIView.class]) {
    UIView *view = node;
    if (view.hidden || view.accessibilityElementsHidden || view.alpha <= 0.01) return;
  }
  NSString *here = [path stringByAppendingFormat:@"/%@", NSStringFromClass([node class])];
  if ([node isAccessibilityElement]) {
    AstryxHeaderAXFound *found = [AstryxHeaderAXFound new];
    found.element = node;
    found.path = here;
    [out addObject:found];
    return;
  }
  NSArray *children = [node accessibilityElements];
  if (children == nil && [node isKindOfClass:UIView.class]) children = ((UIView *)node).subviews;
  for (id child in children) AstryxHeaderAXWalk(child, here, out);
}

/** The nearest UIControl above `element` (its superview chain), or nil. */
static UIControl *AstryxHeaderAXControlAbove(id element)
{
  if (![element isKindOfClass:UIView.class]) return nil;
  for (UIView *view = ((UIView *)element).superview; view != nil; view = view.superview) {
    if ([view isKindOfClass:UIControl.class]) return (UIControl *)view;
  }
  return nil;
}

@interface AstryxSystemMenuHeaderAccessibilityTests : XCTestCase
@end

@implementation AstryxSystemMenuHeaderAccessibilityTests {
  UIWindow *_window;
  AstryxHeaderAXTrigger *_trigger;
  AstryxSystemMenu *_menu;
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  _trigger = nil;
  _menu = nil;
  [super tearDown];
}

static UIWindowScene *AstryxHeaderAXScene(void)
{
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if ([scene isKindOfClass:UIWindowScene.class]) return (UIWindowScene *)scene;
  }
  return nil;
}

/** Spins the main run loop until `condition` holds (2 s at most). */
static BOOL AstryxHeaderAXSpinUntil(BOOL (^condition)(void))
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:2];
  while (!condition() && [deadline timeIntervalSinceNow] > 0) [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  return condition();
}

static RCTViewComponentView *AstryxHeaderAXLabel(CGRect frame, NSString *label, UIAccessibilityTraits traits)
{
  RCTViewComponentView *view = [[RCTViewComponentView alloc] initWithFrame:frame];
  view.isAccessibilityElement = YES;
  view.accessibilityLabel = label;
  view.accessibilityTraits = traits;
  return view;
}

/**
 * The header as AppHeader mounts it on a page: a list (the scroll edge's target) under a header that is the scroll edge
 * view (or a plain view for "none"), holding the bar row (leading empty; the trailing group: a plain Add item, then the
 * menu item) and the title (inline in the bar, or a large title row under it).
 */
- (UIView *)mountHeaderWithEdge:(AstryxHeaderAXEdge)edge large:(BOOL)large menu:(BOOL)menu
{
  UIWindowScene *scene = AstryxHeaderAXScene();
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 402, 874)];
  _window.frame = CGRectMake(0, 0, 402, 874);
  UIView *screen = [[UIView alloc] initWithFrame:_window.bounds];
  RCTScrollViewComponentView *list = [[RCTScrollViewComponentView alloc] initWithFrame:screen.bounds];
  list.scrollView.contentSize = CGSizeMake(402, 3000);
  for (NSInteger row = 0; row < 8; row++) {
    [list.scrollView addSubview:AstryxHeaderAXLabel(CGRectMake(16, 200 + row * 60, 370, 50), [NSString stringWithFormat:@"File %ld", (long)row + 1], UIAccessibilityTraitStaticText)];
  }
  [screen addSubview:list];

  CGFloat top = 62;
  CGRect headerFrame = CGRectMake(0, 0, 402, top + 44 + (large ? 52 : 0));
  UIView *header;
  if (edge == AstryxHeaderAXEdgeNone) {
    header = [[RCTViewComponentView alloc] initWithFrame:headerFrame];
  } else {
    AstryxScrollEdgeView *edgeView = [[AstryxScrollEdgeView alloc] initWithFrame:headerFrame];
    auto props = std::make_shared<AstryxScrollEdgeViewProps>();
    props->effect = edge == AstryxHeaderAXEdgeSoft ? AstryxScrollEdgeViewEffect::Soft : AstryxScrollEdgeViewEffect::Hard;
    static const auto defaults = std::make_shared<const AstryxScrollEdgeViewProps>();
    [edgeView updateProps:props oldProps:defaults];
    header = edgeView;
  }
  NSInteger index = 0;
  RCTViewComponentView *bar = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, top, 402, 44)];
  RCTViewComponentView *title = AstryxHeaderAXLabel(large ? CGRectMake(16, top + 44 + 8, 370, 36) : CGRectMake(100, 10, 202, 24), @"Q3 Planning", UIAccessibilityTraitHeader);
  if (!large) [bar mountChildComponentView:title index:0];
  RCTViewComponentView *trailing = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(402 - 16 - 88, 0, 88, 44)];
  [trailing mountChildComponentView:AstryxHeaderAXLabel(CGRectMake(0, 0, 44, 44), @"Add", UIAccessibilityTraitButton) index:0];
  if (menu) {
    _menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(44, 0, 44, 44)];
    auto props = std::make_shared<AstryxSystemMenuProps>();
    props->menu = "{\"children\":[{\"t\":\"action\",\"id\":\"sort\",\"title\":\"Sort by name\"}]}";
    props->trigger = AstryxSystemMenuTrigger::Tap;
    static const auto defaults = std::make_shared<const AstryxSystemMenuProps>();
    [_menu updateProps:props oldProps:defaults];
    // The trigger: a plain wrapper View around the Pressable (role button, label More, the item's test id), its icon inside.
    RCTViewComponentView *wrapper = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, 44, 44)];
    _trigger = [[AstryxHeaderAXTrigger alloc] initWithFrame:CGRectMake(0, 0, 44, 44)];
    _trigger.isAccessibilityElement = YES;
    _trigger.accessibilityLabel = @"More";
    _trigger.accessibilityTraits = UIAccessibilityTraitButton;
    _trigger.accessibilityIdentifier = @"more-trigger";
    [_trigger mountChildComponentView:[[RCTViewComponentView alloc] initWithFrame:CGRectMake(12, 12, 20, 20)] index:0];
    [wrapper mountChildComponentView:_trigger index:0];
    [_menu mountChildComponentView:wrapper index:0];
    [trailing mountChildComponentView:_menu index:1];
  }
  [bar mountChildComponentView:trailing index:large ? 0 : 1];
  if ([header isKindOfClass:AstryxScrollEdgeView.class]) {
    [(AstryxScrollEdgeView *)header mountChildComponentView:bar index:index++];
    if (large) [(AstryxScrollEdgeView *)header mountChildComponentView:title index:index++];
  } else {
    [(RCTViewComponentView *)header mountChildComponentView:bar index:index++];
    if (large) [(RCTViewComponentView *)header mountChildComponentView:title index:index++];
  }
  [screen addSubview:header];
  [_window addSubview:screen];
  _window.hidden = NO;
  [_window layoutIfNeeded];
  if (@available(iOS 26.0, *)) {
    if (edge != AstryxHeaderAXEdgeNone) {
      AstryxScrollEdgeView *edgeView = (AstryxScrollEdgeView *)header;
      XCTAssertTrue(AstryxHeaderAXSpinUntil(^BOOL { return edgeView.attachedScrollView != nil; }), @"the scroll edge attaches to the list");
    }
  }
  return screen;
}

- (void)checkEdge:(AstryxHeaderAXEdge)edge large:(BOOL)large menu:(BOOL)menu
{
  NSString *name = [NSString stringWithFormat:@"edge=%@ title=%@ menu=%@", AstryxHeaderAXEdgeName(edge), large ? @"large" : @"inline", menu ? @"yes" : @"no"];
  UIView *screen = [self mountHeaderWithEdge:edge large:large menu:menu];
  NSMutableArray<AstryxHeaderAXFound *> *found = [NSMutableArray array];
  AstryxHeaderAXWalk(screen, @"", found);
  NSMutableArray<NSString *> *labels = [NSMutableArray array];
  for (AstryxHeaderAXFound *item in found) [labels addObject:[item.element accessibilityLabel] ?: @"(none)"];

  // The rule: no element sits below a UIControl unless the control is that element.
  for (AstryxHeaderAXFound *item in found) {
    UIControl *control = AstryxHeaderAXControlAbove(item.element);
    XCTAssertNil(control, @"%@: element '%@' sits inside a %@ that is not the element (%@)", name, [item.element accessibilityLabel], NSStringFromClass(control.class), item.path);
  }

  NSUInteger add = [labels indexOfObject:@"Add"];
  NSUInteger titleIndex = [labels indexOfObject:@"Q3 Planning"];
  XCTAssertNotEqual(add, NSNotFound, @"%@: the plain bar item is read (%@)", name, labels);
  XCTAssertNotEqual(titleIndex, NSNotFound, @"%@: the title is read (%@)", name, labels);
  if (!menu) {
    XCTAssertEqual([labels indexOfObject:@"More"], NSNotFound, @"%@", name);
    return;
  }
  NSIndexSet *mores = [labels indexesOfObjectsPassingTest:^BOOL(NSString *label, NSUInteger i, BOOL *stop) { return [label isEqualToString:@"More"]; }];
  XCTAssertEqual(mores.count, 1u, @"%@: the menu item is read once (%@)", name, labels);
  if (mores.count != 1) return;
  NSUInteger moreIndex = mores.firstIndex;
  XCTAssertEqual(moreIndex, add + 1, @"%@: the menu item is read right after the plain item, as the bar orders them (%@)", name, labels);
  id more = found[moreIndex].element;
  XCTAssertTrue([more isKindOfClass:UIButton.class], @"%@: the menu's own button is the element (found %@)", name, NSStringFromClass([more class]));
  XCTAssertTrue(([more accessibilityTraits] & UIAccessibilityTraitButton) != 0, @"%@: the button trait", name);
  XCTAssertEqualObjects([more accessibilityIdentifier], @"more-trigger", @"%@: the trigger's identifier (test id)", name);
  XCTAssertNil([more accessibilityElements], @"%@: nothing offered below the element", name);
  XCTAssertTrue(CGRectEqualToRect([more accessibilityFrame], [_trigger accessibilityFrame]), @"%@: the trigger's frame", name);
  NSInteger before = _trigger.activations;
  XCTAssertTrue([more accessibilityActivate], @"%@: activation is answered", name);
  XCTAssertEqual(_trigger.activations, before + 1, @"%@: activating the menu item activates its trigger (JS opens the menu)", name);
}

- (void)testMenuItemSoftEdgeLargeTitle { [self checkEdge:AstryxHeaderAXEdgeSoft large:YES menu:YES]; }
- (void)testMenuItemSoftEdgeInlineTitle { [self checkEdge:AstryxHeaderAXEdgeSoft large:NO menu:YES]; }
- (void)testMenuItemHardEdgeLargeTitle { [self checkEdge:AstryxHeaderAXEdgeHard large:YES menu:YES]; }
- (void)testMenuItemHardEdgeInlineTitle { [self checkEdge:AstryxHeaderAXEdgeHard large:NO menu:YES]; }
- (void)testMenuItemNoEdgeLargeTitle { [self checkEdge:AstryxHeaderAXEdgeNone large:YES menu:YES]; }
- (void)testMenuItemNoEdgeInlineTitle { [self checkEdge:AstryxHeaderAXEdgeNone large:NO menu:YES]; }
- (void)testPlainItemsSoftEdgeLargeTitle { [self checkEdge:AstryxHeaderAXEdgeSoft large:YES menu:NO]; }
- (void)testPlainItemsSoftEdgeInlineTitle { [self checkEdge:AstryxHeaderAXEdgeSoft large:NO menu:NO]; }
- (void)testPlainItemsHardEdgeLargeTitle { [self checkEdge:AstryxHeaderAXEdgeHard large:YES menu:NO]; }
- (void)testPlainItemsHardEdgeInlineTitle { [self checkEdge:AstryxHeaderAXEdgeHard large:NO menu:NO]; }
- (void)testPlainItemsNoEdgeLargeTitle { [self checkEdge:AstryxHeaderAXEdgeNone large:YES menu:NO]; }
- (void)testPlainItemsNoEdgeInlineTitle { [self checkEdge:AstryxHeaderAXEdgeNone large:NO menu:NO]; }

/** The element a client finds for the header's menu item (its pull-down button), mounted with a soft edge and a large title. */
- (id)mountedMenuElement
{
  UIView *screen = [self mountHeaderWithEdge:AstryxHeaderAXEdgeSoft large:YES menu:YES];
  NSMutableArray<AstryxHeaderAXFound *> *found = [NSMutableArray array];
  AstryxHeaderAXWalk(screen, @"", found);
  for (AstryxHeaderAXFound *item in found) {
    if ([[item.element accessibilityLabel] isEqualToString:@"More"]) return item.element;
  }
  return nil;
}

/** A trigger with the adjustable role: the menu item reads adjustable, and increment and decrement reach the trigger. */
- (void)testAdjustableTriggerKeepsIncrementAndDecrement
{
  id more = [self mountedMenuElement];
  XCTAssertTrue([more isKindOfClass:UIButton.class], @"the menu's own button is the element");
  _trigger.accessibilityTraits = UIAccessibilityTraitButton | UIAccessibilityTraitAdjustable;
  XCTAssertTrue(([more accessibilityTraits] & UIAccessibilityTraitAdjustable) != 0, @"the adjustable trait is the trigger's");
  [more accessibilityIncrement];
  [more accessibilityIncrement];
  [more accessibilityDecrement];
  XCTAssertEqual(_trigger.increments, 2, @"increment reaches the trigger");
  XCTAssertEqual(_trigger.decrements, 1, @"decrement reaches the trigger");
}

/** A trigger implementing magic tap and escape: the menu item forwards both and answers what the trigger answers. */
- (void)testMagicTapAndEscapeAnswerAsTheTrigger
{
  id more = [self mountedMenuElement];
  XCTAssertTrue([more isKindOfClass:UIButton.class], @"the menu's own button is the element");
  _trigger.magicTapAnswer = YES;
  _trigger.escapeAnswer = YES;
  XCTAssertTrue([more accessibilityPerformMagicTap], @"the trigger handles the magic tap");
  XCTAssertTrue([more accessibilityPerformEscape], @"the trigger handles the escape");
  _trigger.magicTapAnswer = NO;
  _trigger.escapeAnswer = NO;
  XCTAssertFalse([more accessibilityPerformMagicTap], @"the trigger declines the magic tap, so the system passes it on");
  XCTAssertFalse([more accessibilityPerformEscape], @"the trigger declines the escape, so the system passes it on");
  XCTAssertEqual(_trigger.magicTaps, 2, @"each magic tap reaches the trigger");
  XCTAssertEqual(_trigger.escapes, 2, @"each escape reaches the trigger");
}

/** The trigger's accessibility path is the menu item's (screen coordinates for both); nil when the trigger has none. */
- (void)testPathIsTheTriggers
{
  id more = [self mountedMenuElement];
  XCTAssertTrue([more isKindOfClass:UIButton.class], @"the menu's own button is the element");
  XCTAssertNil([more accessibilityPath], @"no path when the trigger has none");
  UIBezierPath *path = [UIBezierPath bezierPathWithOvalInRect:[_trigger accessibilityFrame]];
  _trigger.accessibilityPath = path;
  XCTAssertEqualObjects([more accessibilityPath], path, @"the trigger's path");
}

/** A long-press trigger (a ContextMenu area, which may hold several controls) keeps the container shape. */
- (void)testLongPressAreaStaysAContainer
{
  UIWindowScene *scene = AstryxHeaderAXScene();
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 402, 874)];
  AstryxSystemMenu *area = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 100, 402, 120)];
  auto props = std::make_shared<AstryxSystemMenuProps>();
  props->menu = "{\"children\":[{\"t\":\"action\",\"id\":\"save\",\"title\":\"Save\"}]}";
  props->trigger = AstryxSystemMenuTrigger::LongPress;
  static const auto defaults = std::make_shared<const AstryxSystemMenuProps>();
  [area updateProps:props oldProps:defaults];
  [area mountChildComponentView:AstryxHeaderAXLabel(CGRectMake(0, 0, 200, 44), @"Open thread", UIAccessibilityTraitButton) index:0];
  [area mountChildComponentView:AstryxHeaderAXLabel(CGRectMake(200, 0, 44, 44), @"Like", UIAccessibilityTraitButton) index:1];
  [_window addSubview:area];
  _window.hidden = NO;
  NSMutableArray<AstryxHeaderAXFound *> *found = [NSMutableArray array];
  AstryxHeaderAXWalk(area, @"", found);
  NSMutableArray<NSString *> *labels = [NSMutableArray array];
  for (AstryxHeaderAXFound *item in found) [labels addObject:[item.element accessibilityLabel] ?: @"(none)"];
  XCTAssertEqualObjects(labels, (@[ @"Open thread", @"Like" ]), @"the area's controls are each read, in order");
}

@end
