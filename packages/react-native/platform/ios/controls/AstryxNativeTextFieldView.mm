// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeTextFieldView: the native text field's UIKit half (AstryxNativeTextField.mm describes the behaviour). It
// knows no engine: it adopts the generated AstryxNativeTextFieldHost (typed props in, didUpdateProps once per update,
// which re-applies the field's whole state so the controlled-text rule is checked on every update; events out through
// `eventSink`).
#import "AstryxNativeTextFieldView.h"

#import "AstryxSeamColor.h"

/** A UITextField whose text, placeholder, icon and clear button sit `insetX` in from each side (the filled box). */
@interface AstryxInsetTextField : UITextField
@property (nonatomic) CGFloat insetX;
@end

@implementation AstryxInsetTextField

- (CGRect)insetText:(CGRect)rect
{
  return CGRectInset(rect, self.insetX, 0);
}

- (CGRect)textRectForBounds:(CGRect)bounds
{
  return [self insetText:[super textRectForBounds:bounds]];
}

- (CGRect)editingRectForBounds:(CGRect)bounds
{
  return [self insetText:[super editingRectForBounds:bounds]];
}

// No placeholderRectForBounds override: UIKit derives the placeholder's rect from textRectForBounds, which is already
// inset, so insetting it again drew the placeholder insetX further in than the text (seen on the iOS 27 simulator).

- (CGRect)leftViewRectForBounds:(CGRect)bounds
{
  return CGRectOffset([super leftViewRectForBounds:bounds], self.insetX, 0);
}

- (CGRect)rightViewRectForBounds:(CGRect)bounds
{
  return CGRectOffset([super rightViewRectForBounds:bounds], -self.insetX, 0);
}

- (CGRect)clearButtonRectForBounds:(CGRect)bounds
{
  return CGRectOffset([super clearButtonRectForBounds:bounds], -self.insetX, 0);
}

@end

static NSString *_Nullable AstryxFieldNilIfEmpty(NSString *_Nullable text)
{
  return text.length > 0 ? text : nil;
}

static UIKeyboardType AstryxKeyboardType(AstryxNativeTextFieldSeamKeyboard keyboard)
{
  switch (keyboard) {
    case AstryxNativeTextFieldSeamKeyboardDefault: return UIKeyboardTypeDefault;
    case AstryxNativeTextFieldSeamKeyboardEmail: return UIKeyboardTypeEmailAddress;
    case AstryxNativeTextFieldSeamKeyboardNumeric: return UIKeyboardTypeNumberPad;
    case AstryxNativeTextFieldSeamKeyboardDecimal: return UIKeyboardTypeDecimalPad;
    case AstryxNativeTextFieldSeamKeyboardPhone: return UIKeyboardTypePhonePad;
    case AstryxNativeTextFieldSeamKeyboardUrl: return UIKeyboardTypeURL;
    case AstryxNativeTextFieldSeamKeyboardSearch: return UIKeyboardTypeWebSearch;
  }
  return UIKeyboardTypeDefault;
}

static UIReturnKeyType AstryxReturnKey(AstryxNativeTextFieldSeamReturnKey key)
{
  switch (key) {
    case AstryxNativeTextFieldSeamReturnKeyDefault: return UIReturnKeyDefault;
    case AstryxNativeTextFieldSeamReturnKeyEnter: return UIReturnKeyDefault;
    case AstryxNativeTextFieldSeamReturnKeyDone: return UIReturnKeyDone;
    case AstryxNativeTextFieldSeamReturnKeyGo: return UIReturnKeyGo;
    case AstryxNativeTextFieldSeamReturnKeyNext: return UIReturnKeyNext;
    case AstryxNativeTextFieldSeamReturnKeyPrevious: return UIReturnKeyDefault;
    case AstryxNativeTextFieldSeamReturnKeySearch: return UIReturnKeySearch;
    case AstryxNativeTextFieldSeamReturnKeySend: return UIReturnKeySend;
  }
  return UIReturnKeyDefault;
}

