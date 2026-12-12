// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxVectorInfo on iOS: React Native's Turbo Native Module over
// AstryxVectorInfoService
// (AstryxVectorInfoService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxVectorInfoService without this file.

#import "AstryxVectorInfoService.h"
#import "AstryxVectorInfo.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>

@interface AstryxVectorInfo () <NativeAstryxVectorInfoSpec>
@end

@implementation AstryxVectorInfo {
  AstryxVectorInfoService *_service;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _service = [AstryxVectorInfoService new];
  }
  return self;
}

RCT_EXPORT_MODULE(AstryxVectorInfo)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (facebook::react::ModuleConstants<JS::NativeAstryxVectorInfo::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxVectorInfo::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxVectorInfo::Constants>({.version = [_service constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxVectorInfoSpecJSI>(params);
}

@end
