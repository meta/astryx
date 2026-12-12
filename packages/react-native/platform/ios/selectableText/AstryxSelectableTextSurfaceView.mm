// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSelectableTextSurfaceView: the selectable text's UIKit half, free of any engine (the Fabric component
// AstryxSelectableText.mm fills it). One native text view over styled blocks, the platform package's SelectableTextView
// (src/selectableText; docs/architecture/selectable-text.md). The Android twin is
// android/…/selectableText/AstryxSelectableText.kt.
//
// - `content` (JSON, wire version 1: src/selectableText/content.ts) becomes one NSAttributedString: the blocks' texts
//   joined by "\n" (a hard break inside a block becomes U+2028, a line separator, so it stays in its paragraph; both
//   are one UTF-16 unit, so offsets match JavaScript's). Every offset is an NSString (UTF-16) index.
// - Fonts come from the engine's font provider (family, size, weight, style; React Native's is RCTFont, the faces a
//   React Native Text gets; without one, UIKit's system and named faces). Sizes grow
//   with Dynamic Type like a Text with `dynamicTypeRamp`: each block's ramp (UIFontMetrics) gives the multiplier,
//   capped by `maxFontSizeMultiplier`; line heights grow with it, block spacing and indents do not (they are layout
//   gaps). A block's line height is centred on the font like React Native's (baseline offset).
// - A non-editable, selectable, non-scrolling UITextView: UIKit's selection, handles, loupe and edit menu (Copy, Look
//   Up, Translate, Share…); the selection crosses blocks because the text is one. Copy is overridden to write plain
//   text, with "\n" for line breaks (AstryxSelectableTextView `copy:`). Each selection change is reported
//   (onSelectableTextSelectionChange {start, end}) when it differs from the last one reported.
// - Links: a run with `href` carries NSLinkAttributeName drawn with the run's own colour and decoration
//   (linkTextAttributes empty). Activating it reports onSelectableTextLinkPress {href, blockIndex}; UIKit's own link
//   action and link menu (open, add to reading list) are replaced, so nothing is opened natively.
// - Height: the text is laid out at the view's width; the height it needs is reported
//   (onSelectableTextContentSizeChange) when it changes, and the wrapper sets it. The text is measured once per width
//   and text, off the main thread: a TextKit 2 stack of its own (the text view's container settings) lays the text out
//   on a serial queue and the height comes back to the main thread (the same height UITextView's sizeThatFits gives,
//   without its main-thread layout, which it also invalidates). A stale result (the text or width changed meanwhile)
//   is dropped. iOS 15's TextKit 1 text view keeps sizeThatFits, so both engines agree on the height.
// - Accessibility: the text view is not an element itself; it holds one UIAccessibilityElement per block (the block's
//   label or text, the header trait for a heading, the block's frame), so VoiceOver moves block by block. A block's
//   links are custom actions ("Open <words>"). The elements exist only once assistive technology asks for them, and a
//   block's frame is computed when it is read: every block's frame comes from one walk over the TextKit 2 layout
//   fragments (O(blocks)), never from one text-input geometry query per block, whose cost grows with the block's offset
//   (5,000 blocks took 40 s per layout pass that way). iOS 15, which has no TextKit 2 text view, keeps the per-block
//   geometry, one block at a time as its element is read (never every block at once). After a rebuild under VoiceOver
//   the layout-changed notification tells it the elements moved.
// - Large documents: the work at mount is the attributed string (linear in runs, fonts cached per rebuild), one
//   TextKit 2 layout at the width (linear in text) and the fragment views UIKit makes for the laid-out frame. Nothing
//   here caps or trims the content.
// - `colorScheme` sets the view's interface style (the menu, the handles); `selectionColor` is the text view's tint
//   (`selectionUIColor` for an engine whose colours may be dynamic).
// - Command setSelection(start, end): selects the clamped range without a menu and reports it.
#import "AstryxSelectableTextSurfaceView.h"
#import "AstryxSeamColor.h"

#import <os/log.h>
#import <os/signpost.h>


static NSString *const AstryxBlockIndexAttribute = @"AstryxSelectableTextBlock";
static NSString *const AstryxHrefAttribute = @"AstryxSelectableTextHref";

/** Signposts of the mount phases (Instruments' Points of Interest, `log stream --signpost`); nothing when not traced. */
static os_log_t AstryxSelectableTextLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "selectable-text");
  });
  return log;
}

/** The queue the heights are measured on: one at a time, in order, off the main thread. It holds no view's data. */
static dispatch_queue_t AstryxSelectableTextMeasureQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.selectable-text.measure", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
  });
  return queue;
}

CGFloat AstryxSelectableTextMeasuredHeight(NSAttributedString *text, CGFloat width)
{
  NSTextContentStorage *storage = [NSTextContentStorage new];
  NSTextLayoutManager *layoutManager = [NSTextLayoutManager new];
  [storage addTextLayoutManager:layoutManager];
  // The same container as the view's: full width, no line fragment padding, and the view has no textContainerInset.
  // This height equals the text view's own only while those three hold; an inset on the view would have to be added
  // here (width minus the horizontal inset, height plus the vertical one).
  NSTextContainer *container = [[NSTextContainer alloc] initWithSize:CGSizeMake(width, CGFLOAT_MAX)];
  container.lineFragmentPadding = 0;
  layoutManager.textContainer = container;
  [storage.textStorage setAttributedString:text];
  [layoutManager ensureLayoutForRange:storage.documentRange];
  return layoutManager.usageBoundsForTextContainer.size.height;
}