static UITextAutocapitalizationType AstryxCapitalize(AstryxNativeTextFieldSeamCapitalize capitalize)
{
  switch (capitalize) {
    case AstryxNativeTextFieldSeamCapitalizeNone: return UITextAutocapitalizationTypeNone;
    case AstryxNativeTextFieldSeamCapitalizeSentences: return UITextAutocapitalizationTypeSentences;
    case AstryxNativeTextFieldSeamCapitalizeWords: return UITextAutocapitalizationTypeWords;
    case AstryxNativeTextFieldSeamCapitalizeCharacters: return UITextAutocapitalizationTypeAllCharacters;
  }
  return UITextAutocapitalizationTypeSentences;
}

static UIFontTextStyle AstryxTextStyle(AstryxNativeTextFieldSeamSize size)
{
  switch (size) {
    case AstryxNativeTextFieldSeamSizeSm: return UIFontTextStyleSubheadline;
    case AstryxNativeTextFieldSeamSizeMd: return UIFontTextStyleBody;
    case AstryxNativeTextFieldSeamSizeLg: return UIFontTextStyleTitle3;
  }
  return UIFontTextStyleBody;
}

@interface AstryxNativeTextFieldView () <UITextFieldDelegate>
@end

@implementation AstryxNativeTextFieldView {
  /** The field in place: an AstryxInsetTextField, or with `search` a UISearchTextField. */
  UITextField *_field;
  BOOL _filled;
  /** Whether the field in place is the search field (it follows `search` at the next update). */
  BOOL _searchInPlace;
  UIColor *_accent;
  UIColor *_appliedStatusTint;
  UIImageView *_startIcon;
  UIView *_startIconBox;
  UIActivityIndicatorView *_spinner;
  int32_t _eventCount;
  BOOL _autoFocusPending;
  BOOL _autoFocusSeen;
  CGSize _reportedSize;
}

@synthesize textProp = _textProp;
@synthesize mostRecentEventCount = _mostRecentEventCount;
@synthesize placeholder = _placeholder;
@synthesize size = _size;
@synthesize secure = _secure;
@synthesize keyboard = _keyboard;
@synthesize contentType = _contentType;
@synthesize returnKey = _returnKey;
@synthesize capitalize = _capitalize;
@synthesize autoCorrect = _autoCorrect;
@synthesize spellCheck = _spellCheck;
@synthesize clearButton = _clearButton;
@synthesize startSystemImage = _startSystemImage;
@synthesize loading = _loading;
@synthesize editable = _editable;
@synthesize enabledProp = _enabledProp;
@synthesize status = _status;
@synthesize autoFocus = _autoFocus;
@synthesize appearance = _appearance;
@synthesize tint = _tint;
@synthesize statusTint = _statusTint;
@synthesize fieldStyle = _fieldStyle;
@synthesize search = _search;
@synthesize fill = _fill;
@synthesize cornerRadius = _cornerRadius;
@synthesize insetX = _insetX;
@synthesize dark = _dark;
@synthesize axLabel = _axLabel;
@synthesize axHint = _axHint;
@synthesize axAccessible = _axAccessible;
@synthesize axSelected = _axSelected;
@synthesize axLanguage = _axLanguage;
@synthesize eventSink = _eventSink;

- (void)setTint:(AstryxSeamOptionalColor)tint
{
  _tint = tint;
  _tintUIColor = AstryxSeamOptionalUIColor(tint);
}

- (void)setStatusTint:(AstryxSeamOptionalColor)statusTint
{
  _statusTint = statusTint;
  _statusTintUIColor = AstryxSeamOptionalUIColor(statusTint);
}

- (void)setFill:(AstryxSeamOptionalColor)fill
{
  _fill = fill;
  _fillUIColor = AstryxSeamOptionalUIColor(fill);
}

