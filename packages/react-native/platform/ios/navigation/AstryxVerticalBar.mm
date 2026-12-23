// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVerticalBar: see AstryxVerticalBar.h.
#import <AstryxPlatform/AstryxSceneWindows.h>
#import "AstryxVerticalBar.h"

#import <os/log.h>

// BEGIN AstryxVerticalBarDecisions (pure C: packages/react-native/platform/src/__tests__/tabsDecisions.test.ts compiles it)
#include <stdbool.h>

/** A bar is vertical when it is taller than wide. A square or empty bar counts as horizontal (the default). */
bool AstryxBarIsVertical(double width, double height)
{
  return height > width && width > 0;
}
// END AstryxVerticalBarDecisions

AstryxVerticalBarEdge AstryxVerticalBarEdgeOf(UITraitCollection *traits)
{
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  if (@available(iOS 27.1, *)) {
    if (traits == nil) return AstryxVerticalBarEdgeNone;
    switch (traits.verticalBarEdge) {
      case UIVerticalBarEdgeLeading: return AstryxVerticalBarEdgeLeading;
      case UIVerticalBarEdgeTrailing: return AstryxVerticalBarEdgeTrailing;
      default: return AstryxVerticalBarEdgeNone;
    }
  }
#endif
  return AstryxVerticalBarEdgeNone;
}

NSString *AstryxVerticalBarEdgeName(AstryxVerticalBarEdge edge)
{
  switch (edge) {
    case AstryxVerticalBarEdgeLeading: return @"leading";
    case AstryxVerticalBarEdgeTrailing: return @"trailing";
    default: return @"none";
  }
}

void AstryxVerticalBarConfigurationDidChange(UIViewController *controller)
{
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  if (@available(iOS 27.1, *)) {
    [controller setNeedsUpdateOfVerticalBarConfiguration];
    // UIKit asks the window's root controller (AstryxRootViewController forwards to the host); tell it too, as the
    // status bar forwarding does. The root may not be in a window yet (first props): the host's registration pings it.
    UIViewController *root = controller.viewIfLoaded.window.rootViewController;
    if (root != nil && root != controller) [root setNeedsUpdateOfVerticalBarConfiguration];
    // While the host's chrome window shows (a namespaced runtime), UIKit asks its root: tell it too.
    AstryxChromeSetNeedsSystemBarsUpdate(controller.viewIfLoaded.window.windowScene);
  }
#endif
}

void AstryxVerticalBarObserveEdge(UIViewController *controller)
{
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  if (@available(iOS 27.1, *)) {
    if (controller == nil) return;
    [controller registerForTraitChanges:UITraitCollection.systemTraitsAffectingVerticalBarEdge
                            withHandler:^(__kindof UIViewController *observed, UITraitCollection *previous) {
                              [observed.viewIfLoaded setNeedsLayout];
                            }];
  }
#endif
}

static os_log_t AstryxInsetsLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "insets");
  });
  return log;
}

void AstryxVerticalBarLogReport(NSString *kind, NSString *routeKey, CGSize size, UIEdgeInsets insets, AstryxVerticalBarEdge edge)
{
  os_log_debug(AstryxInsetsLog(), "%{public}@ %{public}@ size %.0fx%.0f insets top %.1f right %.1f bottom %.1f left %.1f verticalBarEdge %{public}@",
               kind, routeKey ?: @"", size.width, size.height, insets.top, insets.right, insets.bottom, insets.left, AstryxVerticalBarEdgeName(edge));
}
