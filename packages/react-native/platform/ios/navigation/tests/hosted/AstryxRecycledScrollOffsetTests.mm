// Copyright (c) Meta Platforms, Inc. and affiliates.

// A React Native ScrollView reused by Fabric's view recycling, under a navigation bar with
// contentInsetAdjustmentBehavior automatic: the shadow tree must hold the content offset UIKit draws, with no scroll.
//
// React Native 0.88 (RCTScrollViewComponentView.mm): prepareForRecycle drops the view's state, then resets its offset
// and sets the inset behaviour to never. When the recycled view is still in the window under the bar (the state these
// tests set up directly; React Native's view registry asserts against recycling a parented view in debug builds only),
// switching the inset off moves the offset again (the bar's large title: 0 → 52 pt), and that change reaches no state.
// On reuse, updateState: restores only a non-zero state offset, so the new state keeps 0 while UIKit keeps drawing 52:
// every measure in the list is off by 52 pt until the person scrolls. The stack and tabs hosts re-report such an offset
// when the mount transaction that inserted the scroll view ends (scrollView/AstryxScrollOffsetSync.h), also when no
// window holds the scroll view yet: a stack that mounts inside a full-screen route puts its root screen's view in the
// window only at its next layout, and a route may wait to be presented; once in a window, UIKit leaves an offset it did
// not move itself where it is, so the shadow tree would keep the stale one.
//
// Real Fabric state: a ScrollViewShadowNode state of its own family, with an event dispatcher whose state pipe applies
// every update React Native dispatches (as the UI manager commits it) and whose event pipe counts onScroll. Hosted:
// the inset needs a window with a navigation bar. Simulator evidence only.
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import "../../AstryxStackHostSurfaceView.h"
#import "../../AstryxStackHostView.h"
#import "../../AstryxStackScreenSurfaceView.h"
#import "../../AstryxStackScreenView.h"
#import "../../AstryxTabsHostView.h"
#import "AstryxScrollOffsetSync.h"
#import <React/RCTMountingTransactionObserving.h>
#import <React/RCTScrollViewComponentView.h>

#include <hermes/hermes.h>
#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/components/scrollview/ScrollViewComponentDescriptor.h>
#include <react/renderer/components/scrollview/ScrollViewEventEmitter.h>
#include <react/renderer/components/scrollview/ScrollViewShadowNode.h>
#include <react/renderer/core/EventBeat.h>
#include <react/renderer/core/EventDispatcher.h>
#include <react/renderer/core/EventQueueProcessor.h>
#include <react/renderer/mounting/MountingTransaction.h>
#include <react/renderer/runtimescheduler/RuntimeScheduler.h>
#include <react/utils/ContextContainer.h>

using namespace facebook::react;

namespace {

/** A beat that runs its callback as soon as it is requested, on the calling (main) thread. */
class AstryxImmediateBeat final : public EventBeat {
 public:
  AstryxImmediateBeat(std::shared_ptr<OwnerBox> ownerBox, RuntimeScheduler &scheduler, facebook::jsi::Runtime &runtime)
      : EventBeat(std::move(ownerBox), scheduler), runtime_(runtime) {}
  void request() const override
  {
    EventBeat::request();
    if (beatCallback_) {
      beatCallback_(runtime_);
    }
  }

