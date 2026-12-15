// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the launch seeds (AstryxSafeArea.mm, AstryxAccessibilitySettings.mm): the process-wide records two modules'
// constants answer from are filled on the main thread at launch — core's load-time registrations run the seeds on the
// main queue's first turn — so a read of the constants from another thread (React Native's JavaScript thread) finds the
// record and never waits for the main thread. Each read test holds the main thread while a background queue reads the
// constants: a read that needed the main queue could not return (the old path dispatched to it synchronously), so the
// bounded wait reads nil. Runs in the platform pod's XCTest target (AstryxPlatform-Unit-Tests; scripts/ios-unit-tests.sh,
// no app host: the test process has no key window, so the safe-area test gives UIKit's key-window notification a window
// of its own, the route the launch takes).
#import <XCTest/XCTest.h>

#import "AstryxAccessibilitySettings.h"
#import "AstryxSafeArea.h"

/** The one method both modules answer their constants with (`ModuleConstants<…>` is an NSDictionary subclass). */
@protocol AstryxConstantsReading <NSObject>
- (NSDictionary *)getConstants;
@end

/** Main thread: reads `module`'s constants on another queue while this thread waits; nil when the read did not finish in `timeout` seconds. */
static NSDictionary *_Nullable AstryxReadConstantsOffMain(id<AstryxConstantsReading> module, NSTimeInterval timeout)
{
  __block NSDictionary *constants = nil;
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  dispatch_queue_t queue = dispatch_queue_create("org.astryx.tests.constants-read", DISPATCH_QUEUE_SERIAL);
  dispatch_async(queue, ^{
    constants = [module getConstants];
    dispatch_semaphore_signal(done);
  });
  long waited = dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(timeout * NSEC_PER_SEC)));
  return waited == 0 ? constants : nil;
}

@interface AstryxLaunchSeedTests : XCTestCase
@end

@implementation AstryxLaunchSeedTests

#pragma mark Accessibility settings

- (void)testTheAccessibilitySettingsRecordIsSeededBeforeAnyRead
{
  // Core's +load scheduled the seed on the main queue's first turn; this process has turned it many times since.
  XCTAssertTrue(AstryxAccessibilitySettingsHasRecord(), @"the launch seed did not fill the accessibility settings record");
}

- (void)testAnAccessibilitySettingsReadOffTheMainThreadDoesNotWaitForIt
{
  AstryxAccessibilitySettingsSeedRecord(); // idempotent: the launch seed ran already
  NSDictionary *constants = AstryxReadConstantsOffMain((id<AstryxConstantsReading>)[AstryxAccessibilitySettings new], 2);
  XCTAssertNotNil(constants, @"the read waited for the main thread");
  XCTAssertEqualObjects(constants[@"version"], @1);
  NSDictionary *settings = constants[@"initialSettings"];
  NSArray<NSString *> *keys = @[ @"isReduceTransparency", @"isIncreaseContrast", @"isReduceMotion", @"prefersCrossFadeTransitions", @"isBoldText", @"isReduceBrightEffects", @"isShowBorders" ];
  XCTAssertEqual(settings.count, keys.count);
  for (NSString *key in keys) XCTAssertTrue([settings[key] isKindOfClass:NSNumber.class], @"%@ is not a boolean", key);
}

#pragma mark Safe area

- (void)testTheSafeAreaRecordFollowsTheWindowThatBecomesKey
{
  AstryxSafeAreaSeedRecord(); // idempotent: installs the window observers (the launch seed did already)
  UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 390, 844)];
  // What UIKit posts from makeKeyAndVisible — at launch, before the JavaScript bundle has loaded.
  [NSNotificationCenter.defaultCenter postNotificationName:UIWindowDidBecomeKeyNotification object:window];
  if (!AstryxSafeAreaHasRecord()) [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.2]];
  XCTAssertTrue(AstryxSafeAreaHasRecord(), @"the window that became key was not recorded");

  NSDictionary *constants = AstryxReadConstantsOffMain((id<AstryxConstantsReading>)[AstryxSafeArea new], 2);
  XCTAssertNotNil(constants, @"the read waited for the main thread");
  XCTAssertEqualObjects(constants[@"version"], @1);
  NSDictionary *frame = constants[@"initialWindowMetrics"][@"frame"];
  XCTAssertEqualObjects(frame[@"width"], @390);
  XCTAssertEqualObjects(frame[@"height"], @844);
  NSDictionary *insets = constants[@"initialWindowMetrics"][@"insets"];
  for (NSString *edge in @[ @"top", @"right", @"bottom", @"left" ]) XCTAssertTrue([insets[edge] isKindOfClass:NSNumber.class], @"%@ is not a number", edge);
  // The record carries exactly what the synchronous path reads of the same window (its safe-area insets and frame now).
  UIEdgeInsets live = window.safeAreaInsets;
  XCTAssertEqualWithAccuracy([insets[@"top"] doubleValue], live.top, 1e-9);
  XCTAssertEqualWithAccuracy([insets[@"right"] doubleValue], live.right, 1e-9);
  XCTAssertEqualWithAccuracy([insets[@"bottom"] doubleValue], live.bottom, 1e-9);
  XCTAssertEqualWithAccuracy([insets[@"left"] doubleValue], live.left, 1e-9);
  XCTAssertEqualWithAccuracy([frame[@"x"] doubleValue], window.frame.origin.x, 1e-9);
  XCTAssertEqualWithAccuracy([frame[@"y"] doubleValue], window.frame.origin.y, 1e-9);
  XCTAssertEqualWithAccuracy([frame[@"width"] doubleValue], window.frame.size.width, 1e-9);
  XCTAssertEqualWithAccuracy([frame[@"height"] doubleValue], window.frame.size.height, 1e-9);
}

- (void)testASecondReadAnswersFromTheRecordWithoutTheMainThread
{
  // The record stays once filled: every later read of either module, from any runtime (a namespaced runtime's module
  // instance too), answers from it.
  if (!AstryxSafeAreaHasRecord()) {
    AstryxSafeAreaSeedRecord();
    [NSNotificationCenter.defaultCenter postNotificationName:UIWindowDidBecomeKeyNotification object:[[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 320, 568)]];
  }
  XCTAssertNotNil(AstryxReadConstantsOffMain((id<AstryxConstantsReading>)[AstryxSafeArea new], 2));
  XCTAssertNotNil(AstryxReadConstantsOffMain((id<AstryxConstantsReading>)[AstryxAccessibilitySettings new], 2));
}

@end
