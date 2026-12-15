// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the keyboard dock's geometry rules (ios/keyboard/AstryxKeyboardDockView.h): the carrier's offset at every
// layout — how far the keyboard's top sits below the top it settled at, only while the dock follows, the keyboard is
// docked and no notification-driven animation runs — and the docked test for a keyboard end frame. What the view does
// with them on a device is simulator evidence (the README's keyboard dock section).
#import <XCTest/XCTest.h>

#include <cmath>

#import "AstryxKeyboardDockView.h"
#import "AstryxViewControllerBoundary.h"
#import <React/RCTViewComponentView.h>

/** A nested runtime's edge (the project host's container's part) for the transcript-lookup test. */
@interface AstryxKeyboardDockTestBoundaryController : UIViewController <AstryxViewControllerBoundary>
@end
@implementation AstryxKeyboardDockTestBoundaryController
@end

/** The dock's testing hooks (implemented beside the view, declared here rather than in its shipped header). */
@interface AstryxKeyboardDockView (AstryxTesting)
- (void)setTranscriptNativeIDForTesting:(nullable NSString *)transcriptNativeID;
- (nullable UIScrollView *)transcriptScrollViewForTesting;
- (void)applyTranscriptInsetForTesting:(CGFloat)inset to:(UIScrollView *)scrollView;
- (nullable UIScrollView *)adoptTranscriptForTesting;
- (BOOL)revalidateTranscriptForTesting;
- (nullable UIScrollView *)layoutLookupTranscriptForTesting;
- (BOOL)transcriptMissedForTesting;
- (void)mountTransactionForTesting:(BOOL)changed;
@end

/** Counts the scroll delegate calls a list's React Native component view would turn into scroll events. */
@interface AstryxKeyboardDockTestScrollDelegate : NSObject <UIScrollViewDelegate>
@property (nonatomic) NSUInteger didScrollCount;
@end
@implementation AstryxKeyboardDockTestScrollDelegate
- (void)scrollViewDidScroll:(UIScrollView *)scrollView
{
  self.didScrollCount++;
}
@end

/** A React view carrying `nativeId`, as the transcript's container does. */
static RCTViewComponentView *AstryxNamedView(NSString *nativeId)
{
  RCTViewComponentView *view = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(0, 0, 390, 600)];
  view.nativeId = nativeId;
  return view;
}

/** `count` plain views in containers of `perContainer`, added to `parent` (a screen's worth of rows before the transcript). */
static void AstryxAddFiller(UIView *parent, NSUInteger count, NSUInteger perContainer)
{
  for (NSUInteger added = 0; added < count;) {
    UIView *container = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 390, 44)];
    [parent addSubview:container];
    added++;
    for (NSUInteger i = 0; i < perContainer && added < count; i++, added++) [container addSubview:[[UIView alloc] initWithFrame:CGRectMake(0, 0, 390, 44)]];
  }
}

@interface AstryxKeyboardDockTests : XCTestCase
@end

@implementation AstryxKeyboardDockTests

- (void)testTheOffsetIsHowFarTheKeyboardMovedBelowItsSettledTop
{
  // Settled at 516 (window points); the finger dragged the keyboard 120 points down.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockOffset(YES, NO, YES, 516, 636), 120, 1e-9);
  // At its settled place: no offset.
  XCTAssertEqual(AstryxKeyboardDockOffset(YES, NO, YES, 516, 516), 0);
  // The guide never reports the keyboard above its settled top during a drag; if it did, the carrier would not lift.
  XCTAssertEqual(AstryxKeyboardDockOffset(YES, NO, YES, 516, 500), 0);
}

