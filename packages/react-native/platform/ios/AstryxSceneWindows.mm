// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxSceneWindows.h"

#import <objc/runtime.h>

#import "AstryxPlatformRegistry.h"
#import "AstryxViewControllerBoundary.h"

@implementation AstryxProjectWindow
@end

BOOL AstryxViewBelongsToProject(UIView *view)
{
  if (view == nil) return YES;
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  NSString *ns = resolve != nil ? resolve(view) : nil;
  if (ns != nil) return ![ns isEqualToString:@"app"];
  // The resolver had no answer: a view in a project's own window (where a project draws since the project window), under
  // a project's boundary controller, or inside a project host view (the embedded path) is a project's all the same.
  if ([view.window isKindOfClass:AstryxProjectWindow.class]) return YES;
  if (AstryxBoundaryForView(view) != nil) return YES;
  Class previewHost = NSClassFromString(@"AstryxPreviewHostView");
  if (previewHost != Nil) {
    for (UIView *ancestor = view.superview; ancestor != nil; ancestor = ancestor.superview) {
      if ([ancestor isKindOfClass:previewHost]) return YES;
    }
  }
  return NO;
}

/** The chrome window's root: draws nothing itself; forwards the system-bar and orientation questions below it. */
@interface AstryxChromeRootController : UIViewController
@property (nonatomic, weak) AstryxChromeWindow *chromeWindow;
@end

@interface AstryxChromeRootView : UIView
@property (nonatomic, weak) AstryxChromeWindow *chromeWindow;
@end

@implementation AstryxChromeRootView

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  UIView *hit = [super hitTest:point withEvent:event];
  if (self.chromeWindow.blocksTouches) return hit ?: self;
  return hit == self ? nil : hit;  // only the chrome's own content takes a touch
}

@end

@implementation AstryxChromeRootController

- (void)loadView
{
  AstryxChromeRootView *view = [AstryxChromeRootView new];
  view.backgroundColor = UIColor.clearColor;
  view.chromeWindow = self.chromeWindow;
  self.view = view;
}

/** The root whose answers the system bars follow: the shown project window's, else the scene's app window's. */
/**
 * The controller whose answers the system bars follow below the chrome: the shown project window's (else the app
 * window's) root, or the top-most presentation over it that captures the status bar (full screen, or one that asks
 * to), as UIKit itself would choose within that window. The chrome is a different window, so UIKit never looks at that
 * window's presentations unless forwarded to them here.
 */
- (UIViewController *)forwardedRoot
{
  UIWindowScene *scene = self.chromeWindow.windowScene;
  AstryxProjectWindow *project = AstryxShownProjectWindowForScene(scene);
  // The app window the chrome stands over (recorded by the overlay host), never another normal-level window.
  UIViewController *root = project.rootViewController ?: self.chromeWindow.appWindow.rootViewController;
  UIViewController *answer = root;
  for (UIViewController *presented = root.presentedViewController; presented != nil; presented = presented.presentedViewController) {
    if (presented.isBeingDismissed) break;
    // UIKit's own rule within a window: a full-screen presentation always decides; any other (over full screen, sheets)
    // only when it captures the status bar (the presentation host sets that for over full screen when the route asks).
    if (presented.modalPresentationStyle == UIModalPresentationFullScreen || presented.modalPresentationCapturesStatusBarAppearance) answer = presented;
  }
  return answer;
}

- (UIViewController *)childViewControllerForStatusBarStyle
{
  return [self forwardedRoot];
}

- (UIViewController *)childViewControllerForStatusBarHidden
{
  return [self forwardedRoot];
}

- (UIViewController *)childViewControllerForHomeIndicatorAutoHidden
{
  return [self forwardedRoot];
}

- (UIViewController *)childViewControllerForScreenEdgesDeferringSystemGestures
{
  return [self forwardedRoot];
}

#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
- (UIViewController *)childViewControllerForPreferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  return [self forwardedRoot];
}
#endif

- (UIInterfaceOrientationMask)supportedInterfaceOrientations
{
  UIViewController *root = [self forwardedRoot];
  return root != nil ? root.supportedInterfaceOrientations : [super supportedInterfaceOrientations];
}

@end

@implementation AstryxChromeWindow {
  NSInteger _blockers;
}

- (void)updateVisibility
{
  BOOL holds = AstryxShownProjectWindowForScene(self.windowScene) != nil || self.rootViewController.view.subviews.count > 0 ||
               self.rootViewController.presentedViewController != nil;
  if (self.hidden == !holds) return;
  self.hidden = !holds;
  // The system bars follow whichever top window decides them: ask again on every change.
  AstryxChromeSetNeedsSystemBarsUpdate(self.windowScene);
  [self.appWindow.rootViewController setNeedsStatusBarAppearanceUpdate];
}

- (void)beginBlocking
{
  if (_blockers++ == 0) self.blocksTouches = YES;
  [self updateVisibility];
}

- (void)endBlocking
{
  if (_blockers > 0 && --_blockers == 0) self.blocksTouches = NO;
  [self updateVisibility];
}

- (BOOL)canBecomeKeyWindow
{
  return NO;  // a project's first responder and keyboard stay where they are
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  UIView *hit = [super hitTest:point withEvent:event];
  if (self.blocksTouches) return hit ?: self;
  return hit == self ? nil : hit;
}

/** The window walk, read by the nub test in every state (`preview-nub-window`'s value: "0 crossings"). */
- (NSString *)accessibilityValue
{
  return [NSString stringWithFormat:@"%lu crossings", (unsigned long)AstryxWindowCrossings(self.windowScene).count];
}

