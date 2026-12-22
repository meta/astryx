// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSafeArea on iOS: React Native's Turbo Native Module over AstryxSafeAreaService
// (AstryxSafeAreaService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxSafeAreaService without this file.

#import "AstryxSafeAreaService.h"
#import "AstryxSafeArea.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTUtils.h>
#import <os/lock.h>

@interface AstryxSafeArea () <NativeAstryxSafeAreaSpec>
@end

@implementation AstryxSafeArea {
  AstryxSafeAreaService *_service;
}

RCT_EXPORT_MODULE(AstryxSafeArea)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _service = [AstryxSafeAreaService new];
  }
  return self;
}

- (facebook::react::ModuleConstants<JS::NativeAstryxSafeArea::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxSafeArea::Constants>)getConstants
{
  AstryxSafeAreaSeamConstants *typed = [_service constants];
  NSMutableDictionary *constants = [@{@"version" : @(typed.version)} mutableCopy];
  AstryxSafeAreaSeamConstantsInitialWindowMetrics *metrics = typed.initialWindowMetrics;
  if (metrics != nil) {
    constants[@"initialWindowMetrics"] = @{
      @"insets" : @{@"top" : @(metrics.insets.top), @"right" : @(metrics.insets.right), @"bottom" : @(metrics.insets.bottom), @"left" : @(metrics.insets.left)},
      @"frame" : @{@"x" : @(metrics.frame.x), @"y" : @(metrics.frame.y), @"width" : @(metrics.frame.width), @"height" : @(metrics.frame.height)},
    };
  }
  // The optional nested object is written as a plain dictionary (the typed builder's shape for an optional object is a
  // codegen detail); the keys are the spec's.
  return (facebook::react::ModuleConstants<JS::NativeAstryxSafeArea::Constants>)[_RCTTypedModuleConstants newWithUnsafeDictionary:constants];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxSafeAreaSpecJSI>(params);
}

@end
