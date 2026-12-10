// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVerticalBar: the system's vertical bar (iOS 27.1: iPhone Duo and other windows that resize while the app runs)
// as the navigation hosts read and report it. The truth is UIKit's trait `verticalBarEdge`, read in the layout pass
// that measures a screen's safe area and reported with the screen's insets as `none` | `leading` | `trailing`; below
// iOS 27.1 (or built with an older SDK) it is `none`. Whether one bar is vertical right now is that bar's own geometry
// (taller than wide), never an orientation. See docs/architecture/duo-readiness.md.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

typedef NS_ENUM(NSInteger, AstryxVerticalBarEdge) {
  /** The system places no vertical bar in this context (or the OS predates it). */
  AstryxVerticalBarEdgeNone = 0,
  AstryxVerticalBarEdgeLeading,
  AstryxVerticalBarEdgeTrailing,
};

/** The edge where the system places the vertical bar in `traits`' context; none where it places none (a disabled
 *  controller's bars are horizontal and read none: the trait follows the placement, measured on the iPhone Duo; a bar
 *  hidden for the moment keeps its edge, per the SDK). */
AstryxVerticalBarEdge AstryxVerticalBarEdgeOf(UITraitCollection *_Nullable traits);

/** The event value for an edge: `none`, `leading`, `trailing`. */
NSString *AstryxVerticalBarEdgeName(AstryxVerticalBarEdge edge);

/** Whether a bar laid out `width` × `height` points is vertical: taller than wide (its geometry, never an orientation). */
bool AstryxBarIsVertical(double width, double height);

/** Tells UIKit `controller`'s preferred vertical bar behaviour may have changed (iOS 27.1; nothing below). */
void AstryxVerticalBarConfigurationDidChange(UIViewController *_Nullable controller);

/** Lays `controller`'s view out again whenever the traits deciding the vertical bar's edge change (iOS 27.1; the edge can
 *  flip with no size change, and the hosts read it in their layout pass). Call once, from viewDidLoad. */
void AstryxVerticalBarObserveEdge(UIViewController *_Nullable controller);

/** Debug log of what a screen host reported (subsystem `org.astryx.exploration.platform`, category `insets`): the
 *  simulator measurements window profiles are built from. `kind`: `stack` or `tab`. */
void AstryxVerticalBarLogReport(NSString *kind, NSString *routeKey, CGSize size, UIEdgeInsets insets, AstryxVerticalBarEdge edge);

NS_ASSUME_NONNULL_END
