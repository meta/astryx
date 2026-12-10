// Copyright (c) Meta Platforms, Inc. and affiliates.

// A long press's system menu cancels React Native's touch when it displays (menu/AstryxSystemMenu.mm), so releasing
// under the open menu fires no onPress in the area.
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import <UIKit/UIGestureRecognizerSubclass.h>
#import <React/RCTSurfaceTouchHandler.h>
#import "AstryxSystemMenu.h"
#import "AstryxSystemMenuSurfaceView.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

@interface AstryxSystemMenuSurfaceView (CancelsPressTesting) <UIContextMenuInteractionDelegate>
- (void)observeMenuCommit;
- (void)menuCommitRecognizerChanged:(UIGestureRecognizer *)recognizer;
- (void)menuHoldReached;
@end

/** The menu's UIKit half (AstryxSystemMenuSurfaceView), where its menu state, interaction and recognizers live. */
static AstryxSystemMenuSurfaceView *SurfaceOf(AstryxSystemMenu *menu)
{
  return [menu valueForKey:@"_surface"];
}

/** The view's hold observer (menu/AstryxSystemMenu.mm), driven here without UIKit's touch delivery. */
@interface AstryxMenuHoldObserver : UIGestureRecognizer
@property (nonatomic, copy, nullable) void (^onHold)(void);
@property (nonatomic, readonly) BOOL armed;
- (void)holdBeganAt:(CGPoint)location elapsed:(NSTimeInterval)elapsed;
- (void)holdMovedTo:(CGPoint)location;
- (void)holdEnded;
@end

/** Records every change of a recognizer's `enabled`. */
@interface AstryxEnabledRecorder : NSObject
@property (nonatomic, strong) NSMutableArray<NSNumber *> *changes;
@end

@implementation AstryxEnabledRecorder
- (instancetype)init
{
  if (self = [super init]) _changes = [NSMutableArray array];
  return self;
}
- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  [_changes addObject:change[NSKeyValueChangeNewKey]];
}
@end

/** Reports a fixed state (a recognizer outside UIKit's gesture environment ignores state changes). */
@interface AstryxFixedStateRecognizer : UIGestureRecognizer
@property (nonatomic) UIGestureRecognizerState fixedState;
@end

@implementation AstryxFixedStateRecognizer
- (UIGestureRecognizerState)state
{
  return _fixedState;
}
@end

@interface AstryxSystemMenuCancelsPressTests : XCTestCase
@end

@implementation AstryxSystemMenuCancelsPressTests

- (void)testDisplayingTheLongPressMenuCancelsReactNativesTouch
{
  UIView *surface = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  RCTSurfaceTouchHandler *handler = [RCTSurfaceTouchHandler new];
  [handler attachToView:surface];
  UIView *row = [[UIView alloc] initWithFrame:surface.bounds];
  [surface addSubview:row];
  AstryxSystemMenu *menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [row addSubview:menu];

  AstryxEnabledRecorder *recorder = [AstryxEnabledRecorder new];
  [handler addObserver:recorder forKeyPath:@"enabled" options:NSKeyValueObservingOptionNew context:nil];
  UIContextMenuInteraction *interaction = [[UIContextMenuInteraction alloc] initWithDelegate:SurfaceOf(menu)];
  UIContextMenuConfiguration *configuration = [UIContextMenuConfiguration configurationWithIdentifier:nil previewProvider:nil actionProvider:nil];
  [SurfaceOf(menu) contextMenuInteraction:interaction willDisplayMenuForConfiguration:configuration animator:nil];
  [handler removeObserver:recorder forKeyPath:@"enabled"];

  XCTAssertEqualObjects(recorder.changes, (@[ @NO, @YES ]), @"disabled and re-enabled: touchCancel for the active touches");
  XCTAssertTrue(handler.enabled, @"new touches are handled again");
  [handler detachFromView:surface];
}

