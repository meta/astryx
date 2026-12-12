// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Icon data → UIImage for the navigation hosts' bar items: `{sf, glyph,
// image, scene}` — an SF Symbol, an Astryx glyph name, an image URI, the glyph's drawing as a `VectorScene` JSON (stack
// screen revision 8, tab screen revision 3). See AstryxNavigationIcon.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * The image for an icon, available now: `sf` as an SF Symbol; else `image` through core's icon cache (AstryxIconCache:
 * the Preview boundary for the runtime namespace `ns` — nil or `app` for the app — then the cache, a bundled name, a file
 * the namespace may read or a data: URI, decoded as a template image at the URI's @2x/@3x scale, else 1), fitted to
 * `maxSide` points; else `scene` (a built-in glyph's drawing, a `VectorScene` JSON the router sends for a glyph with
 * no SF Symbol) drawn `maxSide` square at `displayScale` pixels per point (the owning view's
 * `traitCollection.displayScale`; 0 for the renderer's preferred format) as a template image through core's vector
 * drawer (AstryxVectorImageFromScene; path data from the host's own JavaScript, so no boundary applies); else `glyph`
 * as an SF Symbol name, else — when it
 * is at most two characters (an emoji, a letter) — drawn as a template image. nil when none applies, or while an
 * http(s) image loads: `remote` (if given) is then called on the main queue with the loaded, fitted image (not when the
 * load fails or is refused).
 */
FOUNDATION_EXTERN UIImage *_Nullable AstryxNavigationIconImage(NSString *_Nullable sf,
                                                              NSString *_Nullable glyph,
                                                              NSString *_Nullable image,
                                                              NSString *_Nullable scene,
                                                              CGFloat maxSide,
                                                              CGFloat displayScale,
                                                              NSString *_Nullable ns,
                                                              void (^_Nullable remote)(UIImage *loaded));

/**
 * The runtime namespace a navigation view loads its icons for: the registry's (a Preview project's, nil for the app's);
 * when the registry has none but the view sits inside a project host view, a project namespace no file belongs to
 * (`AstryxNavigationUnresolvedProject`): a lookup miss never gives a project's view the app's access.
 */
FOUNDATION_EXTERN NSString *_Nullable AstryxNavigationRuntimeNamespace(UIView *_Nullable view);

/** The namespace a project view whose namespace could not be resolved loads its icons for (project rules, no files). */
FOUNDATION_EXTERN NSString *const AstryxNavigationUnresolvedProject;

/** The image URI's scale: 3 for an `@3x` name, 2 for `@2x`, else 1. */
FOUNDATION_EXTERN CGFloat AstryxNavigationImageScale(NSString *uri);

NS_ASSUME_NONNULL_END
