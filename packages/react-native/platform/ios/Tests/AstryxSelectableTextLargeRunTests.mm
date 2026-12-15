// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of AstryxSelectableText (ios/selectableText) over large documents: the measure off the main thread gives the
// text view's own height; the accessibility elements are made on demand, one per block with words, with frames from one
// walk over the layout fragments (linear in the blocks); the mount of a 5,000-block document stays linear; Copy and
// setSelection are unchanged. Documents are generated (a deterministic mix of headings, list items and styled
// paragraphs, the example app's Labs → Performance large document); no React Native host or JavaScript runs here.
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>
#import <mach/mach_time.h>

#import "AstryxSelectableText.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

static double NowMs(void)
{
  static mach_timebase_info_data_t info;
  if (info.denom == 0) mach_timebase_info(&info);
  return (double)mach_absolute_time() * info.numer / info.denom / 1e6;
}

static uint32_t sSeed = 12345;
static uint32_t Next(void)
{
  sSeed = sSeed * 1664525u + 1013904223u;
  return sSeed >> 8;
}

static NSString *Sentence(NSUInteger words)
{
  static NSArray<NSString *> *const vocabulary = @[ @"alpha", @"bravo", @"charlie", @"delta", @"echo", @"foxtrot", @"golf", @"hotel", @"india", @"juliet", @"kilo", @"lima", @"mike", @"november", @"oscar", @"papa", @"quebec", @"romeo", @"sierra", @"tango", @"uniform", @"victor", @"whiskey", @"xray", @"yankee", @"zulu", @"layout", @"selection", @"paragraph", @"document", @"native", @"platform" ];
  NSMutableString *out = [NSMutableString string];
  for (NSUInteger index = 0; index < words; index++) {
    NSString *word = vocabulary[Next() % vocabulary.count];
    [out appendString:index == 0 ? word.capitalizedString : word];
    [out appendString:index + 1 == words ? @"." : @" "];
  }
  return out;
}

/** The wire JSON (content.ts) for `count` generated blocks; `kinds` receives each block's role. */
static NSString *GeneratedContent(NSUInteger count, NSMutableArray<NSString *> *kinds)
{
  sSeed = 12345;
  NSMutableArray *blocks = [NSMutableArray arrayWithCapacity:count];
  for (NSUInteger index = 0; index < count; index++) {
    NSUInteger kind = Next() % 10;
    NSMutableDictionary *block = [NSMutableDictionary dictionary];
    NSMutableArray *runs = [NSMutableArray array];
    if (kind == 0) {
      block[@"role"] = @"heading";
      block[@"level"] = @2;
      block[@"lineHeight"] = @28;
      block[@"spacingAfter"] = @16;
      block[@"dynamicTypeRamp"] = @"title3";
      [runs addObject:@{@"text" : Sentence(3 + Next() % 4), @"fontSize" : @22, @"fontWeight" : @"600", @"color" : @0xFF111111}];
    } else if (kind <= 2) {
      block[@"role"] = @"listItem";
      block[@"level"] = @0;
      block[@"lineHeight"] = @22;
      block[@"spacingAfter"] = @4;
      block[@"dynamicTypeRamp"] = @"body";
      [runs addObject:@{@"text" : @"\u2022 ", @"fontSize" : @16, @"color" : @0xFF555555, @"isMarker" : @YES}];
      [runs addObject:@{@"text" : Sentence(5 + Next() % 6), @"fontSize" : @16, @"color" : @0xFF111111}];
    } else {
      block[@"role"] = @"paragraph";
      block[@"lineHeight"] = @22;
      block[@"spacingAfter"] = @12;
      block[@"dynamicTypeRamp"] = @"body";
      NSUInteger sentences = 1 + Next() % 3;
      for (NSUInteger sentence = 0; sentence < sentences; sentence++) {
        NSUInteger flavour = Next() % 8;
        NSString *text = Sentence(8 + Next() % 12);
        if (sentence + 1 < sentences) text = [text stringByAppendingString:@" "];
        if (flavour == 0) [runs addObject:@{@"text" : text, @"fontSize" : @16, @"fontWeight" : @"700", @"color" : @0xFF111111}];
        else if (flavour == 1) [runs addObject:@{@"text" : text, @"fontSize" : @16, @"fontStyle" : @"italic", @"color" : @0xFF111111}];
        else if (flavour == 2) [runs addObject:@{@"text" : text, @"fontSize" : @16, @"color" : @0xFF0A66C2, @"textDecorationLine" : @"underline", @"href" : [NSString stringWithFormat:@"https://example.com/%lu", (unsigned long)index]}];
        else if (flavour == 3) [runs addObject:@{@"text" : text, @"fontFamily" : @"Menlo", @"fontSize" : @14, @"color" : @0xFF111111, @"backgroundColor" : @0x14000000}];
        else [runs addObject:@{@"text" : text, @"fontSize" : @16, @"color" : @0xFF111111}];
      }
    }
    block[@"runs"] = runs;
    [blocks addObject:block];
    [kinds addObject:block[@"role"]];
  }
  NSData *data = [NSJSONSerialization dataWithJSONObject:@{@"version" : @1, @"blocks" : blocks} options:0 error:nil];
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
}