- (void)testADockDraggedDownWithItsSheetHoldsTheChildrenOnTheKeyboard
{
  // No drift: the same rule as an interactive dismissal (the keyboard dragged 120 down from 516).
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, 636, 0), 120, 1e-9);
  XCTAssertEqual(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, 516, 0), 0);
  // The sheet (and the dock in it) dragged 90 down, the keyboard where it was: UIKit re-solves the guide in window space,
  // so its top stays at 516; the children are held 90 up, on the keyboard's top.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, 516, 90), -90, 1e-9);
  // The keyboard following the finger down inside a sheet drifted 90: the children ride the keyboard's top.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, 646, 90), 40, 1e-9);
  // The Social comments drag-close as traced (iOS 26.2): settled 539, the sheet 470.7 down, the keyboard
  // following the finger at 810.3. The children's bottom goes to the keyboard's top: 539 + 271.3 = laid out (539 +
  // 470.7) − 199.4. (A bug subtracted the drift from the guide's top too and held them at 539, above the sheet's top.)
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockFollowOffset(YES, NO, YES, 539, 810.3, 470.7), -199.4, 1e-9);
  // A dock moved up (a sheet UIKit lifts) is no drift.
  XCTAssertEqual(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, 476, -40), 0);
  // Parked, hidden, animating or off-window: nothing moves, drift or not.
  XCTAssertEqual(AstryxKeyboardDockFollowOffset(NO, NO, YES, 516, 606, 90), 0);
  XCTAssertEqual(AstryxKeyboardDockFollowOffset(YES, NO, NO, NAN, 606, 90), 0);
  XCTAssertEqual(AstryxKeyboardDockFollowOffset(YES, YES, YES, 516, 606, 90), 0);
  XCTAssertEqual(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, NAN, 90), 0);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockFollowOffset(YES, NO, YES, 516, 636, NAN), 120, 1e-9);
}

- (void)testTheDragRuleFollowsTheGuideTopOfThisFrame
{
  // A drag step: UIKit set the guide's model to 539 (the keyboard back at its settled top) and lays the dock out before
  // the commit, while the presentation still holds the last frame's 555 — the model is what this commit draws (a bug
  // followed 555 and kept the composer 16 pt low until the release).
  XCTAssertEqual(AstryxKeyboardDockFollowTop(539, 555, 840, NO), 539);
  XCTAssertEqual(AstryxKeyboardDockFollowTop(691, 681.7, 840, NO), 691);
  // A guide change animated by an animation the pass does not run inside: the drawn keyboard is the presentation's.
  XCTAssertEqual(AstryxKeyboardDockFollowTop(539, 555, 840, YES), 555);
  // A hide UIKit solved before its notification: the guide is back at its rest while the keyboard is still drawn at 691.
  XCTAssertEqual(AstryxKeyboardDockFollowTop(840, 691, 840, NO), 691);
  // The same in a sheet the finger dragged down past the screen: the guide's model at the window's bottom (874, the rest
  // the view passes: the smaller of its own and the window's) before the hide's notification, the keyboard drawn at 810.3.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockFollowTop(874, 810.3, 874, NO), 810.3, 1e-9);
  // The keyboard dragged all the way down with the finger (both at the rest): the rest.
  XCTAssertEqual(AstryxKeyboardDockFollowTop(840, 840, 840, NO), 840);
  // Missing tops.
  XCTAssertEqual(AstryxKeyboardDockFollowTop(NAN, 555, 840, NO), 555);
  XCTAssertEqual(AstryxKeyboardDockFollowTop(539, NAN, 840, NO), 539);
  XCTAssertEqual(AstryxKeyboardDockFollowTop(539, 555, NAN, NO), 539);
}

- (void)testNothingMovesWhileParkedHiddenOrAnimating
{
  // A covered screen's dock (followsKeyboard false).
  XCTAssertEqual(AstryxKeyboardDockOffset(NO, NO, YES, 516, 636), 0);
  // No docked keyboard (hidden, or an iPad floating keyboard): no settled top.
  XCTAssertEqual(AstryxKeyboardDockOffset(YES, NO, NO, NAN, 636), 0);
  // A show, hide or height change is animating: UIKit moves the keyboard, the layout animation moves the dock.
  XCTAssertEqual(AstryxKeyboardDockOffset(YES, YES, YES, 516, 636), 0);
  // Off-window the guide has no position.
  XCTAssertEqual(AstryxKeyboardDockOffset(YES, NO, YES, 516, NAN), 0);
  XCTAssertEqual(AstryxKeyboardDockOffset(YES, NO, YES, INFINITY, 636), 0);
}

- (void)testADockedKeyboardReachesTheWindowsBottom
{
  const CGFloat window = 852;
  // A keyboard 336 points tall sitting on the window's bottom.
  XCTAssertTrue(AstryxKeyboardDockIsDocked(CGRectMake(0, 516, 393, 336), window));
  // Within a point of the bottom (a fractional frame) still counts.
  XCTAssertTrue(AstryxKeyboardDockIsDocked(CGRectMake(0, 516.5, 393, 335), window));
  // A hardware keyboard's shortcut bar: short, but docked.
  XCTAssertTrue(AstryxKeyboardDockIsDocked(CGRectMake(0, 797, 393, 55), window));
}

