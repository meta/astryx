// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxClientIdentityService: AstryxClientIdentity's work behind its engine-neutral seam protocol
// (AstryxClientIdentityModule), with no React Native dependency; the Turbo Native Module (AstryxClientIdentity.mm) holds
// one per runtime and forwards to it. TLS client identities for the calling runtime's namespace (src/specs/NativeAstryxClientIdentity.ts
// has the contract; AstryxClientIdentityStore.mm the storage). The namespace comes from the runtime's bundle URL
// (the engine's namespace provider), never from JavaScript, so a Preview project works only on its own identities.
//
// - createKey: a P-256 key in the Secure Enclave (software only with `allowSoftware`, reported as `hardware: false`).
// - createCsr: PKCS #10 with the caller's subject and alternative names, signed ECDSA-SHA256 by the key (AstryxDER.mm).
//   The private key never leaves the Secure Enclave; only the public key and signatures do.
// - storeCertificate: the CA's answer (PEM, leaf first) once its leaf's public key is checked against the key.
// - bindToHosts: the hosts the identity is presented to. A Preview project's requests present it through the project's
//   HTTP handler and WebSocket provider (AstryxProjectNetworking.mm, AstryxProjectModules.mm); the app's own runtime
//   uses React Native's handlers, which present none, so binding there resolves `unsupported`.
// - remove / AstryxStorage.clearProjectData: the key, certificate and record go.
// - Preview projects (the Preview boundary policy): `createKey` and `bindToHosts` pass the policy's `client-identity` consent
//   first (asked once per project, remembered; declined → `not-allowed`); the other methods work on what the namespace
//   already holds and never ask, but refuse with `not-allowed` when the app blocks the capability.
// Everything runs on one serial queue.
#import "AstryxClientIdentityService.h"
#import "AstryxPublicSuffix.h"
#import "AstryxLogRedaction.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxAppRuntimeIdentity.h"
#import "AstryxDER.h"
#import "AstryxStorageNamespace.h"
#import "../AstryxCapabilityGate.h"

#import <CommonCrypto/CommonDigest.h>

// 4 on both platforms: iOS was 2 while it already had useSystemIdentity and the simulator signal;
// now `getConstants().simulator` too.
static const double kModuleVersion = 1;

dispatch_queue_t AstryxClientIdentityQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.identity", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}

static NSDictionary *AstryxWriteResult(NSString *_Nullable reason, NSString *_Nullable message)
{
  return @{@"status" : reason == nil ? @"ok" : @"error", @"reason" : reason ?: @"", @"message" : message ?: @""};
}

static NSDictionary *AstryxFailure(NSDictionary *base, NSString *reason, NSString *_Nullable message)
{
  NSMutableDictionary *result = [base mutableCopy];
  result[@"reason"] = reason;
  result[@"message"] = message ?: @"";
  return result;
}

static NSString *AstryxHex(NSData *data)
{
  NSMutableString *hex = [NSMutableString stringWithCapacity:data.length * 2];
  const unsigned char *bytes = (const unsigned char *)data.bytes;
  for (NSUInteger i = 0; i < data.length; i++) [hex appendFormat:@"%02x", bytes[i]];
  return hex;
}

/**
 * Whether `*.base` would span more than one site: `base` is a public suffix (`co.uk`, `com`, a wildcard suffix such as
 * `test.kawasaki.jp`) by the package's Public Suffix List (AstryxPublicSuffix; without one every name is a public
 * suffix), or has an empty label.
 */
static BOOL AstryxWildcardBaseTooBroad(NSString *base)
{
  return [[base componentsSeparatedByString:@"."] containsObject:@""] || AstryxIsPublicSuffix(base);
}


#pragma mark - Seam records

static NSString *AstryxCIString(id value)
{
  return [value isKindOfClass:NSString.class] ? value : @"";
}

static NSNumber *_Nullable AstryxCIBoolOrNil(id value)
{
  return [value isKindOfClass:NSNumber.class] ? value : nil;
}

