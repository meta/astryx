// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxHaptics on iOS: React Native's Turbo Native Module over AstryxHapticsService
// (AstryxHapticsService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxHapticsService without this file.

#import "AstryxHapticsService.h"
#import "AstryxHaptics.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

@interface AstryxHaptics () <NativeAstryxHapticsSpec>
@end

@implementation AstryxHaptics {
  AstryxHapticsService *_service;
}

RCT_EXPORT_MODULE(AstryxHaptics)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

// UIFeedbackGenerator is main-thread API: void methods run here, asynchronously.
- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (instancetype)init
{
  if (self = [super init]) {
    _service = [AstryxHapticsService new];
  }
  return self;
}

- (NSNumber *)isSupported
{
  return @([_service isSupported]);
}

- (void)play:(NSString *)kind androidConstants:(NSArray *)androidConstants
{
  [_service play:kind androidConstants:androidConstants];
}

- (void)prepare:(NSString *)kind
{
  [_service prepare:kind];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxHaptics::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxHaptics::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxHaptics::Constants>({.version = [_service constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxHapticsSpecJSI>(params);
}

@end
