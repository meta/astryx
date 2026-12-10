// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStorage: an async string key-value store kept as files, one namespace per runtime (AstryxStorageNamespace).
//
// Layout: `<Application Support>/AstryxStorage/<namespace>/<sha256(key)>.value` holds the value's UTF-8 bytes and
// `….key` the key itself (so any key works as a file name and `getAllKeys` reads only the small key files). Every write
// is atomic (a temporary file renamed into place). Application Support is kept across launches and included in the
// device backup, as app data should be; the files take iOS's default data protection (readable after the first unlock).
//
// Limits: none of the module's own. A value is bounded by the volume's free space (`getInfo().availableBytes`, the
// "important" capacity iOS reports for the app) and by memory, since a value crosses into JavaScript as one string.
// All work runs on one serial queue shared by every runtime's instance, so two runtimes never race on a file.
#import "../AstryxPlatformRegistry.h"
#import "AstryxBackup.h"
#import "AstryxStorage.h"
#import "AstryxLogRedaction.h"
#import "AstryxStorageNamespace.h"
#import "AstryxPlatformRegistry.h"
#import "AstryxProjectNetworking.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxFilesCache.h"

#import <Security/Security.h>
#import <os/log.h>

static const double kModuleVersion = 1;

dispatch_queue_t AstryxStorageQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("org.astryx.platform.storage", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}

static os_log_t AstryxStorageLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "storage");
  });
  return log;
}

static AstryxStorageSeamWriteResult *AstryxStorageFailure(NSString *reason, NSString *message)
{
  return [[AstryxStorageSeamWriteResult alloc] initWithStatus:@"error" reason:reason message:message ?: @""];
}

static AstryxStorageSeamWriteResult *AstryxStorageWriteOk(void)
{
  return [[AstryxStorageSeamWriteResult alloc] initWithStatus:@"ok" reason:@"" message:@""];
}

dispatch_queue_t AstryxStorageServiceQueue(void)
{
  return AstryxStorageQueue();
}

/** `no-space` for a full volume, else `io`. */
static NSString *AstryxStorageReason(NSError *error)
{
  if ([error.domain isEqualToString:NSCocoaErrorDomain] && error.code == NSFileWriteOutOfSpaceError) return @"no-space";
  NSError *underlying = error.userInfo[NSUnderlyingErrorKey];
  if ([underlying.domain isEqualToString:NSPOSIXErrorDomain] && underlying.code == ENOSPC) return @"no-space";
  return @"io";
}

@implementation AstryxStorageService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

- (NSString *)namespaceName
{
  return _namespaceProvider();
}

- (NSURL *)directory
{
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  return [[support URLByAppendingPathComponent:@"AstryxStorage" isDirectory:YES] URLByAppendingPathComponent:[self namespaceName] isDirectory:YES];
}

- (BOOL)ensureDirectory:(NSError **)error
{
  if (![NSFileManager.defaultManager createDirectoryAtURL:[self directory] withIntermediateDirectories:YES attributes:nil error:error]) return NO;
  // The app's backup policy (AstryxBackup.h): under `none` the store's container is excluded from backup as it is made
  // (the start pass marks `Library` too; this covers a container made before it ran).
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  AstryxBackupMarkExcluded([support URLByAppendingPathComponent:@"AstryxStorage" isDirectory:YES], AstryxBackupPolicyFromInfoPlist());
  return YES;
}

- (NSURL *)fileForKey:(NSString *)key extension:(NSString *)extension
{
  return [[self directory] URLByAppendingPathComponent:[AstryxSHA256Hex(key) stringByAppendingPathExtension:extension] isDirectory:NO];
}

/** Every stored key (the `.key` files' contents), optionally only those with `prefix`. */
- (NSArray<NSString *> *)keysWithPrefix:(NSString *)prefix
{
  NSArray<NSURL *> *files = [NSFileManager.defaultManager contentsOfDirectoryAtURL:[self directory] includingPropertiesForKeys:nil options:NSDirectoryEnumerationSkipsHiddenFiles error:nil] ?: @[];
  NSMutableArray<NSString *> *keys = [NSMutableArray new];
  for (NSURL *file in files) {
    if (![file.pathExtension isEqualToString:@"key"]) continue;
    NSString *key = [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil];
    if (key == nil) continue;
    if (prefix.length > 0 && ![key hasPrefix:prefix]) continue;
    [keys addObject:key];
  }
  [keys sortUsingSelector:@selector(compare:)];
  return keys;
}

