// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxScrollOffsetSync.h.
#import "AstryxScrollOffsetSync.h"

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

/**
 * The scroll view component the transaction inserted: the tag and the very props object the mounting manager gave it,
 * so a scroll view of another runtime (tags repeat across runtimes) never matches. Searched in `window`, then in the
 * other windows of its scene (a sheet's or a project's own window), past any view that has the tag but not the props.
 */
static UIView *AstryxInsertedScrollComponent(UIWindow *window, NSInteger tag, const Props *props)
{
  auto matches = [&](UIView *view) {
    return view.tag == tag && [view isKindOfClass:RCTScrollViewComponentView.class] &&
        ((RCTScrollViewComponentView *)view).props.get() == props;
  };
  UIView *quick = [window viewWithTag:tag];
  if (quick != nil && matches(quick)) return quick;
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:window];
  for (UIWindow *other in window.windowScene.windows) {
    if (other != window) [queue addObject:other];
  }
  for (NSUInteger index = 0; index < queue.count; index++) {
    UIView *view = queue[index];
    if (matches(view)) return view;
    [queue addObjectsFromArray:view.subviews];
  }
  return nil;
}

NSInteger AstryxReportStaleInsertedScrollOffsets(const MountingTransaction &transaction, UIView *host)
{
  UIWindow *window = host.window;
  if (window == nil) return 0;
  // The transaction being delivered now, by address, surface and number: the hosts that observe it each call this.
  static AstryxTransactionIdentity AstryxHandledTransaction = {nullptr, -1, -1};
  if (AstryxHandledTransaction.address == &transaction && AstryxHandledTransaction.surface == transaction.getSurfaceId() &&
      AstryxHandledTransaction.number == transaction.getNumber()) {
    return 0;
  }
  AstryxHandledTransaction = {&transaction, transaction.getSurfaceId(), transaction.getNumber()};
  NSInteger reported = 0;
  for (const auto &mutation : transaction.getMutations()) {
    if (mutation.type != ShadowViewMutation::Insert) continue;
    const auto &child = mutation.newChildShadowView;
    if (child.componentName == nullptr || std::strcmp(child.componentName, "ScrollView") != 0 || !child.state) continue;
    auto state = std::dynamic_pointer_cast<const ScrollViewShadowNode::ConcreteState>(child.state);
    if (!state) continue;
    if (!child.props) continue;
    UIView *view = AstryxInsertedScrollComponent(window, child.tag, child.props.get());
    if (view == nil) continue;
    const auto offset = state->getData().contentOffset;
    if (AstryxReportStaleScrollOffset(view, CGPointMake(offset.x, offset.y))) reported += 1;
  }
  return reported;
}
