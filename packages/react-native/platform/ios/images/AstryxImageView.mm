// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImageView: one picture for the library's Image (Fabric component AstryxImageView, spec
// src/specs/AstryxImageViewNativeComponent.ts), loaded through AstryxImagePipeline.
//
// - Loads once the view is in a window with a size (its pixel size decides the decode), and again when the source, the
//   fit or a larger size needs another decode (a larger size reloads quietly: no fade, no second onImageLoad).
// - A picture in the memory cache shows in the same frame with no fade; any other arrives with a cross-dissolve of
//   `transitionDuration` ms from what the view showed (nothing, or the previous picture).
// - The picture is laid out by `fit` and `positionX`/`positionY` (CSS object-fit / object-position; X mirrors in a
//   right-to-left layout) inside a clipping container, so `cover` and `none` never draw outside the view.
// - Animated pictures (GIF, APNG, animated WebP, HEICS) play with CGAnimateImageDataWithBlock while the view is in a
//   window and `autoplay` is on; the first frame shows otherwise.
// - `blurhash` / `thumbhash` (AstryxImageHash.mm): decoded on the main queue (a 32-pixel picture, well under a
//   millisecond) when set, and shown while no picture is: before the first load, and from a new source's start until its
//   picture arrives, which then cross-dissolves over it. A blurhash fills the view; a thumbhash keeps its aspect ratio.
// - A Preview project's runtime: nothing loads, onImageError `not-allowed` (the library's Image then renders React
//   Native's Image, which loads under the project's own image loader and network rules).
#import "AstryxImageView.h"

#import "../AstryxPlatformRegistry.h"
#import "AstryxImageHash.h"
#import "AstryxImagePipeline.h"
#import "AstryxImageViewHost.h"

#import <ImageIO/ImageIO.h>
#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

/** React Native's AstryxImageViewEvents: each event goes to the Fabric event emitter while one is attached. */
@interface AstryxImageViewFabricEvents : NSObject <AstryxImageViewEvents>
- (void)attach:(const EventEmitter::Shared &)eventEmitter;
- (void)detach;
@end

@implementation AstryxImageViewFabricEvents {
  std::shared_ptr<const AstryxImageViewEventEmitter> _emitter;
}

- (void)attach:(const EventEmitter::Shared &)eventEmitter
{
  _emitter = std::static_pointer_cast<const AstryxImageViewEventEmitter>(eventEmitter);
}

- (void)detach
{
  _emitter.reset();
}

- (void)onImageLoad:(int32_t)width height:(int32_t)height isAnimated:(BOOL)isAnimated cacheType:(NSString *)cacheType
{
  if (_emitter) _emitter->onImageLoad({.width = (int)width, .height = (int)height, .isAnimated = (bool)isAnimated, .cacheType = std::string(cacheType.UTF8String ?: "")});
}

- (void)onImageError:(NSString *)reason message:(NSString *)message
{
  if (_emitter) _emitter->onImageError({.reason = std::string(reason.UTF8String ?: ""), .message = std::string(message.UTF8String ?: "")});
}

@end

static AstryxImageViewSeamFit AstryxSeamFit(AstryxImageViewFit fit)
{
  switch (fit) {
    case AstryxImageViewFit::Contain:
      return AstryxImageViewSeamFitContain;
    case AstryxImageViewFit::Fill:
      return AstryxImageViewSeamFitFill;
    case AstryxImageViewFit::None:
      return AstryxImageViewSeamFitNone;
    case AstryxImageViewFit::ScaleDown:
      return AstryxImageViewSeamFitScaleDown;
    default:
      return AstryxImageViewSeamFitCover;
  }
}

static AstryxImageViewSeamPriority AstryxSeamPriority(AstryxImageViewPriority priority)
{
  switch (priority) {
    case AstryxImageViewPriority::Low:
      return AstryxImageViewSeamPriorityLow;
    case AstryxImageViewPriority::High:
      return AstryxImageViewSeamPriorityHigh;
    default:
      return AstryxImageViewSeamPriorityNormal;
  }
}

