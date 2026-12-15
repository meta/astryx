// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNavigationIcon: the bar items' icons. The router resolves an Astryx glyph name to its SF Symbol where
// one exists (src/navigation/chrome/symbols.ts sends `{sf, glyph}`), so `glyph` alone is a name without a platform symbol:
// tried as an SF Symbol name, else drawn only when it is one or two characters (an emoji or a letter, tinted like a
// symbol) — a longer glyph NAME draws nothing rather than its letters (the item then shows its title or label).
//
// Image URIs go through core's AstryxIconCache — never a fetch or file read of this file's own — so a bar item keeps the
// Preview boundary every other icon keeps: a Preview project's screen draws a bundled name, data:, or a file it may read,
// and no remote image (no request, no answer from the app's cache); the app's runtime may draw any. Remote images use the
// cache's ephemeral session (status 200 only; redacted logs) and are shared with the app's other icons.
#import "AstryxNavigationIcon.h"

#import <AstryxPlatform/AstryxIconCache.h>
#import <AstryxPlatform/AstryxVectorImage.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>

NSString *const AstryxNavigationUnresolvedProject = @"preview-unresolved";

NSString *AstryxNavigationRuntimeNamespace(UIView *view)
{
  if (view == nil) return nil;
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  NSString *ns = resolve != nil ? resolve(view) : nil;
  if (ns != nil) return ns;
  // Defence in depth: the registry missed (a draining project's evicted registry, or a view the lookup does not know),
  // but the view is inside a project host view: load as a project that may read no file, never as the app.
  Class previewHost = NSClassFromString(@"AstryxPreviewHostView");
  if (previewHost == Nil) return nil;
  for (UIView *ancestor = view.superview; ancestor != nil; ancestor = ancestor.superview) {
    if ([ancestor isKindOfClass:previewHost]) return AstryxNavigationUnresolvedProject;
  }
  return nil;
}

static UIImage *AstryxNavigationFit(UIImage *image, CGFloat maxSide)
{
  if (image == nil || maxSide <= 0) return image;
  CGSize size = image.size;
  CGFloat side = MAX(size.width, size.height);
  if (side <= maxSide || side <= 0) return image;
  CGFloat scale = maxSide / side;
  CGSize fitted = CGSizeMake(round(size.width * scale), round(size.height * scale));
  UIImage *drawn = [[[UIGraphicsImageRenderer alloc] initWithSize:fitted format:[UIGraphicsImageRendererFormat preferredFormat]]
      imageWithActions:^(UIGraphicsImageRendererContext *context) {
        [image drawInRect:CGRectMake(0, 0, fitted.width, fitted.height)];
      }];
  return [drawn imageWithRenderingMode:image.renderingMode];
}

/** At most two composed characters (an emoji, a letter or two): drawn as a template image; anything longer: nil. */
static UIImage *AstryxNavigationGlyph(NSString *glyph)
{
  if (glyph.length == 0) return nil;
  __block NSUInteger characters = 0;
  [glyph enumerateSubstringsInRange:NSMakeRange(0, glyph.length)
                            options:NSStringEnumerationByComposedCharacterSequences
                         usingBlock:^(NSString *substring, NSRange range, NSRange enclosing, BOOL *stop) {
                           characters += 1;
                           if (characters > 2) *stop = YES;
                         }];
  if (characters > 2) return nil;
  UIFont *font = [UIFont systemFontOfSize:17 weight:UIFontWeightSemibold];
  NSDictionary *attributes = @{NSFontAttributeName: font, NSForegroundColorAttributeName: UIColor.blackColor};
  CGSize measured = [glyph sizeWithAttributes:attributes];
  CGSize size = CGSizeMake(ceil(measured.width), ceil(measured.height));
  if (size.width <= 0 || size.height <= 0) return nil;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:size] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [glyph drawAtPoint:CGPointZero withAttributes:attributes];
  }];
  return [image imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
}

CGFloat AstryxNavigationImageScale(NSString *uri)
{
  NSString *name = [[NSURL URLWithString:uri].path ?: uri stringByDeletingPathExtension];
  if ([name hasSuffix:@"@3x"]) return 3;
  if ([name hasSuffix:@"@2x"]) return 2;
  return 1;
}

UIImage *AstryxNavigationIconImage(NSString *sf, NSString *glyph, NSString *uri, NSString *scene, CGFloat maxSide, CGFloat displayScale, NSString *ns, void (^remote)(UIImage *loaded))
{
  UIImage *image = sf.length > 0 ? [UIImage systemImageNamed:sf] : nil;
  if (image == nil && uri.length > 0 && [AstryxIconCache mayLoadURI:uri inNamespace:ns]) {
    CGFloat scale = AstryxNavigationImageScale(uri);
    AstryxIconCache *cache = AstryxIconCache.shared;
    image = AstryxNavigationFit([cache cachedImageForURI:uri scale:scale], maxSide);
    if (image == nil) {
      // Synchronous for a bundled, on-disk or data: image (the completion runs before this returns); a remote one
      // arrives later on the main queue.
      __block BOOL returned = NO;
      __block UIImage *now = nil;
      void (^done)(UIImage *) = remote != nil ? [remote copy] : nil;
      [cache loadURI:uri
               scale:scale
          completion:^(UIImage *_Nullable loaded) {
            UIImage *fitted = AstryxNavigationFit(loaded, maxSide);
            if (!returned) {
              now = fitted;
            } else if (fitted != nil && done != nil) {
              done(fitted);
            }
          }];
      returned = YES;
      image = now;
    }
  }
  // A built-in glyph's drawing (the router sends it for a glyph without an SF Symbol): drawn at the bar's size, template,
  // at the owning view's display scale (0: the renderer's preferred format).
  if (image == nil && scene.length > 0 && maxSide > 0) image = AstryxVectorImageFromScene(scene, CGSizeMake(maxSide, maxSide), displayScale);
  if (image == nil && glyph.length > 0) image = [UIImage systemImageNamed:glyph] ?: AstryxNavigationGlyph(glyph);
  return image;
}
