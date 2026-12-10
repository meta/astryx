// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxKeyboardDockView: the Fabric component of a container whose React children ride the software keyboard
// natively. The UIKit work lives in AstryxKeyboardDockSurfaceView (no React Native types: the carrier, the keyboard
// layout guide tracker, the render-server rides, the drag rule, releases, the transcript inset and the side-inset
// animation; its header comment tells the whole behaviour), which fills this view and holds its React children in its
// carrier. This view hands it the props, lays it out with every layout of its own, reports React Native's commits to it
// (the mount count, the commit that changes the dock's own left/right padding), resolves the transcript by React
// Native's nativeID and scroll view component, and turns its event into the component's. The XCTests' hooks
// (AstryxTesting) answer on the surface.
#import "AstryxKeyboardDockView.h"

#import "AstryxDockSideAnimator.h"

#import <React/RCTMountingTransactionObserving.h>
#import <React/RCTScrollViewComponentView.h>
#import <React/RCTViewComponentView.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxKeyboardDockView () <RCTAstryxKeyboardDockViewProtocol, RCTMountingTransactionObserving, AstryxKeyboardDockEvents>
@end

@implementation AstryxKeyboardDockView {
  AstryxKeyboardDockSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxKeyboardDockComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxKeyboardDockProps>();
    _props = defaultProps;
    _surface = [[AstryxKeyboardDockSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingNone;
    _surface.hostView = self;
    _surface.eventSink = self;
    _surface.viewMatchesID = ^BOOL(UIView *view, NSString *identifier) {
      return [view isKindOfClass:RCTViewComponentView.class] && [((RCTViewComponentView *)view).nativeId isEqualToString:identifier];
    };
    _surface.scrollViewOfView = ^UIScrollView *(UIView *view) {
      return [view isKindOfClass:RCTScrollViewComponentView.class] ? ((RCTScrollViewComponentView *)view).scrollView : nil;
    };
    // During a drag the carrier sits below the dock's frame (offset > 0): the dock never clips it, whatever `overflow`
    // a style says (Fabric sets clipsToBounds from `overflow: 'hidden'`; forced visible after every props update too).
    self.clipsToBounds = NO;
    [self addSubview:_surface];
  }
  return self;
}

- (BOOL)followsKeyboard
{
  return _surface.followsKeyboard;
}

- (CGFloat)carrierOffset
{
  return _surface.carrierOffset;
}

// The XCTests' hooks (the AstryxTesting category the tests declare on this class) are the surface's.
- (id)forwardingTargetForSelector:(SEL)selector
{
  if ([NSStringFromSelector(selector) hasSuffix:@"ForTesting"] || [NSStringFromSelector(selector) containsString:@"ForTesting:"]) {
    if ([_surface respondsToSelector:selector]) return _surface;
  }
  return [super forwardingTargetForSelector:selector];
}

#pragma mark - Layout

// The surface lays out exactly when this view would have: asked to (forwarded), or resized.
- (void)setNeedsLayout
{
  [super setNeedsLayout];
  [_surface setNeedsLayout];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
  [_surface layoutIfNeeded];
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  // The surface is this view's own box: a touch on it is this view's (React Native finds the touched component from it).
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == _surface ? self : hit;
}

#pragma mark - Children

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface.childHost insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

#pragma mark - Props

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &newProps = *std::static_pointer_cast<const AstryxKeyboardDockProps>(props);
  AstryxKeyboardDockSurfaceView *surface = _surface;
  surface.followsKeyboard = newProps.followsKeyboard;
  surface.animatesSideInsets = newProps.animatesSideInsets;
  surface.transcriptNativeID = newProps.transcriptNativeID.empty() ? nil : [NSString stringWithUTF8String:newProps.transcriptNativeID.c_str()];
  surface.bottomInset = newProps.bottomInset;
  surface.restingInset = newProps.restingInset;
  [surface didUpdateProps];
  [super updateProps:props oldProps:oldProps];
  // The children ride below the dock's frame during a drag: never clipped.
  self.clipsToBounds = NO;
}

#pragma mark - RCTMountingTransactionObserving

- (void)mountingTransactionWillMount:(const MountingTransaction &)transaction withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  // `animatesSideInsets`: a commit that changes the dock's own left/right padding has the surface capture the subtree's
  // geometry before it is mounted (only then: every other commit costs one scan of its mutation list).
  if (!_surface.animatesSideInsets || self.window == nil) return;
  const Tag tag = (Tag)self.tag;
  for (const auto &mutation : transaction.getMutations()) {
    if (mutation.type != ShadowViewMutation::Update || mutation.newChildShadowView.tag != tag) continue;
    const auto &before = mutation.oldChildShadowView.layoutMetrics.contentInsets;
    const auto &after = mutation.newChildShadowView.layoutMetrics.contentInsets;
    if (AstryxDockSideInsetsChanged(before.left, before.right, after.left, after.right)) [_surface engineWillMountSideInsetChange];
    break;
  }
}

- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  [_surface engineDidMountChanges:!transaction.getMutations().empty()];
}

#pragma mark - Events (AstryxKeyboardDockEvents)

- (void)onKeyboardDockChange:(double)height overlap:(double)overlap settled:(BOOL)settled
{
  if (_eventEmitter == nullptr) return;
  AstryxKeyboardDockEventEmitter::OnKeyboardDockChange event{};
  event.height = height;
  event.overlap = overlap;
  event.settled = settled;
  std::static_pointer_cast<const AstryxKeyboardDockEventEmitter>(_eventEmitter)->onKeyboardDockChange(event);
}

@end
