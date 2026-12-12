// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A `VectorScene` drawn into a UIImage, for native surfaces that take an image rather
// than a view: the navigation hosts' bar items (a built-in icon's glyph where the glyph has no SF Symbol; vector icons
// replace the PNG masks, DECISIONS). One drawer: the scene goes through the same reader and CoreGraphics drawing as the
// `NativeVectorView` the library's `Icon` shows, offscreen, so a glyph in a bar and the same glyph in content match.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * `json` (a `VectorScene`, wire version 1 or 2) drawn into a template image of `size` points at `scale` pixels per
 * point (0: the preferred format's — pass the owning view's `traitCollection.displayScale`), the scene's `fit` placing
 * its box in that size as the view would; nil when the scene does not read, is empty, or the size is not positive. A
 * template image: the bar tints it by coverage, so the scene's own colours do not survive — only its shapes do. Main
 * thread (it draws through a UIView offscreen).
 */
FOUNDATION_EXTERN UIImage *_Nullable AstryxVectorImageFromScene(NSString *_Nullable json, CGSize size, CGFloat scale);

/**
 * The long side, in points, of the Large Content Viewer image an `AstryxVectorView` with `isLargeContentImage` draws
 * (revision 2): larger than any bar glyph, so the system HUD scales it down (`scalesLargeContentImage`) rather than up.
 */
static const CGFloat AstryxLargeContentImageSide = 72;

NS_ASSUME_NONNULL_END
