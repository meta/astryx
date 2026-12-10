// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCrypto: bytes from SecRandomCopyBytes (the system's cryptographically secure generator), synchronously, for
// `crypto.getRandomValues` and `crypto.randomUUID` in a runtime (`installCryptoPolyfills()`, src/crypto/crypto.ts). The module
// holds no state and reads nothing of the app's, so the app's runtime and every Preview project get the same one.
// Never logs the bytes; no fallback: a failed generator answers '' and the JavaScript side throws.
#import "AstryxCrypto.h"

#import <Security/SecRandom.h>

// The Web Crypto ceiling for one getRandomValues call.
static const NSUInteger kMaxBytes = 65536;
// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxCrypto.ts).
static const double kModuleVersion = 1;

@implementation AstryxCryptoService

- (NSString *)randomBytes:(AstryxCryptoSeamRandomBytesRequest *)request
{
  double byteLength = request.byteLength;
  if (!(byteLength >= 0) || byteLength > kMaxBytes || byteLength != (double)(NSUInteger)byteLength) return @"";
  NSUInteger length = (NSUInteger)byteLength;
  if (length == 0) return @"";
  NSMutableData *data = [NSMutableData dataWithLength:length];
  if (SecRandomCopyBytes(kSecRandomDefault, length, data.mutableBytes) != errSecSuccess) return @"";
  return [data base64EncodedStringWithOptions:0];
}

- (AstryxCryptoSeamConstants *)constants
{
  return [[AstryxCryptoSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end
