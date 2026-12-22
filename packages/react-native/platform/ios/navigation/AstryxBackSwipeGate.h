// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxBackSwipeGate: the per-screen recognizer that settles, for each touch, whether a horizontal scroll view or the
// back swipe (the navigation controller's edge and iOS 26 content pops) takes a drag — the navigation design §5.7.2.
// See AstryxBackSwipeGate.mm.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxGestureOwnerClaims.h> // AstryxBackSwipe: the policies a view declares (`backGesture`)

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether `scrollView` has a horizontal scroller's shape (a pager): content wider than its view and not taller by more
 * than a point (a seeded first layout can leave a fractional-point difference). The gate (which also requires scrolling
 * enabled) and the screen's own content-scroll-view lookup share it.
 */
FOUNDATION_EXTERN BOOL AstryxBackSwipeIsHorizontalShape(UIScrollView *scrollView);

@interface AstryxBackSwipeGate : UIGestureRecognizer
/** Installs the gate on a screen's root view for the navigation controller `navigation` returns (asked per touch). */
- (instancetype)initWithRoot:(UIView *)root navigation:(UINavigationController *_Nullable (^)(void))navigation;
- (instancetype)initWithTarget:(nullable id)target action:(nullable SEL)action NS_UNAVAILABLE;
/** The last decision, for the debug log: `none`, `edge`, `scroll`, `pop`, `vertical`. */
@property (nonatomic, readonly, copy) NSString *lastDecision;
@end

NS_ASSUME_NONNULL_END
