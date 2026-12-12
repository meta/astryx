// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollEdgeView: the Fabric component of the iOS 26 scroll-edge effect for a bar the app draws itself (a header,
// a tab bar, a toolbar laid over a scroll view's edge). The UIKit work lives in AstryxScrollEdgeSurfaceView (no React
// Native types: the edge effect write and restore, the element container interaction and the element proxy), which
// fills this view and holds its React children.
//
// Below iOS 26 it is a plain container. The JavaScript face is `NativeScrollEdgeView` (src/material/NativeScrollEdgeView.tsx).
//
// Target. `scrollViewNativeID` names the scroll view by its React `nativeID`; without one, the nearest scroll view beside
// the bar in the same screen. Resolution is the shared, router-free AstryxScrollTarget (ios/scrollView/AstryxScrollTarget.h,
// also used by the native stack and tab hosts): resolved when the bar enters a window or the id changes (next main-queue
// turn), and after a mounting transaction of the surface that inserted or removed views (or updated props while an id
// is set) while no live target is held (a list that remounts); an idle screen is not re-walked. `scrollViewNativeID` is
// the reliable route; the nearest fallback is best effort (AstryxScrollTarget.h).
//
// Detach (the surface). Unmount, recycling, leaving the window, an edge change or a new target removes the interaction and restores
// the edge effect the scroll view had before, but only if it still holds what this view wrote (someone else's later
// write is left alone). Limits: a later writer that wrote the same value is indistinguishable, so it is restored over;
// two bars on the same edge of one scroll view restore in attach order only — the first to detach sees the second's
// value and leaves it, the second then restores the first's value, not the original.
//
// Precedence with a system header. react-native-screens 5 (beta) writes all four edges of the scroll view it finds
// (a screen's first-descendant-chain scroll view, or a ScrollViewMarker's child) when a screen moves to its parent (a
// push), when the screen's `scrollEdgeEffects` option changes, and when a ScrollViewMarker mounts; an unset option writes
// `automatic`. This view writes its edge when it attaches (on window entry or a new target) and when `effect` or `edge`
// changes. Neither re-asserts: the last writer wins. For a drawn bar's edge, leave the screen's option unset: the push
// write lands before the page enters the window, so this view's attach comes later and wins; a later option change or
// marker remount overrides it until the bar re-enters the window. A system bar and a drawn bar over the same edge both
// add element containers, and UIKit shapes the effect around both.
//
// Build: needs the iOS 26 SDK (Xcode 26 or later) like the glass views; runtime checks keep it a plain container below 26.
#import "AstryxScrollEdgeView.h"
#import "AstryxScrollEdgeSurfaceView.h"
#import "AstryxScrollTarget.h"

#import <React/RCTMountingTransactionObserving.h>
#import <react/renderer/mounting/ShadowViewMutation.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxScrollEdgeView () <RCTAstryxScrollEdgeViewViewProtocol, RCTMountingTransactionObserving>
@end

@implementation AstryxScrollEdgeView {
  AstryxScrollTarget *_scrollTarget;
  AstryxScrollEdgeSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxScrollEdgeViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxScrollEdgeViewProps>();
    _props = defaultProps;
    _surface = [[AstryxScrollEdgeSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_surface];
    __weak AstryxScrollEdgeSurfaceView *weakSurface = _surface;
    _scrollTarget = [[AstryxScrollTarget alloc] initWithHost:self
                                                    onChange:^(UIScrollView *previous, UIScrollView *next) {
                                                      weakSurface.targetScrollView = next;
                                                    }];
  }
  return self;
}

- (UIView *)surfaceView
{
  return _surface;
}

- (UIScrollView *)attachedScrollView
{
  return _surface.attachedScrollView;
}

- (UIView *)elementProxy
{
  return _surface.elementProxy;
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  // The surface is this view's own box: a touch on it is this view's (React Native finds the touched component from it).
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == _surface ? self : hit;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
}

#pragma mark - Props

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxScrollEdgeViewProps>(props);
  _surface.edge = next.edge == AstryxScrollEdgeViewEdge::Bottom ? AstryxScrollEdgeViewSeamEdgeBottom : AstryxScrollEdgeViewSeamEdgeTop;
  switch (next.effect) {
    case AstryxScrollEdgeViewEffect::Soft:
      _surface.effect = AstryxScrollEdgeViewSeamEffectSoft;
      break;
    case AstryxScrollEdgeViewEffect::Hard:
      _surface.effect = AstryxScrollEdgeViewSeamEffectHard;
      break;
    case AstryxScrollEdgeViewEffect::Hidden:
      _surface.effect = AstryxScrollEdgeViewSeamEffectHidden;
      break;
    default:
      _surface.effect = AstryxScrollEdgeViewSeamEffectAutomatic;
      break;
  }
  NSString *nativeID = [NSString stringWithUTF8String:next.scrollViewNativeID.c_str()];
  _surface.scrollViewNativeID = nativeID;
  [super updateProps:props oldProps:oldProps];
  // A new id drops the target (detaching) and schedules a resolve; an unchanged one is a no-op.
  _scrollTarget.nativeID = nativeID;
  [_surface didUpdateProps];
}

#pragma mark - Lifecycle

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) {
    [_scrollTarget reset];
    _surface.targetScrollView = nil;
  } else {
    [_scrollTarget setNeedsResolve];
  }
}

- (void)prepareForRecycle
{
  [_scrollTarget reset];
  [_surface prepareForReuse];
  _scrollTarget.nativeID = @"";
  [super prepareForRecycle];
}

// After a transaction of the surface that inserted or removed views (a list that remounted, a held scroll view that
// went away while another stays), or updated props while an id is set (a nativeID that moved): the shared target
// re-walks only while it holds no live scroll view. Idle transactions (a timer's text update on a settled screen) do not
// walk the screen.
- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction
               withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  if (self.window == nil || _scrollTarget.isLive) return;
  BOOL hasID = _scrollTarget.nativeID.length > 0;
  for (const auto &mutation : transaction.getMutations()) {
    if (mutation.type == ShadowViewMutation::Insert || mutation.type == ShadowViewMutation::Remove || (hasID && mutation.type == ShadowViewMutation::Update)) {
      [_scrollTarget resolveIfNeeded];
      return;
    }
  }
}

@end
