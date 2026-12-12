// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeTextField: a UITextField in the system rounded style, for TextInput `presentation` native. The library
// keeps Astryx's label above it and the description and status message below (FieldShell), so forms line up.
//
// - Text: placeholder; controlled `text` applied only when `mostRecentEventCount` has caught up with the changes this
//   field sent (React Native's TextInput scheme), so a keystroke in flight is never overwritten. Each edit sends
//   onTextChange with the new text and count.
// - Keyboard: secureTextEntry, keyboardType (email → emailAddress, numeric → numberPad, decimal → decimalPad, phone →
//   phonePad, url → URL, search → webSearch), returnKeyType, autocapitalizationType, autocorrectionType,
//   spellCheckingType, textContentType (password, emailAddress).
// - Clear button: clearButtonMode `.whileEditing` (UIKit's own ⓧ); clearing sends onTextChange('').
// - Icons: `startSystemImage` (SF Symbol) centred in a 28 pt leftView box; loading puts a UIActivityIndicatorView in the rightView.
// - States: `editable` false keeps the field focusable and selectable but refuses edits (read-only); `enabled` false
//   disables it, with tertiary-label text. `status` draws a 1 pt border in `statusTint` over the rounded style; for
//   `error` the caret takes it too. `tint` (the theme accent) is the caret and selection colour otherwise.
// - Box: `fieldStyle` `bordered` is UITextField's rounded rect. `filled` (a theme that fills its field boxes, iOS
//   Default) sets borderStyle none, `fill` as the background, `cornerRadius` with continuous corners and `insetX` on
//   both sides of the text (the icon and clear button move in with it); the status border is a layer border only while
//   a status is set, and while editing with no status the `tint` border marks focus, as the drawn boxes do.
// - Search: `search` (SearchInput's `presentation` native) is UIKit's own search field, UISearchTextField: its fill, magnifier and clear
//   button (the field is replaced when the style changes; the text carries over, focus ends), with the status border
//   when a status is set; `startSystemImage`, `fill`, `cornerRadius` and `insetX` do not apply.
// - Fonts follow the size (sm subheadline, md body, lg title3) and Dynamic Type; the fitting height is reported through
//   onIntrinsicSize. `dark` sets overrideUserInterfaceStyle (the Astryx mode, not the system's).
// - Focus: onFocusChange on begin/end editing; Return sends onReturn and ends editing (a single-line field); commands
//   focus/blur serve TextInput's InputHandle; `autoFocus` focuses once the field is in a window.
// - Accessibility: the UITextField is the element, with `axLabel` and `axHint` (its value is the text).
#import "AstryxNativeTextField.h"

#import "AstryxNativeTextFieldView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxNativeTextFieldView (no React Native types). Each update writes the
// props that changed since the last update through the generated AstryxNativeTextFieldHost, then calls didUpdateProps
// once; colours go through the view's UIColor setters (React Native's colours may be dynamic). Events come back through
// AstryxNativeTextFieldEvents and go out through the emitter; the focus/blur commands call the view.

@interface AstryxNativeTextField () <RCTAstryxNativeTextFieldViewProtocol, AstryxNativeTextFieldEvents>
@end

// Codegen's enums and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxNativeTextFieldSize::Lg == AstryxNativeTextFieldSeamSizeLg, "size cases");
static_assert((int)AstryxNativeTextFieldKeyboard::Search == AstryxNativeTextFieldSeamKeyboardSearch, "keyboard cases");
static_assert((int)AstryxNativeTextFieldContentType::EmailAddress == AstryxNativeTextFieldSeamContentTypeEmailAddress, "contentType cases");
static_assert((int)AstryxNativeTextFieldReturnKey::Send == AstryxNativeTextFieldSeamReturnKeySend, "returnKey cases");
static_assert((int)AstryxNativeTextFieldCapitalize::Characters == AstryxNativeTextFieldSeamCapitalizeCharacters, "capitalize cases");
static_assert((int)AstryxNativeTextFieldSpellCheck::No == AstryxNativeTextFieldSeamSpellCheckNo, "spellCheck cases");
static_assert((int)AstryxNativeTextFieldStatus::Success == AstryxNativeTextFieldSeamStatusSuccess, "status cases");
static_assert((int)AstryxNativeTextFieldFieldStyle::Filled == AstryxNativeTextFieldSeamFieldStyleFilled, "fieldStyle cases");

