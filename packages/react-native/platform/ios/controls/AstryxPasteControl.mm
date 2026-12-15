// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPasteControl: the Fabric component of the system paste control (UIPasteControl, iOS 16+) for the library's
// PasteButton. The UIKit work lives in AstryxPasteControlSurfaceView (no React Native types: the control and its
// configuration, the private paste target, loading what was pasted, the Preview boundary and the fitting-size measure),
// which is this view's content. This view hands it every prop, React Native's colours as UIColors, and turns its events
// into the component's: it drops a fitting size it already sent (sent again for a new event emitter or a recycled view).
// Its testID goes on the UIPasteControl, the accessible element.
#import "AstryxPasteControl.h"
#import "AstryxPasteControlSurfaceView.h"

#import <AstryxPlatform/AstryxSceneWindows.h>
#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxPasteControl () <RCTAstryxPasteControlViewProtocol, AstryxPasteControlEvents>
@end

#if ASTRYX_TEST_SEAMS
typedef void (^AstryxPasteControlTestPasteObserver)(AstryxPasteControl *, NSString *, NSString *);
typedef void (^AstryxPasteControlTestSizeObserver)(AstryxPasteControl *, CGSize);
static AstryxPasteControlTestPasteObserver gAstryxPasteControlTestPaste = nil;
static AstryxPasteControlTestSizeObserver gAstryxPasteControlTestIntrinsicSize = nil;

#endif

@implementation AstryxPasteControl {
  AstryxPasteControlSurfaceView *_surface;
  CGSize _reportedSize;
  NSString *_reportedMode;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxPasteControlComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxPasteControlProps>();
    _props = defaultProps;
    _surface = [[AstryxPasteControlSurfaceView alloc] initWithFrame:self.bounds];
    _surface.eventSink = self;
    // A leaf: the surface (and the control in it) is the content view (the library renders no children into this view).
    self.contentView = _surface;
    self.isAccessibilityElement = NO;
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxPasteControlProps>(props);
  [super updateProps:props oldProps:oldProps];
  AstryxPasteControlSurfaceView *surface = _surface;
  surface.appearance = [[AstryxPasteControlSeamAppearance alloc] initWithColorScheme:RCTNSStringFromString(next.appearance.colorScheme)];
  NSMutableArray<NSString *> *accepted = [NSMutableArray arrayWithCapacity:next.acceptedTypes.size()];
  for (const auto &type : next.acceptedTypes) [accepted addObject:RCTNSStringFromString(type)];
  surface.acceptedTypes = accepted;
  surface.enabledProp = next.enabled;
  // React Native's colours may be dynamic (platform colours): handed over as UIColors.
  surface.foregroundTintUIColor = RCTUIColorFromSharedColor(next.foregroundTint);
  surface.backgroundTintUIColor = RCTUIColorFromSharedColor(next.backgroundTint);
  surface.cornerRadius = next.cornerRadius;
  surface.displayMode = RCTNSStringFromString(next.displayMode);
  surface.axHint = RCTNSStringFromStringNilIfEmpty(next.axHint);
  [surface didUpdateProps];
  surface.control.accessibilityIdentifier = RCTNSStringFromStringNilIfEmpty(next.testId);
  self.accessibilityIdentifier = nil;
}

#pragma mark - Events (AstryxPasteControlEvents)

- (void)onPaste:(NSString *)type text:(NSString *)text uri:(NSString *)uri width:(double)width height:(double)height
{
#if ASTRYX_TEST_SEAMS
  if (gAstryxPasteControlTestPaste != nil && !AstryxViewBelongsToProject(self)) gAstryxPasteControlTestPaste(self, type, text);
#endif
  if (!_eventEmitter || AstryxViewBelongsToProject(self)) return;
  std::static_pointer_cast<const AstryxPasteControlEventEmitter>(_eventEmitter)
      ->onPaste(AstryxPasteControlEventEmitter::OnPaste{
          .type = std::string(type.UTF8String),
          .text = std::string(text.UTF8String ?: ""),
          .uri = std::string(uri.UTF8String ?: ""),
          .width = (Float)width,
          .height = (Float)height,
      });
}

- (void)onIntrinsicSize:(double)width height:(double)height displayMode:(NSString *)displayMode
{
  CGSize size = CGSizeMake(width, height);
  if (CGSizeEqualToSize(size, _reportedSize) && [displayMode isEqualToString:_reportedMode]) return;
#if ASTRYX_TEST_SEAMS
  if (gAstryxPasteControlTestIntrinsicSize != nil) gAstryxPasteControlTestIntrinsicSize(self, size);
#endif
  if (!_eventEmitter) return;
  _reportedSize = size;
  _reportedMode = [displayMode copy];
  std::static_pointer_cast<const AstryxPasteControlEventEmitter>(_eventEmitter)
      ->onIntrinsicSize(AstryxPasteControlEventEmitter::OnIntrinsicSize{.width = (Float)width, .height = (Float)height, .displayMode = std::string(displayMode.UTF8String)});
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [_surface reportIntrinsicSize];
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  _reportedSize = CGSizeZero;
  _reportedMode = nil;
  [_surface reportIntrinsicSize];
}

#if ASTRYX_TEST_SEAMS
+ (void)setTestPasteObserverForTesting:(AstryxPasteControlTestPasteObserver)onPaste sizeObserver:(AstryxPasteControlTestSizeObserver)onIntrinsicSize
{
  gAstryxPasteControlTestPaste = [onPaste copy];
  gAstryxPasteControlTestIntrinsicSize = [onIntrinsicSize copy];
}
#endif

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  _reportedSize = CGSizeZero;
  _reportedMode = nil;
  _surface.control.accessibilityIdentifier = nil;
}

@end