 private:
  facebook::jsi::Runtime &runtime_;
};

/** One Fabric ScrollView family: the state Fabric last committed, the state updates applied, the onScroll events sent. */
struct AstryxScrollFamily {
  std::unique_ptr<facebook::jsi::Runtime> runtime;
  std::shared_ptr<RuntimeScheduler> scheduler;
  std::shared_ptr<EventDispatcher> dispatcher;
  std::shared_ptr<const ContextContainer> contextContainer;
  std::unique_ptr<ScrollViewComponentDescriptor> descriptor;
  std::shared_ptr<ShadowNodeFamily> family;
  std::shared_ptr<const ScrollViewShadowNode::ConcreteState> committed;
  std::shared_ptr<ScrollViewEventEmitter> emitter;
  std::shared_ptr<const ScrollViewProps> props;
  std::shared_ptr<const void> owner;
  Tag tag = 0;
  int stateUpdates = 0;
  int scrollEvents = 0;
};

std::shared_ptr<const ScrollViewProps> AstryxAutomaticInsetProps()
{
  auto props = std::make_shared<ScrollViewProps>();
  props->contentInsetAdjustmentBehavior = ContentInsetAdjustmentBehavior::Automatic;
  return props;
}

std::shared_ptr<AstryxScrollFamily> AstryxMakeScrollFamily(Tag tag)
{
  auto fabric = std::make_shared<AstryxScrollFamily>();
  fabric->tag = tag;
  fabric->runtime = facebook::hermes::makeHermesRuntime();
  fabric->scheduler = std::make_shared<RuntimeScheduler>([](std::function<void(facebook::jsi::Runtime &)> &&) {});
  fabric->owner = std::make_shared<int>(0);
  std::weak_ptr<AstryxScrollFamily> weakFabric = fabric;
  StatePipe statePipe = [weakFabric](const StateUpdate &update) {
    auto strong = weakFabric.lock();
    if (!strong) {
      return;
    }
    auto data = update.callback(std::make_shared<const ScrollViewState>(strong->committed->getData()));
    if (!data) {
      return;
    }
    strong->stateUpdates += 1;
    strong->committed = std::make_shared<const ScrollViewShadowNode::ConcreteState>(
        std::static_pointer_cast<const ScrollViewState>(data), *strong->committed);
  };
  EventPipe eventPipe = [weakFabric](facebook::jsi::Runtime &, EventTarget *, const std::string &type, ReactEventPriority,
                                     const EventPayload &, HighResTimeStamp) {
    auto strong = weakFabric.lock();
    if (strong && type.find("Scroll") != std::string::npos && type.find("Drag") == std::string::npos) {
      strong->scrollEvents += 1;
    }
  };
  EventQueueProcessor processor(eventPipe, [](facebook::jsi::Runtime &) {}, statePipe, {});
  auto ownerBox = std::make_shared<EventBeat::OwnerBox>();
  ownerBox->owner = fabric->owner;
  fabric->dispatcher = std::make_shared<EventDispatcher>(
      processor, std::make_unique<AstryxImmediateBeat>(ownerBox, *fabric->scheduler, *fabric->runtime), statePipe,
      std::weak_ptr<EventLogger>{});
  fabric->contextContainer = std::make_shared<const ContextContainer>();
  fabric->descriptor = std::make_unique<ScrollViewComponentDescriptor>(
      ComponentDescriptorParameters{fabric->dispatcher, fabric->contextContainer, nullptr});
  fabric->family = std::make_shared<ShadowNodeFamily>(
      ShadowNodeFamilyFragment{tag, 1, nullptr}, nullptr, fabric->dispatcher, *fabric->descriptor);
  // A feed's content: taller than the screen, so the vertical inset applies.
  fabric->committed = std::make_shared<const ScrollViewShadowNode::ConcreteState>(
      std::make_shared<const ScrollViewState>(
          facebook::react::Point{0, 0},
          facebook::react::Rect{facebook::react::Point{0, 0}, facebook::react::Size{402, 3000}}, 0),
      ShadowNodeFamily::Weak{fabric->family});
  fabric->emitter = std::make_shared<ScrollViewEventEmitter>(nullptr, fabric->dispatcher);
  fabric->props = AstryxAutomaticInsetProps();
  return fabric;
}

LayoutMetrics AstryxLayoutMetrics(CGRect frame)
{
  LayoutMetrics metrics = EmptyLayoutMetrics;
  metrics.frame = facebook::react::Rect{
      facebook::react::Point{(Float)frame.origin.x, (Float)frame.origin.y},
      facebook::react::Size{(Float)frame.size.width, (Float)frame.size.height}};
  metrics.displayType = DisplayType::Flex;
  return metrics;
}

/** The transaction that inserted the scroll view: one Insert carrying its props and the state Fabric committed for it. */
MountingTransaction AstryxInsertTransaction(const std::shared_ptr<AstryxScrollFamily> &fabric, MountingTransaction::Number number)
{
  ShadowView child{};
  child.componentName = "ScrollView";
  child.surfaceId = 1;
  child.tag = fabric->tag;
  child.props = fabric->props;
  child.eventEmitter = fabric->emitter;
  child.state = fabric->committed;
  ShadowViewMutationList mutations{ShadowViewMutation::InsertMutation(1, child, 0)};
  return MountingTransaction{1, number, std::move(mutations), {}};
}

CGFloat AstryxShadowY(const std::shared_ptr<AstryxScrollFamily> &fabric)
{
  return (CGFloat)fabric->committed->getData().contentOffset.y;
}

} // namespace

