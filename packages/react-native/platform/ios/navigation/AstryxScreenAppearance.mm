// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A stack screen's own `appearance`: the pure rules (AstryxScreenAppearance.h).

#import "AstryxScreenAppearance.h"

AstryxScreenStyleMoment AstryxScreenStyleMomentFor(BOOL hasCoordinator, BOOL interactive)
{
  if (!hasCoordinator) return AstryxScreenStyleMomentNow;
  return interactive ? AstryxScreenStyleMomentOnCommit : AstryxScreenStyleMomentAlongside;
}

UIUserInterfaceStyle AstryxScreenStyleFromName(NSString *name)
{
  if ([name isEqualToString:@"light"]) return UIUserInterfaceStyleLight;
  if ([name isEqualToString:@"dark"]) return UIUserInterfaceStyleDark;
  return UIUserInterfaceStyleUnspecified;
}

const CGFloat AstryxStatusBarHandoverFraction = 0.14;

BOOL AstryxStackStatusBarHoldsLeaving(CGFloat translation, CGFloat width)
{
  if (!(width > 0)) return NO;
  return fabs(translation) / width < AstryxStatusBarHandoverFraction;
}

UIViewController *AstryxStackStatusBarChild(UIViewController *top, UIViewController *heldLeaving)
{
  return heldLeaving != nil ? heldLeaving : top;
}

UIUserInterfaceStyle AstryxTabBarStyleFor(UIUserInterfaceStyle host, UIUserInterfaceStyle screen)
{
  return screen != UIUserInterfaceStyleUnspecified ? screen : host;
}

UIUserInterfaceStyle AstryxTabChildPinFor(UIUserInterfaceStyle screen, UIUserInterfaceStyle own, UIUserInterfaceStyle resolvedHost)
{
  if (screen == UIUserInterfaceStyleUnspecified || own != UIUserInterfaceStyleUnspecified) return UIUserInterfaceStyleUnspecified;
  return resolvedHost;
}

UIUserInterfaceStyle AstryxTopScreenStyleIn(UIViewController *controller)
{
  UINavigationController *navigation = [controller isKindOfClass:UINavigationController.class] ? (UINavigationController *)controller : nil;
  if (navigation == nil) {
    // A tab that holds its stack in its container (not adopted yet): the container's navigation child.
    for (UIViewController *child in controller.childViewControllers) {
      if ([child isKindOfClass:UINavigationController.class]) {
        navigation = (UINavigationController *)child;
        break;
      }
    }
  }
  if (navigation == nil) return UIUserInterfaceStyleUnspecified;
  return AstryxScreenStyleOf(navigation.topViewController);
}

UIUserInterfaceStyle AstryxScreenStyleOf(UIViewController *controller)
{
  if (controller == nil) return UIUserInterfaceStyleUnspecified;
  if ([controller conformsToProtocol:@protocol(AstryxScreenAppearanceCarrier)]) return ((id<AstryxScreenAppearanceCarrier>)controller).astryx_screenAppearanceStyle;
  return controller.overrideUserInterfaceStyle;
}

UIUserInterfaceStyle AstryxStackScreenPinFor(UIUserInterfaceStyle stackScreenStyle, UIUserInterfaceStyle own, UIUserInterfaceStyle resolvedHost)
{
  return AstryxTabChildPinFor(stackScreenStyle, own, resolvedHost);
}
