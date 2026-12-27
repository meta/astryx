// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule on iOS: React Native's Turbo Native Module over AstryxPdfModuleWork
// (AstryxPdfModuleWork.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxPdfModuleWork without this file.

#import "AstryxPdfModuleWork.h"
#import "AstryxPdfPageRenderer.h"
#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>

/** React Native's Turbo Native Module: converts each call to the seam's records, forwards it to AstryxPdfModuleWork and answers with the same payload. */
@interface AstryxPdfModule : NSObject <NativeAstryxPdfModuleSpec>
@end

@implementation AstryxPdfModule {
  AstryxPdfModuleWork *_work;
}

RCT_EXPORT_MODULE(AstryxPdfModule)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak AstryxPdfModule *weakSelf = self;
    _work = [[AstryxPdfModuleWork alloc] initWithStorageNamespace:^NSString * {
      AstryxPdfModule *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxStorageNamespaceForModule(strongSelf) : @"app";
    }];
  }
  return self;
}

- (dispatch_queue_t)methodQueue
{
  // AstryxFiles' queue, where its clear runs: a call's generation read is ordered with the clear (and a cancel never
  // waits behind a render, which runs on the work's render queue).
  return AstryxFilesCacheQueue();
}

- (void)invalidate
{
  [_work cancelAll];
}

- (void)renderPage:(JS::NativeAstryxPdfModule::PdfRenderPageRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxPdfModuleSeamPdfRenderPageRequest *typed = [[AstryxPdfModuleSeamPdfRenderPageRequest alloc] initWithRequestId:request.requestId() ?: @"" uri:request.uri() ?: @"" pageIndex:request.pageIndex() maxPixels:request.maxPixels()];
  [_work renderPage:typed
      resolve:^(AstryxPdfModuleSeamPdfRenderPageResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message, @"uri" : result.uri, @"name" : result.name, @"width" : @(result.width), @"height" : @(result.height), @"pageCount" : @(result.pageCount)});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)cancel:(JS::NativeAstryxPdfModule::PdfCancelRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxPdfModuleSeamPdfCancelRequest *typed = [[AstryxPdfModuleSeamPdfCancelRequest alloc] initWithRequestId:request.requestId() ?: @""];
  [_work cancel:typed
      resolve:^(AstryxPdfModuleSeamPdfCancelResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPdfModule::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPdfModule::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxPdfModule::Constants>({.version = [_work constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxPdfModuleSpecJSI>(params);
}

@end