- (void)testHiddenFloatingAndEmptyFramesAreNotDocked
{
  const CGFloat window = 852;
  // Hidden: the end frame starts at the window's bottom.
  XCTAssertFalse(AstryxKeyboardDockIsDocked(CGRectMake(0, 852, 393, 336), window));
  // An iPad floating or split keyboard ends above the bottom.
  XCTAssertFalse(AstryxKeyboardDockIsDocked(CGRectMake(100, 300, 500, 260), 1024));
  // Nothing at all.
  XCTAssertFalse(AstryxKeyboardDockIsDocked(CGRectZero, window));
  XCTAssertFalse(AstryxKeyboardDockIsDocked(CGRectNull, window));
  XCTAssertFalse(AstryxKeyboardDockIsDocked(CGRectMake(0, 516, 393, 336), 0));
}

- (void)testTheViewStartsFollowingAtRestWithItsChildrenInACarrier
{
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 0, 393, 90)];
  XCTAssertTrue(dock.followsKeyboard);
  XCTAssertEqual(dock.carrierOffset, 0);
  // One subview, its surface (AstryxKeyboardDockSurfaceView), with two of its own: the children's carrier and the hidden
  // tracker pinned to the keyboard layout guide.
  XCTAssertEqual(dock.subviews.count, 1u);
  XCTAssertEqual(dock.subviews.firstObject.subviews.count, 2u);
  [dock layoutIfNeeded];
  XCTAssertEqual(dock.carrierOffset, 0);
}

- (void)testTheRideTargetIsTheKeyboardPlaceWhileTheKeyboardCoversTheRestBand
{
  // A show: the children rest at 840 (above the home indicator), the keyboard settles at 546: they ride to 546.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, 0, 840, 840), 546, 0.001);
  // The carrier's offset is the target minus the laid-out bottom at every layout pass of the ride: −294 before React
  // Native's padding lands, 0 once it has (laid-out bottom 546) — the same drawn place, so the commit moves nothing.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, 0, 840, 840) - 840, -294, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, 0, 840, 546) - 546, 0, 0.001);
  // A keyboard that settles below the rest (a dock high in a lifted sheet): the children stay at rest.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 860, 0, 840, 840), 840, 0.001);
  // A hide (or a floating keyboard, not docked): the rest, whatever the settled top was.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(NO, 546, 0, 840, 546), 840, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(NO, NAN, 0, 840, 546), 840, 0.001);
  // No rest known yet (mounted with the keyboard up, then the first hide): the laid-out bottom stands in for the rest.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(NO, NAN, 0, NAN, 546), 546, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, 0, NAN, 840), 546, 0.001);
  // Off-window (no laid-out bottom): no target.
  XCTAssertTrue(std::isnan(AstryxKeyboardDockRideTarget(YES, 546, 0, 840, NAN)));
}

- (void)testTheGapAboveTheKeyboardIsKeptByTheRide
{
  // The library's accessory leaves its content's margin above a settled keyboard (gap 8): the ride ends 8 above the
  // keyboard's top, where the layout puts the children once the padding lands — no settle after did-change-frame.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, 8, 832, 832), 538, 0.001);
  // A keyboard that only reaches the rest band's margin: never below the rest.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 838, 8, 832, 832), 830, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 845, 8, 832, 832), 832, 0.001);
  // A non-finite or negative gap counts as none.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, NAN, 832, 832), 546, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockRideTarget(YES, 546, -4, 832, 832), 546, 0.001);
}

- (void)testTheTranscriptInsetIsWhatTheChildrenCoverOfTheList
{
  // The list ends at the window's bottom (874). At rest the composer's top is at 736 (96 of composer over the 34 inset,
  // 8 of padding): the inset is the 138 they cover. On the keyboard (top 442): 432 — and every value between on the
  // frames the children move, whatever moved them (the follow, a drag, the hold).
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptInset(874, 736), 138, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptInset(874, 600), 274, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptInset(874, 442), 432, 0.001);
  // Children below the list's bottom (a list that ends above the dock): nothing, never negative.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptInset(700, 736), 0, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptInset(NAN, 736), 0, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptInset(874, NAN), 0, 0.001);
}