static AstryxImageViewSeamCachePolicy AstryxSeamCachePolicy(AstryxImageViewCachePolicy policy)
{
  switch (policy) {
    case AstryxImageViewCachePolicy::Memory:
      return AstryxImageViewSeamCachePolicyMemory;
    case AstryxImageViewCachePolicy::Disk:
      return AstryxImageViewSeamCachePolicyDisk;
    case AstryxImageViewCachePolicy::None:
      return AstryxImageViewSeamCachePolicyNone;
    default:
      return AstryxImageViewSeamCachePolicyMemoryDisk;
  }
}

static NSString *AstryxCacheTypeWire(AstryxImageCacheType type)
{
  return type == AstryxImageCacheTypeMemory ? @"memory" : type == AstryxImageCacheTypeDisk ? @"disk" : @"network";
}

@interface AstryxImageView () <RCTAstryxImageViewViewProtocol, AstryxImageViewHost>
@end

@implementation AstryxImageView {
  UIView *_clip;
  UIImageView *_imageView;
  AstryxImageViewFabricEvents *_fabricEvents;
  NSString *_uri;
  AstryxImageViewSeamFit _fit;
  double _positionX;
  double _positionY;
  int32_t _transitionDuration;
  AstryxImageViewSeamPriority _priority;
  AstryxImageViewSeamCachePolicy _cachePolicy;
  BOOL _autoplay;
  NSString *_blurhash;
  NSString *_thumbhash;
  /** The decoded placeholder (nil: none), its own size, and whether it fills the view (a blurhash has no aspect ratio). */
  BOOL _placeholderChanged;
  UIImage *_placeholder;
  CGSize _placeholderSize;
  BOOL _placeholderFills;
  /** The source or fit changed: the next chance to load loads (and reports). */
  BOOL _needsLoad;
  AstryxImageTicket *_ticket;
  /** What the view shows (nil: nothing) and the pixel size it was decoded for. */
  AstryxImageResult *_shown;
  CGSize _shownPixelSize;
  /** One more for every load and every animation start: a late answer or frame for an older one is dropped. */
  NSUInteger _generation;
  NSUInteger _animation;
}

@synthesize eventSink = _eventSink;

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxImageViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxImageViewProps>();
    _props = defaultProps;
    [self resetProps];
    _fabricEvents = [AstryxImageViewFabricEvents new];
    _eventSink = _fabricEvents;
    _clip = [[UIView alloc] initWithFrame:self.bounds];
    _clip.clipsToBounds = YES;
    _clip.userInteractionEnabled = NO;
    _clip.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _imageView = [UIImageView new];
    _imageView.contentMode = UIViewContentModeScaleToFill;
    _imageView.isAccessibilityElement = NO;
    [_clip addSubview:_imageView];
    [self addSubview:_clip];
  }
  return self;
}

