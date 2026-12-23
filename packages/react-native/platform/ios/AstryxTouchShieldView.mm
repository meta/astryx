// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTouchShieldView: while `isShielding`, a tap inside it reaches no native control; a drag still scrolls.
//
// The doc site's Component Inspector wraps the inspected app in one. Its JavaScript capture responder already turns a
// tap into a selection, but UIKit controls act on touches React never routes: a text field focuses from its own tap
// recognizer, a switch tracks the touch as a UIControl, a button whose menu is its primary action opens it from a
// touch-down recognizer (without the shield, the search field focuses under a selection).
//
// One tap recognizer on this view, enabled only while shielding:
// - every recognizer on a view inside this one waits for it to fail (`shouldBeRequiredToFailByGestureRecognizer:`),
//   so a text field's, a switch's or a menu's recognizer cannot act first, and a scroll view's pan starts once a drag
//   has failed the tap (a few points of movement);
// - it delays touches to the views inside until it fails (`delaysTouchesBegan`), so a UIControl never starts tracking,
//   and cancels them when it recognises (`cancelsTouchesInView`): a tap ends with nothing inside having seen it;
// - it never prevents and is never prevented by a recognizer outside this view, and recognises alongside them: React
//   Native's touch handler (on the surface above) keeps the whole touch, so the JavaScript selection still works, and
//   the navigation controller's back swipe is untouched.
//
// A button whose menu is its primary action opens it through UIKit's own menu interaction, which none of that holds
// back (simulator: the Social feed's More menu still opened). The platform's menu host asks AstryxTouchShieldCovers
// and offers no menu while shielded (menu/AstryxSystemMenu.mm).
//
// Not shielding, the recognizer is disabled and the view is a plain View. Simulator evidence only.
#import "AstryxTouchShieldView.h"

#import <UIKit/UIGestureRecognizerSubclass.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

static BOOL AstryxIsInside(UIGestureRecognizer *recognizer, UIView *_Nullable container)
{
  UIView *view = recognizer.view;
  return container != nil && view != nil && view != container && [view isDescendantOfView:container];
}

/** The shield's tap: prevents only the recognizers inside its view and is prevented by none of them. */
@interface AstryxShieldTapRecognizer : UITapGestureRecognizer
@end

@implementation AstryxShieldTapRecognizer

- (BOOL)canPreventGestureRecognizer:(UIGestureRecognizer *)preventedGestureRecognizer
{
  return AstryxIsInside(preventedGestureRecognizer, self.view);
}

- (BOOL)canBePreventedByGestureRecognizer:(UIGestureRecognizer *)preventingGestureRecognizer
{
  return NO;
}

@end

@interface AstryxTouchShieldView () <UIGestureRecognizerDelegate>
@end

BOOL AstryxTouchShieldCovers(UIView *_Nullable view)
{
  for (UIView *current = view; current; current = current.superview) {
    if ([current isKindOfClass:[AstryxTouchShieldView class]] && ((AstryxTouchShieldView *)current).isShielding) return YES;
  }
  return NO;
}

@implementation AstryxTouchShieldView {
  AstryxShieldTapRecognizer *_tap;
}

- (BOOL)isShielding
{
  return _tap.enabled;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxTouchShieldViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxTouchShieldViewProps>();
    _props = defaultProps;
    _tap = [[AstryxShieldTapRecognizer alloc] initWithTarget:nil action:nil];
    _tap.name = @"AstryxTouchShield";
    _tap.cancelsTouchesInView = YES;
    _tap.delaysTouchesBegan = YES;
    _tap.delaysTouchesEnded = YES;
    _tap.delegate = self;
    _tap.enabled = NO;
    [self addGestureRecognizer:_tap];
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &newProps = *std::static_pointer_cast<const AstryxTouchShieldViewProps>(props);
  _tap.enabled = newProps.isShielding;
  [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  _tap.enabled = NO;
}

#pragma mark - UIGestureRecognizerDelegate

// Every recognizer inside waits for the shield's tap to fail.
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer
    shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer
{
  return AstryxIsInside(otherGestureRecognizer, self);
}

// The ones outside (React Native's touch handler, the back swipe) run alongside it.
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer
    shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer
{
  return !AstryxIsInside(otherGestureRecognizer, self);
}

@end
