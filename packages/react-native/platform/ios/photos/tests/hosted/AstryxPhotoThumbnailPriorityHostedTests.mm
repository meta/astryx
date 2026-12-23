// Copyright (c) Meta Platforms, Inc. and affiliates.

// The thumbnail loader's scheduling (ios/photos/AstryxPhotoAssets.mm): which request gets a PhotoKit decode slot. The
// loader runs as in the app but asks PhotoKit nothing (AstryxPhotoThumbnailsRecordStartsForTesting): each start is
// logged and holds its slot until the test answers it, so no photo library or access is needed:
//   - at most the cap of cells off screen runs at once; a final answer or a cancel frees a slot, a degraded answer does not;
//   - cells on screen first, then within a screen, then further; newest first among equals;
//   - cells on screen are not held to the cap (a dense screen starts at once), up to the overall bound;
//   - a scroll reorders the queue (the cell's frame in its window is read when the loader hands out slots);
//   - past the cap, a cell on screen takes the slot of a cell far off screen (never of one within a screen);
//   - a recycled cell or a size change cancels its request; a cancelled request never starts;
//   - a reused cell's picture, a stand-in of an earlier size included, outlives it for the cell later given its asset.
// Hosted: the views lay out in a window. XCTest build only (ASTRYX_TEST_SEAMS).
#import <XCTest/XCTest.h>

#import <UIKit/UIKit.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/core/LayoutMetrics.h>

#import "../../AstryxPhotoAssets.h"
#import "../../AstryxPhotoThumbnailView.h"

using namespace facebook::react;

#if ASTRYX_TEST_SEAMS

@interface AstryxPhotoThumbnailPriorityHostedTests : XCTestCase
@end

@implementation AstryxPhotoThumbnailPriorityHostedTests {
  UIWindow *_window;
  NSMutableArray<UIView *> *_views;
}

static UIImage *AstryxPrioritySolid(UIColor *color, CGFloat side)
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat defaultFormat];
  format.scale = 1;
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(side, side) format:format];
  return [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [color setFill];
    UIRectFill(CGRectMake(0, 0, side, side));
  }];
}

/** As Fabric lays a view out: its frame and its content frame. */
static void AstryxPriorityLayOut(UIView *view, CGRect frame)
{
  LayoutMetrics metrics;
  metrics.frame = facebook::react::Rect{facebook::react::Point{(Float)frame.origin.x, (Float)frame.origin.y}, facebook::react::Size{(Float)frame.size.width, (Float)frame.size.height}};
  metrics.displayType = DisplayType::Flex;
  metrics.pointScaleFactor = (Float)UIScreen.mainScreen.scale;
  [(id)view updateLayoutMetrics:metrics oldLayoutMetrics:EmptyLayoutMetrics];
  [view layoutIfNeeded];
}

static std::shared_ptr<const AstryxPhotoThumbnailViewProps> AstryxPriorityProps(NSString *assetId)
{
  auto props = std::make_shared<AstryxPhotoThumbnailViewProps>();
  props->assetId = std::string(assetId.UTF8String);
  props->contentMode = AstryxPhotoThumbnailViewContentMode::Cover;
  return props;
}

/** Lets the main queue run the turns the loader schedules on (its queue runs once the asking turn ends). */
static void AstryxPrioritySpin(void)
{
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
}

- (void)setUp
{
  [super setUp];
  AstryxPhotoForgetCaches();
  AstryxPhotoThumbnailsHoldRequestsForTesting(NO);
  AstryxPhotoThumbnailsRecordStartsForTesting(YES);
  _views = [NSMutableArray array];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.rootViewController = [UIViewController new];
  [_window makeKeyAndVisible];
}