- (void)testATranscriptAtItsEndStaysAtItsEndWhenTheInsetChanges
{
  // Content 2000 in a 700 viewport, top inset 100, a 34 pt automatic (safe-area) bottom: React Native rests a list at
  // its end at offset 1300 (no bottom inset of ours; UIKit lets it scroll 34 further).
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(1300, 2000, 700, 100, 34, 0, 294, 2), 1594, 0.001);
  // Within the threshold of that end: moved by the inset's change too.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(1298.5, 2000, 700, 100, 34, 0, 294, 2), 1592.5, 0.001);
  // Scrolled past it, onto the safe area (1334): the overshoot is kept.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(1334, 2000, 700, 100, 34, 0, 294, 2), 1628, 0.001);
  // Per-frame steps: each frame's end from the previous frame's inset.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(1594, 2000, 700, 100, 34, 294, 200, 2), 1500, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(1500, 2000, 700, 100, 34, 200, 0, 2), 1300, 0.001);
  // The reader scrolled up (offset 400): the content stays where it is read, whatever the inset does.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(400, 2000, 700, 100, 34, 0, 294, 2), 400, 0.001);
  // ...unless the shrinking inset leaves it past the new maximum: clamped to it (the end plus the automatic part).
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(1500, 2000, 700, 100, 34, 294, 0, 2), 1334, 0.001);
  // Short content (300 in the 700 viewport) resting at its top (−100, the top inset): it counts as at its end (the
  // end is above the top), so the inset moves it up to the new maximum, −72 — the content's bottom clear of what the
  // inset covers — and never below the top inset's negative.
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(-100, 300, 700, 100, 34, 0, 294, 2), -72, 0.001);
  XCTAssertEqualWithAccuracy(AstryxKeyboardDockTranscriptOffset(-100, 300, 700, 100, 34, 0, 100, 2), -100, 0.001);
}

- (void)testTheTranscriptLookupStaysInsideTheDocksOwnBoundary
{
  // The app's controller tree: a list named "transcript" in the app's own view, and a nested runtime (a boundary
  // controller) with a dock of its own inside.
  UIViewController *app = [[UIViewController alloc] init];
  app.view.frame = CGRectMake(0, 0, 390, 844);
  RCTViewComponentView *appNamed = AstryxNamedView(@"transcript");
  UIScrollView *appList = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 600)];
  [appNamed addSubview:appList];
  [app.view addSubview:appNamed];
  AstryxKeyboardDockTestBoundaryController *project = [[AstryxKeyboardDockTestBoundaryController alloc] init];
  [app addChildViewController:project];
  project.view.frame = CGRectMake(0, 100, 390, 700);
  [app.view addSubview:project.view];
  [project didMoveToParentViewController:app];
  UIView *projectLayout = [[UIView alloc] initWithFrame:project.view.bounds];
  [project.view addSubview:projectLayout];
  AstryxKeyboardDockView *projectDock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 600, 390, 100)];
  [projectLayout addSubview:projectDock];
  // A project's dock naming the app's list: nothing — the walk up stops at the boundary, so the app's view is never
  // searched (nativeID is a free string; a project must not move an app-runtime scroll view).
  [projectDock setTranscriptNativeIDForTesting:@"transcript"];
  XCTAssertNil([projectDock transcriptScrollViewForTesting]);
  // The project's own list, named the same, beside its dock inside the boundary: found.
  RCTViewComponentView *projectNamed = AstryxNamedView(@"transcript");
  UIScrollView *projectList = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 600)];
  [projectNamed addSubview:projectList];
  [projectLayout insertSubview:projectNamed atIndex:0];
  XCTAssertEqual([projectDock transcriptScrollViewForTesting], projectList);
  // The app's own dock naming "transcript" with the app's list removed: the search reaches the project's named view
  // below the app's root, but that view sits in another boundary — refused.
  [appNamed removeFromSuperview];
  UIView *appLayout = [[UIView alloc] initWithFrame:app.view.bounds];
  [app.view addSubview:appLayout];
  AstryxKeyboardDockView *appDock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 744, 390, 100)];
  [appLayout addSubview:appDock];
  [appDock setTranscriptNativeIDForTesting:@"transcript"];
  XCTAssertNil([appDock transcriptScrollViewForTesting]);
  // The app's list back in the app's view, AFTER the nested runtime in the view order: the search skips the nested
  // subtree and finds the app's own, and the project's dock still finds only its own.
  [app.view addSubview:appNamed];
  XCTAssertEqual([appDock transcriptScrollViewForTesting], appList);
  XCTAssertEqual([projectDock transcriptScrollViewForTesting], projectList);
}

