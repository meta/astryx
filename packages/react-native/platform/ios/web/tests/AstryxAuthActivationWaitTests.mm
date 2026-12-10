// Copyright (c) Meta Platforms, Inc. and affiliates.

// A sign-in started while the app is not foreground-active waits for the activation (AstryxAuthSessionService.h):
// only a foreground-active scene may present; the wait runs exactly one of its outcomes, once, and a stop runs none.
// Runs in the platform pod's XCTest target (scripts/ios-unit-tests.sh, no host app: the application notifications are
// posted by the test).
#import <XCTest/XCTest.h>

#import "AstryxAuthSessionService.h"

@interface AstryxAuthActivationWaitTests : XCTestCase
@end

@implementation AstryxAuthActivationWaitTests

- (void)testOnlyAForegroundActiveSceneMayPresent
{
  XCTAssertTrue(AstryxAuthMayPresentInState(UISceneActivationStateForegroundActive));
  XCTAssertFalse(AstryxAuthMayPresentInState(UISceneActivationStateForegroundInactive), @"activating, Control Center, a call banner");
  XCTAssertFalse(AstryxAuthMayPresentInState(UISceneActivationStateBackground));
  XCTAssertFalse(AstryxAuthMayPresentInState(UISceneActivationStateUnattached));
}

/** Posts `name` (an application notification) on the main queue and lets the observers run. */
static void AstryxPost(NSNotificationName name)
{
  [NSNotificationCenter.defaultCenter postNotificationName:name object:nil];
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
}

- (void)testTheActivationRunsTheWaitOnceAndEndsIt
{
  __block NSInteger activated = 0, backgrounded = 0, disconnected = 0;
  AstryxAuthActivationWait *wait = [[AstryxAuthActivationWait alloc] initWithScene:nil
      activated:^{
        activated += 1;
      }
      backgrounded:^{
        backgrounded += 1;
      }
      disconnected:^{
        disconnected += 1;
      }];
  XCTAssertEqual(activated, 0, @"nothing runs before the activation");
  AstryxPost(UIApplicationDidBecomeActiveNotification);
  XCTAssertEqual(activated, 1);
  // Ended: a later activation or background runs nothing.
  AstryxPost(UIApplicationDidBecomeActiveNotification);
  AstryxPost(UIApplicationDidEnterBackgroundNotification);
  XCTAssertEqual(activated, 1);
  XCTAssertEqual(backgrounded, 0);
  XCTAssertEqual(disconnected, 0);
  [wait stop];
}

- (void)testGoingToTheBackgroundFirstEndsTheWaitWithoutPresenting
{
  __block NSInteger activated = 0, backgrounded = 0;
  AstryxAuthActivationWait *wait = [[AstryxAuthActivationWait alloc] initWithScene:nil
      activated:^{
        activated += 1;
      }
      backgrounded:^{
        backgrounded += 1;
      }
      disconnected:^{
      }];
  AstryxPost(UIApplicationDidEnterBackgroundNotification);
  XCTAssertEqual(backgrounded, 1);
  AstryxPost(UIApplicationDidBecomeActiveNotification);
  XCTAssertEqual(activated, 0, @"a wait that ended in the background never presents");
  [wait stop];
}

- (void)testAStopRunsNothing
{
  __block NSInteger runs = 0;
  AstryxAuthActivationWait *wait = [[AstryxAuthActivationWait alloc] initWithScene:nil
      activated:^{
        runs += 1;
      }
      backgrounded:^{
        runs += 1;
      }
      disconnected:^{
        runs += 1;
      }];
  [wait stop];  // the sign-in was cancelled (or another started) before the activation
  AstryxPost(UIApplicationDidBecomeActiveNotification);
  AstryxPost(UIApplicationDidEnterBackgroundNotification);
  XCTAssertEqual(runs, 0);
  [wait stop];  // a second stop is harmless
}

- (void)testAReleasedWaitObservesNothing
{
  __block NSInteger runs = 0;
  @autoreleasepool {
    __unused AstryxAuthActivationWait *wait = [[AstryxAuthActivationWait alloc] initWithScene:nil
        activated:^{
          runs += 1;
        }
        backgrounded:^{
          runs += 1;
        }
        disconnected:^{
          runs += 1;
        }];
  }
  AstryxPost(UIApplicationDidBecomeActiveNotification);
  XCTAssertEqual(runs, 0);
}

@end