- (void)testUIKitsCommitToTheMenuCancelsReactNativesTouchAndATapDoesNot
{
  UIView *surface = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  RCTSurfaceTouchHandler *handler = [RCTSurfaceTouchHandler new];
  [handler attachToView:surface];
  AstryxSystemMenu *menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [surface addSubview:menu];
  // The view follows UIKit's commit only while it has its long-press interaction.
  [SurfaceOf(menu) setValue:[[UIContextMenuInteraction alloc] initWithDelegate:SurfaceOf(menu)] forKey:@"_contextInteraction"];
  // Stands in for the recognizer UIKit ends when it commits to presenting the menu (fixed states: no UIKit state machine).
  AstryxFixedStateRecognizer *commit = [[AstryxFixedStateRecognizer alloc] initWithTarget:nil action:nil];
  commit.name = @"com.apple.UIKit.clickPresentationExclusion";

  AstryxEnabledRecorder *recorder = [AstryxEnabledRecorder new];
  [handler addObserver:recorder forKeyPath:@"enabled" options:NSKeyValueObservingOptionNew context:nil];
  commit.fixedState = UIGestureRecognizerStateFailed; // a tap: UIKit fails it
  XCTAssertEqual(commit.state, UIGestureRecognizerStateFailed, @"precondition");
  [SurfaceOf(menu) menuCommitRecognizerChanged:commit];
  XCTAssertEqualObjects(recorder.changes, @[], @"a tap keeps its press");
  commit.fixedState = UIGestureRecognizerStateEnded; // a hold: UIKit commits to the menu
  XCTAssertEqual(commit.state, UIGestureRecognizerStateEnded, @"precondition");
  [SurfaceOf(menu) menuCommitRecognizerChanged:commit];
  [handler removeObserver:recorder forKeyPath:@"enabled"];
  XCTAssertEqualObjects(recorder.changes, (@[ @NO, @YES ]), @"the commit cancels React Native's touch before the release");
  [handler detachFromView:surface];
}

- (void)testUIKitsCommitRecognizerIsFoundOnThisSystem
{
  // Tripwire: the commit recognizer is matched by a UIKit-internal name; a rename must fail here, not degrade silently.
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  AstryxSystemMenu *menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [window addSubview:menu];
  auto props = std::make_shared<AstryxSystemMenuProps>();
  props->menu = std::string("{\"children\":[{\"t\":\"action\",\"id\":\"a\",\"title\":\"A\"}]}");
  props->trigger = AstryxSystemMenuTrigger::LongPress;
  [menu updateProps:props oldProps:nullptr];
  [SurfaceOf(menu) observeMenuCommit];
  NSHashTable *found = [SurfaceOf(menu) valueForKey:@"_commitRecognizers"];
  XCTAssertGreaterThanOrEqual(found.count, 1u, @"no recognizer named *clickPresentationExclusion on %@", UIDevice.currentDevice.systemVersion);
  // Switching to a tap trigger removes the interaction and stops following UIKit's recognizers.
  auto tap = std::make_shared<AstryxSystemMenuProps>(*props);
  tap->trigger = AstryxSystemMenuTrigger::Tap;
  [menu updateProps:tap oldProps:props];
  XCTAssertEqual(found.count, 0u);
}

- (void)testWithoutAReactSurfaceNothingIsTouched
{
  UIView *plain = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  UITapGestureRecognizer *other = [UITapGestureRecognizer new];
  [plain addGestureRecognizer:other];
  AstryxSystemMenu *menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [plain addSubview:menu];
  UIContextMenuInteraction *interaction = [[UIContextMenuInteraction alloc] initWithDelegate:SurfaceOf(menu)];
  [SurfaceOf(menu) contextMenuInteraction:interaction
      willDisplayMenuForConfiguration:[UIContextMenuConfiguration configurationWithIdentifier:nil previewProvider:nil actionProvider:nil]
                             animator:nil];
  XCTAssertTrue(other.enabled, @"only React Native's touch handler is cancelled");
}

- (void)testReachingTheHoldCancelsReactNativesTouchUnlessTheMenuIsOff
{
  UIView *surface = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  RCTSurfaceTouchHandler *handler = [RCTSurfaceTouchHandler new];
  [handler attachToView:surface];
  AstryxSystemMenu *menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [surface addSubview:menu];
  [SurfaceOf(menu) setValue:[[UIContextMenuInteraction alloc] initWithDelegate:SurfaceOf(menu)] forKey:@"_contextInteraction"];

  AstryxEnabledRecorder *recorder = [AstryxEnabledRecorder new];
  [handler addObserver:recorder forKeyPath:@"enabled" options:NSKeyValueObservingOptionNew context:nil];
  [SurfaceOf(menu) menuHoldReached];
  XCTAssertEqualObjects(recorder.changes, (@[ @NO, @YES ]), @"cancelled while the finger is down, before the release");
  [SurfaceOf(menu) setValue:@YES forKey:@"_disabled"];
  [SurfaceOf(menu) menuHoldReached];
  [handler removeObserver:recorder forKeyPath:@"enabled"];
  XCTAssertEqual(recorder.changes.count, 2u, @"a disabled menu opens nothing, so its hold keeps the touch");
  XCTAssertTrue(handler.enabled);
  [handler detachFromView:surface];
}