/** One block as laid out: its range in the text, its role and what a screen reader reads. */
/**
 * The run's face without an engine font provider: UIKit's system face (`family` empty, or `System`) or the named
 * family, at `size` × `multiplier`, with the CSS weight (`normal`, `bold`, `100`…`900`) and `italic` style.
 */
UIFont *AstryxSelectableTextSystemFont(NSString *_Nullable family, CGFloat size, NSString *_Nullable weight, NSString *_Nullable style, CGFloat multiplier)
{
  static NSDictionary<NSString *, NSNumber *> *weights;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    weights = @{
      @"normal" : @(UIFontWeightRegular), @"bold" : @(UIFontWeightBold), @"100" : @(UIFontWeightUltraLight), @"200" : @(UIFontWeightThin),
      @"300" : @(UIFontWeightLight), @"400" : @(UIFontWeightRegular), @"500" : @(UIFontWeightMedium), @"600" : @(UIFontWeightSemibold),
      @"700" : @(UIFontWeightBold), @"800" : @(UIFontWeightHeavy), @"900" : @(UIFontWeightBlack),
    };
  });
  CGFloat points = MAX(1, size * multiplier);
  UIFontWeight fontWeight = (UIFontWeight)(weights[weight ?: @""] ?: @(UIFontWeightRegular)).doubleValue;
  UIFontDescriptor *descriptor;
  if (family.length == 0 || [family isEqualToString:@"System"]) {
    descriptor = [UIFont systemFontOfSize:points weight:fontWeight].fontDescriptor;
  } else {
    descriptor = [UIFontDescriptor fontDescriptorWithFontAttributes:@{
      UIFontDescriptorFamilyAttribute : family,
      UIFontDescriptorTraitsAttribute : @{UIFontWeightTrait : @(fontWeight)},
    }];
  }
  if ([style isEqualToString:@"italic"]) {
    descriptor = [descriptor fontDescriptorWithSymbolicTraits:descriptor.symbolicTraits | UIFontDescriptorTraitItalic] ?: descriptor;
  }
  return [UIFont fontWithDescriptor:descriptor size:points];
}

@interface AstryxSelectableBlock : NSObject
@property (nonatomic, assign) NSRange range;
@property (nonatomic, copy) NSString *role;
@property (nonatomic, copy) NSString *label;
/** Link runs: href and range in the text. */
@property (nonatomic, copy) NSArray<NSDictionary *> *links;
@end

@implementation AstryxSelectableBlock
@end

@class AstryxSelectableTextSurfaceView;

@interface AstryxSelectableTextSurfaceView ()
/** The block's frame in the text view's coordinates (computed on demand, cached until the layout changes). */
- (CGRect)frameOfBlockAtIndex:(NSUInteger)index;
/** The accessibility elements, one per block with words (built on the first ask, kept until the text changes). */
- (NSArray *)blockAccessibilityElements;
@end

/** A block's accessibility element: its frame is read from the owner when assistive technology asks, not at mount. */
@interface AstryxSelectableBlockElement : UIAccessibilityElement
@property (nonatomic, weak) AstryxSelectableTextSurfaceView *owner;
@property (nonatomic, assign) NSUInteger blockIndex;
@end

@implementation AstryxSelectableBlockElement

- (CGRect)accessibilityFrame
{
  AstryxSelectableTextSurfaceView *owner = self.owner;
  UIView *container = self.accessibilityContainer;
  if (owner == nil || container == nil) return CGRectZero;
  CGRect frame = [owner frameOfBlockAtIndex:self.blockIndex];
  if (CGRectIsEmpty(frame)) return CGRectZero;
  return UIAccessibilityConvertFrameToScreenCoordinates(frame, container);
}

@end

/** The text view: a selectable, non-editable UITextView that keeps no scroll offset of its own. */
@interface AstryxSelectableTextView : UITextView
@property (nonatomic, weak) AstryxSelectableTextSurfaceView *owner;
@end

@implementation AstryxSelectableTextView

- (void)setContentOffset:(CGPoint)contentOffset
{
  // Never scrolls (the wrapper sizes the view to its text); a selection near an edge must not shift the text.
  [super setContentOffset:CGPointZero];
}

/**
 * Copy writes the contract's text (src/selectableText/content.ts `describeSelection().text`): plain text only, never
 * the attributed flavours UITextView writes (they would carry the theme's literal colours into another app), with the
 * in-block line separators (U+2028, see rebuildText) turned back into "\n".
 */
- (void)copy:(id)sender
{
  NSRange range = self.selectedRange;
  NSString *text = self.text;
  if (range.location == NSNotFound || range.length == 0 || NSMaxRange(range) > text.length) return;
  UIPasteboard.generalPasteboard.string = [[text substringWithRange:range] stringByReplacingOccurrencesOfString:@"\u2028" withString:@"\n"];
}

/** The per-block elements, made when assistive technology first asks (VoiceOver off: never). */
- (NSArray *)accessibilityElements
{
  AstryxSelectableTextSurfaceView *owner = self.owner;
  return owner != nil ? [owner blockAccessibilityElements] : [super accessibilityElements];
}

@end

