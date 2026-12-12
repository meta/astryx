// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeButton: a UIButton drawn with UIButton.Configuration, for Button `presentation` native.
//
// - Variant → configuration: primary `.filled()`; secondary `.tinted()`; ghost `.plain()`; destructive `.filled()` in
//   the system red with UIButtonRoleDestructive. `buttonStyle: glass` (a floating Button) on iOS 26+: primary and
//   destructive `.prominentGlass()`, secondary and ghost `.glass()`; below iOS 26 the standard mapping.
// - Size → buttonSize: sm `.small`, md `.medium`, lg `.large`.
// - Tint: the theme's accent as the button's tintColor (filled background, tinted/plain foreground); destructive uses
//   `destructiveTint` when given, else systemRed. A primary button's label (filled or prominent glass) takes
//   `tintForeground` (the theme's onAccent), so a light accent — Neutral's dark mode — keeps a legible label. `dark` sets overrideUserInterfaceStyle, so the control follows the
//   Astryx mode rather than the system's.
// - Shape: the appearance's `radius` (the theme's element radius; README "Theme tokens that reach the native views") is
//   a fixed corner style on a standard button (AstryxControlShape.h: 0 keeps UIKit's dynamic corners, glass keeps its
//   capsule, capped at half the height).
// - Icon: `systemImage` (an SF Symbol name the JS side resolved from the Astryx icon) before the title.
// - Loading: showsActivityIndicator (replaces the image, or sits before the title). Presses still arrive; the library
//   ignores them while busy unless the Button is interruptible.
// - Disabled: enabled = NO (UIKit's disabled look; no activation).
// - Touch tracking: UIKit's own control tracking, plus the library's travel rule: AstryxTrackingButton stops tracking
//   (unhighlights, sends no action) once the finger travels more than `pressSlop` from touch-down. A scroll view's pan
//   cancels it too (React Native's scroll view cancels UIControl touches), and a system gesture that claims the touch
//   cancels it through UIKit (cancelsTouchesInView). A still hold fires on release, as UIButton does (HIG; R3).
// - Accessibility: the UIButton is the element (label `axLabel`, hint `axHint`, link trait for `axLink`, "busy" via
//   accessibilityValue while loading; UIKit adds "dimmed" when disabled). The host view itself is not an element.
// - Size: the fitting size (sizeThatFits) is reported through onIntrinsicSize whenever the content changes; the JS
//   wrapper sizes the view with it. Sizes are cached process-wide by content + text-size traits.
// - Updates: each group of UIKit state (colours, configuration, enabled, accessibility) is re-applied only when its
//   props changed since the last update (a re-render that changes nothing rebuilds nothing).
#import "AstryxNativeButton.h"

#import "AstryxNativeButtonView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxNativeButtonView (no React Native types). Each update writes the props
// that changed since the last update through the generated AstryxNativeButtonHost, then calls didUpdateProps once;
// colours go through the view's UIColor setters (React Native's colours may be dynamic). Events come back through
// AstryxNativeButtonEvents and go out through the emitter.

@interface AstryxNativeButton () <RCTAstryxNativeButtonViewProtocol, AstryxNativeButtonEvents>
@end

// Codegen's enums and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxNativeButtonVariant::Destructive == AstryxNativeButtonSeamVariantDestructive, "variant cases");
static_assert((int)AstryxNativeButtonSize::Lg == AstryxNativeButtonSeamSizeLg, "size cases");
static_assert((int)AstryxNativeButtonButtonStyle::Glass == AstryxNativeButtonSeamButtonStyleGlass, "buttonStyle cases");

@implementation AstryxNativeButton {
  AstryxNativeButtonView *_host;
  // The props last written to the view (null: none yet), diffed against each update.
  std::shared_ptr<const AstryxNativeButtonProps> _written;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxNativeButtonComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxNativeButtonProps>();
    _props = defaultProps;
    _host = [[AstryxNativeButtonView alloc] initWithFrame:self.bounds];
    _host.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_host];
    self.isAccessibilityElement = NO;
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  [self writeProps:std::static_pointer_cast<const AstryxNativeButtonProps>(props)];
}

