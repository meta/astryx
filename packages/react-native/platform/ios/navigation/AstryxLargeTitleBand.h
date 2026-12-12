// Copyright (c) Meta Platforms, Inc. and affiliates.

// The colour band behind an expanded large title on an opaque coloured bar (see AstryxExpandedBarIsTransparent in
// AstryxScreenLayoutRule.h): on iOS 26 the large title is drawn beneath the navigation bar's background, so the expanded
// bar is transparent and this band, in the screen's content scroll view, paints its colour instead. A UIScrollView is not
// a Fabric component view's mounting container (React Native mounts into its content container), so a subview of it is
// safe; nothing is ever inserted into a Fabric component view. Known gap: a screen without a registered content scroll
// view gets no band (its expanded bar shows what lies beneath: the screen's own background). Main queue only.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The band view (marked by its class, so a recycled view never carries a stray one unnoticed). */
@interface AstryxLargeTitleBandView : UIView
@end

/**
 * The band in `scrollView`: its first subview (below React Native's content container and a refresh control), from far
 * above the content (a pull-down never shows the page fill) down to the content's top (y 0), so it scrolls away with the
 * content under the collapsing title. Only a React Native scroll view (the UIScrollView of an RCTScrollViewComponentView)
 * gets one — never a web view's or another library's; nor a flipped (inverted list) one — the flip on it or on an
 * ancestor up to `screen`. Returns the band, or nil.
 */
FOUNDATION_EXPORT AstryxLargeTitleBandView *_Nullable AstryxPlaceScrollingLargeTitleBand(UIScrollView *scrollView, UIColor *color, UIView *_Nullable screen);

/** Removes the band from `view`'s direct subviews, if any. */
FOUNDATION_EXPORT void AstryxRemoveLargeTitleBand(UIView *_Nullable view);

NS_ASSUME_NONNULL_END
