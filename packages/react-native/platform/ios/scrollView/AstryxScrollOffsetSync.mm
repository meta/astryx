// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxScrollOffsetSync.h.
#import "AstryxScrollOffsetSync.h"
#import "AstryxEngineHooks.h"

#import <React/RCTScrollViewComponentView.h>

#include <cmath>
#include <cstring>
#include <react/renderer/components/scrollview/ScrollViewShadowNode.h>

using namespace facebook::react;

BOOL AstryxReportStaleScrollOffset(UIView *view, CGPoint shadowOffset)
{
  if (![view isKindOfClass:RCTScrollViewComponentView.class]) return NO;
  RCTScrollViewComponentView *component = (RCTScrollViewComponentView *)view;
  UIScrollView *scrollView = component.scrollView;
  if (scrollView == nil || scrollView.isTracking || scrollView.isDecelerating || scrollView.isZooming) return NO;
  CGPoint drawn = scrollView.contentOffset;
  if (std::fabs(drawn.x - shadowOffset.x) <= 0.5 && std::fabs(drawn.y - shadowOffset.y) <= 0.5) return NO;
  // The scroll view's own delegate entry: React Native writes the offset to its state there (only when it differs) and
  // sends onScroll when its scrollEventThrottle allows. Other delegates of the scroll view are not called.
  if (![component respondsToSelector:@selector(scrollViewDidScroll:)]) return NO;
  [(id<UIScrollViewDelegate>)component scrollViewDidScroll:scrollView];
  return YES;
}

/** One mount transaction while its observers are called: its address, surface and number. */
struct AstryxTransactionIdentity {
  const void *address;
  SurfaceId surface;
  MountingTransaction::Number number;
};

/** The stack and tab screens of every surface (held weakly), whose views may sit in no window. Main thread only. */
static NSHashTable<UIView *> *AstryxScrollOffsetScreens;

void AstryxScrollOffsetSyncTrackScreen(UIView *screen)
{
  if (AstryxScrollOffsetScreens == nil) AstryxScrollOffsetScreens = [NSHashTable weakObjectsHashTable];
  [AstryxScrollOffsetScreens addObject:screen];
}

static BOOL AstryxMatchesScrollComponent(UIView *view, NSInteger tag, const Props *props)
{
  return view.tag == tag && [view isKindOfClass:RCTScrollViewComponentView.class] &&
      ((RCTScrollViewComponentView *)view).props.get() == props;
}

/**
 * The scroll view component with `tag` and the very props object the mounting manager gave it, so a scroll view of
 * another runtime (tags repeat across runtimes) never matches. Searched breadth first from each of `roots`, past any
 * view that has the tag but not the props.
 */
static UIView *AstryxScrollComponentIn(NSArray<UIView *> *roots, NSInteger tag, const Props *props)
{
  for (UIView *root in roots) {
    UIView *quick = [root viewWithTag:tag];
    if (quick != nil && AstryxMatchesScrollComponent(quick, tag, props)) return quick;
  }
  NSMutableArray<UIView *> *queue = [roots mutableCopy];
  for (NSUInteger index = 0; index < queue.count; index++) {
    UIView *view = queue[index];
    if (AstryxMatchesScrollComponent(view, tag, props)) return view;
    [queue addObjectsFromArray:view.subviews];
  }
  return nil;
}

/**
 * Every window a transaction's scroll views may be in: `host`'s window first, then the other windows of its scene (a
 * sheet's or a project's own window), then the windows of the other connected scenes. It does not depend on where
 * `host` is: in an app the first host to see a transaction handles it, and that host may be in no window (behind a
 * full-screen presentation, in a tab that is not selected, under the top screen). Inside an app extension there are no
 * scenes to list, so only `host`'s own window is returned, and only a host in a window handles the transaction.
 */
