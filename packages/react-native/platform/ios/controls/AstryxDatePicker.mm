// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDatePicker: the Fabric component for the iOS date pickers (codegen spec src/specs/
// AstryxDatePickerNativeComponent.ts). The UIKit work lives in AstryxDatePickerSurfaceView (no React Native types: one
// AstryxDatePickerContentView, the UIDatePicker or the pill, AstryxDatePickerView.swift); this view hands it every prop,
// with React Native's colours as UIColors, and turns its events into the component's events. The JS side
// (src/datePicker/IOSDatePicker.tsx) sizes the view from `onPickerSize`.
#import "AstryxDatePicker.h"
#import "AstryxDatePickerSurfaceView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

static NSString *AstryxString(const std::string &value)
{
  return [NSString stringWithUTF8String:value.c_str()] ?: @"";
}

@interface AstryxDatePicker () <RCTAstryxDatePickerViewProtocol, AstryxDatePickerEvents>
@end

@implementation AstryxDatePicker {
  AstryxDatePickerSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxDatePickerComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxDatePickerProps>();
    _props = defaultProps;
    _surface = [[AstryxDatePickerSurfaceView alloc] initWithFrame:self.bounds];
    _surface.eventSink = self;
    // The picker or the pill inside is the accessible element; this view is not.
    self.isAccessibilityElement = NO;
    if (_surface.hasContent) self.contentView = _surface;
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxDatePickerProps>(props);
  AstryxDatePickerSurfaceView *surface = _surface;
  surface.mode = AstryxDatePickerSeamModeFromWire(AstryxString(toString(next.mode)));
  surface.pickerStyle = AstryxDatePickerSeamPickerStyleFromWire(AstryxString(toString(next.pickerStyle)));
  surface.value = AstryxString(next.value);
  surface.minimumValue = AstryxString(next.minimumValue);
  surface.maximumValue = AstryxString(next.maximumValue);
  surface.localeIdentifier = AstryxString(next.localeIdentifier);
  surface.firstWeekday = next.firstWeekday;
  surface.minuteInterval = next.minuteInterval;
  surface.hourCycle = AstryxString(next.hourCycle);
  surface.pillTitle = AstryxString(next.pillTitle);
  surface.pillIsPlaceholder = next.pillIsPlaceholder;
  surface.pickerEnabled = next.pickerEnabled;
  surface.appearance = [[AstryxDatePickerSeamAppearance alloc] initWithColorScheme:AstryxString(next.appearance.colorScheme)
                                                                         themeName:AstryxString(next.appearance.themeName)
                                                                            accent:AstryxSeamColorUnset()
                                                                            radius:next.appearance.radius];
  // React Native's colours may be dynamic (platform colours): handed over as UIColors.
  surface.appearanceAccentUIColor = RCTUIColorFromSharedColor(next.appearance.accent);
  surface.pickerTintUIColor = RCTUIColorFromSharedColor(next.pickerTint);
  surface.colorScheme = AstryxString(next.colorScheme);
  surface.pickerAccessibilityLabel = AstryxString(next.pickerAccessibilityLabel);
  surface.pickerAccessibilityHint = AstryxString(next.pickerAccessibilityHint);
  [surface didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

// Fabric recycles component views: without this a reused view kept the previous instance's UIDatePicker (its value, mode
// and limits, an open compact-picker editing session) and its last reported size until the next updateProps.
// The surface goes back to a fresh state; the next mount's props rebuild it.
- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_surface prepareForReuse];
}

#pragma mark - Events (AstryxDatePickerEvents)

- (void)onValueChange:(NSString *)value
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxDatePickerEventEmitter>(_eventEmitter)->onValueChange({.value = std::string(value.UTF8String)});
}

- (void)onPillPress
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxDatePickerEventEmitter>(_eventEmitter)->onPillPress({});
}

- (void)onEditingChange:(BOOL)isEditing
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxDatePickerEventEmitter>(_eventEmitter)->onEditingChange({.isEditing = (bool)isEditing});
}

- (void)onPickerSize:(double)width height:(double)height
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxDatePickerEventEmitter>(_eventEmitter)->onPickerSize({.width = width, .height = height});
}

@end