- (void)testTheTranscriptIsFoundWhateverTheTreeSize
{
  // A screen whose layout holds 2,000 rows before the transcript, and the transcript's own scroll view after 1,500 rows
  // inside the named view (siblings, so breadth-first order reaches both past view 400): both walks cover the whole
  // layout (no visit limit), and the dock still names the right list.
  UIView *layout = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  AstryxAddFiller(layout, 2000, 0);
  RCTViewComponentView *named = AstryxNamedView(@"transcript");
  AstryxAddFiller(named, 1500, 0);
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 744)];
  [named addSubview:list];
  [layout addSubview:named];
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 744, 390, 100)];
  [layout addSubview:dock];
  [dock setTranscriptNativeIDForTesting:@"transcript"];
  XCTAssertEqual([dock transcriptScrollViewForTesting], list);
  XCTAssertEqual([dock layoutLookupTranscriptForTesting], list);
  XCTAssertFalse([dock transcriptMissedForTesting]);
}

- (void)testAMissedLookupWaitsForTheTreeToChange
{
  UIViewController *app = [[UIViewController alloc] init];
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  window.rootViewController = app;
  [window addSubview:app.view];
  UIView *layout = [[UIView alloc] initWithFrame:app.view.bounds];
  [app.view addSubview:layout];
  AstryxAddFiller(layout, 600, 9);
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 744, 390, 100)];
  [layout addSubview:dock];
  [dock setTranscriptNativeIDForTesting:@"transcript"];
  // Nothing named yet: the layout pass's lookup misses and remembers it.
  XCTAssertNil([dock layoutLookupTranscriptForTesting]);
  XCTAssertTrue([dock transcriptMissedForTesting]);
  // The list appears with no mount transaction: later layout passes walk nothing (the miss stands).
  RCTViewComponentView *named = AstryxNamedView(@"transcript");
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 744)];
  [named addSubview:list];
  [layout insertSubview:named atIndex:0];
  XCTAssertNil([dock layoutLookupTranscriptForTesting]);
  // A transaction that changed nothing keeps the miss; one that changed the tree clears it, and the next layout finds the list.
  [dock mountTransactionForTesting:NO];
  XCTAssertTrue([dock transcriptMissedForTesting]);
  [dock mountTransactionForTesting:YES];
  XCTAssertFalse([dock transcriptMissedForTesting]);
  XCTAssertEqual([dock layoutLookupTranscriptForTesting], list);
  // Held: further transactions cost no lookup and keep the list.
  [dock mountTransactionForTesting:YES];
  XCTAssertFalse([dock transcriptMissedForTesting]);
  XCTAssertEqual([dock layoutLookupTranscriptForTesting], list);
  // Another id clears the miss bookkeeping too: the first layout after it looks.
  [dock setTranscriptNativeIDForTesting:@"other"];
  XCTAssertNil([dock layoutLookupTranscriptForTesting]);
  XCTAssertTrue([dock transcriptMissedForTesting]);
}

- (void)testTheLookupCostOnALargeTreeIsReported
{
  // The surface's cost, printed for the evidence (no assertion on time): a full walk over 10,000 views that finds
  // nothing (a miss, paid once per tree-changing commit), and a mount transaction while a list is held (no walk).
  UIViewController *app = [[UIViewController alloc] init];
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  window.rootViewController = app;
  [window addSubview:app.view];
  UIView *layout = [[UIView alloc] initWithFrame:app.view.bounds];
  [app.view addSubview:layout];
  AstryxAddFiller(layout, 10000, 19);
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 744, 390, 100)];
  [layout addSubview:dock];
  [dock setTranscriptNativeIDForTesting:@"absent"];
  const NSUInteger rounds = 20;
  CFTimeInterval start = CACurrentMediaTime();
  for (NSUInteger i = 0; i < rounds; i++) XCTAssertNil([dock transcriptScrollViewForTesting]);
  CFTimeInterval miss = (CACurrentMediaTime() - start) / rounds;
  RCTViewComponentView *named = AstryxNamedView(@"held");
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 744)];
  [named addSubview:list];
  [layout addSubview:named];
  [dock setTranscriptNativeIDForTesting:@"held"];
  XCTAssertEqual([dock layoutLookupTranscriptForTesting], list);
  const NSUInteger commits = 10000;
  start = CACurrentMediaTime();
  for (NSUInteger i = 0; i < commits; i++) {
    [dock mountTransactionForTesting:YES];
    [dock layoutLookupTranscriptForTesting];
  }
  CFTimeInterval held = (CACurrentMediaTime() - start) / commits;
  NSLog(@"ASTRYX_KEYBOARD_DOCK_LOOKUP_COST views=10000 miss_walk_ms=%.3f held_commit_us=%.3f", miss * 1000, held * 1e6);
  XCTAssertEqual([dock layoutLookupTranscriptForTesting], list);
}