/** Drives the observer's timer with a touch-down that has rested `ago` seconds already and reports whether onHold ran within `window`. */
static NSUInteger AstryxHoldFires(XCTestCase *test, NSTimeInterval ago, void (^during)(AstryxMenuHoldObserver *), NSTimeInterval window)
{
  AstryxMenuHoldObserver *observer = [[AstryxMenuHoldObserver alloc] initWithTarget:nil action:nil];
  __block NSUInteger fired = 0;
  observer.onHold = ^{
    fired++;
  };
  [observer holdBeganAt:CGPointMake(50, 20) elapsed:ago];
  if (during) during(observer);
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:window]];
  return fired;
}

- (void)testTheObserverFiresOnceAtSwiftsCutOffAndATapOrAScrollNever
{
  // A touch that has rested past 0.40 s (Swift: 0.40–0.43 s holds always open the menu, never the row): fires once.
  XCTAssertEqual(AstryxHoldFires(self, 0.5, nil, 0.1), 1u);
  // A resting touch reaches 0.40 s on its own: fires once, not before.
  XCTAssertEqual(AstryxHoldFires(self, 0.0, nil, 0.25), 0u, @"not before the cut-off");
  XCTAssertEqual(AstryxHoldFires(self, 0.2, nil, 0.4), 1u, @"at the cut-off, the finger still down");
  // A tap (released before the cut-off): never, so its press stays instant.
  XCTAssertEqual(AstryxHoldFires(self, 0.1, ^(AstryxMenuHoldObserver *o) {
                   [o holdEnded];
                 }, 0.5),
                 0u);
  // Moving past UIKit's 10 pt long-press slop (a scroll): never; within it: still a hold.
  XCTAssertEqual(AstryxHoldFires(self, 0.1, ^(AstryxMenuHoldObserver *o) {
                   [o holdMovedTo:CGPointMake(50, 31)];
                 }, 0.5),
                 0u);
  XCTAssertEqual(AstryxHoldFires(self, 0.1, ^(AstryxMenuHoldObserver *o) {
                   [o holdMovedTo:CGPointMake(56, 26)];
                 }, 0.5),
                 1u);
  // A new touch after a tap starts its own clock: the earlier touch's pending fire is void.
  XCTAssertEqual(AstryxHoldFires(self, 0.1, ^(AstryxMenuHoldObserver *o) {
                   [o holdEnded];
                   [o holdBeganAt:CGPointZero elapsed:0];
                 }, 0.3),
                 0u);
}

- (void)testTheHoldObserverIsInstalledOnlyForALongPressMenuAndOnlyObserves
{
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  AstryxSystemMenu *menu = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [window addSubview:menu];
  auto props = std::make_shared<AstryxSystemMenuProps>();
  props->menu = std::string("{\"children\":[{\"t\":\"action\",\"id\":\"a\",\"title\":\"A\"}]}");
  props->trigger = AstryxSystemMenuTrigger::LongPress;
  [menu updateProps:props oldProps:nullptr];
  [SurfaceOf(menu) observeMenuCommit]; // idempotent: still one observer
  NSMutableArray<UIGestureRecognizer *> *holds = [NSMutableArray array];
  for (UIGestureRecognizer *recognizer in SurfaceOf(menu).gestureRecognizers) {
    if ([recognizer.name isEqualToString:@"org.astryx.systemMenu.hold"]) [holds addObject:recognizer];
  }
  XCTAssertEqual(holds.count, 1u);
  UIGestureRecognizer *hold = holds.firstObject;
  XCTAssertFalse(hold.cancelsTouchesInView, @"takes no touch from the area");
  XCTAssertFalse(hold.delaysTouchesBegan);
  XCTAssertFalse(hold.delaysTouchesEnded, @"a tap's release is never delayed");
  for (UIGestureRecognizer *other in SurfaceOf(menu).gestureRecognizers) {
    if (other == hold) continue;
    XCTAssertFalse([hold canPreventGestureRecognizer:other], @"never prevents %@", other.name);
    XCTAssertFalse([hold canBePreventedByGestureRecognizer:other], @"never held back by %@", other.name);
    XCTAssertTrue([hold.delegate gestureRecognizer:hold shouldRecognizeSimultaneouslyWithGestureRecognizer:other]);
  }
  // A tap trigger has no hold menu: the observer goes.
  auto tap = std::make_shared<AstryxSystemMenuProps>(*props);
  tap->trigger = AstryxSystemMenuTrigger::Tap;
  [menu updateProps:tap oldProps:props];
  XCTAssertFalse([SurfaceOf(menu).gestureRecognizers containsObject:hold]);
}

@end
