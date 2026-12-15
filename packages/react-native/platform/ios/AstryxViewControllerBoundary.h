// Copyright (c) Meta Platforms, Inc. and affiliates.

// View-controller boundaries : a controller that marks the edge of a nested React Native
// runtime's controller tree — the Preview pod's AstryxPreviewContainerController around a project's surface. Every upward
// walk the platform makes from a view or a controller (a stack or tabs host looking for its parent, the gesture owner
// collecting enclosing back swipes, the content-pop check, the status bar and home indicator forwarding, a presenter
// looking for the top of the presentation stack) stops at a boundary, so nothing inside one reaches the app's own
// controllers, gestures, status bar or presentations.
//
// Presented controllers carry an explicit OWNER, decided by the runtime that asked for the presentation — never by the
// controller it was presented from (inheriting the presenter's boundary handed the app's
// consent alert, presented over a project's sheet, to the project):
// - a project runtime's presentation is marked for the project's boundary (AstryxPresentForOwner with the boundary of the
//   requesting surface);
// - the app's are marked app-owned (AstryxMarkPresentedForApp); an app-owned mark is never overwritten, and a controller
//   under it is never inside a boundary;
// - an unmarked presented controller counts as the app's (nothing inside a boundary presents over it).
//
// The core replaces no UIKit method: nothing here observes a presentation it was not handed. A host that runs another
// runtime's surface (the Preview pod) keeps that surface's presentations to itself by where it puts the surface (the
// root of the surface's own window) and tears them down from there.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** A controller conforming to this marks a boundary. */
@protocol AstryxViewControllerBoundary <NSObject>
@end

/** The nearest view controller above `view` on its responder chain (a boundary is a controller like any other). */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxEnclosingViewController(UIView *_Nullable view);

/** Whether `controller` itself is a boundary. */
FOUNDATION_EXPORT BOOL AstryxIsViewControllerBoundary(UIViewController *_Nullable controller);

/** Whether `responder` is a boundary controller: a responder-chain walk stops (breaks) there. */
static inline BOOL AstryxResponderIsViewControllerBoundary(UIResponder *_Nullable responder)
{
  return [responder conformsToProtocol:@protocol(AstryxViewControllerBoundary)];
}

/**
 * The boundary `controller` sits in: itself when it is one, else the first boundary up its parent chain, or the boundary
 * a controller on that chain was presented for. nil for the app's own controllers, and at once for anything at or under an
 * app-owned presentation.
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxBoundaryForController(UIViewController *_Nullable controller);

/** The boundary `view` sits in (its enclosing controller's), or nil. */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxBoundaryForView(UIView *_Nullable view);

/**
 * One step of a parent walk: `controller`'s parent, or nil when `controller` is a boundary (the walk stops there) or a
 * marked presentation (its presenting chain is not its parent).
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxParentControllerWithinBoundary(UIViewController *controller);

/** Marks `presented` as the app's: never inside a boundary, never re-marked. */
FOUNDATION_EXPORT void AstryxMarkPresentedForApp(UIViewController *presented);

/** Whether `presented` carries the app-owned mark. */
FOUNDATION_EXPORT BOOL AstryxIsPresentedForApp(UIViewController *_Nullable presented);

/**
 * Marks `presented` as shown for `boundary` (and records it, AstryxPresentedControllersForBoundary) unless it already
 * carries a mark: an app-owned or another boundary's mark is never overwritten. A nil boundary marks nothing. Such a
 * controller never captures the app's status bar.
 */
FOUNDATION_EXPORT void AstryxMarkPresentedForBoundary(UIViewController *presented, UIViewController *_Nullable boundary);

/** The live controllers marked for `boundary`, in the order they were marked. */
FOUNDATION_EXPORT NSArray<UIViewController *> *AstryxPresentedControllersForBoundary(UIViewController *boundary);

/**
 * Records once per presentation where UIKit put a presentation made for a Preview project: the presenting controller,
 * the presentation container view's superview chain, and what was presented already. Diagnostics only.
 */
FOUNDATION_EXPORT void AstryxLogPresentationPlacement(UIViewController *presented, NSString *who);

/**
 * Presents `controller` from `presenter` for `owner`: the boundary of the runtime that asked (a project's), or nil for
 * the app's runtime (app-owned).
 */
FOUNDATION_EXPORT void AstryxPresentForOwner(UIViewController *presenter, UIViewController *controller, UIViewController *_Nullable owner, BOOL animated,
                                             void (^_Nullable completion)(void));

/**
 * AstryxPresentForOwner, telling the owner when it cannot present: asked for while a transition runs where it would go
 * (a picker leaving), it waits for it; then, if the presenter left the screen with no top to present on instead, or the
 * owner (a project's boundary) went away meanwhile, nothing is presented and `failed` is called (a promise settles).
 */
FOUNDATION_EXPORT void AstryxPresentForOwnerOrFail(UIViewController *presenter, UIViewController *controller, UIViewController *_Nullable owner, BOOL animated,
                                                   void (^_Nullable completion)(void), void (^_Nullable failed)(void));

NS_ASSUME_NONNULL_END
