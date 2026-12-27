// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The gesture owners' questions for the native interaction primitives and the navigation
// stack (a public header of the core pod, Objective-C only, so the controls package's swipe row, drag snap and zoom
// pager and the navigation capability's back-swipe gate can ask them). See AstryxGestureOwnerView.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether a drag that began on `touched` (the view the touch hit) and has moved by `translation` belongs to a gesture
 * owner inside `container` (between `touched` and `container`, `container` excluded): an AstryxGestureOwnerView in owner
 * mode whose recognizer began for this touch, or that is still deciding and owns that direction. The native interaction
 * primitives (drag-and-snap, swipe row, zoomable pager) ask it before their pan begins, so an inner owner — a vertical
 * Slider in a sheet, a horizontal one in a swipe row — keeps its drag. Main thread.
 */
FOUNDATION_EXTERN BOOL AstryxInnerGestureOwnerClaims(UIView *_Nullable touched, UIView *container, CGPoint translation);

/**
 * When the back gesture may begin on a drag that starts in a view (the library's `backGesture`). Horizontal scroll views
 * that declare nothing are `AtLeadingEdge`.
 */
typedef NS_ENUM(NSInteger, AstryxBackSwipe) {
  /** A drag toward the back direction (trailing; left under RTL) goes to the back gesture. */
  AstryxBackSwipeAlways = 0,
  /** It goes to the back gesture only while the scroll view shows its leading edge (a view that does not scroll: Always). */
  AstryxBackSwipeAtLeadingEdge = 1,
  /** The view keeps every horizontal drag (the leading screen-edge strip stays the back swipe's). */
  AstryxBackSwipeNever = 2,
};

/** No declaration between the touched view and the container. */
static const NSInteger AstryxBackSwipeUndeclared = -1;

/**
 * The `backGesture` declared by the innermost AstryxGestureOwnerView from `touched` up to `container` (inclusive), as an
 * AstryxBackSwipe value, or AstryxBackSwipeUndeclared. Read once per touch by the stack's back-swipe gate. Main thread.
 */
FOUNDATION_EXTERN NSInteger AstryxDeclaredBackGesture(UIView *_Nullable touched, UIView *container);

/** The `name` of the navigation stack's per-screen back-swipe gate recognizer. */
FOUNDATION_EXTERN NSString *const AstryxBackSwipeGateName;

/**
 * Whether a back-swipe gate sits on `view` or one of its ancestors: the stack screen's gate then alone decides, per
 * touch, whether a drag on a horizontal scroll view scrolls or goes back, so the scroll-releasing helpers (a
 * `releasesScroll` gesture owner, AstryxScrollEdgeRelease) leave that decision to it. Main thread.
 */
FOUNDATION_EXTERN BOOL AstryxIsUnderBackSwipeGate(UIView *_Nullable view);

NS_ASSUME_NONNULL_END