@interface AstryxRecycledScrollOffsetTests : XCTestCase
@end

@implementation AstryxRecycledScrollOffsetTests {
  UIWindow *_window;
  UINavigationController *_navigation;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.frame = scene != nil ? scene.coordinateSpace.bounds : UIScreen.mainScreen.bounds;
  UIViewController *root = [UIViewController new];
  root.title = @"Astryx";
  _navigation = [[UINavigationController alloc] initWithRootViewController:root];
  _navigation.navigationBar.prefersLargeTitles = YES;
  _window.rootViewController = _navigation;
  [_window makeKeyAndVisible];
  [self settle];
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  _navigation = nil;
  [super tearDown];
}

- (void)settle
{
  [_window layoutIfNeeded];
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.3]];
}

- (UIViewController *)pushScreen:(NSString *)title
{
  UIViewController *screen = [UIViewController new];
  screen.title = title;
  screen.view.backgroundColor = UIColor.whiteColor;
  [_navigation pushViewController:screen animated:NO];
  [self settle];
  return screen;
}

/** Insert as React Native's mounting manager does it: props, emitter, state, layout, finalize, then the parent mounts it. */
- (void)insert:(RCTScrollViewComponentView *)view into:(UIView *)parent family:(const std::shared_ptr<AstryxScrollFamily> &)fabric
{
  view.tag = fabric->tag;
  [view updateProps:fabric->props oldProps:nullptr];
  [view updateEventEmitter:fabric->emitter];
  [view updateState:fabric->committed oldState:nullptr];
  [view updateLayoutMetrics:AstryxLayoutMetrics(parent.bounds) oldLayoutMetrics:EmptyLayoutMetrics];
  [view finalizeUpdates:RNComponentViewUpdateMaskAll];
  [parent addSubview:view];
}

/**
 * The Text feed case: a feed's scroll view on a screen under a large-title bar, deleted while that screen is still in
 * the window (recycled there), then reused for the next feed on the same screen. Returns the reused view; `reused`
 * receives the new family (its state as Fabric committed it on insert).
 */
- (RCTScrollViewComponentView *)reusedScrollViewIn:(UIViewController *)screen family:(std::shared_ptr<AstryxScrollFamily> &)reused
{
  RCTScrollViewComponentView *view = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectZero];
  auto first = AstryxMakeScrollFamily(10);
  [self insert:view into:screen.view family:first];
  [self settle];
  XCTAssertLessThan(view.scrollView.contentOffset.y, -100, @"the first feed rests under the bar (automatic inset)");
  XCTAssertEqualWithAccuracy(AstryxShadowY(first), view.scrollView.contentOffset.y, 0.5, @"a fresh scroll view reports its offset");

  [view prepareForRecycle];
  [self settle];
  reused = AstryxMakeScrollFamily(12);
  [self insert:view into:screen.view family:reused];
  [self settle];
  return view;
}

/**
 * React Native alone leaves the reused view's shadow offset behind the drawn one. A tripwire: when this fails, React
 * Native reports the offset itself, and AstryxScrollOffsetSync and its two calls can go.
 */
- (void)testReactNativeAloneLeavesAReusedScrollViewsShadowOffsetStale
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y - AstryxShadowY(reused)), 1.0,
                       @"drawn %.1f, shadow %.1f", view.scrollView.contentOffset.y, AstryxShadowY(reused));
  XCTAssertEqual(reused->stateUpdates, 0);
}

/** The stack host's mount transaction end brings the shadow offset to the drawn one, with no scroll: one onScroll (no throttle). */
- (void)testStackHostReportsTheDrawnOffsetOfAReusedScrollView
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  XCTAssertEqual(reused->scrollEvents, 0, @"no event before the transaction ends");
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:AstryxInsertTransaction(reused, 101) withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5);
  XCTAssertEqual(reused->stateUpdates, 1);
  XCTAssertEqual(reused->scrollEvents, 1);
  [self settle];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5, @"still equal once the screen lays out");
}