- (void)tearDown
{
  for (UIView *view in _views) [view removeFromSuperview];
  AstryxPhotoThumbnailsRecordStartsForTesting(NO);
  AstryxPhotoForgetCaches();
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (CGFloat)screenHeight
{
  return _window.bounds.size.height;
}

/** On screen. */
- (CGRect)visibleFrame
{
  return CGRectMake(20, 120, 100, 100);
}

/** Below the screen, within a screen of it. */
- (CGRect)nearFrame
{
  return CGRectMake(20, self.screenHeight + 100, 100, 100);
}

/** More than a screen below it. */
- (CGRect)farFrame
{
  return CGRectMake(20, self.screenHeight * 4, 100, 100);
}

/** A view showing `assetId` laid out at `frame` in the window (its request is queued for the turn's end). */
- (AstryxPhotoThumbnailView *)mount:(NSString *)assetId frame:(CGRect)frame
{
  AstryxPhotoThumbnailView *view = [[AstryxPhotoThumbnailView alloc] initWithFrame:frame];
  static const auto defaults = std::make_shared<const AstryxPhotoThumbnailViewProps>();
  [view updateProps:AstryxPriorityProps(assetId) oldProps:defaults];
  [_window.rootViewController.view addSubview:view];
  AstryxPriorityLayOut(view, frame);
  [_views addObject:view];
  return view;
}

/** A request whose viewer is a plain view at `frame` in the window (held until answered). */
- (AstryxPhotoThumbnailRequest *)ask:(NSString *)identifier frame:(CGRect)frame
{
  UIView *viewer = [[UIView alloc] initWithFrame:frame];
  [_window.rootViewController.view addSubview:viewer];
  [_views addObject:viewer];
  return [AstryxPhotoThumbnails.shared requestIdentifier:identifier pixelSize:CGSizeMake(200, 200) fill:YES viewer:viewer completion:^(UIImage *image, BOOL final, NSString *reason) {}];
}

/** Requests of cells within a screen of it, which hold their off-screen slots until answered. */
- (NSArray<NSString *> *)occupy:(NSUInteger)count prefix:(NSString *)prefix
{
  NSMutableArray *identifiers = [NSMutableArray array];
  for (NSUInteger i = 0; i < count; i++) {
    NSString *identifier = [NSString stringWithFormat:@"%@-%lu", prefix, (unsigned long)i];
    [self ask:identifier frame:self.nearFrame];
    [identifiers addObject:identifier];
  }
  return identifiers;
}

- (void)testCellsOnScreenAreNotHeldToTheCap
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  XCTAssertGreaterThan(AstryxPhotoThumbnailsMaxVisibleInFlightForTesting(), cap + 4);
  [self occupy:cap prefix:@"next"];
  AstryxPrioritySpin();
  // A dense screen starts at once beside the cells within a screen, which keep their slots.
  for (NSUInteger i = 0; i < cap + 4; i++) [self mount:[NSString stringWithFormat:@"screen-%lu", (unsigned long)i] frame:self.visibleFrame];
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsRunningForTesting().count, cap + cap + 4);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 0u);
  // A request with no viewer counts as on screen.
  [AstryxPhotoThumbnails.shared requestIdentifier:@"no-viewer" pixelSize:CGSizeMake(200, 200) fill:YES completion:^(UIImage *image, BOOL final, NSString *reason) {}];
  AstryxPrioritySpin();
  XCTAssertEqualObjects(AstryxPhotoThumbnailsStartLogForTesting().lastObject, @"no-viewer");
}

- (void)testAtMostTheCapRunAndOnlyAFinalAnswerFreesASlot
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  XCTAssertGreaterThan(cap, 0u);
  [self occupy:cap + 5 prefix:@"cap"];
  XCTAssertEqual(AstryxPhotoThumbnailsStartLogForTesting().count, 0u, @"started within the turn that asked");
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsRunningForTesting().count, cap);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 5u);
  NSString *first = AstryxPhotoThumbnailsRunningForTesting().firstObject;
  // PhotoKit's quick degraded picture keeps the slot.
  XCTAssertTrue(AstryxPhotoThumbnailsAnswerRunningForTesting(first, AstryxPrioritySolid(UIColor.grayColor, 8), NO));
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 5u);
  // The final one frees it for the next request.
  XCTAssertTrue(AstryxPhotoThumbnailsAnswerRunningForTesting(first, AstryxPrioritySolid(UIColor.redColor, 200), YES));
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsRunningForTesting().count, cap);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 4u);
  XCTAssertFalse([AstryxPhotoThumbnailsRunningForTesting() containsObject:first]);
}

- (void)testNewestFirstAmongEquals
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  NSArray<NSString *> *asked = [self occupy:cap + 3 prefix:@"newest"];
  AstryxPrioritySpin();
  NSArray *expected = [[asked.reverseObjectEnumerator allObjects] subarrayWithRange:NSMakeRange(0, cap)];
  XCTAssertEqualObjects(AstryxPhotoThumbnailsStartLogForTesting(), expected);
  // The rest follow, newest first, as slots free.
  for (NSString *identifier in expected) AstryxPhotoThumbnailsAnswerRunningForTesting(identifier, AstryxPrioritySolid(UIColor.blueColor, 20), YES);
  AstryxPrioritySpin();
  NSArray *log = AstryxPhotoThumbnailsStartLogForTesting();
  NSArray *rest = [log subarrayWithRange:NSMakeRange(cap, log.count - cap)];
  XCTAssertEqualObjects(rest, (@[ asked[2], asked[1], asked[0] ]));
}