static NSArray<UIView *> *AstryxWindowRoots(UIView *host)
{
  NSMutableArray<UIView *> *windows = [NSMutableArray array];
  UIWindow *own = host.window;
  if (own != nil) {
    [windows addObject:own];
    for (UIWindow *other in own.windowScene.windows) {
      if (![windows containsObject:other]) [windows addObject:other];
    }
  }
  for (UIScene *scene in AstryxSharedApplication().connectedScenes) {
    if (![scene isKindOfClass:UIWindowScene.class]) continue;
    for (UIWindow *window in ((UIWindowScene *)scene).windows) {
      if (![windows containsObject:window]) [windows addObject:window];
    }
  }
  return windows;
}

/**
 * The trees in no window that hold a stack or tab screen or `host` (a screen its stack puts in the window at its next
 * layout, a route still waiting to be presented, a tab that is not selected, a host behind a full-screen presentation):
 * the topmost view above each, once.
 */
static NSArray<UIView *> *AstryxDetachedRoots(UIView *host)
{
  NSMutableArray<UIView *> *roots = [NSMutableArray array];
  NSMutableArray<UIView *> *candidates = [NSMutableArray arrayWithArray:AstryxScrollOffsetScreens.allObjects];
  [candidates addObject:host];
  for (UIView *candidate in candidates) {
    if (candidate.window != nil) continue;
    UIView *top = candidate;
    while (top.superview != nil) top = top.superview;
    if (![roots containsObject:top]) [roots addObject:top];
  }
  return roots;
}

NSInteger AstryxReportStaleMountedScrollOffsets(const MountingTransaction &transaction, UIView *host)
{
  // Inside an app extension there is no shared application to list the scenes, so a host in no window could search no
  // window at all: it leaves the transaction to a host in a window, which marks it handled.
  if (host.window == nil && AstryxSharedApplication() == nil) return 0;
  // The transaction being delivered now, by address, surface and number: the hosts that observe it each call this.
  static AstryxTransactionIdentity AstryxHandledTransaction = {nullptr, -1, -1};
  if (AstryxHandledTransaction.address == &transaction && AstryxHandledTransaction.surface == transaction.getSurfaceId() &&
      AstryxHandledTransaction.number == transaction.getNumber()) {
    return 0;
  }
  AstryxHandledTransaction = {&transaction, transaction.getSurfaceId(), transaction.getNumber()};
  NSArray<UIView *> *windows = nil;
  NSArray<UIView *> *detached = nil;
  NSInteger reported = 0;
  for (const auto &mutation : transaction.getMutations()) {
    const bool inserted = mutation.type == ShadowViewMutation::Insert;
    if (!inserted && mutation.type != ShadowViewMutation::Update) continue;
    const auto &child = mutation.newChildShadowView;
    if (child.componentName == nullptr || std::strcmp(child.componentName, "ScrollView") != 0 || !child.state) continue;
    auto state = std::dynamic_pointer_cast<const ScrollViewShadowNode::ConcreteState>(child.state);
    if (!state) continue;
    if (!child.props) continue;
    if (!inserted) {
      // A commit that started before the scroll view's report landed can keep the older offset (see the header). Its
      // state is not newer than the report's. When the report mounted first, the update goes to a state that is not
      // newer than the mounted one. When both mount in one transaction, the update keeps the mounted offset. An update
      // that moves the offset to a newer state is React Native's own report, and is left alone.
      auto mounted = std::dynamic_pointer_cast<const ScrollViewShadowNode::ConcreteState>(mutation.oldChildShadowView.state);
      if (!mounted || mounted == state) continue;
      const bool notNewer = state->getRevision() <= mounted->getRevision();
      const bool keepsOffset = state->getData().contentOffset == mounted->getData().contentOffset;
      if (!notNewer && !keepsOffset) continue;
    }
    windows = windows ?: AstryxWindowRoots(host);
    UIView *view = AstryxScrollComponentIn(windows, child.tag, child.props.get());
    if (view == nil) {
      detached = detached ?: AstryxDetachedRoots(host);
      view = AstryxScrollComponentIn(detached, child.tag, child.props.get());
    }
    if (view == nil) continue;
    const auto offset = state->getData().contentOffset;
    if (AstryxReportStaleScrollOffset(view, CGPointMake(offset.x, offset.y))) reported += 1;
  }
  return reported;
}