/** The tabs host does the same. */
- (void)testTabsHostReportsTheDrawnOffsetOfAReusedScrollView
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  AstryxTabsHostView *host = [[AstryxTabsHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  MountingTransaction transaction = AstryxInsertTransaction(reused, 102);
  [(id<RCTMountingTransactionObserving>)host mountingTransactionWillMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5);
  XCTAssertEqual(reused->scrollEvents, 1);
}

/** Every host on a surface sees the same transaction: it is handled once, so the scroll view reports once. */
- (void)testOneTransactionReportsOnceAcrossHosts
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  AstryxStackHostView *outer = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  AstryxStackHostView *inner = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:outer];
  [screen.view addSubview:inner];
  MountingTransaction transaction = AstryxInsertTransaction(reused, 103);
  [(id<RCTMountingTransactionObserving>)outer mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  [(id<RCTMountingTransactionObserving>)inner mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5);
  XCTAssertEqual(reused->scrollEvents, 1);
}

/**
 * The host React Native calls first may be in no window (a stack in a tab that is not selected, under the top screen,
 * or behind a full-screen route): it handles the transaction and still finds the reused scroll view in the window.
 */
- (void)testAHostInNoWindowCalledFirstReportsAScrollViewInTheWindow
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  AstryxStackHostView *offscreen = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  UIView *detached = [[UIView alloc] initWithFrame:_window.bounds];
  [detached addSubview:offscreen];
  AstryxStackHostView *onscreen = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:onscreen];
  XCTAssertNil(offscreen.window);
  MountingTransaction transaction = AstryxInsertTransaction(reused, 110);
  [(id<RCTMountingTransactionObserving>)offscreen mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5, @"the first host, in no window, reports it");
  [(id<RCTMountingTransactionObserving>)onscreen mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqual(reused->stateUpdates, 1);
  XCTAssertEqual(reused->scrollEvents, 1, @"one report for the transaction");
}

/**
 * Another runtime's scroll view with the same tag (tags repeat across runtimes), found first in the window, is passed
 * over: only the view the transaction inserted (its props object) reports.
 */
- (void)testAnotherRuntimesScrollViewWithTheSameTagIsNotReported
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  // Another runtime's scroll view with the same tag, earlier in the window's tree, drawing an offset other than the
  // inserted state's 0 (a mistaken match would report it).
  UIView *container = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  [_navigation.view insertSubview:container atIndex:0];
  RCTScrollViewComponentView *other = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectZero];
  auto otherFamily = AstryxMakeScrollFamily(reused->tag);
  [self insert:other into:container family:otherFamily];
  other.scrollView.contentOffset = CGPointMake(0, 40);
  const int otherUpdates = otherFamily->stateUpdates;
  const int otherEvents = otherFamily->scrollEvents;
  XCTAssertEqual([_window viewWithTag:view.tag], other);
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y - AstryxShadowY(reused)), 1.0, @"the reused view is stale");

  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:AstryxInsertTransaction(reused, 106) withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqual(otherFamily->stateUpdates, otherUpdates);
  XCTAssertEqual(otherFamily->scrollEvents, otherEvents);
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5);
  XCTAssertEqual(reused->scrollEvents, 1);
  [container removeFromSuperview];
}

/** A scroll view whose drawn offset matches its state gets no report and no event, fresh or reused. */
- (void)testAnUnchangedOffsetSendsNoEvent
{
  UIViewController *screen = [self pushScreen:@"Social"];
  RCTScrollViewComponentView *view = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectZero];
  auto fresh = AstryxMakeScrollFamily(20);
  [self insert:view into:screen.view family:fresh];
  [self settle];
  const int updates = fresh->stateUpdates;
  const int events = fresh->scrollEvents;
  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:AstryxInsertTransaction(fresh, 104) withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqual(fresh->stateUpdates, updates);
  XCTAssertEqual(fresh->scrollEvents, events);

  // Reused out of the window (the usual case: its screen left first): drawn 0, state 0.
  [view removeFromSuperview];
  [view prepareForRecycle];
  auto reused = AstryxMakeScrollFamily(22);
  UIViewController *next = [UIViewController new];
  next.view.frame = _navigation.view.bounds;
  [self insert:view into:next.view family:reused];
  [next.view addSubview:host];
  [_window addSubview:next.view];
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:AstryxInsertTransaction(reused, 105) withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqual(reused->stateUpdates, 0);
  XCTAssertEqual(reused->scrollEvents, 0);
  [next.view removeFromSuperview];
}

