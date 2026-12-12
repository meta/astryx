// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSelectableText: the Fabric component of one native text view over styled blocks, the platform package's
// SelectableTextView (src/selectableText; docs/architecture/selectable-text.md; the Android twin is
// android/…/selectableText/AstryxSelectableText.kt). The UIKit work lives in AstryxSelectableTextSurfaceView (no React
// Native types: the attributed text, the off-main-thread measure, selection, links and the per-block accessibility
// elements), which is this view's content. This view hands it every prop, React Native's fonts (RCTFont, the faces a
// React Native Text gets) and colours, runs the setSelection command on it and turns its events into the component's.
#import "AstryxSelectableText.h"

#import <React/RCTConversions.h>
#import <React/RCTFont.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxSelectableText () <RCTAstryxSelectableTextViewProtocol, AstryxSelectableTextEvents>
@end

@implementation AstryxSelectableText {
  AstryxSelectableTextSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSelectableTextComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  // Not recycled: the text view's selection and the last reported selection and size are per instance; a recycled
  // view could carry another block's selection. Each mount is a fresh view (AstryxViewRecyclingTests).
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSelectableTextProps>();
    _props = defaultProps;
    _surface = [[AstryxSelectableTextSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _surface.fontProvider = ^UIFont *(NSString *family, CGFloat size, NSString *weight, NSString *style, CGFloat multiplier) {
      return [RCTFont updateFont:nil withFamily:family size:@(size) weight:weight style:style variant:nil scaleMultiplier:multiplier];
    };
    _surface.eventSink = self;
    [self addSubview:_surface];
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  // The surface is this view's own box: a touch on it is this view's (React Native finds the touched component from it).
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == _surface ? self : hit;
}

#pragma mark - Props

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxSelectableTextProps>(props);
  AstryxSelectableTextSurfaceView *surface = _surface;
  surface.content = RCTNSStringFromString(next.content);
  surface.isSelectable = next.isSelectable;
  // React Native's colours may be dynamic (platform colours): handed over as a UIColor.
  surface.selectionUIColor = RCTUIColorFromSharedColor(next.selectionColor);
  switch (next.colorScheme) {
    case AstryxSelectableTextColorScheme::Light:
      surface.colorScheme = AstryxSelectableTextSeamColorSchemeLight;
      break;
    case AstryxSelectableTextColorScheme::Dark:
      surface.colorScheme = AstryxSelectableTextSeamColorSchemeDark;
      break;
    default:
      surface.colorScheme = AstryxSelectableTextSeamColorSchemeSystem;
      break;
  }
  surface.allowFontScaling = next.allowFontScaling;
  surface.maxFontSizeMultiplier = next.maxFontSizeMultiplier;
  [super updateProps:props oldProps:oldProps];
  [surface didUpdateProps];
}

#pragma mark - Commands

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxSelectableTextHandleCommand(self, commandName, args);
}

- (void)setSelection:(NSInteger)start end:(NSInteger)end
{
  [_surface setSelection:(int32_t)start end:(int32_t)end];
}

#pragma mark - Geometry (the block accessibility elements; tests)

- (CGRect)frameOfBlockAtIndex:(NSUInteger)index
{
  return [_surface frameOfBlockAtIndex:index];
}

- (CGRect)frameOfRange:(NSRange)range
{
  return [_surface frameOfRange:range];
}

#pragma mark - Events (AstryxSelectableTextEvents)

- (std::shared_ptr<const AstryxSelectableTextEventEmitter>)textEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxSelectableTextEventEmitter>(_eventEmitter);
}

- (void)onSelectableTextSelectionChange:(int32_t)start end:(int32_t)end
{
  if (auto emitter = [self textEmitter]) emitter->onSelectableTextSelectionChange({.start = (int)start, .end = (int)end});
}

- (void)onSelectableTextLinkPress:(NSString *)href blockIndex:(int32_t)blockIndex
{
  if (auto emitter = [self textEmitter]) emitter->onSelectableTextLinkPress({.href = std::string(href.UTF8String ?: ""), .blockIndex = (int)blockIndex});
}

- (void)onSelectableTextContentSizeChange:(double)width height:(double)height
{
  if (auto emitter = [self textEmitter]) emitter->onSelectableTextContentSizeChange({.width = width, .height = height});
}

@end
