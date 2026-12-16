// Copyright (c) Meta Platforms, Inc. and affiliates.

// The view controller a module or view presents from (the proposal's §3.4, "surface root tag"): the calling surface's
// own controller, so a second React Native host (Astryx Preview's) or another window presents over itself rather than
// over whatever is top-most in the key window. Main queue only.
#import <UIKit/UIKit.h>

@class RCTViewRegistry;

NS_ASSUME_NONNULL_BEGIN

/** `base` and then each controller it presents (skipping one being dismissed): the top of that presentation stack. */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxTopPresenter(UIViewController *_Nullable base);

/**
 * AstryxTopPresenter for a `base` inside a view-controller boundary (a Preview project, AstryxViewControllerBoundary.h):
 * the walk goes only through controllers presented for that same boundary; when something else (the app's consent
 * alert, its menu) is on top it answers nil and sets `blocked`. Outside a boundary, AstryxTopPresenter.
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxTopPresenterWithinBoundary(UIViewController *_Nullable base, BOOL *_Nullable blocked);
/** The same walk for presentations owned by `boundary` (nil: the app's, AstryxTopPresenter), from any `base`. */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxTopPresenterForOwner(UIViewController *_Nullable base, UIViewController *_Nullable boundary, BOOL *_Nullable blocked);

/**
 * The controller to present from for `view`: its nearest view controller (the page holding it), else its window's
 * root, then the top of that stack (AstryxTopPresenterWithinBoundary). nil when the view is in no window, or (with
 * `blocked` set) when the app presented something above a view inside a boundary.
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxPresenterForViewWithinBoundary(UIView *_Nullable view, BOOL *_Nullable blocked);
FOUNDATION_EXPORT UIViewController *_Nullable AstryxPresenterForView(UIView *_Nullable view);

/**
 * AstryxPresenterForSurface for a module of runtime namespace `ns` (AstryxStorageNamespaceForModule): a project
 * runtime's request (any namespace but `app`) whose surface cannot be resolved, sits in no boundary, or is blocked, gets
 * nil — never the key window's top-most controller. `owner` gets who the presentation is for (AstryxPresentForOwner):
 * the project's boundary, or nil for the app's runtime.
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxPresenterForSurfaceInNamespace(RCTViewRegistry *_Nullable registry, NSNumber *_Nullable rootTag, NSString *_Nullable ns,
                                                                                    UIViewController *_Nullable __autoreleasing *_Nullable owner);

/**
 * Who a presentation asked for by `view` (a Fabric component view) is for: its runtime decides (the registry's
 * namespaceForView) — a project's boundary, or nil for the app's runtime. When the resolver has no answer the view is a
 * project's if AstryxViewBelongsToProject says so (failing closed). A project view in no boundary sets `refuse`.
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxPresentationOwnerForView(UIView *_Nullable view, BOOL *_Nullable refuse);

/**
 * The controller to present from for the surface `rootTag` (React Native's RootTagContext): its root view's
 * presenter (AstryxPresenterForView). Without a root tag, or one the registry does not know, the top-most controller
 * of the key window (RCTPresentedViewController(), the version 1 behaviour).
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxPresenterForSurface(RCTViewRegistry *_Nullable registry, NSNumber *_Nullable rootTag);

NS_ASSUME_NONNULL_END