/** One scroll view: a report only when the drawn offset differs from the given shadow offset, and only for a scroll view component. */
- (void)testReportRuleForOneScrollView
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> reused;
  RCTScrollViewComponentView *view = [self reusedScrollViewIn:screen family:reused];
  XCTAssertTrue(AstryxReportStaleScrollOffset(view, CGPointMake(0, AstryxShadowY(reused))), @"at rest: reports");
  XCTAssertFalse(AstryxReportStaleScrollOffset(view, view.scrollView.contentOffset), @"matching: no report");
  XCTAssertFalse(AstryxReportStaleScrollOffset([UIView new], CGPointZero), @"not a scroll view component");
}

#pragma mark A state backed out by a later commit

/** A ShadowView of the family with `state`: what a mount transaction carries for the scroll view. */
static ShadowView AstryxScrollShadowView(const std::shared_ptr<AstryxScrollFamily> &fabric, const State::Shared &state)
{
  ShadowView view{};
  view.componentName = "ScrollView";
  view.surfaceId = 1;
  view.tag = fabric->tag;
  view.props = fabric->props;
  view.eventEmitter = fabric->emitter;
  view.state = state;
  return view;
}

/**
 * A fresh feed in the window under the bar: UIKit's automatic inset moves its offset and the scroll view reports it, so
 * the committed state holds the drawn offset. `initial` receives the state it was inserted with (offset 0).
 */
- (RCTScrollViewComponentView *)syncedScrollViewIn:(UIViewController *)screen
                                            family:(std::shared_ptr<AstryxScrollFamily> &)fabric
                                           initial:(std::shared_ptr<const ScrollViewShadowNode::ConcreteState> &)initial
{
  RCTScrollViewComponentView *view = [self reportedScrollViewIn:screen family:fabric initial:initial];
  // React Native mounts the state its own report committed.
  [view updateState:fabric->committed oldState:initial];
  XCTAssertEqualWithAccuracy(AstryxShadowY(fabric), view.scrollView.contentOffset.y, 0.5, @"in sync before the later commit");
  return view;
}

/** The same feed before React Native mounts its report: the view still holds the state it was inserted with. */
- (RCTScrollViewComponentView *)reportedScrollViewIn:(UIViewController *)screen
                                              family:(std::shared_ptr<AstryxScrollFamily> &)fabric
                                             initial:(std::shared_ptr<const ScrollViewShadowNode::ConcreteState> &)initial
{
  RCTScrollViewComponentView *view = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectZero];
  fabric = AstryxMakeScrollFamily(40);
  initial = fabric->committed;
  [self insert:view into:screen.view family:fabric];
  [self settle];
  XCTAssertLessThan(view.scrollView.contentOffset.y, -50, @"the feed rests under the bar");
  XCTAssertEqualWithAccuracy(AstryxShadowY(fabric), view.scrollView.contentOffset.y, 0.5, @"the report is committed");
  return view;
}

/** The stack host's transaction end for one Update of the scroll view, from `mounted` to `next`. */
- (void)endTransaction:(int)number
                  onto:(UIViewController *)screen
                family:(const std::shared_ptr<AstryxScrollFamily> &)fabric
                  from:(const State::Shared &)mounted
                    to:(const State::Shared &)next
{
  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  ShadowViewMutationList mutations{
      ShadowViewMutation::UpdateMutation(AstryxScrollShadowView(fabric, mounted), AstryxScrollShadowView(fabric, next), 1)};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:MountingTransaction{1, number, std::move(mutations), {}}
                                                   withSurfaceTelemetry:SurfaceTelemetry{}];
}

/**
 * React Native 0.88: a commit that starts before the scroll view's report lands lays the ScrollView out and makes a new
 * state from the older data (ScrollViewShadowNode::updateStateIfNeeded); the commit then fails its revision check and
 * runs again with that node, whose state was never the newest one, so state reconciliation keeps it. It commits after the
 * report, with the same revision, and the mount puts the older offset back. The host re-reports the drawn offset when
 * the transaction that mounted it ends: one state update, one onScroll.
 */
