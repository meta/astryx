// Copyright (c) Meta Platforms, Inc. and affiliates.

// +[AstryxSceneDelegate addRuntimeInitializer:]: the steps an app adds run, in the order added, with the runtime React
// Native hands the factory delegate's host:didInitializeRuntime: (before React Native loads the bundle); a nil step is
// ignored. The test calls the factory delegate the scene delegate installs as React Native would, with a stand-in
// runtime address (the steps only receive it).
#import <XCTest/XCTest.h>

#import "AstryxSceneDelegate.h"

namespace facebook::jsi {
class Runtime;
} // namespace facebook::jsi

/** The factory delegate's runtime callback, as React Native's host calls it. */
@interface NSObject (AstryxRuntimeInitializerTests)
- (void)host:(id)host didInitializeRuntime:(facebook::jsi::Runtime &)runtime;
@end

@interface AstryxRuntimeInitializerTests : XCTestCase
@end

@implementation AstryxRuntimeInitializerTests

- (void)testStepsRunInOrderWithTheRuntimeBeforeTheBundleLoads
{
  NSMutableArray<NSString *> *calls = [NSMutableArray array];
  static int stand_in = 0;
  void *runtime = &stand_in;
  NSString *tag = [NSUUID UUID].UUIDString;
  [AstryxSceneDelegate addRuntimeInitializer:^(void *given) {
    [calls addObject:[NSString stringWithFormat:@"%@ first %d", tag, given == runtime]];
  }];
  [AstryxSceneDelegate addRuntimeInitializer:nil];
  [AstryxSceneDelegate addRuntimeInitializer:^(void *given) {
    [calls addObject:[NSString stringWithFormat:@"%@ second %d", tag, given == runtime]];
  }];

  Class factoryDelegate = NSClassFromString(@"AstryxReactNativeFactoryDelegate");
  XCTAssertNotNil(factoryDelegate, @"the scene delegate's React Native factory delegate");
  id delegate = [factoryDelegate new];
  XCTAssertTrue([delegate respondsToSelector:@selector(host:didInitializeRuntime:)]);
  [delegate host:nil didInitializeRuntime:*static_cast<facebook::jsi::Runtime *>(runtime)];

  NSArray<NSString *> *ours = [calls filteredArrayUsingPredicate:[NSPredicate predicateWithFormat:@"SELF BEGINSWITH %@", tag]];
  XCTAssertEqualObjects(ours, (@[ [tag stringByAppendingString:@" first 1"], [tag stringByAppendingString:@" second 1"] ]));
}

@end
