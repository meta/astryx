// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClipboard on iOS: React Native's Turbo Native Module over AstryxClipboardService
// (AstryxClipboardService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxClipboardService without this file.

#import "AstryxClipboardService.h"
#import "AstryxClipboard.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import "../AstryxCapabilityGate.h"
#import "../storage/AstryxStorageNamespace.h"
#import <UIKit/UIKit.h>
#import <os/log.h>

@interface AstryxClipboard () <NativeAstryxClipboardSpec>
@end

@implementation AstryxClipboard {
  AstryxClipboardService *_service;
}

RCT_EXPORT_MODULE(AstryxClipboard)

@synthesize bundleManager = _bundleManager;

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (AstryxClipboardService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxClipboard *weakSelf = self;
      _service = [[AstryxClipboardService alloc] initWithNamespaceProvider:^NSString * {
        AstryxClipboard *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }];
    }
    return _service;
  }
}

- (NSNumber *)isSupported
{
  return @([[self service] isSupported]);
}

- (void)setString:(NSString *)text
{
  [[self service] setString:text];
}

- (void)write:(JS::NativeAstryxClipboard::ClipboardWriteRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] write:[[AstryxClipboardSeamWriteRequest alloc] initWithText:request.text() ?: @""]
      resolve:^(AstryxClipboardSeamWriteResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)getString:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service]
      getString:^(NSString *value) {
        resolve(value);
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)detectPatterns:(JS::NativeAstryxClipboard::ClipboardDetectPatternsRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *webURL = request.webURL().has_value() ? @(request.webURL().value()) : nil;
  NSNumber *webSearch = request.webSearch().has_value() ? @(request.webSearch().value()) : nil;
  NSNumber *number = request.number().has_value() ? @(request.number().value()) : nil;
  [[self service] detectPatterns:[[AstryxClipboardSeamDetectPatternsRequest alloc] initWithWebURL:webURL webSearch:webSearch number:number]
      resolve:^(AstryxClipboardSeamDetectPatternsResult *result) {
        NSMutableDictionary *answer = [@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message} mutableCopy];
        if (result.webURL != nil) answer[@"webURL"] = @(result.webURL.boolValue);
        if (result.webSearch != nil) answer[@"webSearch"] = @(result.webSearch.boolValue);
        if (result.number != nil) answer[@"number"] = @(result.number.boolValue);
        resolve(answer);
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxClipboard::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxClipboard::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxClipboard::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxClipboardSpecJSI>(params);
}

@end