- (void)testAnInsetChangeThatMovesNoOffsetStillReachesTheScrollDelegate
{
  // A thread shorter than its viewport: the content never scrolls, so an inset write moves no offset and UIKit reports
  // no scroll — the dock tells the delegate itself, so React Native's scroll event carries the new inset to the list.
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 744, 390, 130)];
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 874)];
  list.contentSize = CGSizeMake(390, 200);
  AstryxKeyboardDockTestScrollDelegate *delegate = [[AstryxKeyboardDockTestScrollDelegate alloc] init];
  list.delegate = delegate;
  [dock applyTranscriptInsetForTesting:130 to:list];
  XCTAssertEqualWithAccuracy(list.contentInset.bottom, 130, 0.01);
  XCTAssertEqualWithAccuracy(list.verticalScrollIndicatorInsets.bottom, 130, 0.01);
  XCTAssertEqual(delegate.didScrollCount, 1u);
  // The same inset again: nothing to tell.
  [dock applyTranscriptInsetForTesting:130 to:list];
  XCTAssertEqual(delegate.didScrollCount, 1u);
  // A long thread at its end: the offset follows the inset (UIKit reports that scroll itself), no extra call.
  list.contentSize = CGSizeMake(390, 3000);
  list.contentOffset = CGPointMake(0, 3000 + 130 - 874);
  NSUInteger before = delegate.didScrollCount;
  [dock applyTranscriptInsetForTesting:424 to:list];
  XCTAssertEqualWithAccuracy(list.contentOffset.y, 3000 + 424 - 874, 0.5);
  XCTAssertEqual(delegate.didScrollCount, before + 1u); // UIKit's own report of the offset change, not the dock's
}

- (void)testAListThatMovesIntoAnotherBoundaryIsLetGoWithItsInsetTakenBack
{
  // The app's layout: the dock and its list side by side; a nested runtime (a boundary controller) elsewhere in the tree.
  UIViewController *app = [[UIViewController alloc] init];
  app.view.frame = CGRectMake(0, 0, 390, 844);
  UIView *layout = [[UIView alloc] initWithFrame:app.view.bounds];
  [app.view addSubview:layout];
  RCTViewComponentView *named = AstryxNamedView(@"transcript");
  UIScrollView *list = [[UIScrollView alloc] initWithFrame:CGRectMake(0, 0, 390, 744)];
  [named addSubview:list];
  [layout addSubview:named];
  AstryxKeyboardDockView *dock = [[AstryxKeyboardDockView alloc] initWithFrame:CGRectMake(0, 744, 390, 100)];
  [layout addSubview:dock];
  [dock setTranscriptNativeIDForTesting:@"transcript"];
  XCTAssertEqual([dock adoptTranscriptForTesting], list);
  [dock applyTranscriptInsetForTesting:100 to:list];
  XCTAssertEqualWithAccuracy(list.contentInset.bottom, 100, 0.01);
  // Still the dock's while it stays put (no window in a logic test: the check short-circuits on that, so give it one).
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  window.rootViewController = app;
  [window addSubview:app.view];
  XCTAssertTrue([dock revalidateTranscriptForTesting]);
  XCTAssertEqualWithAccuracy(list.contentInset.bottom, 100, 0.01);
  // The named view (list inside) is moved under the nested runtime: the dock lets it go and takes its inset back.
  AstryxKeyboardDockTestBoundaryController *project = [[AstryxKeyboardDockTestBoundaryController alloc] init];
  [app addChildViewController:project];
  project.view.frame = CGRectMake(0, 0, 390, 400);
  [app.view addSubview:project.view];
  [project didMoveToParentViewController:app];
  [project.view addSubview:named];
  XCTAssertFalse([dock revalidateTranscriptForTesting]);
  XCTAssertEqualWithAccuracy(list.contentInset.bottom, 0, 0.01);
  XCTAssertEqualWithAccuracy(list.verticalScrollIndicatorInsets.bottom, 0, 0.01);
  XCTAssertNil([dock transcriptScrollViewForTesting]);
  // Back in the app's layout: found again on the next lookup.
  [layout insertSubview:named atIndex:0];
  XCTAssertEqual([dock adoptTranscriptForTesting], list);
}

@end