- (void)setAppearance:(nullable AstryxNativeTextFieldSeamAppearance *)appearance
{
  _appearance = appearance;
  _appearanceAccentUIColor = appearance != nil ? AstryxSeamOptionalUIColor(appearance.accent) : nil;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    // The spec's defaults: the engine sets only props that differ from them.
    _size = AstryxNativeTextFieldSeamSizeMd;
    _capitalize = AstryxNativeTextFieldSeamCapitalizeSentences;
    _autoCorrect = YES;
    _editable = YES;
    _enabledProp = YES;
    _axAccessible = YES;
    _field = [self makeField:NO];
    _field.borderStyle = UITextBorderStyleRoundedRect;
    [self addSubview:_field];
    self.isAccessibilityElement = NO;
  }
  return self;
}

/** A new field wired to this view: the rounded/filled field, or UIKit's search field. */
- (UITextField *)makeField:(BOOL)search
{
  UITextField *field = search ? [[UISearchTextField alloc] initWithFrame:self.bounds] : [[AstryxInsetTextField alloc] initWithFrame:self.bounds];
  field.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  field.adjustsFontForContentSizeCategory = YES;
  field.delegate = self;
  [field addTarget:self action:@selector(textDidChange) forControlEvents:UIControlEventEditingChanged];
  return field;
}

/**
 * Puts the search field (or back the rounded/filled one) in place when `search` changes: UISearchTextField
 * is its own class. The text carries over; a focused field ends editing first (its end event reports the blur).
 */
- (void)applySearchStyle:(BOOL)search
{
  if (search == _searchInPlace) return;
  _searchInPlace = search;
  UITextField *old = _field;
  if (old.isFirstResponder) [old resignFirstResponder];
  UITextField *next = [self makeField:search];
  next.text = old.text;
  [old removeTarget:self action:NULL forControlEvents:UIControlEventAllEvents];
  old.delegate = nil;
  [old removeFromSuperview];
  _field = next;
  _startIconBox = nil;
  _startIcon = nil;
  [self insertSubview:next atIndex:0];
}

/** The inset (filled box) on the rounded field; the search field has none. */
- (void)setFieldInsetX:(CGFloat)insetX
{
  if ([_field isKindOfClass:AstryxInsetTextField.class]) ((AstryxInsetTextField *)_field).insetX = insetX;
}

#pragma mark Apply