/** The view's block geometry (private; what the accessibility elements read and what the per-block geometry gave before). */
@interface AstryxSelectableText (LargeRunTesting)
- (CGRect)frameOfBlockAtIndex:(NSUInteger)index;
- (CGRect)frameOfRange:(NSRange)range;
@end

/** A document of every block kind, for the frame-mapping check: the blocks' texts in order (nil for an empty block). */
static NSString *MixedContent(NSMutableArray<id> *texts)
{
  NSMutableArray *blocks = [NSMutableArray array];
  void (^add)(NSString *, NSArray *, NSDictionary *) = ^(NSString *role, NSArray *runs, NSDictionary *extra) {
    NSMutableDictionary *block = [NSMutableDictionary dictionaryWithDictionary:@{@"role" : role, @"runs" : runs}];
    [block addEntriesFromDictionary:extra];
    [blocks addObject:block];
    NSMutableString *text = [NSMutableString string];
    for (NSDictionary *run in runs) [text appendString:run[@"text"]];
    [texts addObject:text.length > 0 ? text : NSNull.null];
  };
  for (NSUInteger round = 0; round < 7; round++) {
    add(@"heading", @[ @{@"text" : [NSString stringWithFormat:@"Heading %lu of the mixed document", (unsigned long)round], @"fontSize" : @22, @"fontWeight" : @"600"} ], @{@"level" : @2, @"lineHeight" : @28, @"spacingAfter" : @16});
    add(@"paragraph", @[ @{@"text" : @"A paragraph that wraps onto more than one line at the width of the test, with ", @"fontSize" : @16}, @{@"text" : @"a link", @"fontSize" : @16, @"href" : @"https://example.com/a"}, @{@"text" : @" and plain words after it to the end.", @"fontSize" : @16} ], @{@"lineHeight" : @22, @"spacingAfter" : @12});
    add(@"paragraph", @[ @{@"text" : @"First line before a hard break\nsecond line after it\nthird", @"fontSize" : @16} ], @{@"lineHeight" : @22, @"spacingAfter" : @12});
    add(@"paragraph", @[], @{});
    add(@"listItem", @[ @{@"text" : @"\u2022 ", @"fontSize" : @16, @"isMarker" : @YES}, @{@"text" : @"A list item whose words run past the end of its first line and hang under the words after the marker.", @"fontSize" : @16} ], @{@"level" : @0, @"lineHeight" : @22, @"spacingAfter" : @4, @"indent" : @0});
    add(@"listItem", @[ @{@"text" : @"12. ", @"fontSize" : @16, @"isMarker" : @YES}, @{@"text" : @"Numbered, nested.", @"fontSize" : @16} ], @{@"level" : @1, @"lineHeight" : @22, @"spacingAfter" : @4, @"indent" : @24});
    add(@"paragraph", @[ @{@"text" : @"Centred.", @"fontSize" : @16} ], @{@"lineHeight" : @22, @"spacingAfter" : @12, @"textAlign" : @"center"});
    add(@"paragraph", @[ @{@"text" : @"Monospace code run inside prose.", @"fontFamily" : @"Menlo", @"fontSize" : @14} ], @{@"lineHeight" : @22, @"spacingAfter" : @12, @"indent" : @16});
  }
  NSData *data = [NSJSONSerialization dataWithJSONObject:@{@"version" : @1, @"blocks" : blocks} options:0 error:nil];
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
}

