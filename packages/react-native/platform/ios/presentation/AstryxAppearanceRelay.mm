// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAppearanceRelay (AstryxAppearanceRelay.h): reports a followed window's light/dark changes to React Native's
// Appearance module with the notification React Native's root view posts.
#import "AstryxAppearanceRelay.h"

#import <React/RCTConstants.h>
#import <React/RCTUtils.h>

#if ASTRYX_TEST_SEAMS
static BOOL sUsesWindowProbeForTesting = NO;
void AstryxAppearanceRelaySetWindowProbeForTesting(BOOL usesProbe)
{
  sUsesWindowProbeForTesting = usesProbe;
}
#endif

/** Before iOS 17: a zero-size, empty subview of the followed window, out of touches and accessibility; the window's trait changes reach it. */
@interface AstryxAppearanceProbeView : UIView
@property (nonatomic, weak) AstryxAppearanceRelay *relay;
@end

@implementation AstryxAppearanceProbeView
- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:CGRectZero])) {
    // Zero-size and empty, so nothing draws; not `hidden`, so no UIKit version skips it when traits change.
    self.userInteractionEnabled = NO;
    self.isAccessibilityElement = NO;
    self.accessibilityElementsHidden = YES;
  }
  return self;
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  [self.relay windowTraitsMayHaveChanged];
}
@end

@implementation AstryxAppearanceRelay {
  __weak UIWindow *_window;
  /** The iOS 17+ trait-change registration on `_window` (an `id<UITraitChangeRegistration>`). */
  id _registration;
  /** Before iOS 17: the probe view in `_window`. */
  AstryxAppearanceProbeView *_probe;
  /** The style last reported (or the baseline taken when following began). */
  UIUserInterfaceStyle _reported;
  BOOL _observesActivation;
}

- (void)dealloc
{
  [self stop];
}

- (BOOL)usesWindowProbe
{
#if ASTRYX_TEST_SEAMS
  if (sUsesWindowProbeForTesting) return YES;
#endif
  if (@available(iOS 17.0, *)) return NO;
  return YES;
}

- (void)followWindow:(UIWindow *)window
{
  if (window == _window && (window == nil || _observesActivation)) return;
  [self stop];
  if (window == nil) return;
  _window = window;
  _reported = window.traitCollection.userInterfaceStyle;
  if ([self usesWindowProbe]) {
    _probe = [AstryxAppearanceProbeView new];
    _probe.relay = self;
    [window addSubview:_probe];
  } else if (@available(iOS 17.0, *)) {
    __weak AstryxAppearanceRelay *weakSelf = self;
    _registration = [window registerForTraitChanges:@[ UITraitUserInterfaceStyle.class ]
                                        withHandler:^(__kindof id<UITraitEnvironment> environment, UITraitCollection *previous) {
                                          [weakSelf windowTraitsMayHaveChanged];
                                        }];
  }
  [NSNotificationCenter.defaultCenter addObserver:self
                                         selector:@selector(windowTraitsMayHaveChanged)
                                             name:UIApplicationDidBecomeActiveNotification
                                           object:nil];
  _observesActivation = YES;
}

- (void)stop
{
  UIWindow *window = _window;
  if (@available(iOS 17.0, *)) {
    if (window != nil && _registration != nil) [window unregisterForTraitChanges:_registration];
  }
  _registration = nil;
  _probe.relay = nil;
  [_probe removeFromSuperview];
  _probe = nil;
  _window = nil;
  if (_observesActivation) {
    [NSNotificationCenter.defaultCenter removeObserver:self name:UIApplicationDidBecomeActiveNotification object:nil];
    _observesActivation = NO;
  }
}

- (void)windowTraitsMayHaveChanged
{
  UIWindow *window = _window;
  if (window == nil) return;
  // As React Native's root view: iOS flips a backgrounded app's traits to take its light and dark snapshots.
  if (RCTSharedApplication().applicationState == UIApplicationStateBackground) return;
  UITraitCollection *traits = window.traitCollection;
  if (traits.userInterfaceStyle == _reported) return;
  _reported = traits.userInterfaceStyle;
  [NSNotificationCenter.defaultCenter postNotificationName:RCTUserInterfaceStyleDidChangeNotification
                                                    object:window
                                                  userInfo:@{RCTUserInterfaceStyleDidChangeNotificationTraitCollectionKey : traits}];
}

@end