- (void)didUpdateProps
{
  // The appearance wins when it carries a mode; the legacy `dark`, `tint`, `fill` and `cornerRadius` serve an older
  // JavaScript.
  BOOL hasAppearance = _appearance.colorScheme.length > 0;
  BOOL dark = hasAppearance ? [_appearance.colorScheme isEqualToString:@"dark"] : _dark;
  self.overrideUserInterfaceStyle = dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
  [self applySearchStyle:_search];
  // Controlled text applies only once the caller has caught up with the edits this field sent, so a keystroke in
  // flight is never overwritten.
  NSString *text = _textProp ?: @"";
  if (_mostRecentEventCount >= _eventCount && ![_field.text isEqualToString:text]) {
    UITextRange *selection = _field.selectedTextRange;
    _field.text = text;
    if (selection != nil && _field.isFirstResponder) _field.selectedTextRange = selection;
  }
  NSString *placeholder = AstryxFieldNilIfEmpty(_placeholder);
  _field.placeholder = placeholder;

  _field.font = [UIFont preferredFontForTextStyle:AstryxTextStyle(_size)];
  _field.secureTextEntry = _secure;
  _field.keyboardType = AstryxKeyboardType(_keyboard);
  _field.returnKeyType = AstryxReturnKey(_returnKey);
  _field.autocapitalizationType = AstryxCapitalize(_capitalize);
  _field.autocorrectionType = _autoCorrect ? UITextAutocorrectionTypeYes : UITextAutocorrectionTypeNo;
  switch (_spellCheck) {
    case AstryxNativeTextFieldSeamSpellCheckDefault: _field.spellCheckingType = UITextSpellCheckingTypeDefault; break;
    case AstryxNativeTextFieldSeamSpellCheckYes: _field.spellCheckingType = UITextSpellCheckingTypeYes; break;
    case AstryxNativeTextFieldSeamSpellCheckNo: _field.spellCheckingType = UITextSpellCheckingTypeNo; break;
  }
  switch (_contentType) {
    case AstryxNativeTextFieldSeamContentTypeNone: _field.textContentType = nil; break;
    case AstryxNativeTextFieldSeamContentTypePassword: _field.textContentType = UITextContentTypePassword; break;
    case AstryxNativeTextFieldSeamContentTypeEmailAddress: _field.textContentType = UITextContentTypeEmailAddress; break;
  }
  _field.clearButtonMode = _clearButton ? UITextFieldViewModeWhileEditing : UITextFieldViewModeNever;

  // The search field keeps its own magnifier in the leftView.
  if (!_search) [self applyStartIcon:AstryxFieldNilIfEmpty(_startSystemImage)];
  [self applyLoading:_loading];

  _field.enabled = _enabledProp;
  _field.textColor = _enabledProp ? UIColor.labelColor : UIColor.tertiaryLabelColor;

  UIColor *accent = (hasAppearance ? _appearanceAccentUIColor : _tintUIColor) ?: UIColor.tintColor;
  UIColor *statusTint = _statusTintUIColor;
  BOOL hasStatus = _status != AstryxNativeTextFieldSeamStatusNone && statusTint != nil;
  _field.tintColor = hasStatus && _status == AstryxNativeTextFieldSeamStatusError ? statusTint : accent;
  _accent = accent;
  _appliedStatusTint = hasStatus ? statusTint : nil;
  _filled = _fieldStyle == AstryxNativeTextFieldSeamFieldStyleFilled;
  if (_search) {
    // UIKit's search field draws its own capsule fill; only the status border (applyBorder) is added.
    _field.clearButtonMode = UITextFieldViewModeWhileEditing;
  } else if (_filled) {
    _field.borderStyle = UITextBorderStyleNone;
    // The theme's fill when it sends one; none sent (a theme asking for the system's fill) draws UIKit's own, dynamic
    // across mode and Increase Contrast. With an appearance the radius is the theme's element radius.
    _field.backgroundColor = _fillUIColor ?: UIColor.tertiarySystemFillColor;
    _field.layer.cornerRadius = hasAppearance && _appearance.radius > 0 ? _appearance.radius : _cornerRadius;
    _field.layer.cornerCurve = kCACornerCurveContinuous;
    [self setFieldInsetX:_insetX];
  } else {
    _field.borderStyle = UITextBorderStyleRoundedRect;
    _field.backgroundColor = nil;
    _field.layer.cornerRadius = 5;
    _field.layer.cornerCurve = kCACornerCurveCircular;
    [self setFieldInsetX:0];
  }
  [self applyBorder];

  // The UITextField is the accessibility element. Its role and value are the field's own (its text).
  _field.isAccessibilityElement = _axAccessible;
  _field.accessibilityLabel = AstryxFieldNilIfEmpty(_axLabel) ?: placeholder;
  _field.accessibilityHint = AstryxFieldNilIfEmpty(_axHint);
  _field.accessibilityTraits = _axSelected ? (UIAccessibilityTraitNone | UIAccessibilityTraitSelected) : UIAccessibilityTraitNone;
  _field.accessibilityLanguage = AstryxFieldNilIfEmpty(_axLanguage);
  _field.accessibilityCustomActions = _forwardedAccessibilityActions;

  if (_autoFocus && !_autoFocusSeen) {
    _autoFocusPending = YES;
    [self focusIfPending];
  }
  _autoFocusSeen = _autoFocus;
  [self reportIntrinsicSize];
}

/** The layer border: the status colour while a status is set; in the filled box, the accent while editing. */
- (void)applyBorder
{
  UIColor *border = _appliedStatusTint ?: (_filled && _field.isEditing ? _accent : nil);
  _field.layer.borderWidth = border != nil ? 1 : 0;
  _field.layer.borderColor = border.CGColor;
}

