// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollEdgeRelease: hands a swipe toward the trailing side to iOS 26+'s full-width back swipe (the navigation
// controller's interactiveContentPopGestureRecognizer) when a platform view's inner scroll view — a WKWebView's, a
// PDFView's — shows its leading edge. react-native-screens makes the content pop wait for a horizontal scroll view whose
// content overflows (RNSScreenStack); that scroll view's pan otherwise takes every horizontal drag (bouncing at the edge),
// so the back swipe never started on a wide web page or a zoomed PDF.
//
// A minimal recognizer on the host view decides at a few points of travel: a mostly horizontal drag toward the trailing
// side (right; left under RTL), with the scroll view at its leading edge and a content pop able to begin, fails the
// scroll view's pan for this touch (disable + re-enable; it rejoins from the next touch), so the waiting pop takes the
// drag — AstryxGestureOwnerView's releasesScroll mode, with the edge read from the scroll view itself. The scroll view's
// pan is made to wait for the recognizer with a stored relation (requireGestureRecognizerToFail:, made at touch-down):
// the delegate form alone was not honoured by WKScrollView / PDFScrollView on the iOS 26.2 simulator, whose pan was
// already Began on a fresh page when the recognizer decided (so the pop never started); a pan found already begun is
// cancelled the same way. The recognizer never begins (a begun recognizer of ours kept the pop from starting, as
// measured there); any other drag fails it at once and the scroll view scrolls.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * A navigation controller that owns its pops — the platform's stack host (navigation capability, the navigation design
 * §3.2) — answers for its content pop itself: AstryxContentPopCanBegin asks it instead of any delegate. Core names no
 * capability's code, so the stack host conforms and core only checks the protocol (`AstryxStackPopWouldBegin` in the
 * design note).
 */
@protocol AstryxPopGestureOwner <NSObject>
/** The content pop would begin for this touch: it exists and is enabled, there is a screen to pop to, no transition
 *  runs (prevent-remove and `gestureEnabled` already disabled it). Side-effect free. */
- (BOOL)astryx_contentPopWouldBeginForTouch:(nullable UITouch *)touch;
@end

/**
 * An enclosing navigation controller's iOS 26+ content pop is there, enabled, has a screen to pop to and — given the
 * touch — its delegate would let it receive that touch. react-native-screens refuses the pop in its delegate while
 * leaving it enabled (a screen with gestureEnabled false, a modal, or full-screen swipe off: RNSScreenStack
 * shouldReceiveTouch); `gestureRecognizer:shouldReceiveTouch:` is a pure query there (it reads the top screen's props),
 * unlike its should-begin method (which cancels touches in the parent), so only the former is asked — and only when
 * the delegate is the app's own (never UIKit's private one). Without a touch the delegate is not asked.
 *
 * The contract an enclosing stack must keep (whichever stack it is: today react-native-screens', and Astryx's own stack
 * once it lands): its pop recognizer's delegate answers `gestureRecognizer:shouldReceiveTouch:` without side effects,
 * from the top screen's state alone. A stack that cannot promise that should instead answer through an explicit
 * registry hook (a "would the pop begin" query beside AstryxGestureOwnerClaims), which replaces this delegate probe.
 *
 * The platform's stack host is such a stack: its navigation controller conforms to AstryxPopGestureOwner below and
 * answers the query itself.
 */
FOUNDATION_EXTERN BOOL AstryxContentPopCanBegin(UIView *view, UITouch *_Nullable touch);

/** Whether `scrollView` shows its leading edge (left; right under `rtl`), within half a point, read in its own drawn direction (a mirrored scroll view, as React Native draws one under right-to-left, counts from its visual leading edge). */
FOUNDATION_EXTERN BOOL AstryxScrollAtLeadingEdge(UIScrollView *scrollView, BOOL rtl);

/** Whether a drag that has moved by `travel` is the content pop's at a scroller showing its leading edge. */
FOUNDATION_EXTERN BOOL AstryxScrollReleasesToPop(UIScrollView *scrollView, CGPoint travel, BOOL rtl);

@interface AstryxScrollEdgeRelease : NSObject
/** Installs the hand-off on `host` for the scroll view `scrollView` returns (asked per touch: a view may replace it). */
- (instancetype)initWithHost:(UIView *)host scrollView:(UIScrollView *_Nullable (^)(void))scrollView;
- (instancetype)init NS_UNAVAILABLE;
/** Off: the recognizer takes no part (a scroll view that does not scroll). */
@property (nonatomic) BOOL enabled;
@end

NS_ASSUME_NONNULL_END