@implementation AstryxSelectableTextSurfaceView {
  AstryxSelectableTextView *_textView;
  /** The text as built (immutable): what the text view shows, what the measure lays out off the main thread, and what offsets are checked against. */
  NSAttributedString *_text;
  NSString *_contentJSON;
  NSArray<NSDictionary *> *_blocksJSON;
  NSArray<AstryxSelectableBlock *> *_blocks;
  BOOL _isSelectable;
  BOOL _allowFontScaling;
  CGFloat _maxFontSizeMultiplier;
  NSRange _reportedSelection;
  CGSize _reportedSize;
  UITapGestureRecognizer *_linkTap;
  /** Bumped by every rebuild; the measure and the accessibility caches remember the generation they were made for. */
  NSUInteger _textGeneration;
  CGFloat _measuredWidth;
  NSUInteger _measuredGeneration;
  /** Per-block frames in the text view's coordinates (nil: stale; made on the next ask — all at once from the layout fragments, or one block at a time on iOS 15, NSNull until asked). */
  NSMutableArray *_blockFrames;
  NSArray *_accessibilityElements;
  NSUInteger _accessibilityGeneration;
}

@synthesize content = _contentProp;
@synthesize isSelectable = _isSelectableProp;
@synthesize selectionColor = _selectionColor;
@synthesize colorScheme = _colorScheme;
@synthesize allowFontScaling = _allowFontScalingProp;
@synthesize maxFontSizeMultiplier = _maxFontSizeMultiplierProp;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _isSelectableProp = YES;
    _allowFontScalingProp = YES;
    _selectionColor = AstryxSeamColorUnset();
    _colorScheme = AstryxSelectableTextSeamColorSchemeSystem;
    _isSelectable = YES;
    _allowFontScaling = YES;
    _maxFontSizeMultiplier = 0;
    _contentJSON = @"";
    _text = [NSAttributedString new];
    _blocksJSON = @[];
    _blocks = @[];
    _reportedSelection = NSMakeRange(NSNotFound, 0);
    _reportedSize = CGSizeMake(-1, -1);
    _measuredWidth = -1;

    _textView = [[AstryxSelectableTextView alloc] initWithFrame:self.bounds];
    _textView.owner = self;
    _textView.editable = NO;
    _textView.selectable = YES;
    _textView.scrollEnabled = NO;
    _textView.backgroundColor = UIColor.clearColor;
    _textView.textContainerInset = UIEdgeInsetsZero;
    _textView.textContainer.lineFragmentPadding = 0;
    _textView.dataDetectorTypes = UIDataDetectorTypeNone;
    _textView.linkTextAttributes = @{};
    _textView.adjustsFontForContentSizeCategory = NO;
    _textView.delegate = self;
    _textView.isAccessibilityElement = NO;
    _textView.autoresizingMask = UIViewAutoresizingNone;
    [self addSubview:_textView];

    // A tap on a link when the text is not selectable (UIKit's link interaction needs `selectable`).
    _linkTap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(handleLinkTap:)];
    _linkTap.enabled = NO;
    [_textView addGestureRecognizer:_linkTap];
  }
  return self;
}

#pragma mark - Props

- (void)setSelectionColor:(AstryxSeamOptionalColor)selectionColor
{
  _selectionColor = selectionColor;
  _selectionUIColor = AstryxSeamOptionalUIColor(selectionColor);
}

- (void)didUpdateProps
{
  NSString *content = _contentProp ?: @"";
  BOOL rebuild = ![content isEqualToString:_contentJSON] || _allowFontScalingProp != _allowFontScaling || _maxFontSizeMultiplierProp != _maxFontSizeMultiplier;
  _allowFontScaling = _allowFontScalingProp;
  _maxFontSizeMultiplier = _maxFontSizeMultiplierProp;
  if (![content isEqualToString:_contentJSON]) {
    _contentJSON = content;
    os_signpost_id_t parse = os_signpost_id_generate(AstryxSelectableTextLog());
    os_signpost_interval_begin(AstryxSelectableTextLog(), parse, "parse", "bytes=%lu", (unsigned long)content.length);
    _blocksJSON = [self parseBlocks:content];
    os_signpost_interval_end(AstryxSelectableTextLog(), parse, "parse", "blocks=%lu", (unsigned long)_blocksJSON.count);
  }

  _isSelectable = _isSelectableProp;
  _textView.selectable = _isSelectable;
  _linkTap.enabled = !_isSelectable;
  if (!_isSelectable) _textView.selectedRange = NSMakeRange(0, 0);

  _textView.tintColor = _selectionUIColor;

  switch (_colorScheme) {
    case AstryxSelectableTextSeamColorSchemeLight:
      self.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
      break;
    case AstryxSelectableTextSeamColorSchemeDark:
      self.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;
      break;
    default:
      self.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified;
      break;
  }

  if (rebuild) [self rebuildText];
}

- (NSArray<NSDictionary *> *)parseBlocks:(NSString *)json
{
  if (json.length == 0) return @[];
  NSData *data = [json dataUsingEncoding:NSUTF8StringEncoding];
  id parsed = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
  if (![parsed isKindOfClass:[NSDictionary class]]) return @[];
  id blocks = ((NSDictionary *)parsed)[@"blocks"];
  if (![blocks isKindOfClass:[NSArray class]]) return @[];
  NSMutableArray<NSDictionary *> *out = [NSMutableArray array];
  for (id block in (NSArray *)blocks) {
    if ([block isKindOfClass:[NSDictionary class]]) [out addObject:block];
  }
  return out;
}

#pragma mark - Building the text

static NSString *StringOf(id value)
{
  return [value isKindOfClass:[NSString class]] ? value : nil;
}

static NSNumber *NumberOf(id value)
{
  return [value isKindOfClass:[NSNumber class]] ? value : nil;
}

static UIColor *ColorOf(id value)
{
  NSNumber *number = NumberOf(value);
  if (number == nil) return nil;
  uint32_t argb = (uint32_t)number.longLongValue;
  return [UIColor colorWithRed:((argb >> 16) & 0xFF) / 255.0 green:((argb >> 8) & 0xFF) / 255.0 blue:(argb & 0xFF) / 255.0 alpha:((argb >> 24) & 0xFF) / 255.0];
}