- (void)testCellsOnScreenFirstThenWithinAScreenThenFurther
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  // Mounted farthest first, as a draw distance below the screen may be: mount order does not decide.
  NSMutableSet *far = [NSMutableSet set], *near = [NSMutableSet set], *visible = [NSMutableSet set];
  for (NSUInteger i = 0; i < cap + 2; i++) {
    NSString *identifier = [NSString stringWithFormat:@"far-%lu", (unsigned long)i];
    [self mount:identifier frame:self.farFrame];
    [far addObject:identifier];
  }
  for (NSUInteger i = 0; i < 2; i++) {
    NSString *identifier = [NSString stringWithFormat:@"near-%lu", (unsigned long)i];
    [self mount:identifier frame:self.nearFrame];
    [near addObject:identifier];
  }
  for (NSUInteger i = 0; i < 3; i++) {
    NSString *identifier = [NSString stringWithFormat:@"visible-%lu", (unsigned long)i];
    [self mount:identifier frame:self.visibleFrame];
    [visible addObject:identifier];
  }
  AstryxPrioritySpin();
  // Cells on screen are not counted in the off-screen cap: the near and far cells fill it after them.
  NSArray<NSString *> *log = AstryxPhotoThumbnailsStartLogForTesting();
  XCTAssertEqual(log.count, 3 + cap);
  XCTAssertEqualObjects([NSSet setWithArray:[log subarrayWithRange:NSMakeRange(0, 3)]], visible, @"%@", log);
  XCTAssertEqualObjects([NSSet setWithArray:[log subarrayWithRange:NSMakeRange(3, 2)]], near, @"%@", log);
  for (NSString *identifier in [log subarrayWithRange:NSMakeRange(5, cap - 2)]) XCTAssertTrue([far containsObject:identifier], @"%@", log);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 4u);
}

- (void)testAScrollReordersTheQueue
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  NSArray<NSString *> *busy = [self occupy:cap prefix:@"busy"];
  AstryxPrioritySpin();
  AstryxPhotoThumbnailView *scrolledIn = [self mount:@"scrolled-in" frame:self.farFrame];
  [self mount:@"stays-far" frame:self.farFrame];
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 2u);
  // The first cell scrolls on screen (same size: its request stays as it is); the newer one stays far. The next time
  // the loader hands out slots (here another cell asks), the cell now on screen starts; the far ones still wait.
  AstryxPriorityLayOut(scrolledIn, self.visibleFrame);
  [self mount:@"another-far" frame:self.farFrame];
  AstryxPrioritySpin();
  XCTAssertEqualObjects(AstryxPhotoThumbnailsStartLogForTesting().lastObject, @"scrolled-in");
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 2u);
  XCTAssertEqual(busy.count, AstryxPhotoThumbnailsMaxInFlightForTesting());
}

- (void)testACellOnScreenTakesTheSlotOfACellFarOffScreen
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  // With nothing else waiting, cells far off screen decode (the draw distance fills in while the grid rests).
  for (NSUInteger i = 0; i < cap; i++) [self mount:[NSString stringWithFormat:@"rest-%lu", (unsigned long)i] frame:self.farFrame];
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsRunningForTesting().count, cap);
  // A fling brings a cell on screen: it starts now, and the earliest far request waits again.
  [self mount:@"flung" frame:self.visibleFrame];
  AstryxPrioritySpin();
  NSArray<NSString *> *running = AstryxPhotoThumbnailsRunningForTesting();
  XCTAssertTrue([running containsObject:@"flung"]);
  XCTAssertEqual(running.count, cap);
  XCTAssertFalse([running containsObject:@"rest-0"]);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 1u);
  // Once the cell on screen has its picture, the far one starts again.
  AstryxPhotoThumbnailsAnswerRunningForTesting(@"flung", AstryxPrioritySolid(UIColor.orangeColor, 200), YES);
  AstryxPrioritySpin();
  XCTAssertEqualObjects(AstryxPhotoThumbnailsStartLogForTesting().lastObject, @"rest-0");
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 0u);
}

- (void)testACellWithinAScreenKeepsItsSlot
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  for (NSUInteger i = 0; i < cap; i++) [self mount:[NSString stringWithFormat:@"next-%lu", (unsigned long)i] frame:self.nearFrame];
  AstryxPrioritySpin();
  [self mount:@"on-screen" frame:self.visibleFrame];
  AstryxPrioritySpin();
  NSArray<NSString *> *running = AstryxPhotoThumbnailsRunningForTesting();
  XCTAssertTrue([running containsObject:@"on-screen"]);
  XCTAssertEqual(running.count, cap + 1);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 0u);
  // A cell off screen waits until the off-screen slots are below the cap again.
  [self mount:@"later" frame:self.farFrame];
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 1u);
  AstryxPhotoThumbnailsAnswerRunningForTesting(@"on-screen", AstryxPrioritySolid(UIColor.cyanColor, 200), YES);
  AstryxPhotoThumbnailsAnswerRunningForTesting(@"next-3", AstryxPrioritySolid(UIColor.cyanColor, 200), YES);
  AstryxPrioritySpin();
  XCTAssertEqualObjects(AstryxPhotoThumbnailsStartLogForTesting().lastObject, @"later");
}