- (void)applyStartIcon:(nullable NSString *)name
{
  if (name == nil) {
    _field.leftView = nil;
    _field.leftViewMode = UITextFieldViewModeNever;
    return;
  }
  if (_startIcon == nil) {
    // The symbol sits centred in a fixed 28 pt box: UIKit sizes an image view used as the leftView to its image, which
    // drew the glyph against the rounded box's leading edge with no room before it. A plain view keeps its frame.
    _startIconBox = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 28, 20)];
    _startIcon = [[UIImageView alloc] initWithFrame:_startIconBox.bounds];
    _startIcon.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _startIcon.contentMode = UIViewContentModeCenter;
    _startIcon.tintColor = UIColor.secondaryLabelColor;
    [_startIconBox addSubview:_startIcon];
  }
  UIImageSymbolConfiguration *configuration = [UIImageSymbolConfiguration configurationWithTextStyle:AstryxTextStyle(_size) scale:UIImageSymbolScaleSmall];
  _startIcon.image = [UIImage systemImageNamed:name withConfiguration:configuration];
  _field.leftView = _startIconBox;
  _field.leftViewMode = UITextFieldViewModeAlways;
}

- (void)applyLoading:(BOOL)loading
{
  if (!loading) {
    [_spinner stopAnimating];
    _field.rightView = nil;
    _field.rightViewMode = UITextFieldViewModeNever;
    return;
  }
  if (_spinner == nil) _spinner = [[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleMedium];
  _field.rightView = _spinner;
  _field.rightViewMode = UITextFieldViewModeAlways;
  [_spinner startAnimating];
}

#pragma mark Size

- (void)reportIntrinsicSize
{
  CGSize size = [_field sizeThatFits:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX)];
  // UIKit's standard rounded field is 34 pt at the body size: the line plus 7 pt above and below.
  CGFloat height = ceil(MAX(size.height, _field.font.lineHeight + 14));
  CGSize reported = CGSizeMake(ceil(size.width), height);
  if (CGSizeEqualToSize(reported, _reportedSize) || self.eventSink == nil) return;
  _reportedSize = reported;
  [self.eventSink onIntrinsicSize:reported.width height:reported.height];
}

- (void)resendIntrinsicSize
{
  _reportedSize = CGSizeZero;
  [self reportIntrinsicSize];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  if (previousTraitCollection.preferredContentSizeCategory == self.traitCollection.preferredContentSizeCategory) return;
  // This view hears of the new text size before its field has re-sized its font, so measuring now reports the old
  // size. Measure on the next main-queue turn, after the field has adjusted.
  __weak __typeof(self) weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    [weakSelf reportIntrinsicSize];
  });
}

#pragma mark Focus

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self focusIfPending];
}

- (void)focusIfPending
{
  if (!_autoFocusPending || self.window == nil) return;
  _autoFocusPending = NO;
  dispatch_async(dispatch_get_main_queue(), ^{
    [self->_field becomeFirstResponder];
  });
}

- (void)focus
{
  [_field becomeFirstResponder];
}

- (void)blur
{
  [_field resignFirstResponder];
}

#pragma mark Field events

- (void)textDidChange
{
  _eventCount += 1;
  [self.eventSink onTextChange:_field.text ?: @"" eventCount:_eventCount];
}

- (BOOL)textField:(UITextField *)textField shouldChangeCharactersInRange:(NSRange)range replacementString:(NSString *)string
{
  return _editable;
}

- (BOOL)textFieldShouldClear:(UITextField *)textField
{
  if (!_editable) return NO;
  // UIKit clears without an editing-changed event; report it as an edit.
  dispatch_async(dispatch_get_main_queue(), ^{
    [self textDidChange];
  });
  return YES;
}

- (void)textFieldDidBeginEditing:(UITextField *)textField
{
  [self applyBorder];
  [self.eventSink onFocusChange:YES];
}

- (void)textFieldDidEndEditing:(UITextField *)textField
{
  [self applyBorder];
  [self.eventSink onFocusChange:NO];
}

- (BOOL)textFieldShouldReturn:(UITextField *)textField
{
  [self.eventSink onReturn:_field.text ?: @""];
  [_field resignFirstResponder];
  return NO;
}

- (void)prepareForReuse
{
  _field.text = nil;
  _eventCount = 0;
  _reportedSize = CGSizeZero;
  _autoFocusPending = NO;
  _autoFocusSeen = NO;
  [self applyLoading:NO];
}

@end