static UIFontTextStyle TextStyleForRamp(NSString *ramp)
{
  static NSDictionary<NSString *, UIFontTextStyle> *styles;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    styles = @{
      @"caption2" : UIFontTextStyleCaption2,
      @"caption1" : UIFontTextStyleCaption1,
      @"footnote" : UIFontTextStyleFootnote,
      @"subheadline" : UIFontTextStyleSubheadline,
      @"callout" : UIFontTextStyleCallout,
      @"body" : UIFontTextStyleBody,
      @"headline" : UIFontTextStyleHeadline,
      @"title3" : UIFontTextStyleTitle3,
      @"title2" : UIFontTextStyleTitle2,
      @"title1" : UIFontTextStyleTitle1,
      @"largeTitle" : UIFontTextStyleLargeTitle,
    };
  });
  return styles[ramp ?: @""] ?: UIFontTextStyleBody;
}

/** React Native's Dynamic Type multiplier for a ramp (UIFontMetrics), capped by maxFontSizeMultiplier. */
- (CGFloat)multiplierForRamp:(NSString *)ramp
{
  if (!_allowFontScaling) return 1;
  UIFontMetrics *metrics = [UIFontMetrics metricsForTextStyle:TextStyleForRamp(ramp)];
  CGFloat multiplier = [metrics scaledValueForValue:1000 compatibleWithTraitCollection:self.traitCollection] / 1000.0;
  if (_maxFontSizeMultiplier >= 1) multiplier = MIN(multiplier, _maxFontSizeMultiplier);
  return MAX(multiplier, 0.1);
}

/** The run's font, from the rebuild's cache: a document has a handful of faces and thousands of runs. */
- (UIFont *)fontForRun:(NSDictionary *)run multiplier:(CGFloat)multiplier cache:(NSMutableDictionary<NSString *, UIFont *> *)cache
{
  NSNumber *size = NumberOf(run[@"fontSize"]) ?: @14;
  NSString *family = StringOf(run[@"fontFamily"]);
  NSString *weight = StringOf(run[@"fontWeight"]);
  NSString *style = StringOf(run[@"fontStyle"]);
  NSString *key = [NSString stringWithFormat:@"%@\u001f%@\u001f%@\u001f%@\u001f%.4f", family ?: @"", size, weight ?: @"", style ?: @"", multiplier];
  UIFont *font = cache[key];
  if (font == nil) {
    font = self.fontProvider != nil ? self.fontProvider(family, size.doubleValue, weight, style, multiplier) : AstryxSelectableTextSystemFont(family, size.doubleValue, weight, style, multiplier);
    if (font != nil) cache[key] = font;
  }
  return font;
}

