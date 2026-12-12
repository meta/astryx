// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxClientIdentityStore: per-namespace client identities in the app's own Keychain.
//
// - Key: a permanent EC P-256 private key with application tag `<prefix>.identity.<namespace>.<label>` (the prefix is
//   AstryxStoreIdentifierPrefix, AstryxStorageNamespace.h); in the Secure Enclave (kSecAttrTokenIDSecureEnclave,
//   private-key usage, after first unlock, this device only), or with `allowSoftware` a software key with the same
//   accessibility (the iOS Simulator has no Secure Enclave).
// - Leaf certificate: a Keychain certificate item labelled with the same tag, so the system pairs it with the key as a
//   SecIdentity. Intermediates and the host binding: a generic-password record (service
//   `<prefix>.identity.<namespace>`, account = label) holding JSON {hardware, chain, hosts}.
// - A namespace only ever builds tags and services from its own name, so it cannot reach another's items.
// - A request asks for the namespace's identity by host: the first label whose `hosts` match (exact name, or
//   `*.suffix` for subdomains) presents its key and chain; with no match, nothing is presented.
// - Every change (a record written: certificate or host binding; an identity removed) replaces the project's URL
//   sessions (AstryxProjectNetworkingIdentityChanged), so the next request does a full TLS handshake with the current
//   identity instead of reusing a connection or TLS session made without it.
#import "../storage/AstryxStorageNamespace.h"
#import "../AstryxCapabilityGate.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxProjectNetworking.h"

static NSString *AstryxTag(NSString *ns, NSString *label)
{
  return AstryxStoreIdentifier([NSString stringWithFormat:@"identity.%@.%@", ns, label]);
}

static NSString *AstryxService(NSString *ns)
{
  return AstryxStoreIdentifier([@"identity." stringByAppendingString:ns]);
}

BOOL AstryxIdentityValidLabel(NSString *_Nullable label)
{
  if (label.length == 0 || label.length > 64) return NO;
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-"];
  return [label rangeOfCharacterFromSet:allowed.invertedSet].location == NSNotFound;
}

static NSDictionary *AstryxKeyQuery(NSString *ns, NSString *label)
{
  return @{
    (__bridge id)kSecClass : (__bridge id)kSecClassKey,
    (__bridge id)kSecAttrKeyClass : (__bridge id)kSecAttrKeyClassPrivate,
    (__bridge id)kSecAttrApplicationTag : [AstryxTag(ns, label) dataUsingEncoding:NSUTF8StringEncoding],
  };
}

SecKeyRef _Nullable AstryxIdentityCopyKey(NSString *ns, NSString *label)
{
  NSMutableDictionary *query = [AstryxKeyQuery(ns, label) mutableCopy];
  query[(__bridge id)kSecReturnRef] = @YES;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;
  CFTypeRef key = NULL;
  if (SecItemCopyMatching((__bridge CFDictionaryRef)query, &key) != errSecSuccess) return NULL;
  return (SecKeyRef)key;
}

