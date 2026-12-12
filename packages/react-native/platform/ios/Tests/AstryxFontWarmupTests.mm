// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the launch font warm-up (ios/app/AstryxFontWarmup.mm): the Info.plist list it reads, that a run resolves the
// named faces it can and skips the rest, that it runs on a background queue, and that starting it returns at once.
// Runs in the platform pod's XCTest target (AstryxPlatform-Unit-Tests; scripts/ios-unit-tests.sh).
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import "AstryxFontWarmup.h"

@interface AstryxFontWarmupTests : XCTestCase
@end

@implementation AstryxFontWarmupTests

- (void)testLaunchFontNamesReadsNonEmptyStringsInOrderWithoutDuplicates
{
  XCTAssertEqualObjects(AstryxLaunchFontNames(@{}), @[]);
  XCTAssertEqualObjects(AstryxLaunchFontNames(@{AstryxLaunchFontsInfoKey : @"Figtree-Regular"}), @[]);
  NSDictionary *info = @{AstryxLaunchFontsInfoKey : @[ @"Figtree-Regular", @"", @3, @"Figtree-Bold", @"Figtree-Regular" ]};
  XCTAssertEqualObjects(AstryxLaunchFontNames(info), (@[ @"Figtree-Regular", @"Figtree-Bold" ]));
}

- (void)testRunResolvesInstalledFacesAndSkipsUnknownNames
{
  // A face every iOS has, and a name no font carries.
  XCTAssertEqual(AstryxFontWarmupRun(@[ @"Helvetica-Bold", @"AstryxNoSuchFace-Regular" ]), 1u);
  XCTAssertEqual(AstryxFontWarmupRun(@[]), 0u);
}

- (void)testRunIsSafeOffTheMainThread
{
  XCTestExpectation *done = [self expectationWithDescription:@"background run"];
  __block NSUInteger resolved = 0;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    resolved = AstryxFontWarmupRun(@[ @"Helvetica" ]);
    [done fulfill];
  });
  [self waitForExpectations:@[ done ] timeout:10];
  XCTAssertEqual(resolved, 1u);
}

- (void)testStartReturnsWithoutWaitingForTheWarmUp
{
  CFAbsoluteTime before = CFAbsoluteTimeGetCurrent();
  AstryxFontWarmupStart(@{AstryxLaunchFontsInfoKey : @[ @"Helvetica" ]});
  AstryxFontWarmupStart(@{});
  // Queuing only: well under the cost of a cold system font (tens of milliseconds).
  XCTAssertLessThan(CFAbsoluteTimeGetCurrent() - before, 0.05);
}

@end