- (void)rebuildText
{
  os_signpost_id_t build = os_signpost_id_generate(AstryxSelectableTextLog());
  os_signpost_interval_begin(AstryxSelectableTextLog(), build, "build", "blocks=%lu", (unsigned long)_blocksJSON.count);
  NSMutableDictionary<NSString *, UIFont *> *fonts = [NSMutableDictionary dictionary];
  NSMutableDictionary<NSString *, NSNumber *> *markerWidths = [NSMutableDictionary dictionary];
  NSMutableAttributedString *text = [NSMutableAttributedString new];
  NSMutableArray<AstryxSelectableBlock *> *blocks = [NSMutableArray arrayWithCapacity:_blocksJSON.count];
  NSUInteger count = _blocksJSON.count;
  for (NSUInteger index = 0; index < count; index++) {
    NSDictionary *block = _blocksJSON[index];
    CGFloat multiplier = [self multiplierForRamp:StringOf(block[@"dynamicTypeRamp"])];
    NSArray *runs = [block[@"runs"] isKindOfClass:[NSArray class]] ? block[@"runs"] : @[];
    NSUInteger blockStart = text.length;
    CGFloat markerWidth = 0;
    CGFloat lineHeight = NumberOf(block[@"lineHeight"]).doubleValue * multiplier;
    UIFont *firstFont = nil;
    NSMutableArray<NSDictionary *> *links = [NSMutableArray array];
    NSMutableString *plain = [NSMutableString string];

    for (id runValue in runs) {
      if (![runValue isKindOfClass:[NSDictionary class]]) continue;
      NSDictionary *run = runValue;
      NSString *runText = StringOf(run[@"text"]) ?: @"";
      if (runText.length == 0) continue;
      [plain appendString:runText];
      // A hard break inside a block stays in its paragraph (same length, so offsets are unchanged).
      NSString *drawn = [runText stringByReplacingOccurrencesOfString:@"\n" withString:@"\u2028"];
      UIFont *font = [self fontForRun:run multiplier:multiplier cache:fonts];
      firstFont = firstFont ?: font;
      NSMutableDictionary *attributes = [NSMutableDictionary dictionary];
      attributes[NSFontAttributeName] = font;
      attributes[NSForegroundColorAttributeName] = ColorOf(run[@"color"]) ?: UIColor.labelColor;
      UIColor *background = ColorOf(run[@"backgroundColor"]);
      if (background) attributes[NSBackgroundColorAttributeName] = background;
      NSString *decoration = StringOf(run[@"textDecorationLine"]) ?: @"none";
      if ([decoration containsString:@"underline"]) attributes[NSUnderlineStyleAttributeName] = @(NSUnderlineStyleSingle);
      if ([decoration containsString:@"line-through"]) attributes[NSStrikethroughStyleAttributeName] = @(NSUnderlineStyleSingle);
      NSNumber *spacing = NumberOf(run[@"letterSpacing"]);
      if (spacing) attributes[NSKernAttributeName] = @(spacing.doubleValue * multiplier);
      attributes[AstryxBlockIndexAttribute] = @(index);
      NSString *href = StringOf(run[@"href"]);
      if (href.length > 0) {
        attributes[NSLinkAttributeName] = href;
        attributes[AstryxHrefAttribute] = href;
        [links addObject:@{@"href" : href, @"location" : @(text.length), @"length" : @(drawn.length), @"words" : runText}];
      }
      if ([NumberOf(run[@"isMarker"]) boolValue]) {
        // The same marker ("•", "12.") in the same font measures once per rebuild.
        NSString *markerKey = [NSString stringWithFormat:@"%@\u001f%@\u001f%@", drawn, font.fontName, @(font.pointSize)];
        NSNumber *width = markerWidths[markerKey];
        if (width == nil) {
          width = @([drawn sizeWithAttributes:attributes].width);
          markerWidths[markerKey] = width;
        }
        markerWidth += width.doubleValue;
      }
      [text appendAttributedString:[[NSAttributedString alloc] initWithString:drawn attributes:attributes]];
    }

    NSUInteger blockEnd = text.length;
    BOOL isLast = index + 1 == count;
    if (!isLast) {
      // The separator takes the block's paragraph style, so the paragraph spacing applies after the block.
      NSDictionary *separatorAttributes = blockEnd > blockStart ? [text attributesAtIndex:blockEnd - 1 effectiveRange:nil] : @{NSFontAttributeName : [self fontForRun:@{} multiplier:multiplier cache:fonts]};
      NSMutableDictionary *attributes = [separatorAttributes mutableCopy];
      [attributes removeObjectForKey:NSLinkAttributeName];
      [attributes removeObjectForKey:AstryxHrefAttribute];
      [attributes removeObjectForKey:NSBackgroundColorAttributeName];
      [text appendAttributedString:[[NSAttributedString alloc] initWithString:@"\n" attributes:attributes]];
    }

    NSMutableParagraphStyle *paragraph = [NSMutableParagraphStyle new];
    CGFloat indent = MAX(0, NumberOf(block[@"indent"]).doubleValue);
    paragraph.firstLineHeadIndent = indent;
    paragraph.headIndent = indent + markerWidth;
    paragraph.paragraphSpacing = isLast ? 0 : MAX(0, NumberOf(block[@"spacingAfter"]).doubleValue);
    NSString *align = StringOf(block[@"textAlign"]);
    paragraph.alignment = [align isEqualToString:@"center"] ? NSTextAlignmentCenter : [align isEqualToString:@"right"] ? NSTextAlignmentRight : [align isEqualToString:@"left"] ? NSTextAlignmentLeft : NSTextAlignmentNatural;
    if (lineHeight > 0) {
      paragraph.minimumLineHeight = lineHeight;
      paragraph.maximumLineHeight = lineHeight;
    }
    NSRange paragraphRange = NSMakeRange(blockStart, text.length - blockStart);
    if (paragraphRange.length > 0) {
      [text addAttribute:NSParagraphStyleAttributeName value:paragraph range:paragraphRange];
      if (lineHeight > 0 && firstFont != nil) {
        // React Native centres the glyphs in a line taller than the font: half the extra height as baseline offset.
        CGFloat offset = MAX(0, (lineHeight - firstFont.lineHeight) / 2.0);
        [text addAttribute:NSBaselineOffsetAttributeName value:@(offset) range:paragraphRange];
      }
    }

    AstryxSelectableBlock *laidOut = [AstryxSelectableBlock new];
    laidOut.range = NSMakeRange(blockStart, blockEnd - blockStart);
    laidOut.role = StringOf(block[@"role"]) ?: @"paragraph";
    laidOut.label = StringOf(block[@"accessibilityLabel"]) ?: plain;
    laidOut.links = links;
    [blocks addObject:laidOut];
  }

  _blocks = blocks;
  _text = [text copy];
  _textGeneration += 1;
  _blockFrames = nil;
  _accessibilityElements = nil;
  NSRange previous = _textView.selectedRange;
  os_signpost_interval_end(AstryxSelectableTextLog(), build, "build", "chars=%lu", (unsigned long)text.length);
  os_signpost_id_t set = os_signpost_id_generate(AstryxSelectableTextLog());
  os_signpost_interval_begin(AstryxSelectableTextLog(), set, "set-text", "chars=%lu", (unsigned long)text.length);
  _textView.attributedText = _text;
  os_signpost_interval_end(AstryxSelectableTextLog(), set, "set-text", "done");
  if (previous.location != NSNotFound && NSMaxRange(previous) <= text.length && previous.length > 0) {
    _textView.selectedRange = previous;
  }
  [self setNeedsLayout];
  [self reportSelectionIfChanged];
  // Assistive technology holds the old elements: tell it the layout changed (free when VoiceOver is off).
  if (UIAccessibilityIsVoiceOverRunning()) UIAccessibilityPostNotification(UIAccessibilityLayoutChangedNotification, nil);
}

#pragma mark - Layout and size