static AstryxClientIdentitySeamIdentityInfo *AstryxCIInfo(NSDictionary *info)
{
  NSArray *hosts = [info[@"hosts"] isKindOfClass:NSArray.class] ? info[@"hosts"] : @[];
  return [[AstryxClientIdentitySeamIdentityInfo alloc] initWithLabel:AstryxCIString(info[@"label"]) hasCertificate:[info[@"hasCertificate"] boolValue] hardware:[info[@"hardware"] boolValue] subject:AstryxCIString(info[@"subject"]) notBefore:[info[@"notBefore"] doubleValue] notAfter:[info[@"notAfter"] doubleValue] sha256:AstryxCIString(info[@"sha256"]) hosts:hosts system:AstryxCIBoolOrNil(info[@"system"])];
}

static AstryxClientIdentitySeamIdentityKeyResult *AstryxCIKeyResult(NSDictionary *r)
{
  return [[AstryxClientIdentitySeamIdentityKeyResult alloc] initWithStatus:AstryxCIString(r[@"status"]) label:AstryxCIString(r[@"label"]) publicKey:AstryxCIString(r[@"publicKey"]) hardware:[r[@"hardware"] boolValue] simulator:AstryxCIBoolOrNil(r[@"simulator"]) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

static AstryxClientIdentitySeamIdentityCsrResult *AstryxCICsrResult(NSDictionary *r)
{
  return [[AstryxClientIdentitySeamIdentityCsrResult alloc] initWithStatus:AstryxCIString(r[@"status"]) csr:AstryxCIString(r[@"csr"]) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

static AstryxClientIdentitySeamIdentitySignResult *AstryxCISignResult(NSDictionary *r)
{
  return [[AstryxClientIdentitySeamIdentitySignResult alloc] initWithStatus:AstryxCIString(r[@"status"]) signature:AstryxCIString(r[@"signature"]) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

static AstryxClientIdentitySeamIdentityWriteResult *AstryxCIWriteResult(NSDictionary *r)
{
  return [[AstryxClientIdentitySeamIdentityWriteResult alloc] initWithStatus:AstryxCIString(r[@"status"]) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

static AstryxClientIdentitySeamIdentityInfoResult *AstryxCIInfoResult(NSDictionary *r)
{
  return [[AstryxClientIdentitySeamIdentityInfoResult alloc] initWithStatus:AstryxCIString(r[@"status"]) info:AstryxCIInfo([r[@"info"] isKindOfClass:NSDictionary.class] ? r[@"info"] : @{}) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

static AstryxClientIdentitySeamIdentityListResult *AstryxCIListResult(NSDictionary *r)
{
  NSMutableArray<AstryxClientIdentitySeamIdentityInfo *> *identities = [NSMutableArray array];
  for (id info in [r[@"identities"] isKindOfClass:NSArray.class] ? r[@"identities"] : @[]) {
    if ([info isKindOfClass:NSDictionary.class]) [identities addObject:AstryxCIInfo(info)];
  }
  return [[AstryxClientIdentitySeamIdentityListResult alloc] initWithStatus:AstryxCIString(r[@"status"]) identities:identities namespaceField:AstryxCIString(r[@"namespace"]) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

static AstryxClientIdentitySeamIdentitySystemResult *AstryxCISystemResult(NSDictionary *r)
{
  return [[AstryxClientIdentitySeamIdentitySystemResult alloc] initWithStatus:AstryxCIString(r[@"status"]) label:AstryxCIString(r[@"label"]) alias:AstryxCIString(r[@"alias"]) subject:AstryxCIString(r[@"subject"]) reason:AstryxCIString(r[@"reason"]) message:AstryxCIString(r[@"message"])];
}

#pragma mark - The service

@implementation AstryxClientIdentityService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if (self = [super init]) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

- (AstryxClientIdentitySeamConstants *)constants
{
  // `simulator`: a Simulator build (TARGET_OS_SIMULATOR), the one signal a caller may use before a simulator-only path.
#if TARGET_OS_SIMULATOR
  return [[AstryxClientIdentitySeamConstants alloc] initWithVersion:kModuleVersion simulator:@YES];
#else
  return [[AstryxClientIdentitySeamConstants alloc] initWithVersion:kModuleVersion simulator:@NO];
#endif
}


- (NSString *)ns
{
  return _namespaceProvider();
}

- (NSDictionary *)infoForLabel:(NSString *)label
{
  NSDictionary *record = AstryxIdentityRecord([self ns], label) ?: @{};
  NSArray *chain = [record[@"chain"] isKindOfClass:NSArray.class] ? record[@"chain"] : @[];
  NSArray *hosts = [record[@"hosts"] isKindOfClass:NSArray.class] ? record[@"hosts"] : @[];
  NSMutableDictionary *info = [@{
    @"label" : label, @"hasCertificate" : @(chain.count > 0), @"hardware" : @([record[@"hardware"] boolValue]),
    @"subject" : @"", @"notBefore" : @(-1), @"notAfter" : @(-1), @"sha256" : @"", @"hosts" : hosts,
  } mutableCopy];
  NSData *leafDER = chain.count > 0 ? [[NSData alloc] initWithBase64EncodedString:chain[0] options:0] : nil;
  SecCertificateRef leaf = leafDER != nil ? SecCertificateCreateWithData(NULL, (__bridge CFDataRef)leafDER) : NULL;
  if (leaf != NULL) {
    info[@"subject"] = CFBridgingRelease(SecCertificateCopySubjectSummary(leaf)) ?: @"";
    unsigned char digest[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(leafDER.bytes, (CC_LONG)leafDER.length, digest);
    info[@"sha256"] = AstryxHex([NSData dataWithBytes:digest length:CC_SHA256_DIGEST_LENGTH]);
    if (@available(iOS 18.0, *)) {
      NSDate *before = CFBridgingRelease(SecCertificateCopyNotValidBeforeDate(leaf));
      NSDate *after = CFBridgingRelease(SecCertificateCopyNotValidAfterDate(leaf));
      if (before) info[@"notBefore"] = @(floor(before.timeIntervalSince1970 * 1000));
      if (after) info[@"notAfter"] = @(floor(after.timeIntervalSince1970 * 1000));
    }
    CFRelease(leaf);
  }
  return info;
}

/**
 * A createKey result, plus `simulator: true` in a Simulator build only (outside the spec's fields, so older JavaScript
 * ignores it): an explicit statement a caller can require before any simulator-only path, never inferred from a reason.
 */
static NSDictionary *AstryxKeyResultOnThisMachine(NSDictionary *result)
{
#if TARGET_OS_SIMULATOR
  NSMutableDictionary *marked = [result mutableCopy];
  marked[@"simulator"] = @YES;
  return marked;
#else
  return result;
#endif
}

/** Runs `body` on the identity queue once the policy allows `client-identity` for `ns` (at once for the app). */
static void AstryxIdentityConsented(NSString *ns, void (^body)(BOOL allowed))
{
  if (AstryxCapabilityAllowedWithoutAsking(AstryxCapabilityClientIdentity, ns)) {
    body(YES);
    return;
  }
  AstryxCapabilityRequest(AstryxCapabilityClientIdentity, ns, ^(BOOL allowed) {
    dispatch_async(AstryxClientIdentityQueue(), ^{
      body(allowed);
    });
  });
}

static NSString *const AstryxIdentityNotAllowedMessage = @"Client identities were not allowed for this Preview project.";

- (void)createKey:(AstryxClientIdentitySeamIdentityKeyRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityKeyResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCIKeyResult(result));
  };
  NSString *label = request.label;
  BOOL allowSoftware = request.allowSoftware.boolValue;
  NSDictionary *empty = AstryxKeyResultOnThisMachine(@{@"status" : @"error", @"label" : label ?: @"", @"publicKey" : @"", @"hardware" : @NO});
  if (!AstryxIdentityValidLabel(label)) {
    resolve(AstryxFailure(empty, @"invalid-label", @"1-64 of A-Z a-z 0-9 . _ -"));
    return;
  }
  NSString *ns = [self ns];
  AstryxIdentityConsented(ns, ^(BOOL allowed) {
    if (!allowed) {
      resolve(AstryxFailure(empty, AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
      return;
    }
    [self createKeyLabel:label allowSoftware:allowSoftware namespace:ns resolve:resolve];
  });
}

- (void)createKeyLabel:(NSString *)label allowSoftware:(BOOL)allowSoftware namespace:(NSString *)ns resolve:(void (^)(NSDictionary *))resolve
{
  NSDictionary *empty = AstryxKeyResultOnThisMachine(@{@"status" : @"error", @"label" : label ?: @"", @"publicKey" : @"", @"hardware" : @NO});
  SecKeyRef existing = AstryxIdentityCopyKey(ns, label);
  if (existing != NULL) {
    CFRelease(existing);
    resolve(AstryxFailure(empty, @"exists", @"Remove the identity first"));
    return;
  }
  BOOL hardware = NO;
  NSError *error = nil;
  SecKeyRef key = AstryxIdentityCreateKey(ns, label, allowSoftware, &hardware, &error);
  if (key == NULL) {
    // `no-secure-hardware` says this machine has no Secure Enclave, and callers read it as "the Simulator" (an app's
    // sign-in may then take a simulator-only path that skips the device certificate). Only the Simulator truly has none,
    // so only a Simulator build reports it. On a device every Secure Enclave failure (locked keychain, interrupted
    // creation, access-control policy) is an ordinary `error`: no device can report the reason that leads there.
#if TARGET_OS_SIMULATOR
    NSString *reason = (error == nil || allowSoftware) ? @"error" : @"no-secure-hardware";
#else
    NSString *reason = @"error";
#endif
    resolve(AstryxFailure(empty, reason, AstryxResultText(error.localizedDescription ?: @"No key")));
    return;
  }
  SecKeyRef publicKey = SecKeyCopyPublicKey(key);
  NSData *x963 = publicKey != NULL ? CFBridgingRelease(SecKeyCopyExternalRepresentation(publicKey, NULL)) : nil;
  if (publicKey != NULL) CFRelease(publicKey);
  CFRelease(key);
  AstryxIdentityWriteRecord(ns, label, @{@"hardware" : @(hardware), @"chain" : @[], @"hosts" : @[]});
  resolve(AstryxKeyResultOnThisMachine(@{
    @"status" : @"ok", @"label" : label, @"publicKey" : x963 != nil ? [AstryxDERECPublicKeyInfo(x963) base64EncodedStringWithOptions:0] : @"",
    @"hardware" : @(hardware), @"reason" : @"", @"message" : @"",
  }));
}

- (void)createCsr:(AstryxClientIdentitySeamIdentityCsrRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityCsrResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCICsrResult(result));
  };
  if (AstryxCapabilityBlocked(AstryxCapabilityClientIdentity, [self ns])) {
    resolve(AstryxFailure(@{@"status" : @"error", @"csr" : @""}, AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
    return;
  }
  NSString *label = request.label;
  NSDictionary *empty = @{@"status" : @"error", @"csr" : @""};
  if (!AstryxIdentityValidLabel(label)) {
    resolve(AstryxFailure(empty, @"invalid-label", @""));
    return;
  }
  NSMutableArray *subject = [NSMutableArray array];
  for (AstryxClientIdentitySeamIdentityNameField *field in request.subject) [subject addObject:@{@"type" : field.type ?: @"", @"value" : field.value ?: @""}];
  NSMutableArray *altNames = [NSMutableArray array];
  for (AstryxClientIdentitySeamIdentityAltName *name in request.altNames ?: @[]) [altNames addObject:@{@"type" : name.type ?: @"", @"value" : name.value ?: @""}];
  NSString *problem = nil;
  NSData *name = AstryxDERName(subject, &problem);
  NSData *generalNames = altNames.count > 0 ? AstryxDERGeneralNames(altNames, &problem) : nil;
  if (name == nil || (altNames.count > 0 && generalNames == nil)) {
    resolve(AstryxFailure(empty, @"invalid-subject", problem));
    return;
  }
  SecKeyRef key = AstryxIdentityCopyKey([self ns], label);
  if (key == NULL) {
    resolve(AstryxFailure(empty, @"no-key", @"Create the key first"));
    return;
  }
  SecKeyRef publicKey = SecKeyCopyPublicKey(key);
  NSData *x963 = publicKey != NULL ? CFBridgingRelease(SecKeyCopyExternalRepresentation(publicKey, NULL)) : nil;
  if (publicKey != NULL) CFRelease(publicKey);
  NSData *info = AstryxDERRequestInfo(name, AstryxDERECPublicKeyInfo(x963 ?: [NSData data]), generalNames);
  CFErrorRef cfError = NULL;
  NSData *signature = CFBridgingRelease(SecKeyCreateSignature(key, kSecKeyAlgorithmECDSASignatureMessageX962SHA256, (__bridge CFDataRef)info, &cfError));
  CFRelease(key);
  if (signature == nil) {
    NSError *error = CFBridgingRelease(cfError);
    resolve(AstryxFailure(empty, @"error", AstryxResultText(error.localizedDescription)));
    return;
  }
  resolve(@{@"status" : @"ok", @"csr" : AstryxPEM(AstryxDERSignedRequest(info, signature), @"CERTIFICATE REQUEST"), @"reason" : @"", @"message" : @""});
}

- (void)sign:(AstryxClientIdentitySeamIdentitySignRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentitySignResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCISignResult(result));
  };
  if (AstryxCapabilityBlocked(AstryxCapabilityClientIdentity, [self ns])) {
    resolve(AstryxFailure(@{@"status" : @"error", @"signature" : @""}, AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
    return;
  }
  NSDictionary *empty = @{@"status" : @"error", @"signature" : @""};
  NSData *data = [[NSData alloc] initWithBase64EncodedString:request.data ?: @"" options:0];
  BOOL digest = [request.input isEqualToString:@"digest"];
  if (!AstryxIdentityValidLabel(request.label) || data == nil || (digest && data.length != CC_SHA256_DIGEST_LENGTH)) {
    resolve(AstryxFailure(empty, @"invalid-label", @"A label and base64 data (a digest is 32 bytes)"));
    return;
  }
  SecKeyRef key = AstryxIdentityCopyKey([self ns], request.label);
  if (key == NULL) {
    resolve(AstryxFailure(empty, @"no-key", @""));
    return;
  }
  CFErrorRef cfError = NULL;
  SecKeyAlgorithm algorithm = digest ? kSecKeyAlgorithmECDSASignatureDigestX962SHA256 : kSecKeyAlgorithmECDSASignatureMessageX962SHA256;
  NSData *signature = CFBridgingRelease(SecKeyCreateSignature(key, algorithm, (__bridge CFDataRef)data, &cfError));
  CFRelease(key);
  if (signature == nil) {
    NSError *error = CFBridgingRelease(cfError);
    resolve(AstryxFailure(empty, @"error", AstryxResultText(error.localizedDescription)));
    return;
  }
  resolve(@{@"status" : @"ok", @"signature" : [signature base64EncodedStringWithOptions:0], @"reason" : @"", @"message" : @""});
}

- (void)storeCertificate:(AstryxClientIdentitySeamIdentityStoreRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityWriteResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCIWriteResult(result));
  };
  if (AstryxCapabilityBlocked(AstryxCapabilityClientIdentity, [self ns])) {
    resolve(AstryxWriteResult(AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
    return;
  }
  NSString *label = request.label;
  if (!AstryxIdentityValidLabel(label)) {
    resolve(AstryxWriteResult(@"invalid-label", nil));
    return;
  }
  NSMutableArray<NSData *> *chain = [NSMutableArray array];
  for (NSString *pem in request.certificates) [chain addObjectsFromArray:AstryxPEMBlocks(pem ?: @"", @"CERTIFICATE")];
  if (chain.count == 0) {
    resolve(AstryxWriteResult(@"invalid-certificate", @"PEM certificates, leaf first"));
    return;
  }
  NSString *problem = AstryxIdentityStoreChain([self ns], label, chain);
  resolve(AstryxWriteResult(problem, problem == nil ? nil : [problem isEqualToString:@"key-mismatch"] ? @"The leaf certificate is not for this key" : nil));
}

- (void)getInfo:(AstryxClientIdentitySeamIdentityInfoRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityInfoResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCIInfoResult(result));
  };
  if (AstryxCapabilityBlocked(AstryxCapabilityClientIdentity, [self ns])) {
    resolve(AstryxFailure(@{@"status" : @"error", @"info" : @{@"label" : @"", @"hasCertificate" : @NO, @"hardware" : @NO, @"subject" : @"", @"notBefore" : @(-1), @"notAfter" : @(-1), @"sha256" : @"", @"hosts" : @[]}}, AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
    return;
  }
  NSString *label = request.label;
  BOOL known = AstryxIdentityValidLabel(label) && AstryxIdentityRecord([self ns], label) != nil;
  NSDictionary *info = known ? [self infoForLabel:label] : @{@"label" : label ?: @"", @"hasCertificate" : @NO, @"hardware" : @NO, @"subject" : @"", @"notBefore" : @(-1), @"notAfter" : @(-1), @"sha256" : @"", @"hosts" : @[]};
  resolve(@{@"status" : known ? @"ok" : @"missing", @"info" : info, @"reason" : @"", @"message" : @""});
}

- (void)list:(AstryxClientIdentitySeamIdentityListRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityListResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCIListResult(result));
  };
  if (AstryxCapabilityBlocked(AstryxCapabilityClientIdentity, [self ns])) {
    resolve(AstryxFailure(@{@"status" : @"error", @"identities" : @[], @"namespace" : @""}, AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
    return;
  }
  NSString *ns = [self ns];
  NSMutableArray *identities = [NSMutableArray array];
  for (NSString *label in AstryxIdentityLabels(ns)) [identities addObject:[self infoForLabel:label]];
  resolve(@{@"status" : @"ok", @"identities" : identities, @"namespace" : ns, @"reason" : @"", @"message" : @""});
}

- (void)bindToHosts:(AstryxClientIdentitySeamIdentityHostsRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityWriteResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCIWriteResult(result));
  };
  NSString *ns = [self ns];
  NSString *label = request.label;
  // The app's own runtime presents an identity only when the app declared it (Info.plist AstryxAppRuntimeClientIdentity;
  // AstryxAppRuntimeIdentity.mm); otherwise its engine's HTTP handlers present none and binding is refused.
  if (!AstryxClientIdentityServesNamespace(ns)) {
    resolve(AstryxWriteResult(@"not-presentable", @"The app's own runtime presents no client identity unless the app declares AstryxAppRuntimeClientIdentity"));
    return;
  }
  NSMutableArray<NSString *> *requested = [NSMutableArray array];
  for (NSString *host in request.hosts) [requested addObject:host ?: @""];
  [self bindLabel:label hosts:requested namespace:ns resolve:resolve];
}

- (void)bindLabel:(NSString *)label hosts:(NSArray<NSString *> *)requested namespace:(NSString *)ns resolve:(void (^)(NSDictionary *))resolve
{
  NSDictionary *record = AstryxIdentityValidLabel(label) ? AstryxIdentityRecord(ns, label) : nil;
  if (record == nil) {
    resolve(AstryxWriteResult(AstryxIdentityValidLabel(label) ? @"no-key" : @"invalid-label", nil));
    return;
  }
  NSMutableArray<NSString *> *hosts = [NSMutableArray array];
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyz0123456789.-"];
  for (NSString *host in requested) {
    NSString *name = host.lowercaseString ?: @"";
    NSString *bare = [name hasPrefix:@"*."] ? [name substringFromIndex:2] : name;
    BOOL dotted = [bare containsString:@"."] || [bare isEqualToString:@"localhost"];
    BOOL wildcardTooBroad = [name hasPrefix:@"*."] && AstryxWildcardBaseTooBroad(bare);
    if (bare.length == 0 || [bare rangeOfCharacterFromSet:allowed.invertedSet].location != NSNotFound || !dotted || wildcardTooBroad) {
      resolve(AstryxWriteResult(@"invalid-host", [NSString stringWithFormat:@"Not a host name, or a wildcard over a public suffix: %@", host]));
      return;
    }
    if (!AstryxIdentityNamespaceMayBindPattern(ns, name)) {
      // The app runtime's opt-in binds exact hosts only (no wildcard); project runtimes keep wildcards under the PSL.
      resolve(AstryxWriteResult(@"invalid-host", [NSString stringWithFormat:@"The app's runtime binds exact hosts; a Preview project may use a registrable-domain wildcard: %@", host]));
      return;
    }
    [hosts addObject:name];
  }
  // W2b (review 2 #9): presenting the identity to hosts is consented per host set — the sheet names them, the answer
  // covers exactly that set; removing every binding needs no consent.
  void (^write)(BOOL) = ^(BOOL allowed) {
    if (!allowed) {
      resolve(AstryxWriteResult(AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
      return;
    }
    NSMutableDictionary *next = [record mutableCopy];
    next[@"hosts"] = hosts;
    resolve(AstryxWriteResult(AstryxIdentityWriteRecord(ns, label, next) ? nil : @"error", nil));
  };
  if (hosts.count == 0 || AstryxCapabilityAllowedWithoutAsking(AstryxCapabilityClientIdentity, ns)) {
    write(YES);
    return;
  }
  NSArray<NSString *> *sorted = [[NSOrderedSet orderedSetWithArray:hosts].array sortedArrayUsingSelector:@selector(compare:)];
  NSString *detail = [NSString stringWithFormat:@"It will present its device certificate to %@.", [sorted componentsJoinedByString:@", "]];
  AstryxCapabilityRequestScoped(AstryxCapabilityClientIdentity, ns, [sorted componentsJoinedByString:@","], detail, ^(BOOL allowed) {
    dispatch_async(AstryxClientIdentityQueue(), ^{
      write(allowed);
    });
  });
}

- (void)remove:(AstryxClientIdentitySeamIdentityInfoRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentityWriteResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCIWriteResult(result));
  };
  if (AstryxCapabilityBlocked(AstryxCapabilityClientIdentity, [self ns])) {
    resolve(AstryxWriteResult(AstryxCapabilityNotAllowed, AstryxIdentityNotAllowedMessage));
    return;
  }
  NSString *label = request.label;
  if (!AstryxIdentityValidLabel(label)) {
    resolve(AstryxWriteResult(@"invalid-label", nil));
    return;
  }
  AstryxIdentityRemove([self ns], label);
  resolve(AstryxWriteResult(nil, nil));
}

// Version 3's system identity is Android's KeyChain; iOS gives apps no such store (an MDM's identities are the
// system's own): the module reason `no-system-identities` — a platform limit, not the binary-age `unsupported` (the
// JavaScript wrapper maps `unsupported` from builds that shipped the earlier stub). Its version stays 2.
- (void)useSystemIdentity:(AstryxClientIdentitySeamIdentitySystemRequest *)request resolve:(void (^)(AstryxClientIdentitySeamIdentitySystemResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve(AstryxCISystemResult(result));
  };
  resolve(@{@"status" : @"error", @"label" : request.label ?: @"", @"alias" : @"", @"subject" : @"", @"reason" : @"no-system-identities", @"message" : @"iOS has no system certificate store for apps"});
}

@end
