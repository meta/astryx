// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxSceneWindows.h"
#import "AstryxStatusBarForwarding.h"
#import "AstryxViewControllerBoundary.h"

static NSPointerArray *AstryxStatusBarControllers(void)
{
  static NSPointerArray *controllers;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    controllers = [NSPointerArray weakObjectsPointerArray];
  });
  return controllers;
}

void AstryxStatusBarUnregisterController(UIViewController *controller)
{
  NSPointerArray *controllers = AstryxStatusBarControllers();
  for (NSUInteger i = controllers.count; i > 0; i--) {
    if ([controllers pointerAtIndex:i - 1] == (__bridge void *)controller) [controllers removePointerAtIndex:i - 1];
  }
  [controllers compact];
}

void AstryxStatusBarRegisterController(UIViewController *controller)
{
  AstryxStatusBarUnregisterController(controller);
  [AstryxStatusBarControllers() addPointer:(__bridge void *)controller];
}

UIViewController *AstryxStatusBarControllerForWindow(UIWindow *window)
{
  if (window == nil) return nil;
  NSPointerArray *controllers = AstryxStatusBarControllers();
  [controllers compact];
  for (NSUInteger i = controllers.count; i > 0; i--) {
    UIViewController *controller = (__bridge UIViewController *)[controllers pointerAtIndex:i - 1];
    if (controller == nil || !controller.isViewLoaded || controller.view.window != window || controller.view.isHidden) continue;
    // Never past a project boundary: a controller inside one (a project's stack or tabs) never decides the app's
    // status bar or home indicator; the boundary's chrome (the app) owns them.
    if (AstryxBoundaryForController(controller) != nil) continue;
    // Returned even with something presented over it: UIKit consults a presented controller itself when it captures
    // the status bar appearance (modalPresentationCapturesStatusBarAppearance), and otherwise this one still decides.
    return controller;
  }
  return nil;
}

void AstryxStatusBarSetNeedsUpdate(UIView *view)
{
  UIViewController *root = view.window.rootViewController;
  if (root == nil) return;
  [root setNeedsStatusBarAppearanceUpdate];
  [root setNeedsUpdateOfHomeIndicatorAutoHidden];
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  // The vertical bar's owner is asked from the root too (AstryxVerticalBar.h: the screens' answers flow up this way).
  if (@available(iOS 27.1, *)) [root setNeedsUpdateOfVerticalBarConfiguration];
#endif
  // While the host's chrome window shows (a namespaced runtime, its exit control), UIKit asks its root: ask it again too.
  AstryxChromeSetNeedsSystemBarsUpdate(view.window.windowScene);
}

void AstryxStatusBarApplyChange(BOOL visibilityChanged, void (^update)(void))
{
  if (update == nil) return;
  if (visibilityChanged) {
    [UIView animateWithDuration:0.25 animations:update];
  } else {
    [UIView performWithoutAnimation:update];
  }
}

static UIUserInterfaceStyle AstryxStatusBarAppearanceOf(UIViewController *controller)
{
  // Overrides first: they are there from the first frame, before the traits have flowed down (AstryxSceneDelegate sets
  // the window's before React Native makes it key).
  for (UIViewController *vc = controller; vc != nil; vc = vc.parentViewController) {
    if (vc.overrideUserInterfaceStyle != UIUserInterfaceStyleUnspecified) return vc.overrideUserInterfaceStyle;
  }
  UIWindow *window = controller.viewIfLoaded.window;
  UIUserInterfaceStyle style = window.overrideUserInterfaceStyle;
  if (style == UIUserInterfaceStyleUnspecified && window != nil) style = controller.traitCollection.userInterfaceStyle;
  if (style == UIUserInterfaceStyleUnspecified) style = window.traitCollection.userInterfaceStyle;
  if (style == UIUserInterfaceStyleUnspecified) style = window.windowScene.traitCollection.userInterfaceStyle;
  // Asked before it is in a window: the current traits (the system's style).
  if (style == UIUserInterfaceStyleUnspecified) style = UITraitCollection.currentTraitCollection.userInterfaceStyle;
  return style;
}