- (void)layoutSubviews
{
  [super layoutSubviews];
  CGRect bounds = self.bounds;
  BOOL moved = !CGRectEqualToRect(_textView.frame, bounds);
  _textView.frame = bounds;
  CGFloat width = bounds.size.width;
  if (width <= 0) return;
  // The frames assistive technology reads follow the layout: a new size or text invalidates them (remade on demand).
  if (moved) _blockFrames = nil;
  // One measure per width and text: the pass that applies the reported height (and any later pass at the same width)
  // measures nothing. A rebuild bumps the generation; a trait change rebuilds.
  if (fabs(width - _measuredWidth) <= 0.5 && _measuredGeneration == _textGeneration) return;
  _measuredWidth = width;
  _measuredGeneration = _textGeneration;
  NSAttributedString *text = _text;
  if (text.length == 0) {
    [self reportSize:CGSizeMake(width, 0)];
    return;
  }
  os_signpost_id_t measure = os_signpost_id_generate(AstryxSelectableTextLog());
  os_signpost_interval_begin(AstryxSelectableTextLog(), measure, "measure", "width=%.0f chars=%lu", width, (unsigned long)text.length);
  BOOL hasTextKit2 = NO;
  if (@available(iOS 16.0, *)) hasTextKit2 = _textView.textLayoutManager != nil;
  if (!hasTextKit2) {
    // iOS 15: the text view lays out with TextKit 1; its own measure keeps the two heights the same.
    CGSize fit = [_textView sizeThatFits:CGSizeMake(width, CGFLOAT_MAX)];
    os_signpost_interval_end(AstryxSelectableTextLog(), measure, "measure", "height=%.0f (text view)", fit.height);
    [self reportSize:CGSizeMake(width, ceil(fit.height))];
    return;
  }
  NSUInteger generation = _textGeneration;
  __weak AstryxSelectableTextSurfaceView *weakSelf = self;
  dispatch_async(AstryxSelectableTextMeasureQueue(), ^{
    CGFloat height = AstryxSelectableTextMeasuredHeight(text, width);
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxSelectableTextSurfaceView *strongSelf = weakSelf;
      os_signpost_interval_end(AstryxSelectableTextLog(), measure, "measure", "height=%.0f", height);
      if (strongSelf == nil) return;
      [strongSelf didMeasureHeight:height width:width generation:generation];
    });
  });
}

/** A measured height arrives; it counts only while the text and width it was measured for are current. */
- (void)didMeasureHeight:(CGFloat)height width:(CGFloat)width generation:(NSUInteger)generation
{
  if (generation != _textGeneration || fabs(width - _measuredWidth) > 0.5) return;
  [self reportSize:CGSizeMake(width, ceil(height))];
}