- (void)testAStateTheLaterCommitBacksOutIsReportedAgain
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> fabric;
  std::shared_ptr<const ScrollViewShadowNode::ConcreteState> initial;
  RCTScrollViewComponentView *view = [self syncedScrollViewIn:screen family:fabric initial:initial];
  auto reported = fabric->committed;
  const int updates = fabric->stateUpdates;
  const int events = fabric->scrollEvents;
  // The later commit's state: the initial data (offset 0), a successor of the initial state like the report's.
  auto backedOut = std::make_shared<const ScrollViewShadowNode::ConcreteState>(
      std::make_shared<const ScrollViewState>(initial->getData()), *initial);
  XCTAssertLessThanOrEqual(backedOut->getRevision(), reported->getRevision(), @"not newer than the mounted state");
  fabric->committed = backedOut;
  [view updateState:backedOut oldState:reported];
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y - AstryxShadowY(fabric)), 1.0, @"the mount put offset 0 back");

  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  ShadowViewMutationList mutations{ShadowViewMutation::UpdateMutation(
      AstryxScrollShadowView(fabric, reported), AstryxScrollShadowView(fabric, backedOut), 1)};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:MountingTransaction{1, 120, std::move(mutations), {}}
                                                   withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(fabric), view.scrollView.contentOffset.y, 0.5, @"the drawn offset is reported again");
  XCTAssertEqual(fabric->stateUpdates, updates + 1);
  XCTAssertEqual(fabric->scrollEvents, events + 1);
}

/**
 * The report and the commit that backs it out can mount in one transaction. The view then goes from the state it was
 * inserted with straight to the backed-out state, which is newer than that one but keeps its offset 0 while UIKit draws
 * the reported offset. The host reports the drawn offset again: one state update, one onScroll.
 */
- (void)testABackOutMountedWithTheReportInOneTransactionIsReportedAgain
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> fabric;
  std::shared_ptr<const ScrollViewShadowNode::ConcreteState> initial;
  RCTScrollViewComponentView *view = [self reportedScrollViewIn:screen family:fabric initial:initial];
  const int updates = fabric->stateUpdates;
  const int events = fabric->scrollEvents;
  auto backedOut = std::make_shared<const ScrollViewShadowNode::ConcreteState>(
      std::make_shared<const ScrollViewState>(initial->getData()), *initial);
  XCTAssertGreaterThan(backedOut->getRevision(), initial->getRevision(), @"newer than the mounted state");
  fabric->committed = backedOut;
  [view updateState:backedOut oldState:initial];
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y - AstryxShadowY(fabric)), 1.0, @"the shadow tree holds offset 0");

  [self endTransaction:122 onto:screen family:fabric from:initial to:backedOut];
  XCTAssertEqualWithAccuracy(AstryxShadowY(fabric), view.scrollView.contentOffset.y, 0.5, @"the drawn offset is reported again");
  XCTAssertEqual(fabric->stateUpdates, updates + 1);
  XCTAssertEqual(fabric->scrollEvents, events + 1);
}

/** An update that keeps an offset the scroll view draws (a content change) sends nothing. */
- (void)testAnUpdateThatKeepsTheDrawnOffsetSendsNothing
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> fabric;
  std::shared_ptr<const ScrollViewShadowNode::ConcreteState> initial;
  RCTScrollViewComponentView *view = [self syncedScrollViewIn:screen family:fabric initial:initial];
  auto mounted = fabric->committed;
  auto data = mounted->getData();
  data.contentBoundingRect.size.height += 120;
  auto content = std::make_shared<const ScrollViewShadowNode::ConcreteState>(std::make_shared<const ScrollViewState>(data), *mounted);
  fabric->committed = content;
  [view updateState:content oldState:mounted];
  const int updates = fabric->stateUpdates;
  const int events = fabric->scrollEvents;
  [self endTransaction:123 onto:screen family:fabric from:mounted to:content];
  XCTAssertEqual(fabric->stateUpdates, updates);
  XCTAssertEqual(fabric->scrollEvents, events);
}

/**
 * A state that progresses (a newer revision) is not second-guessed, even when its offset differs from the drawn one (an
 * update React Native sent while the view moved on): no report, no event.
 */