- (void)getItem:(AstryxStorageSeamKeyRequest *)request resolve:(void (^)(AstryxStorageSeamValueResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *key = request.key;
  if (key.length == 0) {
    resolve([[AstryxStorageSeamValueResult alloc] initWithStatus:@"error" value:@"" reason:@"invalid-key" message:@"No key"]);
    return;
  }
  NSURL *file = [self fileForKey:key extension:@"value"];
  if (![NSFileManager.defaultManager fileExistsAtPath:file.path]) {
    resolve([[AstryxStorageSeamValueResult alloc] initWithStatus:@"missing" value:@"" reason:@"" message:@""]);
    return;
  }
  NSError *error = nil;
  NSString *value = [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:&error];
  if (value == nil) {
    resolve([[AstryxStorageSeamValueResult alloc] initWithStatus:@"error" value:@"" reason:@"io" message:AstryxResultText(error.localizedDescription ?: @"Unreadable value")]);
    return;
  }
  resolve([[AstryxStorageSeamValueResult alloc] initWithStatus:@"found" value:value reason:@"" message:@""]);
}

- (void)setItem:(AstryxStorageSeamSetRequest *)request resolve:(void (^)(AstryxStorageSeamWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *key = request.key;
  NSString *value = request.value;
  if (key.length == 0 || value == nil) {
    resolve(AstryxStorageFailure(@"invalid-key", @"A key and a string value are required"));
    return;
  }
  NSError *error = nil;
  if (![self ensureDirectory:&error] ||
      ![[value dataUsingEncoding:NSUTF8StringEncoding] writeToURL:[self fileForKey:key extension:@"value"] options:NSDataWritingAtomic error:&error] ||
      ![[key dataUsingEncoding:NSUTF8StringEncoding] writeToURL:[self fileForKey:key extension:@"key"] options:NSDataWritingAtomic error:&error]) {
    os_log_error(AstryxStorageLog(), "setItem failed: %{public}@", error.localizedDescription);
    resolve(AstryxStorageFailure(AstryxStorageReason(error), AstryxResultText(error.localizedDescription)));
    return;
  }
  resolve(AstryxStorageWriteOk());
}

- (void)removeItem:(AstryxStorageSeamKeyRequest *)request resolve:(void (^)(AstryxStorageSeamWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *key = request.key;
  if (key.length == 0) {
    resolve(AstryxStorageFailure(@"invalid-key", @"No key"));
    return;
  }
  [NSFileManager.defaultManager removeItemAtURL:[self fileForKey:key extension:@"value"] error:nil];
  [NSFileManager.defaultManager removeItemAtURL:[self fileForKey:key extension:@"key"] error:nil];
  resolve(AstryxStorageWriteOk());
}

- (void)getAllKeys:(AstryxStorageSeamListRequest *)request resolve:(void (^)(AstryxStorageSeamKeysResult *value))resolve reject:(AstryxSeamReject)reject
{
  resolve([[AstryxStorageSeamKeysResult alloc] initWithStatus:@"ok" keys:[self keysWithPrefix:request.prefix] reason:@"" message:@""]);
}

- (void)clear:(AstryxStorageSeamListRequest *)request resolve:(void (^)(AstryxStorageSeamWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *prefix = request.prefix;
  if (prefix.length == 0) {
    NSError *error = nil;
    NSURL *directory = [self directory];
    if ([NSFileManager.defaultManager fileExistsAtPath:directory.path] && ![NSFileManager.defaultManager removeItemAtURL:directory error:&error]) {
      resolve(AstryxStorageFailure(@"io", AstryxResultText(error.localizedDescription)));
      return;
    }
  } else {
    for (NSString *key in [self keysWithPrefix:prefix]) {
      [NSFileManager.defaultManager removeItemAtURL:[self fileForKey:key extension:@"value"] error:nil];
      [NSFileManager.defaultManager removeItemAtURL:[self fileForKey:key extension:@"key"] error:nil];
    }
  }
  resolve(AstryxStorageWriteOk());
}

- (void)clearProjectData:(AstryxStorageSeamProjectDataRequest *)request resolve:(void (^)(AstryxStorageSeamProjectDataResult *value))resolve reject:(AstryxSeamReject)reject
{
  if (![[self namespaceName] isEqualToString:@"app"]) {
    resolve([[AstryxStorageSeamProjectDataResult alloc] initWithStatus:@"error" namespaceField:@"" isWebDataCleared:nil reason:@"not-allowed" message:@"Only the app's runtime removes a project's data"]);
    return;
  }
  NSURL *url = [NSURL URLWithString:request.bundleUrl ?: @""];
  NSString *ns = url != nil && url.scheme.length > 0 ? AstryxStorageNamespaceLookup(url) : @"app";
  if ([ns isEqualToString:@"app"]) {
    resolve([[AstryxStorageSeamProjectDataResult alloc] initWithStatus:@"error" namespaceField:@"" isWebDataCleared:nil reason:@"not-allowed" message:@"That URL is the app's own bundle (or not a URL)"]);
    return;
  }
  NSFileManager *files = NSFileManager.defaultManager;
  NSURL *support = [files URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  NSURL *caches = [files URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  // AstryxStorage values, the AstryxFiles cache (the same layout those modules use), the project's Keychain service,
  // then its HTTP and web view state.
  [files removeItemAtURL:[[support URLByAppendingPathComponent:@"AstryxStorage" isDirectory:YES] URLByAppendingPathComponent:ns isDirectory:YES] error:nil];
  // The cache's clear generation first (AstryxFilesCache.h): a picture still being made for the project is dropped.
  AstryxFilesBumpCacheGeneration(ns);
  [files removeItemAtURL:[[caches URLByAppendingPathComponent:@"AstryxFiles" isDirectory:YES] URLByAppendingPathComponent:ns isDirectory:YES] error:nil];
  NSDictionary *secrets = @{(__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword, (__bridge id)kSecAttrService : [@"org.astryx.exploration.secure." stringByAppendingString:ns]};
  SecItemDelete((__bridge CFDictionaryRef)secrets);
  AstryxIdentityRemoveAll(ns);
  // Every other package's stores for the namespace (the Preview package's caches and remembered consent answers, …),
  // through core's registry.
  [AstryxPlatformRegistry.shared clearNamespace:ns];
  // Everything synchronous is gone; the web view data store goes asynchronously (WebKit, main queue): the promise
  // resolves from its completion, or after 5 s (Android's cap, preview/AstryxProjectData.kt), whichever comes first —
  // never from this queue at once, so "delete, then open the same project" does not race the removal. The
  // result stays `ok` (the project's files are gone); `isWebDataCleared` is NO when WebKit refused
  // (a web view of the project still alive) or the wait timed out — the typed partial outcome, `message` stays the
  // failure field (D1). Both paths run on the main queue, so the guard needs no lock; the storage queue is not held
  // meanwhile.
  __block BOOL settled = NO;
  void (^settle)(NSString *_Nullable) = ^(NSString *_Nullable note) {
    if (settled) return;
    settled = YES;
    if (note != nil) os_log_info(AstryxStorageLog(), "clearProjectData %{public}@: %{public}@", ns, note);
    resolve([[AstryxStorageSeamProjectDataResult alloc] initWithStatus:@"ok" namespaceField:ns isWebDataCleared:@(note == nil) reason:@"" message:@""]);
  };
  AstryxClearNetworkStateForNamespaceWithCompletion(ns, settle);
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(5 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    settle(@"web view data removal timed out");
  });
}

// `usedBytes` is the bytes on disk of every (non-hidden) file in the namespace's directory, values and keys alike — what
// `clear` frees; `keyCount` the `.key` files. Android and the engine count the same files.
- (void)getInfo:(AstryxStorageSeamInfoRequest *)request resolve:(void (^)(AstryxStorageSeamInfoResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSArray<NSURL *> *files = [NSFileManager.defaultManager contentsOfDirectoryAtURL:[self directory] includingPropertiesForKeys:@[ NSURLFileSizeKey ] options:NSDirectoryEnumerationSkipsHiddenFiles error:nil] ?: @[];
  double used = 0;
  double count = 0;
  for (NSURL *file in files) {
    if ([file.pathExtension isEqualToString:@"key"]) count += 1;
    NSNumber *size = nil;
    [file getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
    used += size.doubleValue;
  }
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  NSNumber *available = nil;
  [support getResourceValue:&available forKey:NSURLVolumeAvailableCapacityForImportantUsageKey error:nil];
  resolve([[AstryxStorageSeamInfoResult alloc] initWithStatus:@"ok" namespaceField:[self namespaceName] keyCount:count usedBytes:used availableBytes:available != nil ? available.doubleValue : -1 reason:@"" message:@""]);
}

- (AstryxStorageSeamConstants *)constants
{
  return [[AstryxStorageSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end
