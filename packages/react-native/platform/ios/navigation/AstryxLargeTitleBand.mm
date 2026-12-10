// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxLargeTitleBand.h. The band is a plain view: no touches, hidden from VoiceOver, its colour a UIColor that
// re-resolves for its own traits (light/dark, the screen's colour-scheme override).
#import "AstryxLargeTitleBand.h"

@implementation AstryxLargeTitleBandView

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    self.userInteractionEnabled = NO;
    self.isAccessibilityElement = NO;
    self.accessibilityElementsHidden = YES;
  }
  return self;
}

@end

static AstryxLargeTitleBandView *_Nullable AstryxBandIn(UIView *view)
{
  for (UIView *subview in view.subviews) {
    if ([subview isKindOfClass:AstryxLargeTitleBandView.class]) return (AstryxLargeTitleBandView *)subview;
  }
  return nil;
}

/** The band below every other subview of `host` (a refresh control is re-added on prop changes: order re-asserted). */
static AstryxLargeTitleBandView *AstryxBandAtBack(UIView *host, UIColor *color)
{
  AstryxLargeTitleBandView *band = AstryxBandIn(host);
  if (band == nil) band = [AstryxLargeTitleBandView new];
  if (![band.backgroundColor isEqual:color]) band.backgroundColor = color;
  if (host.subviews.firstObject != band) [host insertSubview:band atIndex:0];
  return band;
}

/** Whether `view` or one of its ancestors up to (not including) `stop` flips the y axis (an inverted list: React Native puts
 *  scaleY(−1) on the scroll view component's container, not on the UIScrollView itself). A downward geometry check only. */
static BOOL AstryxFlipsY(UIView *view, UIView *_Nullable stop)
{
  for (UIView *up = view; up != nil && up != stop; up = up.superview) {
    if (up.transform.d < 0 || up.layer.transform.m22 < 0) return YES;
  }
  return NO;
}

/** A React Native scroll view: the UIScrollView of an RCTScrollViewComponentView (its direct superview). A web view's or
 *  any other library's scroll view never gets the band. */
static BOOL AstryxIsReactNativeScrollView(UIScrollView *scrollView)
{
  static Class componentClass;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    componentClass = NSClassFromString(@"RCTScrollViewComponentView");
  });
  return componentClass != nil && [scrollView.superview isKindOfClass:componentClass];
}

AstryxLargeTitleBandView *AstryxPlaceScrollingLargeTitleBand(UIScrollView *scrollView, UIColor *color, UIView *_Nullable screen)
{
  if (!AstryxIsReactNativeScrollView(scrollView) || AstryxFlipsY(scrollView, screen)) {
    AstryxRemoveLargeTitleBand(scrollView);
    return nil;
  }
  AstryxLargeTitleBandView *band = AstryxBandAtBack(scrollView, color);
  // Tall enough that a pull-down stretch never reveals the page fill above it: twice the screen.
  CGFloat height = MAX(scrollView.window.bounds.size.height, UIScreen.mainScreen.bounds.size.height) * 2;
  CGRect frame = CGRectMake(0, -height, MAX(scrollView.bounds.size.width, scrollView.contentSize.width), height);
  if (!CGRectEqualToRect(band.frame, frame)) band.frame = frame;
  return band;
}

void AstryxRemoveLargeTitleBand(UIView *view)
{
  [AstryxBandIn(view) removeFromSuperview];
}
