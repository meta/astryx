// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPhotoThumbnailView: one photo library asset's picture (Fabric component AstryxPhotoThumbnailView, spec
// src/specs/photos/AstryxPhotoThumbnailViewNativeComponent.ts).
//
// - `assetId`: a PhotoKit local identifier. The view asks the shared thumbnail loader (AstryxPhotoAssets.h: one
//   PHCachingImageManager, one memory cache of decoded pictures keyed by asset and pixel size) for its laid-out size ×
//   the screen scale once it has a size; a cached picture shows in the same frame, else a quick degraded one and then
//   the final one. A new `assetId`, a size change or recycling cancels the request in flight. While the picture at a new
//   size decodes, the cell keeps the asset's picture it shows (a size change) or draws the asset's last picture at any
//   size (a reused cell given another asset), if one is held: a grid that changes its column count never shows empty
//   cells for photos it has drawn, the quick degraded picture does not replace that stand-in, and a cell never shows
//   another asset's picture. A cell let go of (reused, or given another asset) hands its final picture, a stand-in
//   included, to the loader for the cell later given that asset. The view passes itself with each request: the loader
//   decodes the cells on screen first (AstryxPhotoAssets.h).
// - `contentMode`: `cover` fills and crops (aspect fill), `contain` fits.
// - Events: onThumbnailLoad {width, height} with the final picture's pixels; onThumbnailError {reason, message}:
//   `missing`, `denied`, `unreadable`, `not-allowed` (a namespaced runtime: the photo library is the app's alone).
#import "AstryxPhotoThumbnailView.h"
#import "AstryxPhotoAssets.h"

#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxPhotoThumbnailView () <RCTAstryxPhotoThumbnailViewViewProtocol>
@end

@implementation AstryxPhotoThumbnailView {
  UIImageView *_imageView;
  NSString *_assetId;
  BOOL _fill;
  CGSize _requestedSize;
  NSString *_requestedKey;
  AstryxPhotoThumbnailRequest *_request;
  // The asset and fit of the picture `_imageView` shows (nil: none), whether it stands in for the picture at the
  // current size (another size's, or the quick degraded one), and whether it is a final picture (at any size).
  NSString *_shownAssetId;
  BOOL _shownFill;
  BOOL _standIn;
  BOOL _shownFinal;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxPhotoThumbnailViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxPhotoThumbnailViewProps>();
    _props = defaultProps;
    _fill = YES;
    _imageView = [[UIImageView alloc] initWithFrame:self.bounds];
    _imageView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _imageView.contentMode = UIViewContentModeScaleAspectFill;
    _imageView.clipsToBounds = YES;
    self.contentView = _imageView;
    self.clipsToBounds = YES;
  }
  return self;
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_request cancel];
  _request = nil;
  // A final picture, the stand-in of an earlier size included, outlives the cell for the cell later given its asset.
  if (_shownFinal) AstryxPhotoKeepDroppedPicture(_imageView.image, _shownAssetId, _shownFill);
  _imageView.image = nil;
  _shownAssetId = nil;
  _standIn = NO;
  _shownFinal = NO;
  _assetId = nil;
  _requestedKey = nil;
  _requestedSize = CGSizeZero;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxPhotoThumbnailViewProps>(props);
  NSString *assetId = RCTNSStringFromStringNilIfEmpty(next.assetId);
  BOOL fill = next.contentMode != AstryxPhotoThumbnailViewContentMode::Contain;
  BOOL changed = !((assetId == nil && _assetId == nil) || [assetId isEqualToString:_assetId]) || fill != _fill;
  _assetId = assetId;
  _fill = fill;
  _imageView.contentMode = fill ? UIViewContentModeScaleAspectFill : UIViewContentModeScaleAspectFit;
  [super updateProps:props oldProps:oldProps];
  if (changed) [self reload];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self reload];
}

/** The pixel size the cell shows at (points × the screen scale); zero before layout. */
- (CGSize)pixelSize
{
  CGFloat scale = self.window.screen.scale ?: UITraitCollection.currentTraitCollection.displayScale ?: 2;
  return CGSizeMake(ceil(self.bounds.size.width * scale), ceil(self.bounds.size.height * scale));
}

