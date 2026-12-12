// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSecureStorage: secrets as Keychain generic-password items, one service per namespace
// (`<prefix>.secure.<namespace>`, AstryxStoreIdentifierPrefix, AstryxStorageNamespace), the key as the item's account and the value's
// UTF-8 bytes as its data.
//
// Access: `accessible` picks the item's accessibility class — `afterFirstUnlock` (default:
// kSecAttrAccessibleAfterFirstUnlock, readable by background work once the device has been unlocked since boot) or
// `whenUnlocked` (kSecAttrAccessibleWhenUnlocked); any other value is `unsupported-option`, never a silent default —
// and `thisDeviceOnly` its `…ThisDeviceOnly` variant (never in a backup restored to another device, never synced).
// Version 3: `thisDeviceOnly` defaults to true (device-bound, as Android's values always are); pass false to let a
// secret travel in an encrypted backup. A set updates the existing item in place (SecItemUpdate: value and class) and
// adds it only when there is none, so a failed write never loses the previous secret; an item that carries an access
// control (user presence) is replaced (delete, then add), the only way to change one. Reading a `whenUnlocked` item
// while the device is locked resolves `locked`. The constants report what this device can do (`isUserPresenceAvailable`:
// a passcode is set; `biometry`; `accessibleClasses`), read when the module is first asked.
//
// Limits: none of the module's own. Apple documents no size limit for a Keychain item; it is meant for small secrets
// (tokens, keys), and large data belongs in AstryxStorage. `requireUserPresence` (version 2) stores the item with a
// SecAccessControl of kSecAccessControlUserPresence over the ThisDeviceOnly class: each read waits for Face ID, Touch
// ID or the passcode (`prompt` on getItem names why), resolving `auth-failed` or `cancelled` when it does not pass.
// Not built: biometry-only (no passcode fallback) flags, access groups shared with other apps, iCloud Keychain sync.
#import "AstryxSecureStorage.h"
#import "AstryxLogRedaction.h"
#import "AstryxStorageNamespace.h"

#import <LocalAuthentication/LocalAuthentication.h>
#import <Security/Security.h>
#import <os/log.h>

static const double kModuleVersion = 1;

dispatch_queue_t AstryxSecureQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.secure-storage", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}

static NSString *AstryxKeychainMessage(OSStatus status)
{
  NSString *text = CFBridgingRelease(SecCopyErrorMessageString(status, NULL));
  return text ?: [NSString stringWithFormat:@"Keychain status %d", (int)status];
}

/**
 * The closed reason for a Keychain failure: `locked` while the device is locked; `unavailable` when the app has no
 * Keychain access (errSecMissingEntitlement: a binary signed without an application identifier, such as a simulator
 * build re-signed ad hoc without entitlements); else `error`.
 */
static NSString *AstryxKeychainReason(OSStatus status)
{
  if (status == errSecInteractionNotAllowed) return @"locked";
  if (status == errSecAuthFailed) return @"auth-failed";
  if (status == errSecUserCanceled) return @"cancelled";
  if (status == errSecMissingEntitlement) return @"unavailable";
  return @"error";
}

/** The accessibility classes `accessible` accepts (anything else is `unsupported-option`). */
static NSArray<NSString *> *AstryxAccessibleClasses(void)
{
  return @[ @"afterFirstUnlock", @"whenUnlocked" ];
}

static BOOL AstryxAccessibleKnown(NSString *_Nullable accessible)
{
  return accessible.length == 0 || [AstryxAccessibleClasses() containsObject:accessible];
}

static CFStringRef AstryxAccessibility(NSString *accessible, BOOL thisDeviceOnly)
{
  if ([accessible isEqualToString:@"whenUnlocked"]) return thisDeviceOnly ? kSecAttrAccessibleWhenUnlockedThisDeviceOnly : kSecAttrAccessibleWhenUnlocked;
  return thisDeviceOnly ? kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly : kSecAttrAccessibleAfterFirstUnlock;
}

dispatch_queue_t AstryxSecureStorageServiceQueue(void)
{
  return AstryxSecureQueue();
}

@implementation AstryxSecureStorageService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

- (NSString *)keychainService
{
  return AstryxStoreIdentifier([@"secure." stringByAppendingString:_namespaceProvider()]);
}