@interface AstryxSelectableTextLargeRunTests : XCTestCase
@end

@implementation AstryxSelectableTextLargeRunTests {
  /** The windows the views under test live in (screen-coordinate frames need one), kept for the test's duration. */
  NSMutableArray<UIWindow *> *_windows;
}

- (void)setUp
{
  [super setUp];
  _windows = [NSMutableArray array];
}

- (void)tearDown
{
  for (UIWindow *window in _windows) window.hidden = YES;
  _windows = nil;
  [super tearDown];
}

static NSUInteger SubviewCount(UIView *view)
{
  NSUInteger count = view.subviews.count;
  for (UIView *subview in view.subviews) count += SubviewCount(subview);
  return count;
}

- (AstryxSelectableText *)viewWithContent:(NSString *)content width:(CGFloat)width
{
  AstryxSelectableText *view = [[AstryxSelectableText alloc] initWithFrame:CGRectMake(0, 0, width, 0)];
  auto props = std::make_shared<AstryxSelectableTextProps>();
  props->content = std::string(content.UTF8String);
  [view updateProps:props oldProps:nullptr];
  return view;
}

/** The text view inside the component (in its surface, AstryxSelectableTextSurfaceView). */
- (UITextView *)textViewOf:(UIView *)view
{
  for (UIView *subview in view.subviews) {
    if ([subview isKindOfClass:UITextView.class]) return (UITextView *)subview;
    UITextView *inner = [self textViewOf:subview];
    if (inner != nil) return inner;
  }
  return nil;
}

/** The view laid out at the height its text needs (what the wrapper applies after the size report). */
- (CGFloat)layOut:(AstryxSelectableText *)view width:(CGFloat)width
{
  UITextView *textView = [self textViewOf:view];
  CGFloat height = ceil(AstryxSelectableTextMeasuredHeight(textView.attributedText, width));
  if (view.window == nil) {
    UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
    [window addSubview:view];
    window.hidden = NO;
    [_windows addObject:window];
  }
  view.frame = CGRectMake(0, 0, width, height);
  [view layoutIfNeeded];
  return height;
}

- (void)testTheMeasureOffTheMainThreadGivesTheTextViewsOwnHeight
{
  NSMutableArray<NSString *> *kinds = [NSMutableArray array];
  AstryxSelectableText *view = [self viewWithContent:GeneratedContent(500, kinds) width:370];
  UITextView *textView = [self textViewOf:view];
  XCTAssertNotNil(textView);
  if (@available(iOS 16.0, *)) XCTAssertNotNil(textView.textLayoutManager, @"the text view lays out with TextKit 2");
  CGFloat measured = AstryxSelectableTextMeasuredHeight(textView.attributedText, 370);
  CGFloat own = [textView sizeThatFits:CGSizeMake(370, CGFLOAT_MAX)].height;
  XCTAssertGreaterThan(measured, 10000, @"500 blocks of prose are tens of thousands of points tall");
  XCTAssertEqualWithAccuracy(measured, own, 1.0, @"the private TextKit 2 stack and the text view agree");
  // Another width, another height, still the text view's own.
  XCTAssertEqualWithAccuracy(AstryxSelectableTextMeasuredHeight(textView.attributedText, 250), [textView sizeThatFits:CGSizeMake(250, CGFLOAT_MAX)].height, 1.0);
  // Off the main thread, the same number.
  __block CGFloat background = 0;
  XCTestExpectation *done = [self expectationWithDescription:@"measured"];
  NSAttributedString *text = textView.attributedText;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    background = AstryxSelectableTextMeasuredHeight(text, 370);
    [done fulfill];
  });
  [self waitForExpectations:@[ done ] timeout:30];
  XCTAssertEqualWithAccuracy(background, measured, 0.01);
  // (An empty text measures as TextKit 2's extra line fragment, about one line; the view reports 0 for it itself.)
}

