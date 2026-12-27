// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's release on iOS (ios/controls/AstryxDragSnap.mm releaseAt), with InlineSheet's metrics over
// Showcase Maps' full-screen stops (0 / 367 / 692 pt): a sheet settles where UIKit's non-modal sheet settles
// (AstryxSheetTarget).
//
// Reference (UIKit, measured): the SheetProbe app (a UISheetPresentationController) under the same XCUITest finger on
// the iOS 26.2 simulator (the example app's uitests InlineSheetDragTests, Probe*InlineSheetDragTests e-n), with the pan's
// own release velocity and translation read from the probe, over five stop spacings. UIKit judges a release at the
// pan's translation plus 99 ms of velocity less a 10 pt return margin while it is short of the next stop (or less than
// 25 pt past it), and plus 170 ms less 30 pt once it is 25 pt past a stop on the way; it settles on the stop nearest that,
// as many stops away as it lies. The view's position counts the finger's travel before its pan recognized; the release leaves it out.
// Calls the release rule directly (the method the pan's end calls); hosted only because the controls tests live there.
#import <XCTest/XCTest.h>

#import <objc/runtime.h>

#import <react/renderer/components/AstryxPlatformSpec/Props.h>

#import "../../AstryxDragSnap.h"

using namespace facebook::react;

@interface AstryxDragSnap (ReleaseRuleForTesting)
- (NSInteger)releaseAt:(double)at raw:(double)rawAt velocity:(double)v travel:(double)travelled dismissible:(BOOL)dismissible dismiss:(NSInteger *)dismiss attempted:(BOOL *)attempted;
@end

static const double kMiddle = 367;
static const double kLowest = 692;

@interface AstryxDragSnapReleaseTests : XCTestCase
@end

@implementation AstryxDragSnapReleaseTests {
  AstryxDragSnap *_drag;
}

- (void)setUp
{
  [super setUp];
  _drag = [[AstryxDragSnap alloc] initWithFrame:CGRectMake(0, 0, 402, 874)];
  [self applyDetents:{0, kMiddle, kLowest}];
}

/** InlineSheet's native props over `detents`. */
- (void)applyDetents:(std::vector<double>)detents
{
  // InlineSheet's native metrics (InlineSheet.tsx nativeMetrics / nativeEdges): BottomSheet's projection (UIScrollView's
  // normal deceleration, 0.998 / 0.002) after 48 pt of travel, one stop per fling, no dismissal.
  auto props = std::make_shared<AstryxDragSnapProps>();
  props->dragAxis = AstryxDragSnapDragAxis::Vertical;
  props->detents = detents;
  props->restIndex = 0;
  props->verticalBefore = 1e9;
  props->verticalAfter = 1e9;
  props->verticalDismissBefore = NAN;
  props->verticalDismissAfter = NAN;
  props->canDismiss = false;
  props->dragEnabled = true;
  props->scrollHandoff = true;
  props->claim = 6;
  props->verticalIntent = 1;
  props->projectionFactor = 0.998 / (1 - 0.998);
  props->projectionMinTravel = 48;
  props->stepPerFling = true;
  props->rubberDimension = 800;
  props->rubberCoefficient = 0.55;
  props->springStiffness = 300;
  props->springDamping = 34.6;
  props->springMass = 1;
  Props::Shared shared = props;
  [_drag updateProps:shared oldProps:shared];
  [_drag finalizeUpdates:RNComponentViewUpdateMaskProps];
}

/** The stop a release lands on: `from` the stop the drag began at (its `_base`), released at `at` at `v` pt/ms. */
- (NSInteger)releaseFrom:(double)from at:(double)at velocity:(double)v
{
  Ivar base = class_getInstanceVariable(AstryxDragSnap.class, "_base");
  XCTAssertTrue(base != nullptr, @"AstryxDragSnap keeps the drag's starting detent in _base");
  if (base != nullptr) *(double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(base)) = from;
  NSInteger dismiss = 0;
  BOOL attempted = NO;
  NSInteger index = [_drag releaseAt:at raw:at velocity:v travel:at - from dismissible:NO dismiss:&dismiss attempted:&attempted];
  XCTAssertEqual(dismiss, 0);
  return index;
}

