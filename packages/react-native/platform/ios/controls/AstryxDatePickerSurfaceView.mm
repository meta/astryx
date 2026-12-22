// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDatePickerSurfaceView: see the header. The props are kept as set and handed to the content view together in
// didUpdateProps (its `apply`), so a batch of changes reaches the UIDatePicker once. `appearance` (names and a mode)
// wins over the older `pickerTint` and `colorScheme` when it carries a mode.
#import "AstryxDatePickerSurfaceView.h"
#import "AstryxDatePickerContent.h"
#import "AstryxSeamColor.h"

@implementation AstryxDatePickerSurfaceView {
  UIView<AstryxDatePickerContent> *_content;
}

@synthesize mode = _mode;
@synthesize pickerStyle = _pickerStyle;
@synthesize value = _value;
@synthesize minimumValue = _minimumValue;
@synthesize maximumValue = _maximumValue;
@synthesize localeIdentifier = _localeIdentifier;
@synthesize firstWeekday = _firstWeekday;
@synthesize minuteInterval = _minuteInterval;
@synthesize hourCycle = _hourCycle;
@synthesize pillTitle = _pillTitle;
@synthesize pillIsPlaceholder = _pillIsPlaceholder;
@synthesize pickerEnabled = _pickerEnabled;
@synthesize appearance = _appearance;
@synthesize pickerTint = _pickerTint;
@synthesize colorScheme = _colorScheme;
@synthesize pickerAccessibilityLabel = _pickerAccessibilityLabel;
@synthesize pickerAccessibilityHint = _pickerAccessibilityHint;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _mode = AstryxDatePickerSeamModeDate;
    _pickerStyle = AstryxDatePickerSeamPickerStyleCompact;
    _minuteInterval = 1;
    _pickerEnabled = YES;
    _pickerTint = AstryxSeamColorUnset();
    // The picker or the pill inside is the accessible element; this view is not.
    self.isAccessibilityElement = NO;
    // The Swift class is linked with the controls capability (its product carries both targets); a binary without it
    // has no picker to show, and the view stays empty rather than crash.
    _content = [[AstryxDatePickerContentViewClass() alloc] initWithFrame:self.bounds];
    if (_content == nil) return self;
    _content.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    __weak AstryxDatePickerSurfaceView *weakSelf = self;
    _content.onValueChange = ^(NSString *value) {
      [weakSelf.eventSink onValueChange:value];
    };
    _content.onPillPress = ^{
      [weakSelf.eventSink onPillPress];
    };
    _content.onEditingChange = ^(BOOL isEditing) {
      [weakSelf.eventSink onEditingChange:isEditing];
    };
    _content.onPickerSize = ^(CGSize size) {
      [weakSelf.eventSink onPickerSize:size.width height:size.height];
    };
    [self addSubview:_content];
  }
  return self;
}

- (BOOL)hasContent
{
  return _content != nil;
}

- (void)setPickerTint:(AstryxSeamOptionalColor)pickerTint
{
  _pickerTint = pickerTint;
  _pickerTintUIColor = AstryxSeamOptionalUIColor(pickerTint);
}

- (void)setAppearance:(AstryxDatePickerSeamAppearance *)appearance
{
  _appearance = appearance;
  _appearanceAccentUIColor = appearance != nil ? AstryxSeamOptionalUIColor(appearance.accent) : nil;
}

- (void)didUpdateProps
{
  if (_content == nil) return;
  _content.mode = AstryxDatePickerSeamModeWire(_mode);
  _content.pickerStyle = AstryxDatePickerSeamPickerStyleWire(_pickerStyle);
  _content.value = _value ?: @"";
  _content.minimumValue = _minimumValue ?: @"";
  _content.maximumValue = _maximumValue ?: @"";
  _content.localeIdentifier = _localeIdentifier ?: @"";
  _content.firstWeekday = _firstWeekday;
  _content.minuteInterval = _minuteInterval;
  _content.hourCycle = _hourCycle ?: @"";
  _content.pillTitle = _pillTitle ?: @"";
  _content.pillIsPlaceholder = _pillIsPlaceholder;
  _content.pickerEnabled = _pickerEnabled;
  // `appearance` (names and a mode; README "Appearance across the bridge") wins when it carries a mode; the legacy
  // `pickerTint` and `colorScheme` serve an older caller.
  BOOL hasAppearance = _appearance.colorScheme.length > 0;
  _content.pickerTint = hasAppearance ? _appearanceAccentUIColor : _pickerTintUIColor;
  _content.colorScheme = (hasAppearance ? _appearance.colorScheme : _colorScheme) ?: @"";
  _content.pickerAccessibilityLabel = _pickerAccessibilityLabel ?: @"";
  _content.pickerAccessibilityHint = _pickerAccessibilityHint ?: @"";
  [_content apply];
}

- (void)prepareForReuse
{
  [_content reset];
}

@end