- (void)testAccessibilityElementsAreMadeOnDemandOnePerBlockWithFramesFromTheLayoutFragments
{
  NSMutableArray<NSString *> *kinds = [NSMutableArray array];
  NSString *content = GeneratedContent(2000, kinds);
  AstryxSelectableText *view = [self viewWithContent:content width:370];
  UITextView *textView = [self textViewOf:view];
  CGFloat height = [self layOut:view width:370];
  XCTAssertFalse(textView.isAccessibilityElement, @"the blocks are the elements, not the text view");

  double start = NowMs();
  NSArray *elements = textView.accessibilityElements;
  double madeMs = NowMs() - start;
  XCTAssertEqual(elements.count, 2000u, @"one element per block with words");
  XCTAssertTrue(textView.accessibilityElements == elements, @"the same elements until the text changes");

  start = NowMs();
  CGRect previous = CGRectZero;
  NSUInteger headings = 0;
  for (NSUInteger index = 0; index < elements.count; index++) {
    UIAccessibilityElement *element = elements[index];
    CGRect frame = element.accessibilityFrame;
    XCTAssertFalse(CGRectIsEmpty(frame), @"block %lu has a frame", (unsigned long)index);
    XCTAssertGreaterThanOrEqual(CGRectGetMinY(frame), CGRectGetMaxY(previous) - 0.5, @"block %lu lies below block %lu", (unsigned long)index, (unsigned long)index - 1);
    XCTAssertLessThanOrEqual(CGRectGetMaxY(frame), height + 1, @"block %lu lies inside the text", (unsigned long)index);
    XCTAssertLessThanOrEqual(CGRectGetWidth(frame), 370.5);
    previous = frame;
    BOOL isHeading = [kinds[index] isEqualToString:@"heading"];
    XCTAssertEqual((element.accessibilityTraits & UIAccessibilityTraitHeader) != 0, isHeading, @"block %lu heading trait", (unsigned long)index);
    if (isHeading) headings++;
    XCTAssertGreaterThan(element.accessibilityLabel.length, 0u);
  }
  double framesMs = NowMs() - start;
  XCTAssertGreaterThan(headings, 100u);
  // Every frame from one walk over the fragments: milliseconds, where one geometry query per block took 6 s here.
  XCTAssertLessThan(framesMs, 2000, @"2,000 block frames in %.0f ms", framesMs);
  XCTAssertLessThan(madeMs, 2000, @"2,000 elements made in %.0f ms", madeMs);
  NSLog(@"selectable-text a11y: %lu elements made in %.1f ms, frames in %.1f ms", (unsigned long)elements.count, madeMs, framesMs);

  // A link's element offers its action; a heading's label is its words.
  NSUInteger firstHeading = [kinds indexOfObject:@"heading"];
  UIAccessibilityElement *heading = elements[firstHeading];
  XCTAssertTrue([heading.accessibilityLabel hasSuffix:@"."]);
  BOOL anyLink = NO;
  for (UIAccessibilityElement *element in elements) {
    if (element.accessibilityCustomActions.count > 0) {
      anyLink = YES;
      XCTAssertTrue((element.accessibilityTraits & UIAccessibilityTraitLink) != 0);
      XCTAssertTrue([element.accessibilityCustomActions.firstObject.name hasPrefix:@"Open "]);
      break;
    }
  }
  XCTAssertTrue(anyLink, @"the generated document has link runs");

  // A new document: new elements.
  auto props = std::make_shared<AstryxSelectableTextProps>();
  props->content = std::string(GeneratedContent(3, kinds).UTF8String);
  [view updateProps:props oldProps:nullptr];
  XCTAssertEqual(textView.accessibilityElements.count, 3u);
  XCTAssertFalse(textView.accessibilityElements == elements);
}

