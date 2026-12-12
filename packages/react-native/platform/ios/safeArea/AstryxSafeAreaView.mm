// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSafeAreaView: the native half of `SafeAreaView` (design note §6). The padding itself is applied by
// the shadow node (common/cpp/AstryxSafeArea/AstryxSafeAreaViewShadowNode.h), whose first state is the JavaScript
// context's insets (`initialInsets`), so the first layout is already padded. This view keeps that state equal to the
// nearest AstryxSafeAreaProviderView's insets — the provider found by walking superviews when the view enters a window,
// then its AstryxSafeAreaProviderDidChangeNotification — and updates it synchronously (unstable_Immediate), so a change
// lays out before the next frame. Without a provider above it (a native surface outside the React tree's provider) it
// follows its own `safeAreaInsets` in padding mode, and its superview's in margin mode: its own frame moves with the
// margins it applies, so reading its own insets there would feed back into itself forever. Off-window it keeps its last
// state (UIKit reports zero insets for a covered screen).
#import "AstryxSafeAreaView.h"
#import "AstryxSafeAreaProviderView.h"
#import "AstryxSafeAreaViewShadowNode.h"

#import <React/RCTUtils.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

@implementation AstryxSafeAreaView {
  AstryxSafeAreaViewShadowNode::ConcreteState::Shared _state;
  __weak UIView *_provider;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSafeAreaViewComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSafeAreaViewProps>();
    _props = defaultProps;
  }
  return self;
}

- (void)dealloc
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
}

- (void)updateState:(const State::Shared &)state oldState:(const State::Shared &)oldState
{
  _state = std::static_pointer_cast<const AstryxSafeAreaViewShadowNode::ConcreteState>(state);
  [self syncInsets];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  UIView *previous = _provider;
  UIView *next = self.window == nil ? nil : [self nearestProvider];
  if (next != previous) {
    if (previous != nil) [NSNotificationCenter.defaultCenter removeObserver:self name:AstryxSafeAreaProviderDidChangeNotification object:previous];
    if (next != nil && next != self) {
      [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(providerDidChange:) name:AstryxSafeAreaProviderDidChangeNotification object:next];
    }
    _provider = next;
  }
  [self syncInsets];
}

- (void)safeAreaInsetsDidChange
{
  [super safeAreaInsetsDidChange];
  // Its own insets matter only when it is its own provider.
  if (_provider == self) [self syncInsets];
}

- (void)providerDidChange:(NSNotification *)notification
{
  [self syncInsets];
}

- (BOOL)isMarginMode
{
  return std::static_pointer_cast<const AstryxSafeAreaViewProps>(_props)->mode == AstryxSafeAreaViewMode::Margin;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  // A switch between padding and margin changes what a provider-less view reads.
  if (_provider == self) [self syncInsets];
}

/** The nearest AstryxSafeAreaProviderView above this view, or the view itself when there is none. */
- (UIView *)nearestProvider
{
  for (UIView *view = self.superview; view != nil; view = view.superview) {
    if ([view isKindOfClass:AstryxSafeAreaProviderView.class]) return view;
  }
  return self;
}

- (void)syncInsets
{
  if (_state == nullptr || self.window == nil || _provider == nil) return;
  UIEdgeInsets insets = _provider != self ? ((AstryxSafeAreaProviderView *)_provider).currentInsets
      : ([self isMarginMode] && self.superview != nil) ? self.superview.safeAreaInsets
                                                      : self.safeAreaInsets;
  const EdgeInsets &current = _state->getData().insets;
  // One pixel of this view's own display (the trait, not the main screen's).
  CGFloat threshold = 1.0 / MAX(1, self.traitCollection.displayScale);
  if (fabs(insets.top - current.top) <= threshold && fabs(insets.left - current.left) <= threshold &&
      fabs(insets.bottom - current.bottom) <= threshold && fabs(insets.right - current.right) <= threshold) {
    return;
  }
  // A state update from a mount transaction is mounted after it (RCTMountingManager queues the follow-up), never nested.
  _state->updateState(
      AstryxSafeAreaViewState{EdgeInsets{.left = insets.left, .top = insets.top, .right = insets.right, .bottom = insets.bottom}},
      EventQueue::UpdateMode::unstable_Immediate);
}

@end
