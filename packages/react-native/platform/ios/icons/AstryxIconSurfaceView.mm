// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxIconSurfaceView: one UIImageView drawing a theme icon mask (the library's PNG masks) for the library's Icon, in
// the view's first frame when the mask is at hand (src/specs/AstryxIconViewNativeComponent.ts says why Image is not).
// It knows no engine: props arrive through the generated seam (AstryxIconViewHost), changed ones only, then
// didUpdateProps; React Native's component view (AstryxIconView.mm) is one engine that hosts it.
//
// - didUpdateProps: a mask in AstryxIconCache, in the app bundle, on disk or in a data: URI is set right there, before
//   the engine's frame; an http(s) mask (a development server) is asked of the cache, which fetches it once and calls
//   back on the main queue — the view is empty until then, but only the first time per process.
// - A URI (or scale) that changes while a fetch is out: the late image for the old one is dropped (`_generation`).
// - Tint: the mask is a template image; the colour is the image view's tintColor (the label colour when unset). An
//   engine with dynamic colours sets `tintUIColor`. Mirroring flips the image view.
// - The view takes no touches and is not an accessibility element: the engine's props name a labelled icon.
// - Reuse: prepareForReuse clears the image and the URI.
// - A sealed Preview project's mask (`astryx-sealed://`, contract e2) comes from that project's own in-memory files
//   (the registry's `sealedAssetData`, the Preview pod's), never fetched and never put in the shared cache.
// - Preview boundary: a view a Preview project's runtime mounted (its namespace from core's registry, the Preview
//   package's namespaceForView resolver, asked about `ownerView` when the engine wraps this view) draws local masks
//   only — bundled, file or data: URIs. A remote (http/https) mask draws nothing and is logged once per process: no
//   request leaves through an icon (a project under `network: block` included), and the app's cached masks are not
//   served to a project. The app's runtime (no resolver, or no project owns the view) keeps every source, a development
//   server's assets included.
#import "AstryxIconSurfaceView.h"

#import "AstryxIconCache.h"
#import "../AstryxLogRedaction.h"
#import "../AstryxPlatformRegistry.h"
#import "AstryxSeamColor.h"
#import <os/log.h>

/** The Preview project namespace `view` belongs to (the Preview package's resolver in core's registry), or nil. */
static NSString *_Nullable AstryxProjectNamespaceOfView(UIView *view)
{
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  return resolve != nil ? resolve(view) : nil;
}

/** One log line per process the first time a project's view is refused a remote mask (main queue). */
static void AstryxLogRemoteMaskRefused(NSString *uri)
{
  static BOOL logged = NO;
  if (logged) return;
  logged = YES;
  os_log_error(os_log_create("org.astryx.platform", "icons"), "a Preview project's icon view draws only masks it may read (no remote mask, no file outside the project's); %{public}@ (and any later) draws nothing", AstryxLogURL(uri));
}

@implementation AstryxIconSurfaceView {
  UIImageView *_imageView;
  NSString *_uri;
  double _scale;
  AstryxSeamOptionalColor _tintColorProp;
  UIColor *_tintUIColor;
  BOOL _mirrored;
  /** `uri` or `scale` changed since the last load: didUpdateProps loads once for both. */
  BOOL _sourceChanged;
  NSUInteger _generation;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _imageView = [[UIImageView alloc] initWithFrame:self.bounds];
    _imageView.contentMode = UIViewContentModeScaleAspectFit;
    _imageView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _imageView.isAccessibilityElement = NO;
    [self addSubview:_imageView];
    // A glyph: touches go to the views around it (an engine's own hit testing, such as pointer events, sees no target here).
    self.userInteractionEnabled = NO;
  }
  return self;
}

#pragma mark AstryxIconViewHost

- (NSString *)uri
{
  return _uri;
}

- (void)setUri:(NSString *)uri
{
  _uri = [uri copy];
  _sourceChanged = YES;
}

- (double)scale
{
  return _scale;
}

- (void)setScale:(double)scale
{
  _scale = scale;
  _sourceChanged = YES;
}

- (AstryxSeamOptionalColor)tintColorProp
{
  return _tintColorProp;
}

- (void)setTintColorProp:(AstryxSeamOptionalColor)tintColorProp
{
  _tintColorProp = tintColorProp;
  [self applyTint:AstryxSeamOptionalUIColor(tintColorProp)];
}

- (BOOL)mirrored
{
  return _mirrored;
}

- (void)setMirrored:(BOOL)mirrored
{
  _mirrored = mirrored;
  _imageView.transform = mirrored ? CGAffineTransformMakeScale(-1, 1) : CGAffineTransformIdentity;
}

/** A URI (or scale) change loads once; a late image for the previous one is dropped (`_generation`). */
- (void)didUpdateProps
{
  if (!_sourceChanged) return;
  _sourceChanged = NO;
  _generation += 1;
  [self loadWithScale:_scale];
}

#pragma mark Engine extras

- (UIColor *)tintUIColor
{
  return _tintUIColor;
}

- (void)setTintUIColor:(UIColor *)tintUIColor
{
  _tintUIColor = [tintUIColor copy];
  [self applyTint:tintUIColor];
}

- (void)prepareForReuse
{
  _uri = nil;
  _scale = 0;
  _sourceChanged = NO;
  _generation += 1;
  _imageView.image = nil;
}

#pragma mark Drawing

/** The mask's tint: the colour, else the label colour. */
- (void)applyTint:(nullable UIColor *)color
{
  _imageView.tintColor = color ?: UIColor.labelColor;
}

- (void)loadWithScale:(CGFloat)scale
{
  if (_uri == nil) {
    _imageView.image = nil;
    return;
  }
  NSString *uri = _uri;
  UIView *owner = _ownerView ?: self;
  // A sealed Preview project's mask (contract e2: `astryx-sealed://project/<path>`, its opaque script URL's assets):
  // only from that project's own in-memory files through the Preview pod's lookup, never a fetch, and never stored in
  // the shared cache (another runtime must not be served it). Any other runtime, or a file the project lacks: nothing.
  if ([uri rangeOfString:@"astryx-sealed:" options:NSAnchoredSearch | NSCaseInsensitiveSearch].location != NSNotFound) {
    NSString *ns = AstryxProjectNamespaceOfView(owner);
    AstryxSealedAssetData lookup = AstryxPlatformRegistry.shared.sealedAssetData;
    NSURL *url = [NSURL URLWithString:uri];
    NSData *data = ns != nil && lookup != nil && url != nil ? lookup(ns, url) : nil;
    UIImage *image = data != nil ? [UIImage imageWithData:data scale:scale > 0 ? scale : 1] : nil;
    _imageView.image = [image imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
    return;
  }
  if (![AstryxIconCache mayLoadURI:uri inNamespace:AstryxProjectNamespaceOfView(owner)]) {
    _imageView.image = nil;
    AstryxLogRemoteMaskRefused(uri);
    return;
  }
  NSUInteger generation = _generation;
  __weak AstryxIconSurfaceView *weakSelf = self;
  // Synchronous for a cached, bundled, on-disk or data: mask (the completion runs before this returns); otherwise the
  // image view stays empty until the one fetch lands.
  [[AstryxIconCache shared] loadURI:uri scale:scale completion:^(UIImage *_Nullable image) {
    AstryxIconSurfaceView *strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_generation != generation) return;
    strongSelf->_imageView.image = image;
  }];
}

@end