@implementation AstryxNativeTextField {
  AstryxNativeTextFieldView *_host;
  // The props last written to the view (null: none yet), diffed against each update.
  std::shared_ptr<const AstryxNativeTextFieldProps> _written;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxNativeTextFieldComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxNativeTextFieldProps>();
    _props = defaultProps;
    _host = [[AstryxNativeTextFieldView alloc] initWithFrame:self.bounds];
    _host.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_host];
    self.isAccessibilityElement = NO;
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  static const AstryxNativeTextFieldProps defaults{};
  const auto nextShared = std::static_pointer_cast<const AstryxNativeTextFieldProps>(props);
  const AstryxNativeTextFieldProps &next = *nextShared;
  const AstryxNativeTextFieldProps &was = _written ? *_written : defaults;
  AstryxNativeTextFieldView *view = _host;
  if (was.text != next.text) view.textProp = RCTNSStringFromString(next.text);
  if (was.mostRecentEventCount != next.mostRecentEventCount) view.mostRecentEventCount = next.mostRecentEventCount;
  if (was.placeholder != next.placeholder) view.placeholder = RCTNSStringFromString(next.placeholder);
  if (was.size != next.size) view.size = (AstryxNativeTextFieldSeamSize)next.size;
  if (was.secure != next.secure) view.secure = next.secure;
  if (was.keyboard != next.keyboard) view.keyboard = (AstryxNativeTextFieldSeamKeyboard)next.keyboard;
  if (was.contentType != next.contentType) view.contentType = (AstryxNativeTextFieldSeamContentType)next.contentType;
  if (was.returnKey != next.returnKey) view.returnKey = (AstryxNativeTextFieldSeamReturnKey)next.returnKey;
  if (was.capitalize != next.capitalize) view.capitalize = (AstryxNativeTextFieldSeamCapitalize)next.capitalize;
  if (was.autoCorrect != next.autoCorrect) view.autoCorrect = next.autoCorrect;
  if (was.spellCheck != next.spellCheck) view.spellCheck = (AstryxNativeTextFieldSeamSpellCheck)next.spellCheck;
  if (was.clearButton != next.clearButton) view.clearButton = next.clearButton;
  if (was.startSystemImage != next.startSystemImage) view.startSystemImage = RCTNSStringFromString(next.startSystemImage);
  if (was.loading != next.loading) view.loading = next.loading;
  if (was.editable != next.editable) view.editable = next.editable;
  if (was.enabled != next.enabled) view.enabledProp = next.enabled;
  if (was.status != next.status) view.status = (AstryxNativeTextFieldSeamStatus)next.status;
  if (was.autoFocus != next.autoFocus) view.autoFocus = next.autoFocus;
  if (was.appearance.colorScheme != next.appearance.colorScheme || was.appearance.themeName != next.appearance.themeName ||
      was.appearance.accent != next.appearance.accent || was.appearance.radius != next.appearance.radius) {
    view.appearance = [[AstryxNativeTextFieldSeamAppearance alloc] initWithColorScheme:RCTNSStringFromString(next.appearance.colorScheme)
                                                                             themeName:RCTNSStringFromString(next.appearance.themeName)
                                                                                accent:AstryxSeamColorUnset()
                                                                                radius:next.appearance.radius];
    view.appearanceAccentUIColor = RCTUIColorFromSharedColor(next.appearance.accent);
  }
  if (was.tint != next.tint) view.tintUIColor = RCTUIColorFromSharedColor(next.tint);
  if (was.statusTint != next.statusTint) view.statusTintUIColor = RCTUIColorFromSharedColor(next.statusTint);
  if (was.fieldStyle != next.fieldStyle) view.fieldStyle = (AstryxNativeTextFieldSeamFieldStyle)next.fieldStyle;
  if (was.search != next.search) view.search = next.search;
  if (was.fill != next.fill) view.fillUIColor = RCTUIColorFromSharedColor(next.fill);
  if (was.cornerRadius != next.cornerRadius) view.cornerRadius = next.cornerRadius;
  if (was.insetX != next.insetX) view.insetX = next.insetX;
  if (was.dark != next.dark) view.dark = next.dark;
  if (was.axLabel != next.axLabel) view.axLabel = RCTNSStringFromString(next.axLabel);
  if (was.axHint != next.axHint) view.axHint = RCTNSStringFromString(next.axHint);
  if (was.axAccessible != next.axAccessible) view.axAccessible = next.axAccessible;
  if (was.axSelected != next.axSelected) view.axSelected = next.axSelected;
  if (was.axLanguage != next.axLanguage) view.axLanguage = RCTNSStringFromString(next.axLanguage);
  // accessibilityActions: React Native builds them on this component view (super's updateProps).
  view.forwardedAccessibilityActions = self.accessibilityCustomActions;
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
  RCTAstryxNativeTextFieldHandleCommand(self, commandName, args);
}

- (void)focus
{
  [_host focus];
}

- (void)blur
{
  [_host blur];
}

#pragma mark AstryxNativeTextFieldEvents

- (std::shared_ptr<const AstryxNativeTextFieldEventEmitter>)fieldEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxNativeTextFieldEventEmitter>(_eventEmitter);
}

- (void)onTextChange:(NSString *)text eventCount:(int32_t)eventCount
{
  auto emitter = [self fieldEmitter];
  if (emitter) emitter->onTextChange(AstryxNativeTextFieldEventEmitter::OnTextChange{.text = RCTStringFromNSString(text), .eventCount = eventCount});
}

- (void)onFocusChange:(BOOL)focused
{
  auto emitter = [self fieldEmitter];
  if (emitter) emitter->onFocusChange(AstryxNativeTextFieldEventEmitter::OnFocusChange{.focused = (bool)focused});
}

- (void)onReturn:(NSString *)text
{
  auto emitter = [self fieldEmitter];
  if (emitter) emitter->onReturn(AstryxNativeTextFieldEventEmitter::OnReturn{.text = RCTStringFromNSString(text)});
}

- (void)onIntrinsicSize:(double)width height:(double)height
{
  auto emitter = [self fieldEmitter];
  if (emitter) emitter->onIntrinsicSize(AstryxNativeTextFieldEventEmitter::OnIntrinsicSize{.width = (Float)width, .height = (Float)height});
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_host prepareForReuse];
}

@end