- (void)setBlocksTouches:(BOOL)blocksTouches
{
  _blocksTouches = blocksTouches;
  // Blocking (a consent sheet up): VoiceOver keeps to the chrome too; otherwise it reaches the windows below as well.
  self.rootViewController.view.accessibilityViewIsModal = blocksTouches;
  UIAccessibilityPostNotification(UIAccessibilityLayoutChangedNotification, nil);
}

@end

static const void *AstryxChromeWindowKey = &AstryxChromeWindowKey;
static const void *AstryxShownProjectKey = &AstryxShownProjectKey;

AstryxChromeWindow *AstryxExistingChromeWindowForScene(UIWindowScene *scene)
{
  return scene != nil ? objc_getAssociatedObject(scene, AstryxChromeWindowKey) : nil;
}

AstryxChromeWindow *AstryxChromeWindowForScene(UIWindowScene *scene)
{
  if (scene == nil) return nil;
  AstryxChromeWindow *window = AstryxExistingChromeWindowForScene(scene);
  if (window != nil) return window;
  window = [[AstryxChromeWindow alloc] initWithWindowScene:scene];
  window.windowLevel = UIWindowLevelNormal + 2;
  window.backgroundColor = UIColor.clearColor;
  window.accessibilityIdentifier = @"preview-nub-window";
  AstryxChromeRootController *root = [AstryxChromeRootController new];
  root.chromeWindow = window;
  window.rootViewController = root;
  window.hidden = YES;  // shown while it holds something (updateVisibility)
  // Held by its scene; goes with it (a scene's associated objects are released when the scene is).
  objc_setAssociatedObject(scene, AstryxChromeWindowKey, window, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  return window;
}

void AstryxNoteProjectWindowShown(AstryxProjectWindow *window, BOOL shown)
{
  UIWindowScene *scene = window.windowScene;
  if (scene == nil) return;
  if (shown) {
    objc_setAssociatedObject(scene, AstryxShownProjectKey, window, OBJC_ASSOCIATION_ASSIGN);
  } else if (objc_getAssociatedObject(scene, AstryxShownProjectKey) == window) {
    objc_setAssociatedObject(scene, AstryxShownProjectKey, nil, OBJC_ASSOCIATION_ASSIGN);
  }
  [AstryxExistingChromeWindowForScene(scene) updateVisibility];
  AstryxChromeSetNeedsSystemBarsUpdate(scene);
}

void AstryxChromeBeginBlocking(AstryxChromeWindow *chrome)
{
  [chrome beginBlocking];
}

void AstryxChromeEndBlocking(AstryxChromeWindow *chrome)
{
  [chrome endBlocking];
}

void AstryxChromeSetNeedsSystemBarsUpdate(UIWindowScene *scene)
{
  AstryxChromeWindow *chrome = AstryxExistingChromeWindowForScene(scene);
  UIViewController *root = chrome.hidden ? nil : chrome.rootViewController;
  if (root == nil) return;
  [root setNeedsStatusBarAppearanceUpdate];
  [root setNeedsUpdateOfHomeIndicatorAutoHidden];
  [root setNeedsUpdateOfScreenEdgesDeferringSystemGestures];
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  if (@available(iOS 27.1, *)) [root setNeedsUpdateOfVerticalBarConfiguration];
#endif
}

AstryxProjectWindow *AstryxShownProjectWindowForScene(UIWindowScene *scene)
{
  if (scene == nil) return nil;
  AstryxProjectWindow *window = objc_getAssociatedObject(scene, AstryxShownProjectKey);
  // Assigned, so checked against the scene's live windows (a released window is never answered).
  for (UIWindow *candidate in scene.windows) {
    if (candidate == window && !candidate.hidden) return window;
  }
  return nil;
}

UIViewController *AstryxAppPresenterOverProject(UIWindow *window)
{
  UIWindowScene *scene = window.windowScene;
  if (AstryxShownProjectWindowForScene(scene) == nil) return nil;
  AstryxChromeWindow *chrome = AstryxChromeWindowForScene(scene);
  chrome.hidden = NO;  // a project shows, so the chrome does (updateVisibility agrees)
  UIViewController *top = chrome.rootViewController;
  while (top.presentedViewController != nil && !top.presentedViewController.isBeingDismissed) top = top.presentedViewController;
  return top;
}

NSUInteger AstryxVisibleProjectWindowCount(UIWindowScene *scene)
{
  NSUInteger count = 0;
  for (UIWindow *window in scene.windows) {
    if ([window isKindOfClass:AstryxProjectWindow.class] && !window.hidden) count++;
  }
  return count;
}

static void AstryxCollectControllers(UIViewController *controller, NSMutableArray<UIViewController *> *into)
{
  if (controller == nil || [into containsObject:controller]) return;
  [into addObject:controller];
  for (UIViewController *child in controller.childViewControllers) AstryxCollectControllers(child, into);
  AstryxCollectControllers(controller.presentedViewController, into);
}

NSArray<NSString *> *AstryxWindowCrossings(UIWindowScene *scene)
{
  NSMutableArray<NSString *> *crossings = [NSMutableArray array];
  for (UIWindow *window in scene.windows) {
    BOOL projectWindow = [window isKindOfClass:AstryxProjectWindow.class];
    NSMutableArray<UIViewController *> *controllers = [NSMutableArray array];
    AstryxCollectControllers(window.rootViewController, controllers);
    for (UIViewController *controller in controllers) {
      if (projectWindow) {
        if (AstryxIsPresentedForApp(controller)) {
          [crossings addObject:[NSString stringWithFormat:@"app controller %@ in a project window", NSStringFromClass(controller.class)]];
        }
      } else if (AstryxBoundaryForController(controller) != nil) {
        [crossings addObject:[NSString stringWithFormat:@"project controller %@ in %@", NSStringFromClass(controller.class), NSStringFromClass(window.class)]];
      }
    }
  }
  return crossings;
}