- (void)testACancelFreesItsPlaceAndACancelledRequestNeverStarts
{
  NSUInteger cap = AstryxPhotoThumbnailsMaxInFlightForTesting();
  NSMutableArray<AstryxPhotoThumbnailRequest *> *requests = [NSMutableArray array];
  for (NSUInteger i = 0; i < cap + 2; i++) [requests addObject:[self ask:[NSString stringWithFormat:@"cancel-%lu", (unsigned long)i] frame:self.nearFrame]];
  // The oldest waits (newest first); cancelling it before its turn means it never starts.
  [requests.firstObject cancel];
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsRunningForTesting().count, cap);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 1u);
  // Cancelling a running one frees its slot for the last waiting request.
  [requests.lastObject cancel];
  AstryxPrioritySpin();
  XCTAssertEqual(AstryxPhotoThumbnailsRunningForTesting().count, cap);
  XCTAssertEqual(AstryxPhotoThumbnailsWaitingCountForTesting(), 0u);
  XCTAssertFalse([AstryxPhotoThumbnailsRunningForTesting() containsObject:@"cancel-0"]);
  XCTAssertFalse([AstryxPhotoThumbnailsStartLogForTesting() containsObject:@"cancel-0"]);
}

- (void)testARecycledCellCancelsItsRequest
{
  AstryxPhotoThumbnailView *view = [self mount:@"recycled" frame:self.visibleFrame];
  AstryxPrioritySpin();
  XCTAssertTrue([AstryxPhotoThumbnailsRunningForTesting() containsObject:@"recycled"]);
  [view prepareForRecycle];
  AstryxPrioritySpin();
  XCTAssertFalse([AstryxPhotoThumbnailsRunningForTesting() containsObject:@"recycled"]);
  // A cell that is recycled before the loader reads its queue never starts.
  AstryxPhotoThumbnailView *quick = [self mount:@"recycled-early" frame:self.visibleFrame];
  [quick prepareForRecycle];
  AstryxPrioritySpin();
  XCTAssertFalse([AstryxPhotoThumbnailsStartLogForTesting() containsObject:@"recycled-early"]);
}

- (void)testASizeChangeAsksAgainAtTheNewSize
{
  AstryxPhotoThumbnailView *view = [self mount:@"resized" frame:self.visibleFrame];
  AstryxPrioritySpin();
  XCTAssertEqualObjects(AstryxPhotoThumbnailsRunningForTesting(), @[ @"resized" ]);
  AstryxPriorityLayOut(view, CGRectMake(20, 120, 160, 160));
  AstryxPrioritySpin();
  XCTAssertEqualObjects(AstryxPhotoThumbnailsRunningForTesting(), @[ @"resized" ], @"the old size's request kept its slot");
  NSUInteger starts = 0;
  for (NSString *identifier in AstryxPhotoThumbnailsStartLogForTesting()) starts += [identifier isEqualToString:@"resized"] ? 1 : 0;
  XCTAssertEqual(starts, 2u);
}

- (void)testAReusedCellsStandInOutlivesItForTheCellLaterGivenItsAsset
{
  AstryxPhotoThumbnailView *view = [self mount:@"kept" frame:CGRectMake(20, 120, 80, 80)];
  AstryxPrioritySpin();
  __weak UIImage *weakPicture = nil;
  @autoreleasepool {
    UIImage *picture = AstryxPrioritySolid(UIColor.magentaColor, 160);
    weakPicture = picture;
    XCTAssertTrue(AstryxPhotoThumbnailsAnswerRunningForTesting(@"kept", picture, YES));
  }
  XCTAssertEqual(((UIImageView *)view.contentView).image, weakPicture);
  // Only the cell holds it once the bounded caches drop it; a column change makes it the stand-in at a new size.
  AstryxPhotoThumbnailsDropBoundedCachesForTesting();
  AstryxPriorityLayOut(view, CGRectMake(20, 120, 130, 130));
  XCTAssertEqual(((UIImageView *)view.contentView).image, weakPicture);
  // A fling reuses the cell before the new size decodes; the turn ends.
  [view prepareForRecycle];
  AstryxPrioritySpin();
  XCTAssertNotNil(weakPicture, @"the stand-in went with the reused cell");
  // The cell later given the asset draws it instead of an empty frame.
  AstryxPhotoThumbnailView *later = [self mount:@"kept" frame:CGRectMake(20, 300, 130, 130)];
  XCTAssertEqual(((UIImageView *)later.contentView).image, weakPicture);
}

@end

#endif
