// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPdfView: React Native's component view of the Astryx PDF view (spec src/specs/AstryxPdfViewNativeComponent.ts).
// The behaviour lives in the engine-neutral AstryxPdfDocumentView (AstryxPdfDocumentView.mm describes it); this view
// keeps React Native's glue:
// - It makes the document view (its content view), names itself as the view the platform registry knows the document
//   view by (`namespaceView`) and follows its layout direction.
// - Props: each update writes the props that changed through AstryxPdfViewHost, in the spec's order, and calls
//   didUpdateProps once, holding a new document's load until the update is finalized (finalizeUpdates), where the
//   event emitter and this update's layout are in place. `accessibilityLabel` names the document for VoiceOver.
// - Events (AstryxPdfViewFabricEvents, the document view's event sink): each goes to the event emitter while one is
//   attached, else it is dropped; the sink answers `deliversEventsNow` (AstryxPdfViewEventDelivery), so a page change
//   it could not send is sent later. A recycled view detaches it before the document view resets.
// - Commands: React Native's command dispatch onto the document view's host commands.
#import "AstryxPdfView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

/** React Native's AstryxPdfViewEvents: each event goes to the Fabric event emitter while one is attached, else it is dropped. */
@interface AstryxPdfViewFabricEvents : NSObject <AstryxPdfViewEvents, AstryxPdfViewEventDelivery>
- (void)attach:(const facebook::react::EventEmitter::Shared &)eventEmitter;
- (void)detach;
@end

@implementation AstryxPdfViewFabricEvents {
  std::shared_ptr<const AstryxPdfViewEventEmitter> _emitter;
}

- (void)attach:(const facebook::react::EventEmitter::Shared &)eventEmitter
{
  _emitter = std::static_pointer_cast<const AstryxPdfViewEventEmitter>(eventEmitter);
}

- (void)detach
{
  _emitter.reset();
}

- (BOOL)deliversEventsNow
{
  return _emitter != nullptr;
}

- (void)onPdfLoad:(int32_t)pageCount
{
  if (_emitter) _emitter->onPdfLoad({.pageCount = (int)pageCount});
}

- (void)onPdfPageChange:(int32_t)page pageCount:(int32_t)pageCount
{
  if (_emitter) _emitter->onPdfPageChange({.page = (int)page, .pageCount = (int)pageCount});
}

- (void)onPdfScaleChange:(double)scale
{
  if (_emitter) _emitter->onPdfScaleChange({.scale = scale});
}

- (void)onPdfError:(NSString *)reason message:(NSString *)message
{
  if (_emitter) _emitter->onPdfError({.reason = std::string(reason.UTF8String ?: ""), .message = std::string(message.UTF8String ?: "")});
}

- (void)onPdfFindResult:(int32_t)requestId status:(NSString *)status reason:(NSString *)reason message:(NSString *)message query:(NSString *)query count:(int32_t)count index:(int32_t)index pageIndex:(int32_t)pageIndex
{
  if (!_emitter) return;
  _emitter->onPdfFindResult({.requestId = (int)requestId,
                             .status = std::string(status.UTF8String ?: ""),
                             .reason = std::string(reason.UTF8String ?: ""),
                             .message = std::string(message.UTF8String ?: ""),
                             .query = std::string(query.UTF8String ?: ""),
                             .count = (int)count,
                             .index = (int)index,
                             .pageIndex = (int)pageIndex});
}

@end

// React Native's command protocol and AstryxPdfViewHost name the same selectors with NSInteger and int32_t arguments;
// each class implements one of them, so the mismatch the compiler sees across the file is expected.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wmismatched-parameter-types"

/** React Native's command dispatch (its NSInteger arguments) onto the host's commands. */
@interface AstryxPdfViewFabricCommands : NSObject <RCTAstryxPdfViewViewProtocol>
@property (nonatomic, weak) id<AstryxPdfViewHost> host;
@end

@implementation AstryxPdfViewFabricCommands
- (void)goToPage:(int32_t)page animated:(BOOL)animated { [_host goToPage:(int32_t)page animated:animated]; }
- (void)resetZoom:(BOOL)animated { [_host resetZoom:animated]; }
- (void)find:(NSInteger)requestId query:(NSString *)query caseSensitive:(BOOL)caseSensitive { [_host find:(int32_t)requestId query:query caseSensitive:caseSensitive]; }
- (void)findStep:(NSInteger)requestId forward:(BOOL)forward { [_host findStep:(int32_t)requestId forward:forward]; }
- (void)clearFind:(NSInteger)requestId { [_host clearFind:(int32_t)requestId]; }
- (void)presentFindNavigator:(NSInteger)requestId { [_host presentFindNavigator:(int32_t)requestId]; }
@end