- (void)testBlockFramesFollowTheParagraphsNotTheirSpacing
{
  // Three blocks, one empty: the frames of the first and last, nothing for the empty one, no overlap, spacing left out.
  NSString *content = @"{\"version\":1,\"blocks\":[{\"role\":\"heading\",\"lineHeight\":28,\"spacingAfter\":16,\"runs\":[{\"text\":\"Title\",\"fontSize\":22}]},{\"role\":\"paragraph\",\"runs\":[]},{\"role\":\"paragraph\",\"lineHeight\":22,\"spacingAfter\":12,\"runs\":[{\"text\":\"Body words\\nsecond line\",\"fontSize\":16}]}]}";
  AstryxSelectableText *view = [self viewWithContent:content width:300];
  UITextView *textView = [self textViewOf:view];
  [self layOut:view width:300];
  NSArray<NSValue *> *ranges = @[ [NSValue valueWithRange:NSMakeRange(0, 5)], [NSValue valueWithRange:NSMakeRange(6, 0)], [NSValue valueWithRange:NSMakeRange(7, 22)] ];
  NSTextLayoutManager *layoutManager = nil;
  if (@available(iOS 16.0, *)) layoutManager = textView.textLayoutManager;
  XCTAssertNotNil(layoutManager, @"the simulator runs iOS 16 or newer");
  NSArray<NSValue *> *frames = AstryxSelectableTextBlockFrames(layoutManager, ranges);
  XCTAssertEqual(frames.count, 3u);
  CGRect title = frames[0].CGRectValue;
  CGRect empty = frames[1].CGRectValue;
  CGRect body = frames[2].CGRectValue;
  XCTAssertEqualWithAccuracy(CGRectGetMinY(title), 0, 0.5);
  XCTAssertGreaterThan(CGRectGetHeight(title), 20, @"one line");
  XCTAssertLessThan(CGRectGetHeight(title), 28 + 16 - 4, @"one line at the block's line height, the paragraph spacing left out");
  // The empty block is its own (empty) paragraph between the two: no lines, so no frame (and no element).
  XCTAssertTrue(CGRectIsEmpty(empty), @"a block without words has no frame");
  XCTAssertGreaterThanOrEqual(CGRectGetMinY(body), CGRectGetMaxY(title) + 16 - 0.5, @"the body starts after the heading's spacing and the empty paragraph");
  XCTAssertLessThan(CGRectGetWidth(title), 150, @"a one-line block's frame is its own extent");
  XCTAssertEqualWithAccuracy(CGRectGetWidth(body), 300, 0.5, @"a wrapped block's frame spans the container's width");
  XCTAssertGreaterThan(CGRectGetHeight(body), 1.6 * CGRectGetHeight(title) * 22 / 28, @"two lines (the hard break stays inside the block)");
  XCTAssertLessThan(CGRectGetHeight(body), 2 * 22 + 12 - 4, @"two lines at the block's line height, the paragraph spacing left out");
  XCTAssertEqual(textView.accessibilityElements.count, 2u, @"the empty block reads nothing");
}