/** The contract's defaults. */
- (void)resetProps
{
  _uri = nil;
  _fit = AstryxImageViewSeamFitCover;
  _positionX = 0.5;
  _positionY = 0.5;
  _transitionDuration = 0;
  _priority = AstryxImageViewSeamPriorityNormal;
  _cachePolicy = AstryxImageViewSeamCachePolicyMemoryDisk;
  _autoplay = YES;
  _blurhash = nil;
  _thumbhash = nil;
  _placeholder = nil;
  _placeholderChanged = NO;
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  [_fabricEvents attach:eventEmitter];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxImageViewProps>(props);
  id<AstryxImageViewHost> host = self;
  NSString *uri = RCTNSStringFromStringNilIfEmpty(next.uri);
  if (!(uri == host.uri || [uri isEqualToString:host.uri])) host.uri = uri;
  if (AstryxSeamFit(next.fit) != host.fit) host.fit = AstryxSeamFit(next.fit);
  if (next.positionX != host.positionX) host.positionX = next.positionX;
  if (next.positionY != host.positionY) host.positionY = next.positionY;
  if ((int32_t)next.transitionDuration != host.transitionDuration) host.transitionDuration = next.transitionDuration;
  if (AstryxSeamPriority(next.priority) != host.priority) host.priority = AstryxSeamPriority(next.priority);
  if (AstryxSeamCachePolicy(next.cachePolicy) != host.cachePolicy) host.cachePolicy = AstryxSeamCachePolicy(next.cachePolicy);
  if ((BOOL)next.autoplay != host.autoplay) host.autoplay = next.autoplay;
  NSString *blurhash = RCTNSStringFromStringNilIfEmpty(next.blurhash);
  if (!(blurhash == host.blurhash || [blurhash isEqualToString:host.blurhash])) host.blurhash = blurhash;
  NSString *thumbhash = RCTNSStringFromStringNilIfEmpty(next.thumbhash);
  if (!(thumbhash == host.thumbhash || [thumbhash isEqualToString:host.thumbhash])) host.thumbhash = thumbhash;
  [self didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

#pragma mark AstryxImageViewHost

- (NSString *)uri
{
  return _uri;
}

- (void)setUri:(NSString *)uri
{
  _uri = [uri copy];
  _needsLoad = YES;
}

- (AstryxImageViewSeamFit)fit
{
  return _fit;
}

- (void)setFit:(AstryxImageViewSeamFit)fit
{
  _fit = fit;
  [self setNeedsLayout];
}

- (double)positionX
{
  return _positionX;
}

- (void)setPositionX:(double)positionX
{
  _positionX = positionX;
  [self setNeedsLayout];
}

- (double)positionY
{
  return _positionY;
}

- (void)setPositionY:(double)positionY
{
  _positionY = positionY;
  [self setNeedsLayout];
}

- (int32_t)transitionDuration
{
  return _transitionDuration;
}

- (void)setTransitionDuration:(int32_t)transitionDuration
{
  _transitionDuration = MAX(0, transitionDuration);
}

- (AstryxImageViewSeamPriority)priority
{
  return _priority;
}

- (void)setPriority:(AstryxImageViewSeamPriority)priority
{
  _priority = priority;
}

- (AstryxImageViewSeamCachePolicy)cachePolicy
{
  return _cachePolicy;
}

- (void)setCachePolicy:(AstryxImageViewSeamCachePolicy)cachePolicy
{
  _cachePolicy = cachePolicy;
}

- (BOOL)autoplay
{
  return _autoplay;
}

- (void)setAutoplay:(BOOL)autoplay
{
  if (autoplay == _autoplay) return;
  _autoplay = autoplay;
  // An animated picture shown without its bytes (autoplay was off) loads them; one playing stops on its first frame.
  if (_shown.isAnimated) {
    if (autoplay && _shown.animatedData == nil) [self reloadQuietly];
    else [self updateAnimation];
  }
}

- (NSString *)blurhash
{
  return _blurhash;
}

- (void)setBlurhash:(NSString *)blurhash
{
  _blurhash = [blurhash copy];
  _placeholderChanged = YES;
}

- (NSString *)thumbhash
{
  return _thumbhash;
}

- (void)setThumbhash:(NSString *)thumbhash
{
  _thumbhash = [thumbhash copy];
  _placeholderChanged = YES;
}

- (void)didUpdateProps
{
  if (_placeholderChanged) {
    _placeholderChanged = NO;
    [self decodePlaceholder];
    if (_shown == nil) [self showPlaceholder];
  }
  if (_needsLoad) [self setNeedsLayout];
}

/** Decodes the placeholder the props name: a thumbhash first (it carries an aspect ratio), else a blurhash; none when malformed. */
- (void)decodePlaceholder
{
  _placeholder = nil;
  NSData *thumbhash = _thumbhash != nil ? [[NSData alloc] initWithBase64EncodedString:_thumbhash options:NSDataBase64DecodingIgnoreUnknownCharacters] : nil;
  NSInteger width = 32, height = 32;
  NSData *pixels = thumbhash != nil ? AstryxThumbhashDecode(thumbhash, &width, &height) : nil;
  _placeholderFills = pixels == nil;
  if (pixels == nil && _blurhash != nil) pixels = AstryxBlurhashDecode(_blurhash, 32, 32);
  CGImageRef image = pixels != nil ? AstryxImageFromRGBA(pixels, width, height) : NULL;
  if (image == NULL) return;
  _placeholder = [UIImage imageWithCGImage:image scale:1 orientation:UIImageOrientationUp];
  _placeholderSize = CGSizeMake(width, height);
  CGImageRelease(image);
}

/** Shows the placeholder (or nothing) where no picture is shown. */
- (void)showPlaceholder
{
  _animation += 1;
  _imageView.image = _placeholder;
  [self layoutPicture];
}

#pragma mark Loading

/** The decode fit for the pipeline. */
- (AstryxImageDecodeFit)decodeFit
{
  return (AstryxImageDecodeFit)_fit;
}

- (CGSize)pixelSize
{
  CGFloat scale = self.window.screen.scale ?: UIScreen.mainScreen.scale;
  return CGSizeMake(ceil(self.bounds.size.width * scale), ceil(self.bounds.size.height * scale));
}

- (AstryxImageCaches)caches
{
  switch (_cachePolicy) {
    case AstryxImageViewSeamCachePolicyMemory:
      return AstryxImageCachesMemory;
    case AstryxImageViewSeamCachePolicyDisk:
      return AstryxImageCachesDisk;
    case AstryxImageViewSeamCachePolicyNone:
      return AstryxImageCachesNone;
    default:
      return AstryxImageCachesMemory | AstryxImageCachesDisk;
  }
}

- (float)taskPriority
{
  return _priority == AstryxImageViewSeamPriorityHigh ? 0.75f : _priority == AstryxImageViewSeamPriorityLow ? 0.25f : 0.5f;
}

/** Whether a Preview project's runtime mounted this view (core's registry resolver; nil: the app's). */
- (BOOL)isProjectView
{
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  NSString *ns = resolve != nil ? resolve(self) : nil;
  return ns != nil && ![ns isEqualToString:@"app"];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _clip.frame = self.bounds;
  if (self.window != nil && self.bounds.size.width > 0 && self.bounds.size.height > 0) {
    if (_needsLoad) {
      [self load];
    } else if (_shown != nil && _ticket == nil && [self needsLargerDecode]) {
      [self reloadQuietly];
    }
  }
  [self layoutPicture];
}

/** Whether the picture shown has fewer pixels than this size needs under the fit. */
- (BOOL)needsLargerDecode
{
  CGFloat need = AstryxImageDecodeMaxPixel(_shown.naturalSize, [self pixelSize], [self decodeFit]);
  CGFloat natural = MAX(_shown.naturalSize.width, _shown.naturalSize.height);
  CGFloat held = MAX(_shown.image.size.width, _shown.image.size.height);
  if (held >= natural - 0.5) return NO;
  return (need <= 0 ? natural : need) > held + 1;
}

- (void)layoutPicture
{
  CGFloat positionX = _layoutMetrics.layoutDirection == LayoutDirection::RightToLeft ? 1 - _positionX : _positionX;
  if (_shown != nil) {
    _imageView.frame = AstryxImageFrame(_shown.naturalSize, _clip.bounds, [self decodeFit], positionX, _positionY);
  } else if (_placeholder != nil) {
    _imageView.frame = _placeholderFills ? _clip.bounds : AstryxImageFrame(_placeholderSize, _clip.bounds, [self decodeFit], positionX, _positionY);
  }
}

- (void)load
{
  _needsLoad = NO;
  [_ticket cancel];
  _ticket = nil;
  NSUInteger generation = ++_generation;
  NSURL *url = _uri != nil ? [AstryxImagePipeline URLForURI:_uri] : nil;
  if (url == nil) {
    [self show:nil animated:NO];
    if (_uri != nil) [_eventSink onImageError:@"unsupported-source" message:@"The source is not a URL"];
    return;
  }
  if ([self isProjectView]) {
    [self show:nil animated:NO];
    [_eventSink onImageError:@"not-allowed" message:@"A Preview project's images load through its own image loader"];
    return;
  }
  CGSize pixelSize = [self pixelSize];
  AstryxImageCaches caches = [self caches];
  if (caches & AstryxImageCachesMemory) {
    AstryxImageResult *hit = [AstryxImagePipeline.shared memoryResultForURL:url pixelSize:pixelSize fit:[self decodeFit] animated:_autoplay];
    if (hit != nil) {
      [self arrive:hit pixelSize:pixelSize report:YES];
      return;
    }
  }
  if (_placeholder != nil && _shown != nil) {
    _shown = nil;
    [self showPlaceholder];
  }
  __weak AstryxImageView *weakSelf = self;
  _ticket = [AstryxImagePipeline.shared loadURL:url
                                      pixelSize:pixelSize
                                            fit:[self decodeFit]
                                         caches:caches
                                       priority:[self taskPriority]
                                       animated:_autoplay
                                     completion:^(AstryxImageResult *result, NSString *reason, NSString *message) {
                                       AstryxImageView *strongSelf = weakSelf;
                                       if (strongSelf == nil || strongSelf->_generation != generation) return;
                                       strongSelf->_ticket = nil;
                                       if (result == nil) {
                                         [strongSelf show:nil animated:NO];
                                         [strongSelf->_eventSink onImageError:reason ?: @"unreadable" message:message ?: @""];
                                         return;
                                       }
                                       [strongSelf arrive:result pixelSize:pixelSize report:YES];
                                     }];
}

/** Decodes the same source again for the current size; the picture changes in place, with no fade and no event. */
- (void)reloadQuietly
{
  NSURL *url = _uri != nil ? [AstryxImagePipeline URLForURI:_uri] : nil;
  if (url == nil) return;
  [_ticket cancel];
  NSUInteger generation = ++_generation;
  CGSize pixelSize = [self pixelSize];
  __weak AstryxImageView *weakSelf = self;
  _ticket = [AstryxImagePipeline.shared loadURL:url
                                      pixelSize:pixelSize
                                            fit:[self decodeFit]
                                         caches:[self caches]
                                       priority:[self taskPriority]
                                       animated:_autoplay
                                     completion:^(AstryxImageResult *result, NSString *reason, NSString *message) {
                                       AstryxImageView *strongSelf = weakSelf;
                                       if (strongSelf == nil || strongSelf->_generation != generation) return;
                                       strongSelf->_ticket = nil;
                                       if (result != nil) [strongSelf arrive:result pixelSize:pixelSize report:NO];
                                     }];
}

- (void)arrive:(AstryxImageResult *)result pixelSize:(CGSize)pixelSize report:(BOOL)report
{
  _shownPixelSize = pixelSize;
  BOOL fade = report && _transitionDuration > 0 && result.cacheType != AstryxImageCacheTypeMemory;
  [self show:result animated:fade];
  if (report) {
    [_eventSink onImageLoad:(int32_t)result.naturalSize.width height:(int32_t)result.naturalSize.height isAnimated:result.isAnimated cacheType:AstryxCacheTypeWire(result.cacheType)];
  }
}

/** Shows `result` (nil: nothing), cross-dissolving from what the view showed when `animated`. */
- (void)show:(nullable AstryxImageResult *)result animated:(BOOL)animated
{
  _shown = result;
  _animation += 1;
  void (^apply)(void) = ^{
    self->_imageView.image = result.image;
    [self layoutPicture];
  };
  if (animated && self.window != nil) {
    [UIView transitionWithView:_clip
                      duration:_transitionDuration / 1000.0
                       options:UIViewAnimationOptionTransitionCrossDissolve | UIViewAnimationOptionAllowUserInteraction | UIViewAnimationOptionBeginFromCurrentState
                    animations:apply
                    completion:nil];
  } else {
    apply();
  }
  [self updateAnimation];
}

#pragma mark Animated pictures

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self updateAnimation];
  if (self.window != nil && _needsLoad) [self setNeedsLayout];
}

/** Plays the shown animated picture while the view is in a window with autoplay on; otherwise shows its first frame. */
- (void)updateAnimation
{
  NSUInteger token = ++_animation;
  AstryxImageResult *shown = _shown;
  if (shown.animatedData == nil) return;
  if (!_autoplay || self.window == nil) {
    _imageView.image = shown.image;
    return;
  }
  __weak AstryxImageView *weakSelf = self;
  CGAnimateImageDataWithBlock((__bridge CFDataRef)shown.animatedData, NULL, ^(size_t index, CGImageRef frame, bool *stop) {
    AstryxImageView *strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_animation != token) {
      *stop = true;
      return;
    }
    strongSelf->_imageView.image = [UIImage imageWithCGImage:frame];
  });
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_ticket cancel];
  _ticket = nil;
  _generation += 1;
  _shown = nil;
  _animation += 1;
  _imageView.image = nil;
  _needsLoad = NO;
  [self resetProps];
}

@end
