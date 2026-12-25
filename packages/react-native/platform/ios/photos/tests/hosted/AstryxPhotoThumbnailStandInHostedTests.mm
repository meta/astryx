// Copyright (c) Meta Platforms, Inc. and affiliates.

// The thumbnail view's stand-in (ios/photos/AstryxPhotoThumbnailView.mm, AstryxPhotoAssets.h): what a cell draws while
// its picture at a new size decodes. The loader's requests are held (AstryxPhotoThumbnailsHoldRequestsForTesting) and
// answered by the test as PhotoKit would, so no photo library or access is needed:
//   - a size change keeps the asset's picture until the new size draws, and the quick degraded picture never replaces it;
//   - a reused view given another asset draws that asset's last picture at any size, if one is held;
//   - a view never shows another asset's picture (nothing held: the cell's own fill), nor another fit's;
//   - a picture a cell lets go of reaches the cell given its asset in the same mount, and a cell still showing an asset
//     serves another cell given it, whatever the bounded caches dropped;
//   - forgetting the caches and a memory warning empty the stand-ins;
//   - the real loader answers a mount's requests once each after the turn ends (one lookup off the main thread).
// Hosted: the view lays out in a window (its pixel size reads the window's screen scale). XCTest build only
// (ASTRYX_TEST_SEAMS).
#import <XCTest/XCTest.h>

#import <UIKit/UIKit.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/core/LayoutMetrics.h>

#import "../../AstryxPhotoAssets.h"
#import "../../AstryxPhotoThumbnailView.h"

using namespace facebook::react;

#if ASTRYX_TEST_SEAMS

@interface AstryxPhotoThumbnailStandInHostedTests : XCTestCase
@end

@implementation AstryxPhotoThumbnailStandInHostedTests {
  UIWindow *_window;
}

static UIImage *AstryxSolid(UIColor *color, CGFloat side)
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
static void AstryxLayOut(UIView *view, CGRect frame)
{
  LayoutMetrics metrics;
  metrics.frame = facebook::react::Rect{facebook::react::Point{(Float)frame.origin.x, (Float)frame.origin.y}, facebook::react::Size{(Float)frame.size.width, (Float)frame.size.height}};
  metrics.displayType = DisplayType::Flex;
  metrics.pointScaleFactor = (Float)UIScreen.mainScreen.scale;
  [(id)view updateLayoutMetrics:metrics oldLayoutMetrics:EmptyLayoutMetrics];
  [view layoutIfNeeded];
}

static std::shared_ptr<const AstryxPhotoThumbnailViewProps> AstryxProps(NSString *assetId, BOOL fill)
{
  auto props = std::make_shared<AstryxPhotoThumbnailViewProps>();
  props->assetId = std::string(assetId.UTF8String);
  props->contentMode = fill ? AstryxPhotoThumbnailViewContentMode::Cover : AstryxPhotoThumbnailViewContentMode::Contain;
  return props;
}

static UIImage *_Nullable AstryxShown(AstryxPhotoThumbnailView *view)
{
  return ((UIImageView *)view.contentView).image;
}