- (void)testBlockFramesMatchTheTextInputGeometryForEveryKindOfBlock
{
  // The must of the native review: the fragment walk gives the frames the per-block geometry gave, block for block,
  // for hard-break, empty, list (marker, nested), heading, link, centred and indented blocks, at two widths.
  NSMutableArray<id> *texts = [NSMutableArray array];
  NSString *content = MixedContent(texts);
  AstryxSelectableText *view = [self viewWithContent:content width:320];
  UITextView *textView = [self textViewOf:view];
  XCTAssertEqual(texts.count, 56u);
  for (NSNumber *widthValue in @[ @320, @260 ]) {
    CGFloat width = widthValue.doubleValue;
    [self layOut:view width:width];
    NSUInteger offset = 0;
    NSUInteger withWords = 0;
    CGFloat previousMaxY = 0;
    for (NSUInteger index = 0; index < texts.count; index++) {
      NSUInteger length = texts[index] == NSNull.null ? 0 : [(NSString *)texts[index] length];
      NSRange range = NSMakeRange(offset, length);
      offset += length + 1;
      CGRect fragments = [view frameOfBlockAtIndex:index];
      if (length == 0) continue;
      withWords++;
      CGRect geometry = [view frameOfRange:range];
      XCTAssertFalse(CGRectIsEmpty(fragments), @"block %lu at width %.0f has a frame", (unsigned long)index, width);
      XCTAssertFalse(CGRectIsEmpty(geometry), @"block %lu at width %.0f has geometry", (unsigned long)index, width);
      // The selection rects reach about a point above a line's typographic top; otherwise the same lines.
      XCTAssertEqualWithAccuracy(CGRectGetMinY(fragments), CGRectGetMinY(geometry), 1.5, @"block %lu top at width %.0f", (unsigned long)index, width);
      XCTAssertEqualWithAccuracy(CGRectGetMaxY(fragments), CGRectGetMaxY(geometry), 1.5, @"block %lu bottom at width %.0f", (unsigned long)index, width);
      // Across: a one-line block its own extent (the nested number at its indent, the centred line in the middle), a
      // wrapped block the container's width, as the selection rects give them.
      XCTAssertEqualWithAccuracy(CGRectGetMinX(fragments), CGRectGetMinX(geometry), 2, @"block %lu left at width %.0f", (unsigned long)index, width);
      XCTAssertEqualWithAccuracy(CGRectGetMaxX(fragments), CGRectGetMaxX(geometry), 2, @"block %lu right at width %.0f", (unsigned long)index, width);
      XCTAssertGreaterThanOrEqual(CGRectGetMinY(fragments), previousMaxY - 0.5, @"block %lu below the one before at width %.0f", (unsigned long)index, width);
      previousMaxY = CGRectGetMaxY(fragments);
    }
    XCTAssertEqual(withWords, 49u);
    // The elements: one per block with words, in order, labelled with the block's words (a hard break read as a space).
    NSArray *elements = textView.accessibilityElements;
    XCTAssertEqual(elements.count, withWords);
    NSUInteger element = 0;
    for (NSUInteger index = 0; index < texts.count; index++) {
      if (texts[index] == NSNull.null) continue;
      UIAccessibilityElement *found = elements[element++];
      XCTAssertEqualObjects(found.accessibilityLabel, [(NSString *)texts[index] stringByReplacingOccurrencesOfString:@"\n" withString:@" "], @"block %lu label", (unsigned long)index);
      XCTAssertEqual((found.accessibilityTraits & UIAccessibilityTraitHeader) != 0, index % 8 == 0, @"block %lu header trait", (unsigned long)index);
      XCTAssertEqual((found.accessibilityTraits & UIAccessibilityTraitLink) != 0, index % 8 == 1, @"block %lu link trait", (unsigned long)index);
      CGRect frame = found.accessibilityFrame;
      XCTAssertEqualWithAccuracy(CGRectGetHeight(frame), CGRectGetHeight([view frameOfBlockAtIndex:index]), 0.01, @"block %lu element frame is its block frame", (unsigned long)index);
    }
  }
  // The generation rule: a new width dropped the frames (the long paragraph grew taller at 260 than at 320) …
  [self layOut:view width:320];
  CGRect wide = [view frameOfBlockAtIndex:1];
  [self layOut:view width:260];
  CGRect narrow = [view frameOfBlockAtIndex:1];
  XCTAssertGreaterThan(CGRectGetHeight(narrow), CGRectGetHeight(wide) + 10, @"the paragraph reflowed onto more lines");
  // … and a rebuild drops the elements (the same text keeps them).
  NSArray *elements = textView.accessibilityElements;
  [self layOut:view width:320];
  XCTAssertTrue(textView.accessibilityElements == elements, @"a layout change keeps the elements (their frames are read live)");
  auto props = std::make_shared<AstryxSelectableTextProps>();
  props->content = std::string(GeneratedContent(4, [NSMutableArray array]).UTF8String);
  [view updateProps:props oldProps:nullptr];
  XCTAssertFalse(textView.accessibilityElements == elements, @"a rebuild makes new elements");
  XCTAssertEqual(textView.accessibilityElements.count, 4u);
}