- (void)testANewerStateIsLeftAlone
{
  UIViewController *screen = [self pushScreen:@"Social"];
  std::shared_ptr<AstryxScrollFamily> fabric;
  std::shared_ptr<const ScrollViewShadowNode::ConcreteState> initial;
  RCTScrollViewComponentView *view = [self syncedScrollViewIn:screen family:fabric initial:initial];
  auto mounted = fabric->committed;
  auto data = mounted->getData();
  data.contentOffset.y += 40;
  auto newer = std::make_shared<const ScrollViewShadowNode::ConcreteState>(std::make_shared<const ScrollViewState>(data), *mounted);
  fabric->committed = newer;
  [view updateState:newer oldState:mounted];
  const int updates = fabric->stateUpdates;
  const int events = fabric->scrollEvents;
  AstryxStackHostView *host = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [screen.view addSubview:host];
  ShadowViewMutationList mutations{
      ShadowViewMutation::UpdateMutation(AstryxScrollShadowView(fabric, mounted), AstryxScrollShadowView(fabric, newer), 1)};
  [(id<RCTMountingTransactionObserving>)host mountingTransactionDidMount:MountingTransaction{1, 121, std::move(mutations), {}}
                                                   withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqual(fabric->stateUpdates, updates);
  XCTAssertEqual(fabric->scrollEvents, events);
}

#pragma mark A screen no window holds yet

/** Runs the main run loop in short steps until `condition` holds or `timeout` passes; returns whether it held. */
- (BOOL)spinUntil:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition()) {
    if ([end timeIntervalSinceNow] <= 0) return NO;
    [[NSRunLoop mainRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.002]];
  }
  return YES;
}

/** A stack screen with a title (its stack shows a standard navigation bar over it). */
- (AstryxStackScreenView *)stackScreen:(NSString *)key frame:(CGRect)frame
{
  AstryxStackScreenView *screen = [[AstryxStackScreenView alloc] initWithFrame:frame];
  auto props = std::make_shared<AstryxStackScreenProps>();
  props->routeKey = std::string(key.UTF8String);
  props->title = std::string(key.UTF8String);
  props->active = true;
  [screen updateProps:props oldProps:std::make_shared<const AstryxStackScreenProps>()];
  return screen;
}

/** A full-screen route holding a stack host with one screen (the route's own navigator), not presented yet. */
- (UIViewController *)routeWithStack:(AstryxStackHostView *__autoreleasing *)stackOut screen:(AstryxStackScreenView *__autoreleasing *)screenOut
{
  UIViewController *route = [UIViewController new];
  route.modalPresentationStyle = UIModalPresentationFullScreen;
  route.view.frame = _window.bounds;
  AstryxStackHostView *stack = [[AstryxStackHostView alloc] initWithFrame:route.view.bounds];
  stack.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  AstryxStackScreenView *screen = [self stackScreen:@"Home" frame:route.view.bounds];
  [stack mountChildComponentView:screen index:0];
  [route.view addSubview:stack];
  *stackOut = stack;
  *screenOut = screen;
  return route;
}

/**
 * A feed's scroll view recycled while its screen is still in the window under the large-title bar (prepareForRecycle
 * there moves its offset 0 → 52 pt with no state, the first case above). It stays in that screen until it is reused.
 */
- (RCTScrollViewComponentView *)scrollViewRecycledUnderTheBar
{
  UIViewController *screen = [self pushScreen:@"Social"];
  RCTScrollViewComponentView *view = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectZero];
  auto first = AstryxMakeScrollFamily(30);
  [self insert:view into:screen.view family:first];
  [self settle];
  [view prepareForRecycle];
  [self settle];
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y), 1.0, @"the recycled view draws a non-zero offset");
  return view;
}

/**
 * A stack mounts inside a full-screen route that is already up, and its root screen holds a reused scroll view (a
 * feed). The stack puts the screen's view in the window only at its next layout, so when the mount transaction
 * ends the scroll view is in no window (and the hosts behind the route are in none either), while it already draws an
 * offset its new state does not hold. It reports at the transaction end, from the screen no window holds yet, once.
 */