- (void)testAFlingShortOfTheMiddleStopKeepsItOnePastItCarriesOn
{
  // Released short of the middle stop at 1500-2500 pt/s (UIKit, measured: 350 pt from the top stop keeps the middle stop
  // 23/24): the middle stop.
  XCTAssertEqual([self releaseFrom:0 at:330 velocity:1.18], 1);
  XCTAssertEqual([self releaseFrom:0 at:315 velocity:1.74], 1);
  // Past it at speed (UIKit at this spacing, 368 pt up from the lowest stop at ~1100 pt/s: the top): the far stop.
  XCTAssertEqual([self releaseFrom:kLowest at:322 velocity:-1.124], 0);
  XCTAssertEqual([self releaseFrom:0 at:400 velocity:1.63], 2);
  // Just past it (less than 25 pt): kept, as UIKit's sheet keeps it at Showcase Maps' spacing; well past it: on.
  XCTAssertEqual([self releaseFrom:0 at:375 velocity:1.2], 1);
  XCTAssertEqual([self releaseFrom:0 at:400 velocity:1.2], 2);
}

- (void)testAHalfWayDragFlungDownStepsToTheMiddleStopNeverPastIt
{
  XCTAssertEqual([self releaseFrom:0 at:183 velocity:1.0], 1);
  XCTAssertEqual([self releaseFrom:0 at:183 velocity:2.5], 1);
  XCTAssertEqual([self releaseFrom:kLowest at:520 velocity:-2.5], 1);
}

- (void)testASlowLongDragStillReachesTheFarStop
{
  XCTAssertEqual([self releaseFrom:0 at:680 velocity:0.05], 2);
  XCTAssertEqual([self releaseFrom:kLowest at:20 velocity:-0.05], 0);
}

- (void)testAFastReleasePastTheMiddleStopFlingsOnToTheNext
{
  XCTAssertEqual([self releaseFrom:0 at:420 velocity:2.5], 2);
  XCTAssertEqual([self releaseFrom:kLowest at:300 velocity:-2.5], 0);
}

/**
 * A visual review case: a 150 pt grabber
 * drag at ~200 pt/s (the pan reads ~0.1 pt/ms at the lift, SheetProbe readout) ends 41 % of the way to the middle stop.
 * UIKit's sheet returns to its start stop 16/16; so does the view (it does not move on to the middle stop).
 */
- (void)testASlowShortReleaseReturnsToItsStopAsUIKitsSheet
{
  XCTAssertEqual([self releaseFrom:0 at:150 velocity:0.1], 0);
  XCTAssertEqual([self releaseFrom:kLowest at:kLowest - 150 velocity:-0.1], 2);
  XCTAssertEqual([self releaseFrom:0 at:170 velocity:0.1], 0);
}

/**
 * UIKit's sheet over its measured releases (SheetProbe on iPhone 17 Pro, iOS 26.2, InlineSheetDragTests):
 * per row the release position as the pan places it (its translation; offsets from the top stop) and
 * the stop the drag began at, the pan's release velocity (pt/ms) and the stop UIKit settled on. Includes later visual review families:
 * (a) 150 pt at ~800 pt/s from the top stop and up from the middle stop moves on at a 353 pt gap and goes back at Showcase
 * Maps' 365 pt; (b) 350 pt at 1500-2500 pt/s keeps the middle stop short of it and carries on to the far stop past it.
 */
