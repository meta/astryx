// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSegmentedControlView: the native segmented control's UIKit half (AstryxSegmentedControl.mm describes the
// behaviour). It knows no engine: it adopts the generated AstryxSegmentedControlHost (typed props in, didUpdateProps
// once per update, which re-applies the control's state; the segments are rebuilt only when what they draw changes;
// events out through `eventSink`).
#import "AstryxSegmentedControlView.h"

#import "AstryxSeamColor.h"

static NSString *_Nullable AstryxSegmentNilIfEmpty(NSString *_Nullable text)
{
  return text.length > 0 ? text : nil;
}

/** The control's height at the default text size for each size. */
static CGFloat AstryxSegmentedBaseHeight(AstryxSegmentedControlSeamSize size)
{
  switch (size) {
    case AstryxSegmentedControlSeamSizeSm: return 28;
    case AstryxSegmentedControlSeamSizeMd: return 32;
    case AstryxSegmentedControlSeamSizeLg: return 40;
  }
  return 32;
}

static UIFontTextStyle AstryxSegmentedTextStyle(AstryxSegmentedControlSeamSize size)
{
  return size == AstryxSegmentedControlSeamSizeLg ? UIFontTextStyleSubheadline : UIFontTextStyleFootnote;
}

static CGFloat AstryxSegmentedPointSize(AstryxSegmentedControlSeamSize size)
{
  return size == AstryxSegmentedControlSeamSizeLg ? 15 : 13;
}

/** One string for what the segments draw (titles, images, hidden titles, labels): a change rebuilds them. */
static NSString *AstryxSegmentsSignature(NSArray<AstryxSegmentedControlSeamSegment *> *segments)
{
  NSMutableString *signature = [NSMutableString string];
  for (AstryxSegmentedControlSeamSegment *segment in segments) {
    [signature appendFormat:@"%@\u001f%d\u001f%@\u001f%@\u001e", segment.title ?: @"", segment.titleHidden ? 1 : 0, segment.systemImage ?: @"",
                            segment.axLabel ?: @""];
  }
  return signature;
}

@implementation AstryxSegmentedControlView {
  UISegmentedControl *_control;
  NSString *_segmentsSignature;
  CGSize _reportedSize;
}

@synthesize segments = _segments;
@synthesize selectedIndex = _selectedIndex;
@synthesize layout = _layout;
@synthesize size = _size;
@synthesize enabledProp = _enabledProp;
@synthesize appearance = _appearance;
@synthesize selectedTint = _selectedTint;
@synthesize selectedForeground = _selectedForeground;
@synthesize axGroupLabel = _axGroupLabel;
@synthesize eventSink = _eventSink;

- (void)setSelectedTint:(AstryxSeamOptionalColor)selectedTint
{
  _selectedTint = selectedTint;
  _selectedTintUIColor = AstryxSeamOptionalUIColor(selectedTint);
}

- (void)setSelectedForeground:(AstryxSeamOptionalColor)selectedForeground
{
  _selectedForeground = selectedForeground;
  _selectedForegroundUIColor = AstryxSeamOptionalUIColor(selectedForeground);
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    // The spec's defaults: the engine sets only props that differ from them.
    _segments = @[];
    _selectedIndex = -1;
    _layout = AstryxSegmentedControlSeamLayoutHug;
    _size = AstryxSegmentedControlSeamSizeMd;
    _enabledProp = YES;
    _control = [[UISegmentedControl alloc] initWithFrame:self.bounds];
    _control.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [_control addTarget:self action:@selector(handleChange) forControlEvents:UIControlEventValueChanged];
    [self addSubview:_control];
    self.isAccessibilityElement = NO;
    _segmentsSignature = @"";
  }
  return self;
}

- (void)handleChange
{
  [self.eventSink onNativeChange:(int32_t)_control.selectedSegmentIndex];
}

- (void)restoreSelectedIndex:(int32_t)index
{
  NSInteger count = (NSInteger)_control.numberOfSegments;
  _control.selectedSegmentIndex = (index >= 0 && index < count) ? index : UISegmentedControlNoSegment;
}

