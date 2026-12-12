// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's release target (ios/controls/AstryxDragThreshold.h; the Android twin is
// DragThresholdTest.kt): onDragThreshold fires once per crossing, past a 4 dp hysteresis, both ways, never repeatedly
// for a finger jittering on a boundary.
#import <XCTest/XCTest.h>

#import "AstryxDragThreshold.h"

@interface AstryxDragThresholdTests : XCTestCase
@end

@implementation AstryxDragThresholdTests {
  std::vector<double> _detents;
}

- (void)setUp
{
  [super setUp];
  // A sheet's stops (dp below fully open): full 0, half 300, peek 600; dismiss past 700.
  _detents = {0, 300, 600};
}

- (int)update:(AstryxDragThreshold &)threshold at:(double)position
{
  return threshold.update(position, _detents, NAN, 700, true);
}

- (void)testACrossingFiresOncePastTheHysteresis
{
  AstryxDragThreshold threshold;
  threshold.begin(2); // resting at the peek
  // The boundary between peek and half is 450: nothing until 4 dp past it.
  XCTAssertEqual([self update:threshold at:500], kAstryxDragThresholdNone);
  XCTAssertEqual([self update:threshold at:448], kAstryxDragThresholdNone);
  XCTAssertEqual([self update:threshold at:445], 1);
  XCTAssertEqual([self update:threshold at:400], kAstryxDragThresholdNone, @"once per crossing");
}

- (void)testAJitteryFingerOnABoundaryFiresOnce
{
  AstryxDragThreshold threshold;
  threshold.begin(2);
  int fired = 0;
  // A finger wandering ±3 dp around the boundary (450) after crossing it once.
  const double path[] = {455, 445, 447, 453, 448, 452, 446, 451, 449, 453, 447};
  for (double position : path) {
    if ([self update:threshold at:position] != kAstryxDragThresholdNone) fired += 1;
  }
  XCTAssertEqual(fired, 1, @"one crossing, not one per wobble");
}

- (void)testMovingBackFiresAgain
{
  AstryxDragThreshold threshold;
  threshold.begin(2);
  XCTAssertEqual([self update:threshold at:440], 1);
  XCTAssertEqual([self update:threshold at:460], 2, @"back to the peek, 4 dp past the boundary");
}

- (void)testPastTheDismissLineAndBack
{
  AstryxDragThreshold threshold;
  threshold.begin(2);
  XCTAssertEqual([self update:threshold at:702], kAstryxDragThresholdNone, @"not yet 4 dp past the line");
  XCTAssertEqual([self update:threshold at:705], kAstryxDragThresholdDismiss);
  XCTAssertEqual([self update:threshold at:698], kAstryxDragThresholdNone, @"inside the hysteresis");
  XCTAssertEqual([self update:threshold at:695], 2, @"dismiss → the last detent");
}

- (void)testNoDismissWhenItCannotBeDismissed
{
  AstryxDragThreshold threshold;
  threshold.begin(2);
  XCTAssertEqual(threshold.update(900, _detents, NAN, 700, false), kAstryxDragThresholdNone, @"still the peek: the nearest detent");
}

- (void)testAHorizontalDragTowardAHeldEndWithNothingThereHasNoRoom
{
  // A transcript's horizontal drag-snap resting at its only detent, both ends held, no dismiss line: neither way.
  const std::vector<double> one = {0};
  XCTAssertFalse(AstryxDragHasRoom(1, 0, 1e9, one, 0), @"toward a held end: the back swipe keeps it");
  XCTAssertFalse(AstryxDragHasRoom(-1, 0, -1e9, one, 0));
  // A dismiss line, an end that rubber-bands, or a detent beyond: taken.
  XCTAssertTrue(AstryxDragHasRoom(1, 0, 120, one, 0));
  XCTAssertTrue(AstryxDragHasRoom(1, -1, 1e9, one, 0));
  const std::vector<double> two = {0, 72};
  XCTAssertTrue(AstryxDragHasRoom(1, 0, 1e9, two, 0), @"a reply swipe's armed stop beyond");
  XCTAssertFalse(AstryxDragHasRoom(-1, 0, -1e9, two, 0), @"but not back past the start");
}