- (void)testLandsWhereUIKitsSheetLandsOverItsMeasuredReleases
{
  struct Row {
    double at, velocity, base;
    NSInteger stop;
  };
  struct Spacing {
    std::vector<double> detents;
    std::vector<Row> rows;
  };
  const Spacing spacings[] = {
      {{0, 353, 667},
       {{140, 0.54, 0, 1}, {139.3, 0.484, 0, 1}, {213, -0.484, 353, 0}, {213, -0.678, 353, 0}, {330.3, 1.176, 0, 1}, {340, 1.307, 0, 1},
        {327, -1.176, 667, 0}, {327, -1.392, 667, 0}, {360.3, -1.176, 667, 1}, {280, 1.228, 0, 1}, {290, 1.228, 0, 1},
        {390, 1.124, 0, 2}, {390, 1.628, 0, 2}, {327, -1.116, 667, 0}, {90, 1.576, 0, 1}, {90, 2.164, 0, 1}, {60.7, 0.052, 0, 0}, {96, 0.04, 0, 0}}},
      {{0, 365, 690},
       {{140, 0.471, 0, 0}, {140, 0.484, 0, 0}, {225, -0.484, 365, 1}, {340, 1.176, 0, 1}, {340, 1.248, 0, 1}, {383.3, -1.176, 690, 1},
        {359.7, -1.176, 690, 1}, {390, 2.378, 0, 2}, {332.3, -1.124, 690, 0}}},
      {{0, 75, 187}, {{150, 0.116, 0, 2}, {190, 0.116, 0, 2}, {90, 0.664, 0, 2}, {12.7, 0.076, 0, 0}, {20, 0.079, 0, 0}}},
      {{0, 131, 212}, {{30, 0.168, 0, 0}, {50, 0.136, 0, 0}, {70, 0.124, 0, 1}, {90, 0.132, 0, 1}, {190, 0.121, 0, 2}, {50, 0.356, 0, 1}}},
  };
  for (const Spacing &spacing : spacings) {
    [self applyDetents:spacing.detents];
    for (const Row &row : spacing.rows) {
      XCTAssertEqual([self releaseFrom:row.base at:row.at velocity:row.velocity], row.stop, @"stops %.0f/%.0f/%.0f from %.0f at %.1f, %.3f pt/ms", spacing.detents[0], spacing.detents[1], spacing.detents[2], row.base, row.at, row.velocity);
    }
  }
}

/**
 * A drag up that began near the window's bottom edge (UIKit's sheet trails the finger there): the return margin is
 * kSheetBottomReturnMargin. SheetProbe P1/P2 dense grids (iPhone 17 Pro iOS 26.2), 8 of 8 runs
 * per row: 150 pt up from the lowest stop at Showcase Maps' spacing (grabber 80 pt above the edge) at ~500 pt/s goes back,
 * the same finger from a stop 137 pt above the edge (353 / 314) moves on; down from the top stop it is unchanged.
 */
- (void)testADragUpFromNearTheBottomEdgeGoesBackAsUIKitsSheet
{
  Ivar fromBottom = class_getInstanceVariable(AstryxDragSnap.class, "_downFromBottom");
  XCTAssertTrue(fromBottom != nullptr, @"AstryxDragSnap keeps the touch-down's height above the window's bottom edge in _downFromBottom");
  if (fromBottom == nullptr) return;
  double *edge = (double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(fromBottom));
  XCTAssertTrue(isinf(*edge), @"unknown until a drag begins");
  [self applyDetents:{0, 365, 690}];
  *edge = 80;
  XCTAssertEqual([self releaseFrom:690 at:550 velocity:-0.364], 2);
  XCTAssertEqual([self releaseFrom:690 at:550 velocity:-0.536], 1);
  XCTAssertEqual([self releaseFrom:690 at:525 velocity:-0.36], 1);
  XCTAssertEqual([self releaseFrom:690 at:575 velocity:-0.524], 2);
  // Down from the top stop: the band is for drags moving up.
  XCTAssertEqual([self releaseFrom:0 at:140 velocity:0.536], 1);
  [self applyDetents:{0, 353, 667}];
  *edge = 137;
  XCTAssertEqual([self releaseFrom:667 at:527 velocity:-0.364], 1);
  XCTAssertEqual([self releaseFrom:667 at:552 velocity:-0.38], 2);
  *edge = INFINITY;
}

/**
 * The release is judged where the pan places it, without the finger's travel before the pan recognized (the view takes
 * that as its first step): the same view position with 30 pt of it is judged 30 pt behind.
 */
- (void)testTheTravelBeforeThePanRecognizedIsLeftOutOfTheRelease
{
  Ivar pre = class_getInstanceVariable(AstryxDragSnap.class, "_preRecognition");
  XCTAssertTrue(pre != nullptr, @"AstryxDragSnap keeps the travel before its pan recognized in _preRecognition");
  if (pre == nullptr) return;
  double *preRecognition = (double *)((uint8_t *)(__bridge void *)_drag + ivar_getOffset(pre));
  XCTAssertEqual([self releaseFrom:0 at:190 velocity:0.1], 1);
  *preRecognition = 30;
  XCTAssertEqual([self releaseFrom:0 at:190 velocity:0.1], 0);
  *preRecognition = 0;
}

- (void)testAShortSlowDragSettlesBackOnItsStop
{
  XCTAssertEqual([self releaseFrom:kMiddle at:kMiddle + 40 velocity:0.1], 1);
  XCTAssertEqual([self releaseFrom:0 at:30 velocity:0.0], 0);
}

@end