- (NSMutableDictionary *)queryForKey:(NSString *_Nullable)key
{
  NSMutableDictionary *query = [@{(__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword, (__bridge id)kSecAttrService : [self keychainService]} mutableCopy];
  if (key != nil) query[(__bridge id)kSecAttrAccount] = key;
  return query;
}

/** Every account (key) under this namespace's service, sorted; nil with `status` set on a Keychain failure. */
- (NSArray<NSString *> *_Nullable)accountsWithStatus:(OSStatus *)status
{
  NSMutableDictionary *query = [self queryForKey:nil];
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitAll;
  query[(__bridge id)kSecReturnAttributes] = @YES;
  CFTypeRef result = NULL;
  *status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &result);
  if (*status == errSecItemNotFound) return @[];
  if (*status != errSecSuccess) return nil;
  NSArray<NSDictionary *> *items = CFBridgingRelease(result);
  NSMutableArray<NSString *> *keys = [NSMutableArray new];
  for (NSDictionary *item in items) {
    NSString *account = item[(__bridge id)kSecAttrAccount];
    if ([account isKindOfClass:NSString.class]) [keys addObject:account];
  }
  [keys sortUsingSelector:@selector(compare:)];
  return keys;
}

- (void)getItem:(AstryxSecureStorageSeamSecureKeyRequest *)request resolve:(void (^)(AstryxSecureStorageSeamSecureValueResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *key = request.key;
  if (key.length == 0) {
    resolve([[AstryxSecureStorageSeamSecureValueResult alloc] initWithStatus:@"error" value:@"" reason:@"invalid-key" message:@"No key"]);
    return;
  }
  NSMutableDictionary *query = [self queryForKey:key];
  query[(__bridge id)kSecReturnData] = @YES;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;
  if (request.prompt.length > 0) {
    // Shown by the system for an item stored with user presence (the read waits for the person on this queue).
    LAContext *context = [LAContext new];
    context.localizedReason = request.prompt;
    query[(__bridge id)kSecUseAuthenticationContext] = context;
  }
  CFTypeRef result = NULL;
  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &result);
  if (status == errSecItemNotFound) {
    resolve([[AstryxSecureStorageSeamSecureValueResult alloc] initWithStatus:@"missing" value:@"" reason:@"" message:@""]);
    return;
  }
  if (status != errSecSuccess) {
    resolve([[AstryxSecureStorageSeamSecureValueResult alloc] initWithStatus:@"error" value:@"" reason:AstryxKeychainReason(status) message:AstryxKeychainMessage(status)]);
    return;
  }
  NSData *data = CFBridgingRelease(result);
  NSString *value = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] ?: @"";
  resolve([[AstryxSecureStorageSeamSecureValueResult alloc] initWithStatus:@"found" value:value reason:@"" message:@""]);
}

- (void)setItem:(AstryxSecureStorageSeamSecureSetRequest *)request resolve:(void (^)(AstryxSecureStorageSeamSecureWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *key = request.key;
  NSString *value = request.value;
  if (key.length == 0 || value == nil) {
    resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:@"invalid-key" message:@"A key and a string value are required"]);
    return;
  }
  if (!AstryxAccessibleKnown(request.accessible)) {
    resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:@"unsupported-option" message:@"accessible: afterFirstUnlock or whenUnlocked"]);
    return;
  }
  NSData *data = [value dataUsingEncoding:NSUTF8StringEncoding];
  BOOL thisDeviceOnly = (request.thisDeviceOnly != nil ? request.thisDeviceOnly.boolValue : YES);
  BOOL userPresence = request.requireUserPresence.boolValue;
  if (!userPresence) {
    // Update in place first: the previous secret stays if the write fails. An item with an access control (user
    // presence) cannot take a plain class this way (the update needs its authentication), so it is replaced below.
    NSDictionary *changes = @{(__bridge id)kSecValueData : data, (__bridge id)kSecAttrAccessible : (__bridge id)AstryxAccessibility(request.accessible, thisDeviceOnly)};
    NSMutableDictionary *existing = [self queryForKey:key];
    LAContext *noInteraction = [LAContext new];
    noInteraction.interactionNotAllowed = YES;
    existing[(__bridge id)kSecUseAuthenticationContext] = noInteraction;
    OSStatus updated = SecItemUpdate((__bridge CFDictionaryRef)existing, (__bridge CFDictionaryRef)changes);
    if (updated == errSecSuccess) {
      resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
      return;
    }
    if (updated != errSecItemNotFound && updated != errSecInteractionNotAllowed && updated != errSecAuthFailed) {
      os_log_error(os_log_create("org.astryx.platform", "secure-storage"), "setItem update failed: %d", (int)updated);
      resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:AstryxKeychainReason(updated) message:AstryxKeychainMessage(updated)]);
      return;
    }
  }
  SecItemDelete((__bridge CFDictionaryRef)[self queryForKey:key]);
  NSMutableDictionary *item = [self queryForKey:key];
  item[(__bridge id)kSecValueData] = data;
  if (userPresence) {
    // User presence binds the item to this device (ThisDeviceOnly accessibility is required with an access control).
    CFErrorRef accessError = NULL;
    SecAccessControlRef access = SecAccessControlCreateWithFlags(kCFAllocatorDefault, AstryxAccessibility(request.accessible, YES), kSecAccessControlUserPresence, &accessError);
    if (access == NULL) {
      NSError *error = CFBridgingRelease(accessError);
      resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:@"error" message:AstryxResultText(error.localizedDescription ?: @"No access control")]);
      return;
    }
    item[(__bridge id)kSecAttrAccessControl] = CFBridgingRelease(access);
  } else {
    item[(__bridge id)kSecAttrAccessible] = (__bridge id)AstryxAccessibility(request.accessible, thisDeviceOnly);
  }
  OSStatus status = SecItemAdd((__bridge CFDictionaryRef)item, NULL);
  if (status != errSecSuccess) {
    os_log_error(os_log_create("org.astryx.platform", "secure-storage"), "setItem failed: %d", (int)status);
    resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:AstryxKeychainReason(status) message:AstryxKeychainMessage(status)]);
    return;
  }
  resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
}

