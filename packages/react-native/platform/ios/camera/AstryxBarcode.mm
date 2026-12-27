// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxBarcode on iOS: React Native's Turbo Native Module over AstryxBarcodeService
// (AstryxBarcodeService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxBarcodeService without this file.

#import "AstryxBarcodeService.h"
#import "AstryxBarcode.h"
#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxLogRedaction.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <ImageIO/ImageIO.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <Vision/Vision.h>
#import <os/log.h>

@interface AstryxBarcode () <NativeAstryxBarcodeSpec>
@end

@implementation AstryxBarcode {
  AstryxBarcodeService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxBarcode)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxBarcodeService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxBarcode *weakSelf = self;
      _service = [[AstryxBarcodeService alloc] initWithNamespaceProvider:^NSString * {
        AstryxBarcode *module = weakSelf;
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

- (void)decodeImage:(JS::NativeAstryxBarcode::DecodeImageRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *types = [NSMutableArray array];
  for (NSString *type : request.types()) [types addObject:type];
  [[self service] decodeImage:[[AstryxBarcodeSeamDecodeImageRequest alloc] initWithUri:request.uri() types:types]
      resolve:^(AstryxBarcodeSeamDecodeImageResult *result) {
        NSMutableArray *codes = [NSMutableArray arrayWithCapacity:result.codes.count];
        for (AstryxBarcodeSeamDecodedImageCode *code in result.codes) {
          [codes addObject:@{@"type" : code.type, @"value" : code.value, @"x" : @(code.x), @"y" : @(code.y), @"width" : @(code.width), @"height" : @(code.height)}];
        }
        resolve(@{@"status" : result.status, @"codes" : codes, @"imageWidth" : @(result.imageWidth), @"imageHeight" : @(result.imageHeight), @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxBarcode::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxBarcode::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxBarcode::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxBarcodeSpecJSI>(params);
}

@end