- (void)setUp
{
  [super setUp];
  AstryxPhotoForgetCaches();
  AstryxPhotoThumbnailsHoldRequestsForTesting(YES);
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
  AstryxPhotoThumbnailsHoldRequestsForTesting(NO);
  AstryxPhotoForgetCaches();
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

/** A view showing `assetId` (cover unless `fill` is NO) laid out at `side` points, in the window. */
- (AstryxPhotoThumbnailView *)mount:(NSString *)assetId side:(CGFloat)side fill:(BOOL)fill
{
  AstryxPhotoThumbnailView *view = [[AstryxPhotoThumbnailView alloc] initWithFrame:CGRectMake(20, 120, side, side)];
  static const auto defaults = std::make_shared<const AstryxPhotoThumbnailViewProps>();
  [view updateProps:AstryxProps(assetId, fill) oldProps:defaults];
  [_window.rootViewController.view addSubview:view];
  AstryxLayOut(view, CGRectMake(20, 120, side, side));
  return view;
}

- (void)testASizeChangeKeepsTheAssetsPictureUntilTheNewSizeDraws
{
  AstryxPhotoThumbnailView *view = [self mount:@"standin-a" side:120 fill:YES];
  XCTAssertNil(AstryxShown(view));
  UIImage *large = AstryxSolid(UIColor.redColor, 240);
  XCTAssertEqual(AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", large, YES), 1u);
  XCTAssertEqual(AstryxShown(view), large);
  // A column change: the cell shrinks. Its picture stays in the frame the new layout commits.
  AstryxLayOut(view, CGRectMake(20, 120, 60, 60));
  XCTAssertEqual(AstryxShown(view), large, @"a size change cleared the picture");
  // PhotoKit's quick degraded picture does not replace it; the final one at the new size does.
  XCTAssertEqual(AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", AstryxSolid(UIColor.grayColor, 8), NO), 1u);
  XCTAssertEqual(AstryxShown(view), large, @"the degraded picture replaced the stand-in");
  UIImage *small = AstryxSolid(UIColor.redColor, 120);
  XCTAssertEqual(AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", small, YES), 1u);
  XCTAssertEqual(AstryxShown(view), small);
  [view removeFromSuperview];
}

- (void)testWithNoStandInTheDegradedPictureStillShows
{
  AstryxPhotoThumbnailView *view = [self mount:@"standin-fresh" side:100 fill:YES];
  UIImage *degraded = AstryxSolid(UIColor.grayColor, 8);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-fresh", degraded, NO);
  XCTAssertEqual(AstryxShown(view), degraded);
  UIImage *final = AstryxSolid(UIColor.greenColor, 200);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-fresh", final, YES);
  XCTAssertEqual(AstryxShown(view), final);
  [view removeFromSuperview];
}

- (void)testAReusedViewGivenAHeldAssetDrawsItsLastPictureAtAnySize
{
  // Another cell drew asset B at 120 pt.
  AstryxPhotoThumbnailView *other = [self mount:@"standin-b" side:120 fill:YES];
  UIImage *blue = AstryxSolid(UIColor.blueColor, 240);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-b", blue, YES);
  XCTAssertEqual(AstryxShown(other), blue);
  [other removeFromSuperview];
  // This cell shows A at 80 pt, then is reused for B (the grid's rows moved): B's last picture shows at once.
  AstryxPhotoThumbnailView *view = [self mount:@"standin-a" side:80 fill:YES];
  UIImage *red = AstryxSolid(UIColor.redColor, 160);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", red, YES);
  XCTAssertEqual(AstryxShown(view), red);
  auto shownA = AstryxProps(@"standin-a", YES);
  [view updateProps:AstryxProps(@"standin-b", YES) oldProps:shownA];
  XCTAssertEqual(AstryxShown(view), blue, @"the reused cell did not draw the held picture of its new asset");
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-b", AstryxSolid(UIColor.grayColor, 8), NO);
  XCTAssertEqual(AstryxShown(view), blue);
  UIImage *blueSmall = AstryxSolid(UIColor.blueColor, 160);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-b", blueSmall, YES);
  XCTAssertEqual(AstryxShown(view), blueSmall);
  [view removeFromSuperview];
}

- (void)testAViewNeverShowsAnotherAssetsPicture
{
  XCTAssertTrue(AstryxPhotoKeepsShownPicture(@"a", YES, @"a", YES));
  XCTAssertFalse(AstryxPhotoKeepsShownPicture(@"a", YES, @"b", YES));
  XCTAssertFalse(AstryxPhotoKeepsShownPicture(@"a", YES, @"a", NO));
  XCTAssertFalse(AstryxPhotoKeepsShownPicture(nil, YES, @"a", YES));

  AstryxPhotoThumbnailView *view = [self mount:@"standin-a" side:100 fill:YES];
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", AstryxSolid(UIColor.redColor, 200), YES);
  XCTAssertNotNil(AstryxShown(view));
  // Reused for C, which nothing has drawn: the cell's own fill, never A's picture.
  auto shownA = AstryxProps(@"standin-a", YES);
  auto shownC = AstryxProps(@"standin-c", YES);
  [view updateProps:shownC oldProps:shownA];
  XCTAssertNil(AstryxShown(view), @"a reused cell kept the previous asset's picture");
  // A's request was cancelled: a late answer for A reaches no cell.
  XCTAssertEqual(AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", AstryxSolid(UIColor.redColor, 200), YES), 0u);
  XCTAssertNil(AstryxShown(view));
  UIImage *green = AstryxSolid(UIColor.greenColor, 200);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-c", green, YES);
  XCTAssertEqual(AstryxShown(view), green);
  // Another fit of the same asset is not kept either: a cover picture never stands in for a contained one.
  [view updateProps:AstryxProps(@"standin-c", NO) oldProps:shownC];
  XCTAssertNil(AstryxShown(view), @"the cover picture stood in for the contained one");
  [view removeFromSuperview];
}

- (void)testAPictureACellLetsGoOfReachesTheCellGivenItsAssetInTheSameMount
{
  // Only the cell holds X's picture once the bounded caches drop it (as memory pressure may).
  AstryxPhotoThumbnailView *first = [self mount:@"standin-x" side:100 fill:YES];
  __weak UIImage *weakX = nil;
  @autoreleasepool {
    UIImage *x = AstryxSolid(UIColor.orangeColor, 200);
    weakX = x;
    AstryxPhotoThumbnailsDeliverForTesting(@"standin-x", x, YES);
  }
  XCTAssertNotNil(weakX);
  AstryxPhotoThumbnailsDropBoundedCachesForTesting();
  // A column change in one mount: the first cell is given Y, and another cell is given X.
  auto shownX = AstryxProps(@"standin-x", YES);
  [first updateProps:AstryxProps(@"standin-y", YES) oldProps:shownX];
  XCTAssertNil(AstryxShown(first), @"the cell kept another asset's picture");
  AstryxPhotoThumbnailView *second = [self mount:@"standin-x" side:60 fill:YES];
  XCTAssertNotNil(weakX, @"the dropped picture did not outlive the cell within the mount");
  XCTAssertEqual(AstryxShown(second), weakX, @"the cell given X did not draw the picture the other cell let go of");
  [first removeFromSuperview];
  [second removeFromSuperview];
}

- (void)testACellStillShowingAnAssetServesAnotherCellGivenIt
{
  AstryxPhotoThumbnailView *showing = [self mount:@"standin-z" side:100 fill:YES];
  UIImage *z = AstryxSolid(UIColor.purpleColor, 200);
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-z", z, YES);
  AstryxPhotoThumbnailsDropBoundedCachesForTesting();
  AstryxPhotoThumbnailView *other = [self mount:@"standin-z" side:50 fill:YES];
  XCTAssertEqual(AstryxShown(other), z);
  // Another fit is never served by it.
  AstryxPhotoThumbnailView *contained = [self mount:@"standin-z" side:50 fill:NO];
  XCTAssertNil(AstryxShown(contained));
  [showing removeFromSuperview];
  [other removeFromSuperview];
  [contained removeFromSuperview];
}

- (void)testAMountsRequestsAreAnsweredOnceEachAfterTheTurnEnds
{
  // The real loader (not the held seam): requests made in one turn are looked up together off the main thread. Unknown
  // identifiers answer `missing` with photo access and `denied` without; either way once each, never in the same turn.
  AstryxPhotoThumbnailsHoldRequestsForTesting(NO);
  NSMutableDictionary<NSString *, NSMutableArray<NSString *> *> *answers = [NSMutableDictionary dictionary];
  NSMutableArray *requests = [NSMutableArray array];
  for (NSUInteger i = 0; i < 40; i++) {
    NSString *identifier = [NSString stringWithFormat:@"standin-lookup-%@-%lu", NSUUID.UUID.UUIDString, (unsigned long)i];
    answers[identifier] = [NSMutableArray array];
    AstryxPhotoThumbnailRequest *request = [AstryxPhotoThumbnails.shared requestIdentifier:identifier
                                                                                 pixelSize:CGSizeMake(120, 120)
                                                                                      fill:YES
                                                                                completion:^(UIImage *image, BOOL final, NSString *reason) {
                                                                                  XCTAssertNil(image);
                                                                                  XCTAssertTrue(final);
                                                                                  [answers[identifier] addObject:reason ?: @"(none)"];
                                                                                }];
    if (request != nil) [requests addObject:request];
  }
  // A cancelled request is never answered.
  NSString *cancelledId = [NSString stringWithFormat:@"standin-lookup-cancelled-%@", NSUUID.UUID.UUIDString];
  __block NSUInteger cancelledAnswers = 0;
  [[AstryxPhotoThumbnails.shared requestIdentifier:cancelledId pixelSize:CGSizeMake(120, 120) fill:YES completion:^(UIImage *image, BOOL final, NSString *reason) {
    cancelledAnswers += 1;
  }] cancel];
  for (NSMutableArray *list in answers.allValues) XCTAssertEqual(list.count, 0u, @"answered within the turn that asked");
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:10];
  BOOL all = NO;
  while (!all && deadline.timeIntervalSinceNow > 0) {
    [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    all = YES;
    for (NSMutableArray *list in answers.allValues) all = all && list.count > 0;
  }
  XCTAssertTrue(all, @"a request was never answered");
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.2]];
  for (NSMutableArray<NSString *> *list in answers.allValues) {
    XCTAssertEqual(list.count, 1u);
    XCTAssertTrue([list.firstObject isEqualToString:@"missing"] || [list.firstObject isEqualToString:@"denied"], @"%@", list.firstObject);
  }
  XCTAssertEqual(cancelledAnswers, 0u);
  XCTAssertEqual(requests.count, 40u);
}

- (void)testForgettingTheCachesAndAMemoryWarningEmptyTheStandIns
{
  AstryxPhotoThumbnailView *view = [self mount:@"standin-a" side:100 fill:YES];
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", AstryxSolid(UIColor.redColor, 200), YES);
  XCTAssertNotNil([AstryxPhotoThumbnails.shared latestIdentifier:@"standin-a" fill:YES]);
  XCTAssertNil([AstryxPhotoThumbnails.shared latestIdentifier:@"standin-a" fill:NO]);
  XCTAssertNil([AstryxPhotoThumbnails.shared latestIdentifier:@"standin-b" fill:YES]);
  AstryxPhotoForgetCaches();
  XCTAssertNil([AstryxPhotoThumbnails.shared latestIdentifier:@"standin-a" fill:YES]);

  AstryxLayOut(view, CGRectMake(20, 120, 50, 50));
  AstryxPhotoThumbnailsDeliverForTesting(@"standin-a", AstryxSolid(UIColor.redColor, 100), YES);
  XCTAssertNotNil([AstryxPhotoThumbnails.shared latestIdentifier:@"standin-a" fill:YES]);
  [NSNotificationCenter.defaultCenter postNotificationName:UIApplicationDidReceiveMemoryWarningNotification object:UIApplication.sharedApplication];
  XCTAssertNil([AstryxPhotoThumbnails.shared latestIdentifier:@"standin-a" fill:YES]);
  // With nothing held, a view given the asset at another size waits on its own fill.
  AstryxPhotoThumbnailView *fresh = [self mount:@"standin-a" side:70 fill:YES];
  XCTAssertNil(AstryxShown(fresh));
  [fresh removeFromSuperview];
  [view removeFromSuperview];
}

@end

#endif
