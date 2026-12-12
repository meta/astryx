// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebViewInfo on iOS: React Native's Turbo Native Module over
// AstryxWebViewInfoService
// (AstryxWebViewInfoService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxWebViewInfoService without this file.

#import "AstryxWebViewInfoService.h"
#import "AstryxWebViewInfo.h"
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>

@interface AstryxWebViewInfo () <NativeAstryxWebViewInfoSpec>
@end

@implementation AstryxWebViewInfo {
  AstryxWebViewInfoService *_service;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _service = [AstryxWebViewInfoService new];
  }
  return self;
}

RCT_EXPORT_MODULE(AstryxWebViewInfo)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebViewInfo::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxWebViewInfo::Constants>)getConstants
{
  AstryxWebViewInfoSeamConstants *typed = [_service constants];
  return facebook::react::typedConstants<JS::NativeAstryxWebViewInfo::Constants>({.version = typed.version, .channelIsolation = typed.channelIsolation.boolValue, .pageProfile = typed.pageProfile.boolValue});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxWebViewInfoSpecJSI>(params);
}

@end