- (void)testAReusedScrollViewInAScreenItsStackPutsInTheWindowLaterReportsAtTheTransactionEnd
{
  RCTScrollViewComponentView *view = [self scrollViewRecycledUnderTheBar];
  AstryxStackHostView *behind = [[AstryxStackHostView alloc] initWithFrame:CGRectMake(0, 0, 1, 1)];
  [_navigation.topViewController.view addSubview:behind];
  UIViewController *route = [UIViewController new];
  route.modalPresentationStyle = UIModalPresentationFullScreen;
  [_navigation presentViewController:route animated:NO completion:nil];
  [self settle];
  XCTAssertNil(behind.window, @"the presenter's host is behind the full-screen route");

  // One mount transaction: the route's stack host, its root screen and the reused feed (React Native's order on reuse:
  // props, emitter, state, layout and finalize while the view still sits where it was recycled, then the insert).
  AstryxStackHostView *stack = [[AstryxStackHostView alloc] initWithFrame:route.view.bounds];
  AstryxStackScreenView *screen = [self stackScreen:@"Home" frame:route.view.bounds];
  [stack mountChildComponentView:screen index:0];
  [route.view addSubview:stack];
  auto reused = AstryxMakeScrollFamily(32);
  [self insert:view into:screen family:reused];
  XCTAssertNil(view.window, @"the root screen joins the window only at the stack's next layout");
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y - AstryxShadowY(reused)), 1.0, @"stale before the transaction ends");
  MountingTransaction transaction = AstryxInsertTransaction(reused, 107);
  [(id<RCTMountingTransactionObserving>)behind mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  [(id<RCTMountingTransactionObserving>)stack mountingTransactionDidMount:transaction withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5);
  XCTAssertEqual(reused->stateUpdates, 1);
  XCTAssertEqual(reused->scrollEvents, 1);

  [self settle];
  XCTAssertNotNil(view.window, @"the screen is in the window after the stack's layout");
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5, @"still equal in the window");
  XCTAssertEqual(reused->scrollEvents, 1, @"one report");
  [_navigation dismissViewControllerAnimated:NO completion:nil];
  [self settle];
}

/**
 * A full-screen route waiting to be presented (its presentation queued behind another): its stack's screen holds a
 * reused scroll view that went out of the window with the screen it was recycled in, so the move into the route made
 * no window change of its own. It reports at the transaction end, before the route is presented, and the
 * presentation leaves the shadow offset on the drawn one.
 */
- (void)testAReusedScrollViewInARouteWaitingToBePresentedReportsAtTheTransactionEnd
{
  RCTScrollViewComponentView *view = [self scrollViewRecycledUnderTheBar];
  UIViewController *cover = [UIViewController new];
  cover.modalPresentationStyle = UIModalPresentationFullScreen;
  [_navigation presentViewController:cover animated:NO completion:nil];
  [self settle];
  XCTAssertNil(view.window, @"the screen it was recycled in is behind the full-screen cover");

  AstryxStackHostView *stack = nil;
  AstryxStackScreenView *screen = nil;
  UIViewController *route = [self routeWithStack:&stack screen:&screen];
  auto reused = AstryxMakeScrollFamily(34);
  [self insert:view into:screen family:reused];
  XCTAssertNil(stack.window);
  XCTAssertGreaterThan(std::fabs(view.scrollView.contentOffset.y - AstryxShadowY(reused)), 1.0, @"stale before the transaction ends");
  [(id<RCTMountingTransactionObserving>)stack mountingTransactionDidMount:AstryxInsertTransaction(reused, 108) withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5);
  XCTAssertEqual(reused->scrollEvents, 1);

  __block BOOL presented = NO;
  [cover presentViewController:route animated:YES completion:^{
    presented = YES;
  }];
  XCTAssertTrue([self spinUntil:^BOOL { return presented; } timeout:4]);
  [self settle];
  XCTAssertNotNil(view.window);
  XCTAssertEqualWithAccuracy(AstryxShadowY(reused), view.scrollView.contentOffset.y, 0.5, @"still equal once presented");
  [_navigation dismissViewControllerAnimated:NO completion:nil];
  [self settle];
}

/** A fresh scroll view in a screen no window holds yet draws the offset its state holds: no report, no event. */
- (void)testAFreshScrollViewInAScreenNoWindowHoldsIsLeftAlone
{
  AstryxStackHostView *stack = nil;
  AstryxStackScreenView *screen = nil;
  (void)[self routeWithStack:&stack screen:&screen];
  RCTScrollViewComponentView *view = [[RCTScrollViewComponentView alloc] initWithFrame:CGRectZero];
  auto fresh = AstryxMakeScrollFamily(36);
  [self insert:view into:screen family:fresh];
  const int updates = fresh->stateUpdates;
  const int events = fresh->scrollEvents;
  [(id<RCTMountingTransactionObserving>)stack mountingTransactionDidMount:AstryxInsertTransaction(fresh, 109) withSurfaceTelemetry:SurfaceTelemetry{}];
  XCTAssertEqual(fresh->stateUpdates, updates);
  XCTAssertEqual(fresh->scrollEvents, events);
}

@end
