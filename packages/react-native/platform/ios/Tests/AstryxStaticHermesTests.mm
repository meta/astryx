// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the Static Hermes loader's kill switch (ios/app/AstryxStaticHermes.mm): which launch arguments make a
// Release build run the framework part as bytecode instead of the linked native unit. Runs in the platform pod's XCTest
// target (AstryxPlatform-Unit-Tests; scripts/ios-unit-tests.sh).
#import <XCTest/XCTest.h>

#import "AstryxStaticHermes.h"

@interface AstryxStaticHermesTests : XCTestCase
@end

@implementation AstryxStaticHermesTests

- (void)testNoSwitchLeavesTheUnitOn
{
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[]));
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[ @"/path/App" ]));
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"-astryxPerformanceReadout", @"1" ]));
}

- (void)testNoZeroFalseOffSwitchItOffInAnyCase
{
  for (NSString *value in @[ @"NO", @"no", @"0", @"false", @"FALSE", @"off", @"Off" ]) {
    XCTAssertFalse(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"-AstryxStaticHermes", value ]), @"%@", value);
    XCTAssertFalse(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"-astryxStaticHermes", value ]), @"%@", value);
  }
}

- (void)testOtherValuesAndAMissingValueKeepItOn
{
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"-AstryxStaticHermes", @"YES" ]));
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"-AstryxStaticHermes", @"1" ]));
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"-AstryxStaticHermes" ]));
  XCTAssertTrue(AstryxStaticHermesUnitAllowed(@[ @"/path/App", @"AstryxStaticHermes", @"NO" ]));
}

@end
