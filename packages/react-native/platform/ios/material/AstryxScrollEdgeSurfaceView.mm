// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollEdgeSurfaceView: the scroll-edge view's UIKit half, free of any engine (the Fabric component
// AstryxScrollEdgeView.mm fills it). The iOS 26 scroll-edge effect for a bar the app draws itself (a header, a tab bar, a
// toolbar laid over a scroll view's edge). Its engine's children render inside it as usual. On iOS 26+ it
//
//  1. sets the target scroll view's edge effect for `edge` (`topEdgeEffect` / `bottomEdgeEffect`): `style` automatic,
//     soft or hard, or `hidden`, and
//  2. adds a UIScrollEdgeElementContainerInteraction (scrollView, edge) to itself, so UIKit shapes the effect around the
//     bar's own elements (its labels, glass and controls), as it does under a system navigation bar or toolbar, and
//  3. lays an element proxy over its bounds: an empty UILabel (no text, no touches, hidden from accessibility). UIKit
//     counts only its own views as the container's elements (UILabel, UIButton, glass), and React Native's text view
//     draws its own words (not a UILabel), so a bar holding only a title gave UIKit no element and no effect (iOS 26.2:
//     a 0×0 edge view, `backgroundCapture` color). The proxy makes the effect cover the bar, as under a system bar,
//     whatever the bar holds. It is the last subview, so the engine's children (inserted at their own indices) stay
//     below it in order; it draws nothing and hit-testing skips it.
//
// Below iOS 26 it is a plain container. The JavaScript face is `NativeScrollEdgeView` (src/material/NativeScrollEdgeView.tsx).
//
// Target. The engine resolves the scroll view (`scrollViewNativeID` names it by its engine id; without one, the nearest
// scroll view beside the bar in the same screen) and hands it over as `targetScrollView`; React Native's component uses
// the shared AstryxScrollTarget (ios/scrollView/AstryxScrollTarget.h). Leaving the window drops the target; the engine
// hands it over again when the bar is back.
//
// Detach. Unmount, recycling, leaving the window, an edge change or a new target removes the interaction and restores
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
#import "AstryxScrollEdgeSurfaceView.h"

@implementation AstryxScrollEdgeSurfaceView {
  // The scroll view the interaction and the written effect belong to, and the edge they were written for.
  __weak UIScrollView *_attached;
  UIRectEdge _attachedEdge;
  id _interaction; // UIScrollEdgeElementContainerInteraction (iOS 26+)
  UILabel *_elementProxy; // the bar's element for UIKit while attached (iOS 26+)
  // What the edge effect held before this view wrote it, and what it wrote (restored only if still ours).
  BOOL _savedHidden;
  id _savedStyle;
  BOOL _writtenHidden;
  id _writtenStyle;
  // The edge and effect applied (didUpdateProps).
  UIRectEdge _appliedEdge;
  NSString *_appliedEffect;
}

@synthesize edge = _edge;
@synthesize effect = _effect;
@synthesize scrollViewNativeID = _scrollViewNativeID;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _edge = AstryxScrollEdgeViewSeamEdgeTop;
    _effect = AstryxScrollEdgeViewSeamEffectAutomatic;
    _appliedEdge = UIRectEdgeTop;
    _appliedEffect = @"automatic";
  }
  return self;
}

- (UIScrollView *)attachedScrollView
{
  return _interaction != nil ? _attached : nil;
}

#pragma mark - Props

static NSString *AstryxScrollEdgeEffectName(AstryxScrollEdgeViewSeamEffect effect)
{
  switch (effect) {
    case AstryxScrollEdgeViewSeamEffectSoft:
      return @"soft";
    case AstryxScrollEdgeViewSeamEffectHard:
      return @"hard";
    case AstryxScrollEdgeViewSeamEffectHidden:
      return @"hidden";
    default:
      return @"automatic";
  }
}

- (void)didUpdateProps
{
  UIRectEdge edge = _edge == AstryxScrollEdgeViewSeamEdgeBottom ? UIRectEdgeBottom : UIRectEdgeTop;
  NSString *effect = AstryxScrollEdgeEffectName(_effect);
  BOOL edgeChanged = edge != _appliedEdge;
  BOOL effectChanged = ![effect isEqualToString:_appliedEffect];
  _appliedEdge = edge;
  _appliedEffect = effect;
  UIScrollView *attached = _attached;
  if (edgeChanged && _interaction != nil && attached != nil) {
    [self detach];
    [self attachTo:attached];
  } else if (effectChanged && _interaction != nil) {
    [self writeEffect];
  }
}