- (void)removeItem:(AstryxSecureStorageSeamSecureKeyRequest *)request resolve:(void (^)(AstryxSecureStorageSeamSecureWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *key = request.key;
  if (key.length == 0) {
    resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:@"invalid-key" message:@"No key"]);
    return;
  }
  OSStatus status = SecItemDelete((__bridge CFDictionaryRef)[self queryForKey:key]);
  if (status != errSecSuccess && status != errSecItemNotFound) {
    resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:AstryxKeychainReason(status) message:AstryxKeychainMessage(status)]);
    return;
  }
  resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
}

- (void)getAllKeys:(AstryxSecureStorageSeamSecureListRequest *)request resolve:(void (^)(AstryxSecureStorageSeamSecureKeysResult *value))resolve reject:(AstryxSeamReject)reject
{
  OSStatus status = errSecSuccess;
  NSArray<NSString *> *keys = [self accountsWithStatus:&status];
  if (keys == nil) {
    resolve([[AstryxSecureStorageSeamSecureKeysResult alloc] initWithStatus:@"error" keys:@[] reason:AstryxKeychainReason(status) message:AstryxKeychainMessage(status)]);
    return;
  }
  NSString *prefix = request.prefix;
  if (prefix.length > 0) keys = [keys filteredArrayUsingPredicate:[NSPredicate predicateWithFormat:@"SELF BEGINSWITH %@", prefix]];
  resolve([[AstryxSecureStorageSeamSecureKeysResult alloc] initWithStatus:@"ok" keys:keys reason:@"" message:@""]);
}

- (void)clear:(AstryxSecureStorageSeamSecureListRequest *)request resolve:(void (^)(AstryxSecureStorageSeamSecureWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *prefix = request.prefix;
  OSStatus status = errSecSuccess;
  if (prefix.length == 0) {
    status = SecItemDelete((__bridge CFDictionaryRef)[self queryForKey:nil]);
  } else {
    NSArray<NSString *> *keys = [self accountsWithStatus:&status];
    for (NSString *key in keys ?: @[]) {
      if ([key hasPrefix:prefix]) SecItemDelete((__bridge CFDictionaryRef)[self queryForKey:key]);
    }
  }
  if (status != errSecSuccess && status != errSecItemNotFound) {
    resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"error" reason:AstryxKeychainReason(status) message:AstryxKeychainMessage(status)]);
    return;
  }
  resolve([[AstryxSecureStorageSeamSecureWriteResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
}

- (AstryxSecureStorageSeamConstants *)constants
{
  // What this device can do, read once when the module is first asked (LAContext is cheap; no UI).
  static BOOL userPresence;
  static NSString *biometry;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    LAContext *context = [LAContext new];
    userPresence = [context canEvaluatePolicy:LAPolicyDeviceOwnerAuthentication error:nil];
    [context canEvaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics error:nil];
    switch (context.biometryType) {
      case LABiometryTypeFaceID: biometry = @"faceID"; break;
      case LABiometryTypeTouchID: biometry = @"touchID"; break;
      default:
        if (@available(iOS 17.0, *)) {
          if (context.biometryType == LABiometryTypeOpticID) { biometry = @"opticID"; break; }
        }
        biometry = @"none";
    }
  });
  return [[AstryxSecureStorageSeamConstants alloc] initWithVersion:kModuleVersion isUserPresenceAvailable:@(userPresence) accessibleClasses:AstryxAccessibleClasses() biometry:biometry];
}

@end
