// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAccessibilitySettings on iOS: React Native's Turbo Native Module over
// AstryxAccessibilitySettingsService (AstryxAccessibilitySettingsService.mm, the module's behaviour behind its engine-
// neutral seam protocol). It converts each call to the seam's records, forwards it to the work and answers with the
// same payload; another engine links AstryxAccessibilitySettingsService without this file.

#import "AstryxAccessibilitySettingsService.h"
#import "AstryxAccessibilitySettings.h"
#import <Accessibility/Accessibility.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>
#import <os/lock.h>

static NSDictionary<NSString *, NSNumber *> *AstryxAccessibilityDictionary(BOOL isReduceTransparency, BOOL isIncreaseContrast, BOOL isReduceMotion, BOOL prefersCrossFadeTransitions, BOOL isBoldText, BOOL isReduceBrightEffects, BOOL isShowBorders)
{
  return @{
    @"isReduceTransparency" : @(isReduceTransparency),
    @"isIncreaseContrast" : @(isIncreaseContrast),
    @"isReduceMotion" : @(isReduceMotion),
    @"prefersCrossFadeTransitions" : @(prefersCrossFadeTransitions),
    @"isBoldText" : @(isBoldText),
    @"isReduceBrightEffects" : @(isReduceBrightEffects),
    @"isShowBorders" : @(isShowBorders),
  };
}

@interface AstryxAccessibilitySettings () <NativeAstryxAccessibilitySettingsSpec, RCTInvalidating, AstryxAccessibilitySettingsModuleEvents>
@end

@implementation AstryxAccessibilitySettings {
  AstryxAccessibilitySettingsService *_service;
}

RCT_EXPORT_MODULE(AstryxAccessibilitySettings)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _service = [AstryxAccessibilitySettingsService new];
    _service.eventSink = self;
  }
  return self;
}

// AstryxAccessibilitySettingsModuleEvents: the service's change, as React Native's event.
- (void)onSettingsChange:(BOOL)isReduceTransparency
      isIncreaseContrast:(BOOL)isIncreaseContrast
          isReduceMotion:(BOOL)isReduceMotion
prefersCrossFadeTransitions:(BOOL)prefersCrossFadeTransitions
              isBoldText:(BOOL)isBoldText
   isReduceBrightEffects:(BOOL)isReduceBrightEffects
           isShowBorders:(BOOL)isShowBorders
{
  [self emitOnSettingsChange:AstryxAccessibilityDictionary(isReduceTransparency, isIncreaseContrast, isReduceMotion, prefersCrossFadeTransitions, isBoldText, isReduceBrightEffects, isShowBorders)];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAccessibilitySettings::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAccessibilitySettings::Constants>)getConstants
{
  AstryxAccessibilitySettingsSeamConstants *typed = [_service constants];
  AstryxAccessibilitySettingsSeamSnapshot *initial = typed.initialSettings;
  NSDictionary *settings = AstryxAccessibilityDictionary(initial.isReduceTransparency, initial.isIncreaseContrast, initial.isReduceMotion, initial.prefersCrossFadeTransitions, initial.isBoldText, initial.isReduceBrightEffects, initial.isShowBorders);
  NSDictionary *constants = @{@"version" : @(typed.version), @"initialSettings" : settings};
  // The optional nested object is written as a plain dictionary (as AstryxSafeArea does); the keys are the spec's.
  return (facebook::react::ModuleConstants<JS::NativeAstryxAccessibilitySettings::Constants>)[_RCTTypedModuleConstants newWithUnsafeDictionary:constants];
}

- (void)getSettings:(JS::NativeAstryxAccessibilitySettings::AccessibilitySettingsRequest &)request
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *detail = request.detail().has_value() ? @(request.detail().value()) : nil;
  [_service getSettings:[[AstryxAccessibilitySettingsSeamRequest alloc] initWithDetail:detail]
      resolve:^(AstryxAccessibilitySettingsSeamResult *result) {
        NSMutableDictionary *answer = [AstryxAccessibilityDictionary(result.isReduceTransparency, result.isIncreaseContrast, result.isReduceMotion, result.prefersCrossFadeTransitions, result.isBoldText, result.isReduceBrightEffects, result.isShowBorders) mutableCopy];
        answer[@"status"] = result.status;
        answer[@"reason"] = result.reason;
        answer[@"message"] = result.message;
        resolve(answer);
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)invalidate
{
  [_service invalidate];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxAccessibilitySettingsSpecJSI>(params);
}

@end
