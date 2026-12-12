// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxCrypto on iOS: React Native's Turbo Native Module over AstryxCryptoService
// (AstryxCryptoService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to
// the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxCryptoService without this file.

#import "AstryxCryptoService.h"
#import "AstryxCrypto.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <Security/SecRandom.h>

@interface AstryxCrypto () <NativeAstryxCryptoSpec>
@end

@implementation AstryxCrypto {
  AstryxCryptoService *_service;
}

RCT_EXPORT_MODULE(AstryxCrypto)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _service = [AstryxCryptoService new];
  }
  return self;
}

- (NSString *)randomBytes:(JS::NativeAstryxCrypto::RandomBytesRequest &)request
{
  return [_service randomBytes:[[AstryxCryptoSeamRandomBytesRequest alloc] initWithByteLength:request.byteLength()]];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxCrypto::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxCrypto::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxCrypto::Constants>({.version = [_service constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxCryptoSpecJSI>(params);
}

@end
