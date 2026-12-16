// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxSurfacePresenter.h"
#import "AstryxViewControllerBoundary.h"
#import "AstryxSceneWindows.h"
#import "AstryxPlatformRegistry.h"

#import <React/RCTAssert.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
#import <React/UIView+React.h>
#import <os/log.h>

/** Debug-level log of how a root tag resolved (subsystem org.astryx.platform, category presentation). */
static os_log_t AstryxPresentationLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "presentation");
  });
  return log;
}

UIViewController *AstryxTopPresenter(UIViewController *base)
{
  UIViewController *top = base;
  while (top.presentedViewController != nil && !top.presentedViewController.isBeingDismissed) {
    top = top.presentedViewController;
  }
  return top;
}

UIViewController *AstryxTopPresenterWithinBoundary(UIViewController *base, BOOL *blocked)
{
  return AstryxTopPresenterForOwner(base, AstryxBoundaryForController(base), blocked);
}

UIViewController *AstryxTopPresenterForOwner(UIViewController *base, UIViewController *boundary, BOOL *blocked)
{
  if (blocked != NULL) *blocked = NO;
  if (boundary == nil) return AstryxTopPresenter(base);
  UIViewController *top = base;
  while (top.presentedViewController != nil && !top.presentedViewController.isBeingDismissed) {
    UIViewController *next = top.presentedViewController;
    // Something the app presented (its consent alert, its menu) is above: nothing inside the boundary presents over it
    // (a project's sheet must never cover, or pose as, the app's own prompt). The caller waits or refuses.
    if (AstryxBoundaryForController(next) != boundary) {
      os_log(AstryxPresentationLog(), "a presentation inside a view-controller boundary waits: %{public}@ (not the boundary's) is on top",
             NSStringFromClass(next.class));
      if (blocked != NULL) *blocked = YES;
      return nil;
    }
    top = next;
  }
  return top;
}

UIViewController *AstryxPresenterForViewWithinBoundary(UIView *view, BOOL *blocked)
{
  if (blocked != NULL) *blocked = NO;
  if (view == nil || view.window == nil) return nil;
  UIViewController *page = view.reactViewController ?: view.window.rootViewController;
  return AstryxTopPresenterWithinBoundary(page, blocked);
}

UIViewController *AstryxPresenterForView(UIView *view)
{
  return AstryxPresenterForViewWithinBoundary(view, NULL);
}

static BOOL AstryxIsProjectNamespace(NSString *_Nullable ns)
{
  return ns != nil && ![ns isEqualToString:@"app"];
}

UIViewController *AstryxPresenterForSurfaceInNamespace(RCTViewRegistry *registry, NSNumber *rootTag, NSString *ns, UIViewController *__autoreleasing *owner)
{
  RCTAssertMainQueue();
  if (owner != NULL) *owner = nil;
  BOOL project = AstryxIsProjectNamespace(ns);
  if (registry != nil && rootTag != nil && rootTag.integerValue > 0) {
    UIView *root = [registry viewForReactTag:rootTag];
    // The app's runtime while a project's window shows on its scene: from the host's chrome window, above the project
    // (never into the project's window, never invisibly under it).
    UIViewController *overProject = project ? nil : AstryxAppPresenterOverProject(root.window);
    if (overProject != nil) return overProject;
    // The owner is the asking runtime's: a project's surface sits in its boundary; without one it presents nothing.
    UIViewController *boundary = project ? AstryxBoundaryForView(root) : nil;
    if (project && boundary == nil) {
      os_log(AstryxPresentationLog(), "a project presentation outside its view-controller boundary is refused");
      return nil;
    }
    BOOL blocked = NO;
    UIViewController *presenter = AstryxPresenterForViewWithinBoundary(root, &blocked);
    if (presenter != nil) {
      os_log_debug(AstryxPresentationLog(), "surface %ld: presenting from %{public}@", (long)rootTag.integerValue, NSStringFromClass(presenter.class));
      if (owner != NULL) *owner = boundary;
      return presenter;
    }
    if (blocked) return nil;
    os_log_debug(AstryxPresentationLog(), "surface %ld: %{public}s", (long)rootTag.integerValue, root == nil ? "no root view" : "root view in no window");
  }
  // A project runtime (any namespace but the app's) never falls back to the window's top-most controller: that walk
  // would cross the Preview boundary and could present over the app's own prompts.
  if (project) {
    os_log(AstryxPresentationLog(), "a project presentation without its surface's controller is refused");
    return nil;
  }
  // The key window may be a project's (it is while the project shows): the app's runtime presents above it instead.
  return AstryxAppPresenterOverProject(RCTKeyWindow()) ?: RCTPresentedViewController();
}

UIViewController *AstryxPresentationOwnerForView(UIView *view, BOOL *refuse)
{
  if (refuse != NULL) *refuse = NO;
  AstryxNamespaceForView namespaceForView = AstryxPlatformRegistry.shared.namespaceForView;
  NSString *ns = view != nil && namespaceForView != nil ? namespaceForView(view) : nil;
  if (ns != nil && !AstryxIsProjectNamespace(ns)) return nil;
  // No answer from the resolver (a view its runtime's registry does not hold): failing closed, a view in a project's
  // window, under its boundary or inside a project host view is the project's; a lookup miss never makes a project's
  // presentation the app's.
  if (ns == nil && (view == nil || !AstryxViewBelongsToProject(view))) return nil;
  UIViewController *boundary = AstryxBoundaryForView(view);
  if (boundary == nil && refuse != NULL) *refuse = YES;
  return boundary;
}

UIViewController *AstryxPresenterForSurface(RCTViewRegistry *registry, NSNumber *rootTag)
{
  return AstryxPresenterForSurfaceInNamespace(registry, rootTag, nil, NULL);
}
