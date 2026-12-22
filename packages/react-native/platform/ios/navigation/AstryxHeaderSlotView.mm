// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxHeaderSlotView: a stack screen's header slot (`slot`: title, left, right) — `headerTitle`/`headerLeft`/
// `headerRight` given as React.
//
// The slot stays a child of its AstryxStackScreen (React's index math is untouched; the screen keeps it hidden), but its
// React children are mounted into its AstryxHeaderSlotSurfaceView (the UIKit half, no React Native types), which the
// screen's bar chrome puts in the navigation bar: as the navigation item's title view (`title`) or as a bar button's
// custom view (`left`/`right`). The children keep Fabric's frames (relative to the slot's origin, which is the
// surface's).
//
// Size: the router renders the slot absolutely positioned with no size of its own, so Yoga gives it its content's size
// (fit-content, at most the screen's width); that size is the content view's intrinsic content size, which the bar's Auto
// Layout reads (UIKit centres the title view and places the custom views). Design choice: a root-kind state
// node would need the content's size measured back from native before it could size itself; Yoga's fit-content size
// is that size directly, in the same commit.
//
// Press regions: Pressability measures its view (Fabric's shadow tree) and compares the finger with that region, which
// would be where the slot lays out in the screen, not where the bar shows it — a real finger's small travel would leave
// the region and cancel the press. So the slot reports where the bar shows its content, relative to its own position in
// the screen, as shadow-node state (AstryxHeaderSlotShadowNode.h, shared with Android: platform/common/cpp/AstryxNavigation): the node's content origin offset moves its descendants'
// measured frames to the bar. Reported after the bar places the content (its position or size changes), on each screen
// layout (on the next main-queue turn, coalesced), and synchronously when a touch hits the content (the bar can re-lay out
// its own views without moving the content view's frame) — each only when it changed.
#import "AstryxHeaderSlotView.h"
#import "AstryxHeaderSlotSurfaceView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxHeaderSlotShadowNode.h"

using namespace facebook::react;

// Codegen's enum and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxHeaderSlotSlot::Right == AstryxHeaderSlotSeamSlotRight, "slot cases");

@implementation AstryxHeaderSlotView {
  AstryxHeaderSlotSurfaceView *_surface;
  AstryxHeaderSlotShadowNode::ConcreteState::Shared _state;
  BOOL _offsetScheduled;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxHeaderSlotComponentDescriptor>();
}

/** Its surface may still be in a navigation bar when React deletes the slot. */
+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxHeaderSlotShadowNode::defaultSharedProps();
    _surface = [AstryxHeaderSlotSurfaceView new];
    __weak AstryxHeaderSlotView *weakSelf = self;
    _surface.placementDidChange = ^{
      [weakSelf setNeedsContentOffset];
    };
    // At touch time the offset is reported at once (repeats under half a point are skipped), before the press measures.
    _surface.willReceiveTouch = ^{
      [weakSelf reportContentOffset];
    };
  }
  return self;
}

- (AstryxHeaderSlotSurfaceView *)surface
{
  return _surface;
}

- (void)updateState:(const State::Shared &)state oldState:(const State::Shared &)oldState
{
  _state = std::static_pointer_cast<const AstryxHeaderSlotShadowNode::ConcreteState>(state);
  [self setNeedsContentOffset];
}

- (void)setNeedsContentOffset
{
  if (_offsetScheduled) return;
  _offsetScheduled = YES;
  __weak AstryxHeaderSlotView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxHeaderSlotView *slot = weakSelf;
    if (slot == nil) return;
    slot->_offsetScheduled = NO;
    [slot reportContentOffset];
  });
}

/** Where the bar shows the content, relative to where the slot lays out (both in the slot's parent, the screen). */
- (void)reportContentOffset
{
  UIView *parent = self.superview;
  if (_state == nullptr || parent == nil || _surface.window == nil || _surface.window != parent.window) return;
  CGPoint shown = [_surface convertPoint:CGPointZero toView:parent];
  CGPoint laidOut = self.frame.origin;
  facebook::react::Point offset{.x = shown.x - laidOut.x, .y = shown.y - laidOut.y};
  const auto &current = _state->getData().contentOffset;
  if (fabs(current.x - offset.x) < 0.5 && fabs(current.y - offset.y) < 0.5) return;
  _state->updateState(AstryxHeaderSlotState{offset});
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  // The prop goes through the seam (AstryxHeaderSlotHost), only when it changed.
  AstryxHeaderSlotSeamSlot slot = (AstryxHeaderSlotSeamSlot)static_cast<const AstryxHeaderSlotProps &>(*props).slot;
  if (slot != _surface.slot) _surface.slot = slot;
  [_surface didUpdateProps];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics
{
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  if ([_surface applyLayoutSize:self.bounds.size]) [self setNeedsContentOffset];
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

- (void)invalidate
{
  [_surface removeFromSuperview];
}

@end