SecKeyRef _Nullable AstryxIdentityCreateKey(NSString *ns, NSString *label, BOOL allowSoftware, BOOL *hardware, NSError *_Nullable *_Nullable error)
{
  NSData *tag = [AstryxTag(ns, label) dataUsingEncoding:NSUTF8StringEncoding];
  CFErrorRef cfError = NULL;
  SecAccessControlRef enclaveAccess = SecAccessControlCreateWithFlags(kCFAllocatorDefault, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly, kSecAccessControlPrivateKeyUsage, NULL);
  NSDictionary *enclave = @{
    (__bridge id)kSecAttrKeyType : (__bridge id)kSecAttrKeyTypeECSECPrimeRandom,
    (__bridge id)kSecAttrKeySizeInBits : @256,
    (__bridge id)kSecAttrTokenID : (__bridge id)kSecAttrTokenIDSecureEnclave,
    (__bridge id)kSecPrivateKeyAttrs : @{
      (__bridge id)kSecAttrIsPermanent : @YES,
      (__bridge id)kSecAttrApplicationTag : tag,
      (__bridge id)kSecAttrAccessControl : (__bridge_transfer id)enclaveAccess,
    },
  };
  SecKeyRef key = SecKeyCreateRandomKey((__bridge CFDictionaryRef)enclave, &cfError);
  if (key != NULL) {
    *hardware = YES;
    return key;
  }
  NSError *enclaveError = CFBridgingRelease(cfError);
  if (!allowSoftware) {
    if (error) *error = enclaveError;
    return NULL;
  }
  cfError = NULL;
  NSDictionary *software = @{
    (__bridge id)kSecAttrKeyType : (__bridge id)kSecAttrKeyTypeECSECPrimeRandom,
    (__bridge id)kSecAttrKeySizeInBits : @256,
    (__bridge id)kSecPrivateKeyAttrs : @{
      (__bridge id)kSecAttrIsPermanent : @YES,
      (__bridge id)kSecAttrApplicationTag : tag,
      (__bridge id)kSecAttrAccessible : (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    },
  };
  key = SecKeyCreateRandomKey((__bridge CFDictionaryRef)software, &cfError);
  if (key == NULL) {
    if (error) *error = CFBridgingRelease(cfError);
    return NULL;
  }
  *hardware = NO;
  return key;
}

static NSDictionary *AstryxRecordQuery(NSString *ns, NSString *_Nullable label)
{
  NSMutableDictionary *query = [@{(__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword, (__bridge id)kSecAttrService : AstryxService(ns)} mutableCopy];
  if (label != nil) query[(__bridge id)kSecAttrAccount] = label;
  return query;
}

NSDictionary *_Nullable AstryxIdentityRecord(NSString *ns, NSString *label)
{
  NSMutableDictionary *query = [AstryxRecordQuery(ns, label) mutableCopy];
  query[(__bridge id)kSecReturnData] = @YES;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;
  CFTypeRef data = NULL;
  if (SecItemCopyMatching((__bridge CFDictionaryRef)query, &data) != errSecSuccess) return nil;
  NSDictionary *record = [NSJSONSerialization JSONObjectWithData:CFBridgingRelease(data) options:0 error:nil];
  return [record isKindOfClass:NSDictionary.class] ? record : nil;
}

BOOL AstryxIdentityWriteRecord(NSString *ns, NSString *label, NSDictionary *record)
{
  NSData *data = [NSJSONSerialization dataWithJSONObject:record options:0 error:nil];
  if (data == nil) return NO;
  SecItemDelete((__bridge CFDictionaryRef)AstryxRecordQuery(ns, label));
  NSMutableDictionary *item = [AstryxRecordQuery(ns, label) mutableCopy];
  item[(__bridge id)kSecValueData] = data;
  item[(__bridge id)kSecAttrAccessible] = (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly;
  BOOL written = SecItemAdd((__bridge CFDictionaryRef)item, NULL) == errSecSuccess;
  // A new certificate or host binding: the project's connections made with the old one (or none) are dropped.
  AstryxProjectNetworkingIdentityChanged(ns);
  return written;
}

NSArray<NSString *> *AstryxIdentityLabels(NSString *ns)
{
  NSMutableDictionary *query = [AstryxRecordQuery(ns, nil) mutableCopy];
  query[(__bridge id)kSecReturnAttributes] = @YES;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitAll;
  CFTypeRef result = NULL;
  if (SecItemCopyMatching((__bridge CFDictionaryRef)query, &result) != errSecSuccess) return @[];
  NSMutableArray<NSString *> *labels = [NSMutableArray array];
  for (NSDictionary *item in (NSArray *)CFBridgingRelease(result)) {
    NSString *account = item[(__bridge id)kSecAttrAccount];
    if ([account isKindOfClass:NSString.class]) [labels addObject:account];
  }
  [labels sortUsingSelector:@selector(compare:)];
  return labels;
}

static NSData *_Nullable AstryxPublicKeyBytes(SecKeyRef key)
{
  return CFBridgingRelease(SecKeyCopyExternalRepresentation(key, NULL));
}

static NSDictionary *AstryxCertificateQuery(NSString *ns, NSString *label)
{
  return @{(__bridge id)kSecClass : (__bridge id)kSecClassCertificate, (__bridge id)kSecAttrLabel : AstryxTag(ns, label)};
}

NSString *_Nullable AstryxIdentityStoreChain(NSString *ns, NSString *label, NSArray<NSData *> *chain)
{
  SecKeyRef key = AstryxIdentityCopyKey(ns, label);
  if (key == NULL) return @"no-key";
  SecKeyRef publicKey = SecKeyCopyPublicKey(key);
  NSData *expected = publicKey != NULL ? AstryxPublicKeyBytes(publicKey) : nil;
  if (publicKey != NULL) CFRelease(publicKey);
  CFRelease(key);
  if (chain.count == 0) return @"invalid-certificate";
  SecCertificateRef leaf = SecCertificateCreateWithData(NULL, (__bridge CFDataRef)chain[0]);
  if (leaf == NULL) return @"invalid-certificate";
  for (NSUInteger i = 1; i < chain.count; i++) {
    SecCertificateRef intermediate = SecCertificateCreateWithData(NULL, (__bridge CFDataRef)chain[i]);
    if (intermediate == NULL) {
      CFRelease(leaf);
      return @"invalid-certificate";
    }
    CFRelease(intermediate);
  }
  SecKeyRef leafKey = SecCertificateCopyKey(leaf);
  NSData *actual = leafKey != NULL ? AstryxPublicKeyBytes(leafKey) : nil;
  if (leafKey != NULL) CFRelease(leafKey);
  if (expected == nil || actual == nil || ![expected isEqualToData:actual]) {
    CFRelease(leaf);
    return @"key-mismatch";
  }
  SecItemDelete((__bridge CFDictionaryRef)AstryxCertificateQuery(ns, label));
  NSMutableDictionary *item = [AstryxCertificateQuery(ns, label) mutableCopy];
  item[(__bridge id)kSecValueRef] = (__bridge id)leaf;
  item[(__bridge id)kSecAttrAccessible] = (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly;
  OSStatus status = SecItemAdd((__bridge CFDictionaryRef)item, NULL);
  CFRelease(leaf);
  if (status != errSecSuccess && status != errSecDuplicateItem) return @"error";
  NSMutableDictionary *record = [AstryxIdentityRecord(ns, label) ?: @{} mutableCopy];
  NSMutableArray<NSString *> *encoded = [NSMutableArray array];
  for (NSData *der in chain) [encoded addObject:[der base64EncodedStringWithOptions:0]];
  record[@"chain"] = encoded;
  return AstryxIdentityWriteRecord(ns, label, record) ? nil : @"error"; // the write flushes the project's sessions
}

SecIdentityRef _Nullable AstryxIdentityCopyIdentity(NSString *ns, NSString *label)
{
  SecKeyRef key = AstryxIdentityCopyKey(ns, label);
  if (key == NULL) return NULL;
  SecKeyRef publicKey = SecKeyCopyPublicKey(key);
  NSData *expected = publicKey != NULL ? AstryxPublicKeyBytes(publicKey) : nil;
  if (publicKey != NULL) CFRelease(publicKey);
  NSMutableDictionary *keyAttributes = [AstryxKeyQuery(ns, label) mutableCopy];
  keyAttributes[(__bridge id)kSecReturnAttributes] = @YES;
  CFTypeRef attributes = NULL;
  NSData *applicationLabel = nil;
  if (SecItemCopyMatching((__bridge CFDictionaryRef)keyAttributes, &attributes) == errSecSuccess) {
    applicationLabel = ((__bridge NSDictionary *)attributes)[(__bridge id)kSecAttrApplicationLabel];
    applicationLabel = [applicationLabel copy];
    CFRelease(attributes);
  }
  CFRelease(key);
  if (expected == nil) return NULL;
  // The system pairs a key and a certificate with the same public key hash as an identity.
  if (applicationLabel != nil) {
    NSDictionary *query = @{(__bridge id)kSecClass : (__bridge id)kSecClassIdentity, (__bridge id)kSecAttrApplicationLabel : applicationLabel, (__bridge id)kSecReturnRef : @YES};
    CFTypeRef identity = NULL;
    if (SecItemCopyMatching((__bridge CFDictionaryRef)query, &identity) == errSecSuccess) return (SecIdentityRef)identity;
  }
  // Else: every identity of the app, compared by public key.
  NSDictionary *all = @{(__bridge id)kSecClass : (__bridge id)kSecClassIdentity, (__bridge id)kSecReturnRef : @YES, (__bridge id)kSecMatchLimit : (__bridge id)kSecMatchLimitAll};
  CFTypeRef result = NULL;
  if (SecItemCopyMatching((__bridge CFDictionaryRef)all, &result) != errSecSuccess) return NULL;
  SecIdentityRef found = NULL;
  for (id candidate in (__bridge NSArray *)result) {
    SecCertificateRef certificate = NULL;
    if (SecIdentityCopyCertificate((__bridge SecIdentityRef)candidate, &certificate) != errSecSuccess) continue;
    SecKeyRef candidateKey = SecCertificateCopyKey(certificate);
    NSData *bytes = candidateKey != NULL ? AstryxPublicKeyBytes(candidateKey) : nil;
    if (candidateKey != NULL) CFRelease(candidateKey);
    CFRelease(certificate);
    if ([bytes isEqualToData:expected]) {
      found = (SecIdentityRef)CFRetain((__bridge CFTypeRef)candidate);
      break;
    }
  }
  CFRelease(result);
  return found;
}

BOOL AstryxIdentityHostMatches(NSString *host, NSArray<NSString *> *patterns)
{
  NSString *name = host.lowercaseString;
  for (NSString *pattern in patterns) {
    NSString *p = pattern.lowercaseString;
    if ([p hasPrefix:@"*."]) {
      if ([name hasSuffix:[p substringFromIndex:1]] && name.length > p.length - 1) return YES;
    } else if ([name isEqualToString:p]) {
      return YES;
    }
  }
  return NO;
}

/** The label bound to `host` in `ns`, and its intermediates. */
static NSString *_Nullable AstryxLabelForHost(NSString *ns, NSString *host, NSArray<NSData *> *_Nullable *_Nullable intermediates)
{
  // A Preview project's connections present its identity only once the policy allows `client-identity` or the person
  // already consented (a connection cannot ask; W2b).
  if (!AstryxCapabilityGranted(@"client-identity", ns)) return nil;
  if (host.length == 0) return nil;
  for (NSString *label in AstryxIdentityLabels(ns)) {
    NSDictionary *record = AstryxIdentityRecord(ns, label);
    NSArray *hosts = [record[@"hosts"] isKindOfClass:NSArray.class] ? record[@"hosts"] : @[];
    if (!AstryxIdentityHostMatches(host, hosts)) continue;
    if (intermediates) {
      NSMutableArray<NSData *> *rest = [NSMutableArray array];
      NSArray *chain = [record[@"chain"] isKindOfClass:NSArray.class] ? record[@"chain"] : @[];
      for (NSUInteger i = 1; i < chain.count; i++) {
        NSData *der = [[NSData alloc] initWithBase64EncodedString:chain[i] options:0];
        if (der) [rest addObject:der];
      }
      *intermediates = rest;
    }
    return label;
  }
  return nil;
}

static NSArray *AstryxCertificateRefs(NSArray<NSData *> *ders)
{
  NSMutableArray *refs = [NSMutableArray array];
  for (NSData *der in ders) {
    SecCertificateRef certificate = SecCertificateCreateWithData(NULL, (__bridge CFDataRef)der);
    if (certificate != NULL) [refs addObject:(__bridge_transfer id)certificate];
  }
  return refs;
}

BOOL AstryxIdentityPresentsAtHost(NSURL *_Nullable original, NSString *_Nullable host, NSInteger port)
{
  NSString *wanted = original.host.lowercaseString;
  if (wanted.length == 0 || host.length == 0) return NO;
  if (![wanted isEqualToString:host.lowercaseString]) return NO;
  NSInteger originalPort = original.port != nil ? original.port.integerValue : ([original.scheme.lowercaseString isEqualToString:@"https"] ? 443 : 80);
  return port == 0 || port == originalPort;
}

#if ASTRYX_TEST_SEAMS
typedef NSURLCredential *_Nullable (^AstryxIdentityCredentialProvider)(NSString *ns, NSString *host);
static AstryxIdentityCredentialProvider sCredentialProviderForTesting = nil;

void AstryxSetIdentityCredentialProviderForTesting(NSURLCredential *_Nullable (^_Nullable provider)(NSString *ns, NSString *host))
{
  sCredentialProviderForTesting = [provider copy];
}
#endif

NSURLCredential *_Nullable AstryxIdentityCredentialForHost(NSString *ns, NSString *host)
{
#if ASTRYX_TEST_SEAMS
  if (sCredentialProviderForTesting != nil) return sCredentialProviderForTesting(ns, host);
#endif
  NSArray<NSData *> *intermediates = nil;
  NSString *label = AstryxLabelForHost(ns, host, &intermediates);
  if (label == nil) return nil;
  SecIdentityRef identity = AstryxIdentityCopyIdentity(ns, label);
  if (identity == NULL) return nil;
  // nil, not an empty array, without intermediates (CFNetwork reads the first element of a non-nil array).
  NSArray *certificates = intermediates.count > 0 ? AstryxCertificateRefs(intermediates) : nil;
  NSURLCredential *credential = [NSURLCredential credentialWithIdentity:identity certificates:certificates persistence:NSURLCredentialPersistenceNone];
  CFRelease(identity);
  return credential;
}

NSArray *_Nullable AstryxIdentityStreamCertificatesForHost(NSString *ns, NSString *host)
{
  NSArray<NSData *> *intermediates = nil;
  NSString *label = AstryxLabelForHost(ns, host, &intermediates);
  if (label == nil) return nil;
  SecIdentityRef identity = AstryxIdentityCopyIdentity(ns, label);
  if (identity == NULL) return nil;
  NSMutableArray *items = [NSMutableArray arrayWithObject:(__bridge_transfer id)identity];
  [items addObjectsFromArray:AstryxCertificateRefs(intermediates)];
  return items;
}

void AstryxIdentityRemove(NSString *ns, NSString *label)
{
  SecItemDelete((__bridge CFDictionaryRef)AstryxKeyQuery(ns, label));
  SecItemDelete((__bridge CFDictionaryRef)AstryxCertificateQuery(ns, label));
  SecItemDelete((__bridge CFDictionaryRef)AstryxRecordQuery(ns, label));
  AstryxProjectNetworkingIdentityChanged(ns);
}

void AstryxIdentityRemoveAll(NSString *ns)
{
  for (NSString *label in AstryxIdentityLabels(ns)) AstryxIdentityRemove(ns, label);
  SecItemDelete((__bridge CFDictionaryRef)AstryxRecordQuery(ns, nil));
  AstryxProjectNetworkingIdentityChanged(ns);
}

BOOL AstryxIdentityNamespaceMayBindPattern(NSString *ns, NSString *pattern)
{
  return !([ns isEqualToString:@"app"] && [pattern hasPrefix:@"*."]);
}