- (void)reportSize:(CGSize)size
{
  if (fabs(size.width - _reportedSize.width) <= 0.5 && fabs(size.height - _reportedSize.height) <= 0.5) return;
  _reportedSize = size;
  [self.eventSink onSelectableTextContentSizeChange:size.width height:size.height];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previous
{
  [super traitCollectionDidChange:previous];
  if (![previous.preferredContentSizeCategory isEqualToString:self.traitCollection.preferredContentSizeCategory]) [self rebuildText];
}

/** A UTF-16 range of the text as a UITextRange (nil when out of range). */
- (UITextRange *)textRangeOf:(NSRange)range
{
  UITextPosition *start = [_textView positionFromPosition:_textView.beginningOfDocument offset:(NSInteger)range.location];
  UITextPosition *end = start ? [_textView positionFromPosition:start offset:(NSInteger)range.length] : nil;
  return start && end ? [_textView textRangeFromPosition:start toPosition:end] : nil;
}

/**
 * The bounds of a range in the text view, through UITextInput's geometry. Never through `layoutManager`: reading it
 * switches the view from TextKit 2 to TextKit 1 for good, which breaks UIKit's selection drawing (the highlight under
 * the handles) and its edit menu. Its cost grows with the range's offset, so it serves single ranges (a tapped
 * character, iOS 15's block frames), never a walk over every block.
 */
- (CGRect)frameOfRange:(NSRange)range
{
  if (range.length == 0) return CGRectZero;
  UITextRange *textRange = [self textRangeOf:range];
  if (textRange == nil) return CGRectZero;
  CGRect out = CGRectNull;
  for (UITextSelectionRect *selection in [_textView selectionRectsForRange:textRange]) {
    if (!CGRectIsEmpty(selection.rect)) out = CGRectUnion(out, selection.rect);
  }
  return CGRectIsNull(out) ? CGRectZero : out;
}

#pragma mark - Accessibility

NSArray<NSValue *> *AstryxSelectableTextBlockFrames(NSTextLayoutManager *layoutManager, NSArray<NSValue *> *blockRanges)
{
  NSUInteger count = blockRanges.count;
  NSMutableArray<NSValue *> *frames = [NSMutableArray arrayWithCapacity:count];
  for (NSUInteger index = 0; index < count; index++) [frames addObject:[NSValue valueWithCGRect:CGRectZero]];
  NSTextContentManager *contentManager = layoutManager.textContentManager;
  if (layoutManager == nil || contentManager == nil) return frames;
  id<NSTextLocation> documentStart = contentManager.documentRange.location;
  // A wrapped block's frame spans the container's width (a fragment's frame is only as wide as its lines); a container
  // without a finite width (never the view's) falls back to the lines' own extent.
  CGFloat containerWidth = layoutManager.textContainer.size.width;
  BOOL hasContainerWidth = containerWidth > 0 && containerWidth < 1e6;
  __block NSUInteger blockIndex = 0;
  // TextKit 2 lays a paragraph out as one fragment (a hard break inside a block is U+2028, not a paragraph break, so
  // block and paragraph are one; a fragment split by a subclass unions into its block). The paragraph holds the
  // block's text and its separator: the block that starts inside it is its block.
  [layoutManager enumerateTextLayoutFragmentsFromLocation:documentStart
                                                  options:NSTextLayoutFragmentEnumerationOptionsEnsuresLayout
                                               usingBlock:^BOOL(NSTextLayoutFragment *fragment) {
                                                 NSTextRange *elementRange = fragment.textElement.elementRange;
                                                 if (elementRange == nil) return YES;
                                                 NSInteger elementStart = [contentManager offsetFromLocation:documentStart toLocation:elementRange.location];
                                                 NSInteger start = elementStart + [contentManager offsetFromLocation:elementRange.location toLocation:fragment.rangeInElement.location];
                                                 NSInteger end = start + [contentManager offsetFromLocation:fragment.rangeInElement.location toLocation:fragment.rangeInElement.endLocation];
                                                 while (blockIndex < count && (NSInteger)NSMaxRange(blockRanges[blockIndex].rangeValue) < start) blockIndex++;
                                                 if (blockIndex >= count) return NO;
                                                 NSInteger blockStart = (NSInteger)blockRanges[blockIndex].rangeValue.location;
                                                 if (blockStart < start || blockStart >= MAX(end, start + 1)) return YES;
                                                 // Vertically the lines' typographic bounds (the fragment's frame adds the paragraph spacing).
                                                 // Horizontally what a selection of the whole block highlights, as the per-block geometry gave
                                                 // it: one line, its own extent (indent and alignment included); two or more, the container's
                                                 // width, since a selection running past a line's end reaches both edges.
                                                 CGRect fragmentFrame = fragment.layoutFragmentFrame;
                                                 CGFloat top = CGFLOAT_MAX, bottom = -CGFLOAT_MAX, left = CGFLOAT_MAX, right = -CGFLOAT_MAX;
                                                 NSUInteger lineCount = 0;
                                                 for (NSTextLineFragment *line in fragment.textLineFragments) {
                                                   CGRect bounds = line.typographicBounds;
                                                   if (CGRectIsEmpty(bounds)) continue;
                                                   lineCount++;
                                                   top = MIN(top, fragmentFrame.origin.y + CGRectGetMinY(bounds));
                                                   bottom = MAX(bottom, fragmentFrame.origin.y + CGRectGetMaxY(bounds));
                                                   left = MIN(left, fragmentFrame.origin.x + CGRectGetMinX(bounds));
                                                   right = MAX(right, fragmentFrame.origin.x + CGRectGetMaxX(bounds));
                                                 }
                                                 if (lineCount == 0 || bottom <= top) return YES;
                                                 CGRect lines = lineCount >= 2 && hasContainerWidth ? CGRectMake(0, top, containerWidth, bottom - top) : CGRectMake(left, top, MAX(right - left, 1), bottom - top);
                                                 CGRect known = frames[blockIndex].CGRectValue;
                                                 frames[blockIndex] = [NSValue valueWithCGRect:CGRectIsEmpty(known) ? lines : CGRectUnion(known, lines)];
                                                 return YES;
                                               }];
  return frames;
}

/** Every block's frame in the text view's coordinates, from one walk over the layout fragments (nil without TextKit 2). */
- (NSArray<NSValue *> *)blockFramesFromLayoutFragments API_AVAILABLE(ios(16.0))
{
  NSTextLayoutManager *layoutManager = _textView.textLayoutManager;
  if (layoutManager == nil) return nil;
  NSMutableArray<NSValue *> *ranges = [NSMutableArray arrayWithCapacity:_blocks.count];
  for (AstryxSelectableBlock *block in _blocks) [ranges addObject:[NSValue valueWithRange:block.range]];
  UIEdgeInsets inset = _textView.textContainerInset;
  NSArray<NSValue *> *frames = AstryxSelectableTextBlockFrames(layoutManager, ranges);
  if (inset.left == 0 && inset.top == 0) return frames;
  NSMutableArray<NSValue *> *moved = [NSMutableArray arrayWithCapacity:frames.count];
  for (NSValue *frame in frames) [moved addObject:[NSValue valueWithCGRect:CGRectIsEmpty(frame.CGRectValue) ? CGRectZero : CGRectOffset(frame.CGRectValue, inset.left, inset.top)]];
  return moved;
}

- (CGRect)frameOfBlockAtIndex:(NSUInteger)index
{
  if (index >= _blocks.count) return CGRectZero;
  if (_blockFrames == nil || _blockFrames.count != _blocks.count) {
    NSArray<NSValue *> *frames = nil;
    if (@available(iOS 16.0, *)) frames = [self blockFramesFromLayoutFragments];
    if (frames != nil) {
      _blockFrames = [frames mutableCopy];
    } else {
      // iOS 15: the text view has no TextKit 2 layout to walk; each block's geometry is read when its element is, below.
      _blockFrames = [NSMutableArray arrayWithCapacity:_blocks.count];
      for (NSUInteger i = 0; i < _blocks.count; i++) [_blockFrames addObject:NSNull.null];
    }
  }
  id frame = _blockFrames[index];
  if (frame == NSNull.null) {
    frame = [NSValue valueWithCGRect:[self frameOfRange:_blocks[index].range]];
    _blockFrames[index] = frame;
  }
  return ((NSValue *)frame).CGRectValue;
}

- (NSArray *)blockAccessibilityElements
{
  if (_accessibilityElements != nil && _accessibilityGeneration == _textGeneration) return _accessibilityElements;
  NSMutableArray *elements = [NSMutableArray array];
  [_blocks enumerateObjectsUsingBlock:^(AstryxSelectableBlock *block, NSUInteger index, BOOL *stop) {
    if (block.label.length == 0) return;
    AstryxSelectableBlockElement *element = [[AstryxSelectableBlockElement alloc] initWithAccessibilityContainer:self->_textView];
    element.owner = self;
    element.blockIndex = index;
    element.accessibilityLabel = [block.label stringByReplacingOccurrencesOfString:@"\n" withString:@" "];
    element.accessibilityTraits = [block.role isEqualToString:@"heading"] ? UIAccessibilityTraitHeader : UIAccessibilityTraitStaticText;
    NSMutableArray<UIAccessibilityCustomAction *> *actions = [NSMutableArray array];
    for (NSDictionary *link in block.links) {
      NSString *href = link[@"href"];
      NSString *words = link[@"words"];
      __weak AstryxSelectableTextSurfaceView *weakSelf = self;
      NSString *name = [NSString stringWithFormat:NSLocalizedString(@"Open %@", @"Selectable text link action"), words.length > 0 ? words : href];
      [actions addObject:[[UIAccessibilityCustomAction alloc] initWithName:name
                                                             actionHandler:^BOOL(UIAccessibilityCustomAction *action) {
                                                               [weakSelf reportLink:href blockIndex:index];
                                                               return YES;
                                                             }]];
    }
    if (actions.count > 0) {
      element.accessibilityCustomActions = actions;
      element.accessibilityTraits |= UIAccessibilityTraitLink;
    }
    [elements addObject:element];
  }];
  _accessibilityElements = elements;
  _accessibilityGeneration = _textGeneration;
  return elements;
}

#pragma mark - Selection

- (void)textViewDidChangeSelection:(UITextView *)textView
{
  [self reportSelectionIfChanged];
}

- (void)reportSelectionIfChanged
{
  NSRange range = _textView.selectedRange;
  if (range.location == NSNotFound || !_isSelectable) range = NSMakeRange(0, 0);
  NSUInteger length = _text.length;
  if (range.location > length) range = NSMakeRange(length, 0);
  if (NSEqualRanges(range, _reportedSelection)) return;
  // An empty selection is reported as (0, 0) wherever the caret sits: the view has no caret of its own.
  if (range.length == 0) {
    range = NSMakeRange(0, 0);
    if (NSEqualRanges(range, _reportedSelection)) return;
  }
  _reportedSelection = range;
  [self.eventSink onSelectableTextSelectionChange:(int32_t)range.location end:(int32_t)NSMaxRange(range)];
}

- (void)setSelection:(int32_t)start end:(int32_t)end
{
  NSInteger length = (NSInteger)_text.length;
  NSInteger a = MAX(0, MIN(length, MIN(start, end)));
  NSInteger b = MAX(0, MIN(length, MAX(start, end)));
  if (!_isSelectable) return;
  _textView.selectedRange = NSMakeRange((NSUInteger)a, (NSUInteger)(b - a));
  [self reportSelectionIfChanged];
}

#pragma mark - Links

- (void)reportLink:(NSString *)href blockIndex:(NSUInteger)blockIndex
{
  [self.eventSink onSelectableTextLinkPress:href ?: @"" blockIndex:(int32_t)blockIndex];
}

- (void)reportLinkAtIndex:(NSUInteger)characterIndex
{
  NSAttributedString *text = _text;
  if (characterIndex >= text.length) return;
  NSString *href = [text attribute:AstryxHrefAttribute atIndex:characterIndex effectiveRange:nil];
  NSNumber *block = [text attribute:AstryxBlockIndexAttribute atIndex:characterIndex effectiveRange:nil];
  if (href.length > 0) [self reportLink:href blockIndex:block.unsignedIntegerValue];
}

- (BOOL)textView:(UITextView *)textView shouldInteractWithURL:(NSURL *)URL inRange:(NSRange)characterRange interaction:(UITextItemInteraction)interaction
{
  // iOS 16 and earlier: a tap reports; the long-press preview and every other interaction open nothing.
  if (interaction == UITextItemInteractionInvokeDefaultAction) [self reportLinkAtIndex:characterRange.location];
  return NO;
}

- (UIAction *)textView:(UITextView *)textView primaryActionForTextItem:(UITextItem *)textItem defaultAction:(UIAction *)defaultAction API_AVAILABLE(ios(17.0))
{
  NSUInteger location = textItem.range.location;
  __weak AstryxSelectableTextSurfaceView *weakSelf = self;
  return [UIAction actionWithTitle:defaultAction.title
                             image:defaultAction.image
                        identifier:nil
                           handler:^(__kindof UIAction *action) {
                             [weakSelf reportLinkAtIndex:location];
                           }];
}

- (UITextItemMenuConfiguration *)textView:(UITextView *)textView menuConfigurationForTextItem:(UITextItem *)textItem defaultMenu:(UIMenu *)defaultMenu API_AVAILABLE(ios(17.0))
{
  // No link menu (open in Safari, add to reading list): the app decides what a link does.
  return nil;
}

- (void)handleLinkTap:(UITapGestureRecognizer *)tap
{
  if (tap.state != UIGestureRecognizerStateEnded) return;
  CGPoint point = [tap locationInView:_textView];
  UITextPosition *position = [_textView closestPositionToPoint:point];
  if (position == nil) return;
  NSInteger offset = [_textView offsetFromPosition:_textView.beginningOfDocument toPosition:position];
  // The character on either side of the closest position whose box holds the tap (a tap past a line's end is no link).
  const NSInteger candidates[] = {offset, offset - 1};
  for (NSInteger candidate : candidates) {
    if (candidate < 0 || candidate >= (NSInteger)_text.length) continue;
    if (CGRectContainsPoint(CGRectInset([self frameOfRange:NSMakeRange((NSUInteger)candidate, 1)], -4, -4), point)) {
      [self reportLinkAtIndex:(NSUInteger)candidate];
      return;
    }
  }
}

@end