- (void)reload
{
  CGSize size = [self pixelSize];
  NSString *key = _assetId != nil ? [NSString stringWithFormat:@"%@|%.0fx%.0f|%d", _assetId, size.width, size.height, _fill] : nil;
  if ((key == nil && _requestedKey == nil) || [key isEqualToString:_requestedKey]) return;
  [_request cancel];
  _request = nil;
  _requestedKey = key;
  if (_assetId == nil) {
    if (_shownFinal) AstryxPhotoKeepDroppedPicture(_imageView.image, _shownAssetId, _shownFill);
    _imageView.image = nil;
    _shownAssetId = nil;
    _standIn = NO;
    _shownFinal = NO;
    return;
  }
  if (size.width < 1 || size.height < 1) {
    _requestedKey = nil;
    return;
  }
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  if (resolve != nil && resolve(self) != nil) return [self reportError:@"not-allowed" message:@"A namespaced runtime may not read the photo library"];
  // The same cell scrolled back: the cached picture is drawn before the frame commits.
  UIImage *cached = [AstryxPhotoThumbnails.shared cachedIdentifier:_assetId pixelSize:size fill:_fill];
  BOOL keeps = AstryxPhotoKeepsShownPicture(_imageView.image != nil ? _shownAssetId : nil, _shownFill, _assetId, _fill);
  // A final picture this cell lets go of stays findable for the cell that is given its asset in the same mount.
  if (!keeps && _shownFinal) AstryxPhotoKeepDroppedPicture(_imageView.image, _shownAssetId, _shownFill);
  if (cached == nil) {
    // A size change keeps this asset's picture until the new size draws; another asset (or fit) draws its last picture
    // at any size, if one is held, else the cell's own fill: never another asset's picture.
    if (!keeps) {
      UIImage *latest = [AstryxPhotoThumbnails.shared latestIdentifier:_assetId fill:_fill];
      _imageView.image = latest;
      _shownAssetId = latest != nil ? _assetId : nil;
      _shownFill = _fill;
      _shownFinal = latest != nil;
    }
    _standIn = _imageView.image != nil;
  }
  __weak AstryxPhotoThumbnailView *weakSelf = self;
  NSString *asked = key;
  _request = [AstryxPhotoThumbnails.shared requestIdentifier:_assetId
                                                   pixelSize:size
                                                        fill:_fill
                                                      viewer:self
                                                  completion:^(UIImage *_Nullable image, BOOL final, NSString *_Nullable reason) {
                                                    AstryxPhotoThumbnailView *strongSelf = weakSelf;
                                                    if (strongSelf == nil || ![strongSelf->_requestedKey isEqualToString:asked]) return;
                                                    if (image != nil) {
                                                      // The quick degraded picture never replaces a stand-in of the same asset.
                                                      if (!final && strongSelf->_standIn) return;
                                                      strongSelf->_imageView.image = image;
                                                      strongSelf->_shownAssetId = strongSelf->_assetId;
                                                      strongSelf->_shownFill = strongSelf->_fill;
                                                      strongSelf->_standIn = !final;
                                                      strongSelf->_shownFinal = final;
                                                      if (final) [strongSelf reportLoad:image];
                                                    } else if (reason != nil) {
                                                      [strongSelf reportError:reason message:[strongSelf messageFor:reason]];
                                                    }
                                                  }];
}

- (NSString *)messageFor:(NSString *)reason
{
  if ([reason isEqualToString:@"missing"]) return @"No such asset, or not visible to this app";
  if ([reason isEqualToString:@"denied"]) return @"The app has no photo access";
  return @"The thumbnail could not be read";
}

- (void)reportLoad:(UIImage *)image
{
  if (!_eventEmitter) return;
  CGImageRef cg = image.CGImage;
  int width = cg != NULL ? (int)CGImageGetWidth(cg) : (int)(image.size.width * image.scale);
  int height = cg != NULL ? (int)CGImageGetHeight(cg) : (int)(image.size.height * image.scale);
  std::static_pointer_cast<const AstryxPhotoThumbnailViewEventEmitter>(_eventEmitter)->onThumbnailLoad({.width = width, .height = height});
}

- (void)reportError:(NSString *)reason message:(NSString *)message
{
  _imageView.image = nil;
  _shownAssetId = nil;
  _standIn = NO;
  _shownFinal = NO;
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxPhotoThumbnailViewEventEmitter>(_eventEmitter)->onThumbnailError({.reason = std::string(reason.UTF8String), .message = std::string(message.UTF8String)});
}

@end