- (void)writeProps:(const std::shared_ptr<const AstryxNativeButtonProps> &)nextShared
{
  static const AstryxNativeButtonProps defaults{};
  const AstryxNativeButtonProps &next = *nextShared;
  const AstryxNativeButtonProps &was = _written ? *_written : defaults;
  AstryxNativeButtonView *view = _host;
  if (was.title != next.title) view.title = RCTNSStringFromString(next.title);
  if (was.variant != next.variant) view.variant = (AstryxNativeButtonSeamVariant)next.variant;
  if (was.size != next.size) view.size = (AstryxNativeButtonSeamSize)next.size;
  if (was.buttonStyle != next.buttonStyle) view.buttonStyle = (AstryxNativeButtonSeamButtonStyle)next.buttonStyle;
  if (was.systemImage != next.systemImage) view.systemImage = RCTNSStringFromString(next.systemImage);
  if (was.loading != next.loading) view.loading = next.loading;
  if (was.enabled != next.enabled) view.enabledProp = next.enabled;
  if (was.appearance.colorScheme != next.appearance.colorScheme || was.appearance.themeName != next.appearance.themeName ||
      was.appearance.accent != next.appearance.accent || was.appearance.radius != next.appearance.radius) {
    view.appearance = [[AstryxNativeButtonSeamAppearance alloc] initWithColorScheme:RCTNSStringFromString(next.appearance.colorScheme)
                                                                          themeName:RCTNSStringFromString(next.appearance.themeName)
                                                                             accent:AstryxSeamColorUnset()
                                                                             radius:next.appearance.radius];
    view.appearanceAccentUIColor = RCTUIColorFromSharedColor(next.appearance.accent);
  }
  if (was.tint != next.tint) view.tintUIColor = RCTUIColorFromSharedColor(next.tint);
  if (was.tintForeground != next.tintForeground) view.tintForegroundUIColor = RCTUIColorFromSharedColor(next.tintForeground);
  if (was.destructiveTint != next.destructiveTint) view.destructiveTintUIColor = RCTUIColorFromSharedColor(next.destructiveTint);
  if (was.dark != next.dark) view.dark = next.dark;
  if (was.pressSlop != next.pressSlop) view.pressSlop = next.pressSlop;
  if (was.axLabel != next.axLabel) view.axLabel = RCTNSStringFromString(next.axLabel);
  if (was.axHint != next.axHint) view.axHint = RCTNSStringFromString(next.axHint);
  if (was.axLink != next.axLink) view.axLink = next.axLink;
  if (was.axBusy != next.axBusy) view.axBusy = next.axBusy;
  if (was.axAccessible != next.axAccessible) view.axAccessible = next.axAccessible;
  if (was.axSelected != next.axSelected) view.axSelected = next.axSelected;
  if (was.axValue != next.axValue) view.axValue = RCTNSStringFromString(next.axValue);
  if (was.axLanguage != next.axLanguage) view.axLanguage = RCTNSStringFromString(next.axLanguage);
  // accessibilityActions: React Native builds them on this component view (super's updateProps).
  view.forwardedAccessibilityActions = self.accessibilityCustomActions;
  [view didUpdateProps];
  // The mode the view chose holds for this whole component view, as it always has.
  self.overrideUserInterfaceStyle = view.overrideUserInterfaceStyle;
  _written = nextShared;
}

#pragma mark AstryxNativeButtonEvents

- (void)onNativePress:(int32_t)count
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxNativeButtonEventEmitter>(_eventEmitter)
      ->onNativePress(AstryxNativeButtonEventEmitter::OnNativePress{.count = count});
}

- (void)onIntrinsicSize:(double)width height:(double)height
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxNativeButtonEventEmitter>(_eventEmitter)
      ->onIntrinsicSize(AstryxNativeButtonEventEmitter::OnIntrinsicSize{.width = (Float)width, .height = (Float)height});
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  // The first props arrive before the emitter; the size is reported once it can be sent.
  _host.eventSink = self;
  [_host resendIntrinsicSize];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_host prepareForReuse];
}

@end