static AstryxPdfViewSeamFit AstryxPdfSeamFit(AstryxPdfViewFit fit)
{
  return fit == AstryxPdfViewFit::Page ? AstryxPdfViewSeamFitPage : AstryxPdfViewSeamFitWidth;
}

static AstryxPdfViewSeamDisplayMode AstryxPdfSeamDisplayMode(AstryxPdfViewDisplayMode mode)
{
  return mode == AstryxPdfViewDisplayMode::Single ? AstryxPdfViewSeamDisplayModeSingle : AstryxPdfViewSeamDisplayModeContinuous;
}

static AstryxPdfViewSeamColorScheme AstryxPdfSeamColorScheme(AstryxPdfViewColorScheme scheme)
{
  return scheme == AstryxPdfViewColorScheme::Dark ? AstryxPdfViewSeamColorSchemeDark : AstryxPdfViewSeamColorSchemeLight;
}

@implementation AstryxPdfView {
  AstryxPdfDocumentView *_documentView;
  // The document view's event sink and React Native's command dispatch.
  AstryxPdfViewFabricEvents *_fabricEvents;
  AstryxPdfViewFabricCommands *_fabricCommands;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxPdfViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxPdfViewProps>();
    _props = defaultProps;
    _fabricEvents = [AstryxPdfViewFabricEvents new];
    _documentView = [[AstryxPdfDocumentView alloc] initWithFrame:self.bounds];
    _documentView.namespaceView = self;
    _documentView.eventSink = _fabricEvents;
    _fabricCommands = [AstryxPdfViewFabricCommands new];
    _fabricCommands.host = _documentView;
    self.contentView = _documentView;
  }
  return self;
}

- (AstryxPdfDocumentView *)documentView
{
  return _documentView;
}

/** React Native sets the layout direction on the component view; the document view (its back swipe) reads the same one. */
- (void)setSemanticContentAttribute:(UISemanticContentAttribute)attribute
{
  [super setSemanticContentAttribute:attribute];
  _documentView.semanticContentAttribute = attribute;
}

- (void)updateEventEmitter:(const facebook::react::EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  [_fabricEvents attach:eventEmitter];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  // The emitter goes first: what the reset answers (a find in flight) was for the previous user.
  [_fabricEvents detach];
  [_documentView prepareForReuse];
}

/** Writes each prop whose value differs from the host's through AstryxPdfViewHost, in the spec's order. */
- (void)writeChangedProps:(const AstryxPdfViewProps &)next
{
  id<AstryxPdfViewHost> host = _documentView;
  NSString *source = RCTNSStringFromStringNilIfEmpty(next.source);
  if (!(source == host.source || [source isEqualToString:host.source])) host.source = source;
  if ((int32_t)next.initialPage != host.initialPage) host.initialPage = (int32_t)next.initialPage;
  if (AstryxPdfSeamFit(next.fit) != host.fit) host.fit = AstryxPdfSeamFit(next.fit);
  if (AstryxPdfSeamDisplayMode(next.displayMode) != host.displayMode) host.displayMode = AstryxPdfSeamDisplayMode(next.displayMode);
  if (next.maxZoom != host.maxZoom) host.maxZoom = next.maxZoom;
  if (next.pageGap != host.pageGap) host.pageGap = next.pageGap;
  if (AstryxPdfSeamColorScheme(next.colorScheme) != host.colorScheme) host.colorScheme = AstryxPdfSeamColorScheme(next.colorScheme);
  if ((BOOL)next.isFindInteractionEnabled != host.isFindInteractionEnabled) host.isFindInteractionEnabled = next.isFindInteractionEnabled;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxPdfViewProps>(props);
  _documentView.holdsDocumentLoad = YES;
  [self writeChangedProps:next];
  [_documentView didUpdateProps];
  _documentView.holdsDocumentLoad = NO;
  _documentView.documentLabel = RCTNSStringFromStringNilIfEmpty(next.accessibilityLabel);
  [super updateProps:props oldProps:oldProps];
}

- (void)finalizeUpdates:(RNComponentViewUpdateMask)updateMask
{
  [super finalizeUpdates:updateMask];
  [_documentView loadPendingDocument];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxPdfViewHandleCommand(_fabricCommands, commandName, args);
}

@end

#pragma clang diagnostic pop