- (void)setTargetScrollView:(UIScrollView *)targetScrollView
{
  _targetScrollView = targetScrollView;
  [self detach];
  if (targetScrollView != nil) [self attachTo:targetScrollView];
}

#pragma mark - Lifecycle

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) self.targetScrollView = nil;
}

- (void)prepareForReuse
{
  // Explicitly: a scroll view that died first leaves nothing to report, but the interaction is still here.
  self.targetScrollView = nil;
  _edge = AstryxScrollEdgeViewSeamEdgeTop;
  _effect = AstryxScrollEdgeViewSeamEffectAutomatic;
  _scrollViewNativeID = nil;
  _appliedEdge = UIRectEdgeTop;
  _appliedEffect = @"automatic";
}

- (void)dealloc
{
  [self detach];
}

#pragma mark - Attaching

- (UIScrollEdgeEffect *)edgeEffectOf:(UIScrollView *)scrollView edge:(UIRectEdge)edge API_AVAILABLE(ios(26.0))
{
  return edge == UIRectEdgeBottom ? scrollView.bottomEdgeEffect : scrollView.topEdgeEffect;
}

- (void)attachTo:(UIScrollView *)scrollView
{
  if (@available(iOS 26.0, *)) {
    _attached = scrollView;
    _attachedEdge = _appliedEdge;
    UIScrollEdgeEffect *edgeEffect = [self edgeEffectOf:scrollView edge:_appliedEdge];
    _savedHidden = edgeEffect.isHidden;
    _savedStyle = edgeEffect.style;
    UIScrollEdgeElementContainerInteraction *interaction = [UIScrollEdgeElementContainerInteraction new];
    interaction.scrollView = scrollView;
    interaction.edge = _appliedEdge;
    [self addInteraction:interaction];
    _interaction = interaction;
    [self addElementProxy];
    [self writeEffect];
  }
}

- (void)writeEffect
{
  if (@available(iOS 26.0, *)) {
    UIScrollView *attached = _attached;
    if (attached == nil) return;
    UIScrollEdgeEffect *edgeEffect = [self edgeEffectOf:attached edge:_attachedEdge];
    UIScrollEdgeEffectStyle *style = UIScrollEdgeEffectStyle.automaticStyle;
    if ([_appliedEffect isEqualToString:@"soft"]) style = UIScrollEdgeEffectStyle.softStyle;
    if ([_appliedEffect isEqualToString:@"hard"]) style = UIScrollEdgeEffectStyle.hardStyle;
    BOOL hidden = [_appliedEffect isEqualToString:@"hidden"];
    edgeEffect.hidden = hidden;
    if (!hidden) edgeEffect.style = style;
    _writtenHidden = hidden;
    _writtenStyle = edgeEffect.style;
  }
}

/** The element UIKit shapes the effect around: an empty label over the bar's bounds, on top, inert and unread. */
- (void)addElementProxy
{
  if (_elementProxy == nil) {
    UILabel *proxy = [[UILabel alloc] initWithFrame:self.bounds];
    proxy.text = @"";
    proxy.userInteractionEnabled = NO;
    proxy.isAccessibilityElement = NO;
    proxy.accessibilityElementsHidden = YES;
    proxy.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _elementProxy = proxy;
  }
  _elementProxy.frame = self.bounds;
  [self addSubview:_elementProxy];  // last: the engine's children keep their indices below it
}

- (UIView *)elementProxy
{
  return _elementProxy.superview == self ? _elementProxy : nil;
}

- (void)detach
{
  [_elementProxy removeFromSuperview];
  if (@available(iOS 26.0, *)) {
    if (_interaction != nil) {
      [self removeInteraction:_interaction];
      _interaction = nil;
      UIScrollView *attached = _attached;
      if (attached != nil) {
        UIScrollEdgeEffect *edgeEffect = [self edgeEffectOf:attached edge:_attachedEdge];
        // Restore only what is still ours: a later writer (a screen option) keeps its value.
        if (edgeEffect.isHidden == _writtenHidden && [edgeEffect.style isEqual:_writtenStyle]) {
          edgeEffect.hidden = _savedHidden;
          if (_savedStyle != nil) edgeEffect.style = _savedStyle;
        }
      }
    }
  }
  _attached = nil;
  _savedStyle = nil;
  _writtenStyle = nil;
}

@end