- (void)applyFonts
{
  UIFontMetrics *metrics = [UIFontMetrics metricsForTextStyle:AstryxSegmentedTextStyle(_size)];
  UITraitCollection *traits = self.traitCollection;
  CGFloat points = AstryxSegmentedPointSize(_size);
  UIFont *regular = [metrics scaledFontForFont:[UIFont systemFontOfSize:points weight:UIFontWeightRegular] compatibleWithTraitCollection:traits];
  UIFont *selected = [metrics scaledFontForFont:[UIFont systemFontOfSize:points weight:UIFontWeightSemibold] compatibleWithTraitCollection:traits];
  NSMutableDictionary *normal = [NSMutableDictionary dictionaryWithObject:regular forKey:NSFontAttributeName];
  NSMutableDictionary *chosen = [NSMutableDictionary dictionaryWithObject:selected forKey:NSFontAttributeName];
  if (_selectedForegroundUIColor != nil) chosen[NSForegroundColorAttributeName] = _selectedForegroundUIColor;
  [_control setTitleTextAttributes:normal forState:UIControlStateNormal];
  [_control setTitleTextAttributes:chosen forState:UIControlStateSelected];
}

- (void)didUpdateProps
{
  if (_appearance.colorScheme.length > 0) {
    self.overrideUserInterfaceStyle = [_appearance.colorScheme isEqualToString:@"dark"] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
  } else {
    self.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified;
  }

  NSString *signature = AstryxSegmentsSignature(_segments);
  if (![signature isEqualToString:_segmentsSignature]) {
    _segmentsSignature = signature;
    [_control removeAllSegments];
    NSUInteger index = 0;
    for (AstryxSegmentedControlSeamSegment *segment in _segments) {
      NSString *label = AstryxSegmentNilIfEmpty(segment.axLabel) ?: (segment.title ?: @"");
      NSString *symbol = AstryxSegmentNilIfEmpty(segment.systemImage);
      UIImage *image = (segment.titleHidden && symbol != nil) ? [UIImage systemImageNamed:symbol] : nil;
      if (image != nil) {
        image.accessibilityLabel = label;
        [_control insertSegmentWithImage:image atIndex:index animated:NO];
      } else {
        [_control insertSegmentWithTitle:segment.title ?: @"" atIndex:index animated:NO];
      }
      index += 1;
    }
  }
  NSUInteger index = 0;
  for (AstryxSegmentedControlSeamSegment *segment in _segments) {
    [_control setEnabled:segment.enabled forSegmentAtIndex:index];
    index += 1;
  }
  NSInteger count = (NSInteger)_segments.count;
  _control.selectedSegmentIndex = (_selectedIndex >= 0 && _selectedIndex < count) ? _selectedIndex : UISegmentedControlNoSegment;
  _control.apportionsSegmentWidthsByContent = _layout == AstryxSegmentedControlSeamLayoutHug;
  _control.enabled = _enabledProp;
  _control.selectedSegmentTintColor = _selectedTintUIColor;
  [self applyFonts];
  _control.accessibilityLabel = AstryxSegmentNilIfEmpty(_axGroupLabel);

  [self reportIntrinsicSize];
}

- (void)reportIntrinsicSize
{
  CGSize fitting = [_control sizeThatFits:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX)];
  UIFontMetrics *metrics = [UIFontMetrics metricsForTextStyle:AstryxSegmentedTextStyle(_size)];
  CGFloat height = [metrics scaledValueForValue:AstryxSegmentedBaseHeight(_size) compatibleWithTraitCollection:self.traitCollection];
  // The height is the size's own (28 / 32 / 40 scaled), not UIKit's fitting height: a small control is shorter than it.
  CGSize size = CGSizeMake(ceil(fitting.width), ceil(height));
  if (CGSizeEqualToSize(size, _reportedSize) || self.eventSink == nil) return;
  _reportedSize = size;
  [self.eventSink onIntrinsicSize:size.width height:size.height];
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
  [self applyFonts];
  // Measured on the next turn, after UIKit re-laid the segments for the new face.
  __weak __typeof(self) weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    [weakSelf reportIntrinsicSize];
  });
}

- (void)prepareForReuse
{
  [_control removeAllSegments];
  _segmentsSignature = @"";
  _reportedSize = CGSizeZero;
}

@end