UIStatusBarStyle AstryxStatusBarExplicitStyle(UIStatusBarStyle requested, UIViewController *controller)
{
  if (requested != UIStatusBarStyleDefault) return requested;
  switch (AstryxStatusBarAppearanceOf(controller)) {
    case UIUserInterfaceStyleDark:
      return UIStatusBarStyleLightContent;
    case UIUserInterfaceStyleLight:
      return UIStatusBarStyleDarkContent;
    default:
      return UIStatusBarStyleDefault;
  }
}

UIViewController *AstryxStatusBarStyleDecider(UIViewController *controller)
{
  UIViewController *decider = controller;
  for (int depth = 0; depth < 32; depth++) {
    UIViewController *child = decider.childViewControllerForStatusBarStyle;
    if (child == nil || child == decider) break;
    decider = child;
  }
  return decider;
}

UIStatusBarStyle AstryxStatusBarResolvedStyle(UIViewController *controller)
{
  UIViewController *decider = AstryxStatusBarStyleDecider(controller);
  return AstryxStatusBarExplicitStyle(decider.preferredStatusBarStyle, decider);
}

@implementation AstryxRootViewController

// The root answers the style itself, never through a child (childViewControllerForStatusBarStyle is nil): UIKit takes a
// deciding child's automatic answer (UIStatusBarStyleDefault: a stack screen with `statusBarStyle` auto, React Native's
// own controllers) from the SYSTEM's appearance, so with the app set Dark and the system Light the glyphs drew dark on
// the black page (iOS 26.2). The registered controller still decides; its
// automatic answer is resolved to the content colour of the appearance it is drawn in. With nothing registered (the
// first frames of a launch, before the JavaScript mounts a stack; an app without the platform's navigation): the
// window's style — its override (the app's saved appearance, AstryxAppearance) or else the style it inherits — never
// UIKit's automatic default: measured on iOS 26.2, the automatic default at launch kept the launch screen's glyphs for
// ~0.5 s and faded them. A style change asks again (traitCollectionDidChange below); a screen's own change asks the root
// (AstryxStatusBarSetNeedsUpdate).
- (UIStatusBarStyle)preferredStatusBarStyle
{
  UIViewController *registered = AstryxStatusBarControllerForWindow(self.viewIfLoaded.window);
  if (registered != nil) return AstryxStatusBarResolvedStyle(registered);
  UIStatusBarStyle style = AstryxStatusBarExplicitStyle(UIStatusBarStyleDefault, self);
  return style != UIStatusBarStyleDefault ? style : [super preferredStatusBarStyle];
}

- (UIStatusBarAnimation)preferredStatusBarUpdateAnimation
{
  UIViewController *registered = AstryxStatusBarControllerForWindow(self.viewIfLoaded.window);
  return registered != nil ? AstryxStatusBarStyleDecider(registered).preferredStatusBarUpdateAnimation : [super preferredStatusBarUpdateAnimation];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  if ([self.traitCollection hasDifferentColorAppearanceComparedToTraitCollection:previousTraitCollection]) {
    [self setNeedsStatusBarAppearanceUpdate];
  }
}

- (UIViewController *)childViewControllerForStatusBarStyle
{
  return nil;
}

- (UIViewController *)childViewControllerForStatusBarHidden
{
  return AstryxStatusBarControllerForWindow(self.viewIfLoaded.window) ?: [super childViewControllerForStatusBarHidden];
}

- (UIViewController *)childViewControllerForHomeIndicatorAutoHidden
{
  return AstryxStatusBarControllerForWindow(self.viewIfLoaded.window) ?: [super childViewControllerForHomeIndicatorAutoHidden];
}

#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
// iOS 27.1: whether the system may present the bars vertically (iPhone Duo and other windows that resize while the
// app runs). Without this the root's default answer (automatic) stands and a screen's `verticalBarBehavior` never
// reaches UIKit — measured on the iPhone Duo simulator: every pose kept the vertical bar with the option disabled.
- (UIViewController *)childViewControllerForPreferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  return AstryxStatusBarControllerForWindow(self.viewIfLoaded.window) ?: [super childViewControllerForPreferredVerticalBarBehavior];
}
#endif

@end
