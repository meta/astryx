// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeSlider: a UISlider for the library's Slider (native presentation) and MediaScrubber.
//
// - The thumb is UIKit's: while the finger holds it, `value` props are held; at release a held value applies only when it
//   is not one this drag emitted (an echo of a lagging controlled value would pull the thumb back), so a player's
//   position updates never fight the drag. `step` > 0 snaps the value (and the thumb) to the grid as it moves. The
//   UISlider runs over 0…1 and the props' range maps onto it (Double precision for large ranges).
// - Events: `onValueChange` at most once per `changeInterval` ms while the value moves (a trailing send carries the last
//   value before the commit); `onValueCommit` on touch up / cancel and on each accessibility increment or decrement;
//   `onSlidingChange` on drag start and end. Nothing is sent per frame.
// - `restoreValue` (command): the caller kept its value after a commit (props unchanged): the thumb goes back to it.
// - `layoutDirection: rtl`: semanticContentAttribute forceRightToLeft (UIKit mirrors the slider), else forceLeftToRight.
// - Appearance: overrideUserInterfaceStyle from `appearance.colorScheme`; the track and thumb tints only when sent.
// - Accessibility: the UISlider is the element (adjustable): label, hint, value words (`axValueText`; else UIKit's
//   percentage), increments by `axStep` (else `step`, else a tenth of the range), snapped and reported as a move then a
//   commit; the slider answers element + adjustable itself (UIKit's answers need its accessibility bundle loaded). One
//   increment is one step. The host view is not an element. No haptic of the package's own (UIKit's slider plays none).
// - Size: the slider's fitting height goes through onIntrinsicSize; the slider's view is this view's contentView (a leaf).
#import "AstryxNativeSlider.h"

#import "AstryxNativeSliderView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxNativeSliderView (no React Native types), this view's contentView.
// Each update writes the props that changed since the last update through the generated AstryxNativeSliderHost, then
// calls didUpdateProps once; colours go through the view's UIColor setters (React Native's colours may be dynamic).
// Events come back through AstryxNativeSliderEvents and go out through the emitter; restoreValue calls the view.

@interface AstryxNativeSlider () <RCTAstryxNativeSliderViewProtocol, AstryxNativeSliderEvents>
@end

@implementation AstryxNativeSlider {
  AstryxNativeSliderView *_host;
  // The props last written to the view (null: none yet), diffed against each update.
  std::shared_ptr<const AstryxNativeSliderProps> _written;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxNativeSliderComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxNativeSliderProps>();
    _props = defaultProps;
    _host = [[AstryxNativeSliderView alloc] initWithFrame:self.bounds];
    // A leaf: the slider's view is the content view (the library renders no children into this view).
    self.contentView = _host;
    self.isAccessibilityElement = NO;
  }
  return self;
}

/**
 * The host is never the accessibility element; the UISlider is. React Native's view answers `isAccessibilityElement`
 * with its content view's (RCTViewComponentView.mm), so the host must answer for itself, or VoiceOver lists an "Other"
 * with the slider's label borrowed and the adjustable slider out of reach.
 */
- (BOOL)isAccessibilityElement
{
  return NO;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  static const AstryxNativeSliderProps defaults{};
  const auto nextShared = std::static_pointer_cast<const AstryxNativeSliderProps>(props);
  const AstryxNativeSliderProps &next = *nextShared;
  const AstryxNativeSliderProps &was = _written ? *_written : defaults;
  AstryxNativeSliderView *view = _host;
  // The test id names the slider itself, not the host around it: React Native puts `testID` on the host view, which an
  // automation tree lists as a bare "Other". Read from the props (React Native rewrites the host's identifier only when
  // testID changes).
  if (was.testId != next.testId) view.testIdentifier = RCTNSStringFromString(next.testId);
  self.accessibilityIdentifier = nil;
  if (was.value != next.value) view.value = next.value;
  if (was.minimumValue != next.minimumValue) view.minimumValue = next.minimumValue;
  if (was.maximumValue != next.maximumValue) view.maximumValue = next.maximumValue;
  if (was.step != next.step) view.step = next.step;
  if (was.changeInterval != next.changeInterval) view.changeInterval = next.changeInterval;
  if (was.enabled != next.enabled) view.enabledProp = next.enabled;
  if (was.showsValueIndicator != next.showsValueIndicator) view.showsValueIndicator = next.showsValueIndicator;
  if (was.layoutDirection != next.layoutDirection) {
    view.layoutDirectionProp = next.layoutDirection == AstryxNativeSliderLayoutDirection::Rtl ? AstryxNativeSliderSeamLayoutDirectionRtl
                                                                                               : AstryxNativeSliderSeamLayoutDirectionLtr;
  }
  if (was.appearance.colorScheme != next.appearance.colorScheme) {
    view.appearance = [[AstryxNativeSliderSeamAppearance alloc] initWithColorScheme:RCTNSStringFromString(next.appearance.colorScheme)];
  }
  if (was.minimumTrackTint != next.minimumTrackTint) view.minimumTrackTintUIColor = RCTUIColorFromSharedColor(next.minimumTrackTint);
  if (was.maximumTrackTint != next.maximumTrackTint) view.maximumTrackTintUIColor = RCTUIColorFromSharedColor(next.maximumTrackTint);
  if (was.thumbTint != next.thumbTint) view.thumbTintUIColor = RCTUIColorFromSharedColor(next.thumbTint);
  if (was.axLabel != next.axLabel) view.axLabel = RCTNSStringFromString(next.axLabel);
  if (was.axHint != next.axHint) view.axHint = RCTNSStringFromString(next.axHint);
  if (was.axValueText != next.axValueText) view.axValueText = RCTNSStringFromString(next.axValueText);
  if (was.axStep != next.axStep) view.axStep = next.axStep;
  [view didUpdateProps];
  // The mode the view chose holds for this whole component view, as it always has.
  self.overrideUserInterfaceStyle = view.overrideUserInterfaceStyle;
  _written = nextShared;
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  _host.eventSink = self;
  [_host resendIntrinsicSize];
}

#pragma mark Commands

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxNativeSliderHandleCommand(self, commandName, args);
}

- (void)restoreValue:(double)value
{
  [_host restoreValue:value];
}

#pragma mark AstryxNativeSliderEvents

- (void)onValueChange:(double)value
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxNativeSliderEventEmitter>(_eventEmitter)
      ->onValueChange(AstryxNativeSliderEventEmitter::OnValueChange{.value = value});
}

- (void)onValueCommit:(double)value
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxNativeSliderEventEmitter>(_eventEmitter)
      ->onValueCommit(AstryxNativeSliderEventEmitter::OnValueCommit{.value = value});
}

- (void)onSlidingChange:(BOOL)sliding
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxNativeSliderEventEmitter>(_eventEmitter)
      ->onSlidingChange(AstryxNativeSliderEventEmitter::OnSlidingChange{.sliding = (bool)sliding});
}

- (void)onIntrinsicSize:(double)width height:(double)height
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxNativeSliderEventEmitter>(_eventEmitter)
      ->onIntrinsicSize(AstryxNativeSliderEventEmitter::OnIntrinsicSize{.width = (Float)width, .height = (Float)height});
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_host prepareForReuse];
}

@end