- (void)testAFiveThousandBlockDocumentMountsInLinearTime
{
  NSMutableArray<NSString *> *kinds = [NSMutableArray array];
  NSString *small = GeneratedContent(500, kinds);
  [kinds removeAllObjects];
  NSString *large = GeneratedContent(5000, kinds);
  double start = NowMs();
  AstryxSelectableText *smallView = [self viewWithContent:small width:370];
  [self layOut:smallView width:370];
  (void)[self textViewOf:smallView].accessibilityElements;
  double smallMs = NowMs() - start;
  start = NowMs();
  AstryxSelectableText *largeView = [self viewWithContent:large width:370];
  CGFloat height = [self layOut:largeView width:370];
  NSArray *elements = [self textViewOf:largeView].accessibilityElements;
  for (UIAccessibilityElement *element in elements) (void)element.accessibilityFrame;
  double largeMs = NowMs() - start;
  NSLog(@"selectable-text mount: 500 blocks %.0f ms, 5,000 blocks %.0f ms (height %.0f, %lu subviews under the text view in an 844 pt window)", smallMs, largeMs, height, (unsigned long)SubviewCount([self textViewOf:largeView]));
  XCTAssertEqual(elements.count, 5000u);
  XCTAssertGreaterThan(height, 300000);
  // Ten times the blocks: well under a hundred times the work (the per-block geometry made it quadratic: 40 s a pass).
  XCTAssertLessThan(largeMs, MAX(30 * smallMs, 3000.0), @"5,000 blocks %.0f ms vs 500 blocks %.0f ms", largeMs, smallMs);
  XCTAssertLessThan(largeMs, 15000, @"a 5,000-block mount with every block frame: %.0f ms", largeMs);
}

- (void)testCopyAndSetSelectionAreUnchanged
{
  NSString *content = @"{\"version\":1,\"blocks\":[{\"role\":\"paragraph\",\"runs\":[{\"text\":\"One\\ntwo\",\"fontSize\":16}]},{\"role\":\"paragraph\",\"runs\":[{\"text\":\"Three\",\"fontSize\":16}]}]}";
  AstryxSelectableText *view = [self viewWithContent:content width:300];
  UITextView *textView = [self textViewOf:view];
  [self layOut:view width:300];
  XCTAssertEqualObjects(textView.text, @"One\u2028two\nThree", @"a hard break inside a block is a line separator; blocks are joined by a newline");
  id<RCTAstryxSelectableTextViewProtocol> commands = (id<RCTAstryxSelectableTextViewProtocol>)view;
  [commands setSelection:2 end:99];
  XCTAssertTrue(NSEqualRanges(textView.selectedRange, NSMakeRange(2, 11)), @"clamped to the text");
  // The pasteboard is not authorized for a hostless test bundle (PBErrorDomain 13), so Copy's plain-text result is
  // checked on the simulator with the app; here Copy must only run.
  [textView copy:nil];
  [commands setSelection:4 end:4];
  XCTAssertEqual(textView.selectedRange.length, 0u);
}

@end
