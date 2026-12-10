// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabAccessorySurfaceView: the tabs host's bottom accessory (the navigation design §3.4, host contract §3.6), free
// of any engine (AstryxTabAccessoryView.mm is React Native's).
//
// The tabs host hands this view to UIKit: on iOS 26 as a UITabAccessory's content view (UIKit lays it out above the tab
// bar, or inline beside the minimized bar), below 26 as a view docked above the tab bar. The engine's content sits inside
// it at (0, 0), laid out at this view's size, reported at every layout (`layoutHandler`), so the content lays out at the
// accessory's size in either placement.
//
// Placement: this view's tab accessory environment trait (iOS 26) — `regular` → `expanded`, `inline` → `inline` — is
// reported with onTabAccessoryPlacementChange once known and on every change (UIKit changes it as the bar minimizes and
// expands), once there is a sink to hear it. Below 26 the accessory is always `expanded`.
//
// `isChromeHidden` (revision 4, iOS 26) asks the tabs host to hide UIKit's platter and press bloom around this view; the
// host does it (AstryxTabsHostSurfaceView.mm, "Accessory chrome"), this view only reports the change.
//
// Simulator evidence only; not a device, accessibility or support claim.
#import "AstryxTabAccessorySurfaceView.h"
#import "AstryxTabsHostSurfaceView.h"

// BEGIN AstryxTabAccessoryDecision (pure C: packages/react-native/platform/src/__tests__/tabsDecisions.test.ts compiles it)
typedef enum {
  AstryxTabPlacementUnknown = 0, /* not in an accessory (yet): nothing is reported */
  AstryxTabPlacementExpanded,
  AstryxTabPlacementInline,
} AstryxTabPlacement;

/** UITabAccessoryEnvironment's raw values: 0 unspecified, 1 none, 2 regular, 3 inline. */
static AstryxTabPlacement AstryxTabPlacementForEnvironment(long environment)
{
  if (environment == 2) return AstryxTabPlacementExpanded;
  if (environment == 3) return AstryxTabPlacementInline;
  return AstryxTabPlacementUnknown;
}
// END AstryxTabAccessoryDecision

@implementation AstryxTabAccessorySurfaceView {
  AstryxTabPlacement _reportedPlacement;
  BOOL _isChromeHidden;
  /** `isChromeHidden` changed since the last didUpdateProps. */
  BOOL _chromeHiddenChanged;
  /** The engine deleted the accessory. */
  BOOL _released;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    if (@available(iOS 26.0, *)) {
      [self registerForTraitChanges:@[UITraitTabAccessoryEnvironment.class] withAction:@selector(placementMayHaveChanged)];
    }
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self layoutMayHaveChanged];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) _windowDetachCount++;
  [self placementMayHaveChanged];
}

#pragma mark AstryxTabAccessoryHost

- (BOOL)isChromeHidden
{
  return _isChromeHidden;
}

- (void)setIsChromeHidden:(BOOL)isChromeHidden
{
  if (isChromeHidden == _isChromeHidden) return;
  _isChromeHidden = isChromeHidden;
  _chromeHiddenChanged = YES;
}

/** A changed `isChromeHidden`: the tabs host removes or restores the system chrome around the same view. */
- (void)didUpdateProps
{
  if (!_chromeHiddenChanged) return;
  _chromeHiddenChanged = NO;
  [self.host accessoryChromeDidChange:self];
}

#pragma mark Layout and placement

/** This view's size goes to the engine's layout; a change tells the tabs host (the docked accessory's height). */
- (void)layoutMayHaveChanged
{
  if (_released) return;
  CGSize size = self.bounds.size;
  if (size.width <= 0 || size.height <= 0) return;
  if (![_layoutHandler tabAccessory:self layoutAtSize:size]) return;
  [self.host accessoryDidChange:self];
}

- (void)placementMayHaveChanged
{
  if (_released || self.window == nil) return;
  AstryxTabPlacement placement = AstryxTabPlacementExpanded;
  if (@available(iOS 26.0, *)) {
    placement = AstryxTabPlacementForEnvironment((long)self.traitCollection.tabAccessoryEnvironment);
  }
  if (placement == AstryxTabPlacementUnknown || placement == _reportedPlacement) return;
  // Reported once there is a sink that can deliver it (the engine sets it then and asks again).
  id<AstryxTabAccessoryEvents> sink = _eventSink;
  if (sink == nil) return;
  _reportedPlacement = placement;
  [sink onTabAccessoryPlacementChange:placement == AstryxTabPlacementInline ? AstryxTabAccessorySeamPlacementEventPlacementInline
                                                                            : AstryxTabAccessorySeamPlacementEventPlacementExpanded];
}

#pragma mark Lifecycle

- (void)releaseContent
{
  _released = YES;
  for (UIView *content in [self.subviews copy]) [content removeFromSuperview];
}

@end