- (void)testLeavingDismissAnchorsToTheLineItCrossedEvenWithBothLinesOnOneSide
{
  // Both lines above 0 (detents 500 and 800, dismiss before 300 and after 900): back from dismiss on the before side
  // needs the full 4 dp past the before line.
  const std::vector<double> stops = {500, 800};
  AstryxDragThreshold threshold;
  threshold.begin(0);
  XCTAssertEqual(threshold.update(295, stops, 300, 900, true), kAstryxDragThresholdDismiss);
  XCTAssertEqual(threshold.update(302, stops, 300, 900, true), kAstryxDragThresholdNone, @"only 2 dp past the line");
  XCTAssertEqual(threshold.update(305, stops, 300, 900, true), 0);
}

// stepPerFling: the dismiss line on the drag's side is a step line, as dragSnapRelease treats it at zero velocity.

- (void)testAStepLineArmsTheNextStopWhereTheReleaseWouldStep
{
  // A two-stop panel (open 0, closed 900) that steps past a third of the way and cannot be dismissed: a slow release at
  // 40% closes, so the target is the closed stop from the line (300) on, not from the midpoint (450).
  const std::vector<double> stops = {0, 900};
  AstryxDragThreshold threshold;
  threshold.begin(0);
  XCTAssertEqual(threshold.update(290, stops, NAN, 300, false, 1), kAstryxDragThresholdNone);
  XCTAssertEqual(threshold.update(302, stops, NAN, 300, false, 1), kAstryxDragThresholdNone, @"only 2 dp past the line");
  XCTAssertEqual(threshold.update(305, stops, NAN, 300, false, 1), 1, @"past the step line: the next stop");
  XCTAssertEqual(threshold.update(360, stops, NAN, 300, false, 1), kAstryxDragThresholdNone, @"once per crossing");
  XCTAssertEqual(threshold.update(295, stops, NAN, 300, false, 1), 0, @"back before the line, 4 dp past it");
}

- (void)testPastTheStepLineWithNoStopLeftTheEndOrDismiss
{
  // Stops 0, 300, 600; the line at 700 lies beyond the last stop: past it nothing is left to step to.
  AstryxDragThreshold held;
  held.begin(0);
  XCTAssertEqual(held.update(705, _detents, NAN, 700, false, 1), 2, @"cannot be dismissed: the end stop");
  AstryxDragThreshold dismissible;
  dismissible.begin(0);
  XCTAssertEqual(dismissible.update(705, _detents, NAN, 700, true, 1), kAstryxDragThresholdDismiss);
}

- (void)testAStepLineInsideTheStopsStepsBeforeItDismisses
{
  // The line at 100, between the stops: past it the release steps to the stop after the one passed, even when the view
  // can be dismissed.
  XCTAssertEqual(AstryxDragThreshold::targetAt(105, _detents, NAN, 100, true, 1), 1);
  XCTAssertEqual(AstryxDragThreshold::targetAt(305, _detents, NAN, 100, true, 1), 2);
  XCTAssertEqual(AstryxDragThreshold::targetAt(105, _detents, NAN, 100, true, 0), kAstryxDragThresholdDismiss, @"without stepPerFling: dismiss");
}

- (void)testADragAwayFromTheStepLineIgnoresIt
{
  // From the closed stop toward open, the after line is behind the drag: the release ignores it, so does the target.
  const std::vector<double> stops = {0, 900};
  XCTAssertEqual(AstryxDragThreshold::targetAt(800, stops, NAN, 300, true, -1), 1);
  XCTAssertEqual(AstryxDragThreshold::targetAt(400, stops, NAN, 300, true, -1), 0);
}

@end
