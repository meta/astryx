// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebDataService: AstryxWebData's work behind its engine-neutral seam protocol (AstryxWebDataModule), with no
// React Native dependency; the Turbo Native Module (AstryxWebData.mm) holds one and forwards to it. The runtime's
// shared web data and how long it lives (src/specs/web/NativeAstryxWebData.ts;
// docs/architecture/web-storage-policy.md). The iOS twin of android/…/web/AstryxWebDataModule.kt.
//
// - `clear` (version 2, web view revision 9; docs/architecture/web-storage-policy.md §2.6): the calling runtime's PAGE
//   store emptied now — the app's page store (`AstryxPageDataStoreIdentifier`, iOS 17+: a data store by identifier,
//   apart from the default store whose cookies are the shared NSHTTPCookieStorage, the app's `fetch` jar) of every
//   website data type, plus the default store of every type BUT cookies (what pages left there before revision 9, and
//   what the fallback's pages leave); or a namespaced runtime's store by identifier (iOS 17+; before 17 a project's views
//   use non-persistent stores: nothing to clear). Since the distant past, on the main queue; the result follows WebKit's
//   completion. Ephemeral views (a non-persistent store of their own) are not touched. Version 1 emptied the default
//   store whole, cookies included, which signed a cookie-based `fetch` session out. Before iOS 17 (the fallback) the
//   app's pages run in the default store with no page storage and the clear is the default store minus cookies, logged
//   once.
// - `clear` in the app's runtime (version 3; docs/architecture/http-cache-policy.md): also the runtime's network caches,
//   beside the store — NSURLCache.sharedURLCache (React Native's fetch, XMLHttpRequest and image downloads, AstryxFiles'
//   app downloads) and React Native's decoded-image memory cache (the ImageLoader module's `imageCache`), bounded at 5 s
//   (AstryxClearAppCaches, AstryxProjectNetworking.mm) — and the result says what it emptied (`isHttpCacheCleared`,
//   `isImageCacheCleared`). The explicit clear only: the lifetime rule's clear stays the store's.
// - `setPolicy({clearsWhenLastViewCloses})`: per namespace (AstryxWebDataLifetime, pure and XCTest-covered): AstryxWebView
//   reports every shared-store view coming up and going; under the policy the first view up writes a pending mark
//   (Application Support/AstryxWebData/pending/<namespace>, backed up with the rest so a restored container is swept
//   too), the last one to go schedules the clear for the next main-queue turn (a view replaced in the same frame, as a
//   `key` change does, clears nothing), and a clear that ends with no view up removes the mark.
// - The start sweep: at UIApplicationDidFinishLaunching (+load registers; Android's AstryxWebStartup is the twin) every
//   namespace with a pending mark and no view up is cleared before any page could show, whether or not JavaScript sets
//   the policy again in this process; `setPolicy` on sweeps the same way, for a host where the notification never came.
#import "AstryxWebDataService.h"
#import "AstryxWebData.h"
#import <AstryxPlatform/AstryxBackup.h>
#import <AstryxPlatform/AstryxLogRedaction.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <os/log.h>

static const double kModuleVersion = 1;

static os_log_t AstryxWebDataLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "web");
  });
  return log;
}

#pragma mark - The lifetime rule (pure)

@implementation AstryxWebDataLifetime {
  NSMutableDictionary<NSString *, NSNumber *> *_live;
  NSMutableSet<NSString *> *_policyOn;
  NSMutableSet<NSString *> *_marked;
  NSMutableDictionary<NSString *, NSNumber *> *_generation;
}

- (instancetype)init
{
  if (self = [super init]) {
    _live = [NSMutableDictionary new];
    _policyOn = [NSMutableSet new];
    _marked = [NSMutableSet new];
    _generation = [NSMutableDictionary new];
    _schedule = ^(dispatch_block_t block) {
      block();
    };
    _clear = ^(NSString *ns, void (^done)(NSString *_Nullable)) {
      done(nil);
    };
    _mark = ^(NSString *ns, BOOL pending) {
    };
  }
  return self;
}

- (void)setPolicy:(BOOL)clearsWhenLastViewCloses forNamespace:(NSString *)ns
{
  if (clearsWhenLastViewCloses) {
    [_policyOn addObject:ns];
    // A view already up: the mark goes down now, as it would have at its opening.
    if ([self liveViewsInNamespace:ns] > 0) [self markNamespace:ns pending:YES];
  } else {
    [_policyOn removeObject:ns];
    // Policy off: no start sweep either (a view still up is the app's choice to keep), so the mark comes up.
    [self markNamespace:ns pending:NO];
  }
}

- (BOOL)policyForNamespace:(NSString *)ns
{
  return [_policyOn containsObject:ns];
}

- (NSUInteger)liveViewsInNamespace:(NSString *)ns
{
  return _live[ns].unsignedIntegerValue;
}

- (void)markNamespace:(NSString *)ns pending:(BOOL)pending
{
  if (pending == [_marked containsObject:ns]) return;
  if (pending) [_marked addObject:ns];
  else [_marked removeObject:ns];
  _mark(ns, pending);
}

- (void)viewOpenedInNamespace:(NSString *)ns
{
  NSUInteger count = [self liveViewsInNamespace:ns] + 1;
  _live[ns] = @(count);
  // A reopening before a scheduled clear ran cancels it (the generation moved on).
  _generation[ns] = @(_generation[ns].unsignedIntegerValue + 1);
  if ([self policyForNamespace:ns]) [self markNamespace:ns pending:YES];
}

- (void)viewClosedInNamespace:(NSString *)ns
{
  NSUInteger count = [self liveViewsInNamespace:ns];
  if (count == 0) return;
  count -= 1;
  if (count == 0) [_live removeObjectForKey:ns];
  else _live[ns] = @(count);
  if (count > 0 || ![self policyForNamespace:ns]) return;
  NSUInteger generation = _generation[ns].unsignedIntegerValue + 1;
  _generation[ns] = @(generation);
  __weak AstryxWebDataLifetime *weakSelf = self;
  _schedule(^{
    AstryxWebDataLifetime *strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_generation[ns].unsignedIntegerValue != generation) return;
    if ([strongSelf liveViewsInNamespace:ns] > 0) return;
    [strongSelf clearNamespace:ns completion:^(NSString *_Nullable error) {
      if (error != nil) os_log_error(AstryxWebDataLog(), "web data of %{public}@ not cleared after its last view: %{public}@", ns, AstryxLogText(error));
    }];
  });
}

- (void)clearNamespace:(NSString *)ns completion:(void (^)(NSString *_Nullable))completion
{
  __weak AstryxWebDataLifetime *weakSelf = self;
  _clear(ns, ^(NSString *_Nullable error) {
    AstryxWebDataLifetime *strongSelf = weakSelf;
    // Emptied with no view up: nothing of a page is left for the next start to sweep.
    if (strongSelf != nil && error == nil && [strongSelf liveViewsInNamespace:ns] == 0) [strongSelf markNamespace:ns pending:NO];
    completion(error);
  });
}

- (void)sweepPending:(NSArray<NSString *> *)pending
{
  for (NSString *ns in pending) {
    if ([self liveViewsInNamespace:ns] > 0) continue;
    [_marked addObject:ns];
    [self clearNamespace:ns completion:^(NSString *_Nullable error) {
      if (error != nil) os_log_error(AstryxWebDataLog(), "web data of %{public}@ not cleared at start: %{public}@", ns, AstryxLogText(error));
    }];
  }
}

@end

#pragma mark - The real effects

/** `Application Support/AstryxWebData/pending/`: one file per namespace whose process may have ended with a view open. */
static NSURL *AstryxWebDataPendingDirectory(void)
{
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  return [[support URLByAppendingPathComponent:@"AstryxWebData" isDirectory:YES] URLByAppendingPathComponent:@"pending" isDirectory:YES];
}

/** A namespace is `app` or `ns-<16 hex>`: a safe file name; anything else is refused. */
static BOOL AstryxWebDataNamespaceIsFileName(NSString *ns)
{
  if (ns.length == 0 || ns.length > 64) return NO;
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyz0123456789-"];
  return [ns rangeOfCharacterFromSet:allowed.invertedSet].location == NSNotFound;
}

NSArray<NSString *> *AstryxWebDataPendingNamespaces(void)
{
  NSArray<NSURL *> *files = [NSFileManager.defaultManager contentsOfDirectoryAtURL:AstryxWebDataPendingDirectory() includingPropertiesForKeys:nil options:0 error:nil];
  NSMutableArray<NSString *> *names = [NSMutableArray array];
  for (NSURL *file in files) {
    if (AstryxWebDataNamespaceIsFileName(file.lastPathComponent)) [names addObject:file.lastPathComponent];
  }
  return names;
}

static void AstryxWebDataWriteMark(NSString *ns, BOOL pending)
{
  if (!AstryxWebDataNamespaceIsFileName(ns)) return;
  NSURL *directory = AstryxWebDataPendingDirectory();
  NSURL *file = [directory URLByAppendingPathComponent:ns isDirectory:NO];
  if (pending) {
    [NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:nil];
    // The app's backup policy (AstryxBackup.h): under `none` the marks' container is excluded from backup as it is made.
    AstryxBackupMarkExcluded([directory URLByDeletingLastPathComponent], AstryxBackupPolicyFromInfoPlist());
    [[NSData data] writeToURL:file atomically:YES];
  } else {
    [NSFileManager.defaultManager removeItemAtURL:file error:nil];
  }
}

BOOL AstryxWebPageStoreFallback(NSString *_Nullable ns, BOOL ephemeral)
{
  return ns == nil && !ephemeral && !AstryxPageDataStoreSupported();
}

void AstryxWebPageStoreLogFallbackOnce(void)
{
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    os_log(AstryxWebDataLog(), "web pages: this iOS has no data store by identifier (before 17): the app's web pages run in the default store with no page storage, and AstryxWebData clears that store's storage and caches (shared with any other WKWebView of the app) but never its cookies (the app's own network jar)");
  });
}

/** Every website data type but cookies: the default store's clear never touches the shared NSHTTPCookieStorage. */
static NSSet<NSString *> *AstryxWebDataTypesWithoutCookies(void)
{
  NSMutableSet<NSString *> *types = [WKWebsiteDataStore.allWebsiteDataTypes mutableCopy];
  [types removeObject:WKWebsiteDataTypeCookies];
  return types;
}

/** The namespace's page store emptied (every data type, since the distant past); `done` on the main queue. */
static void AstryxWebDataClearStore(NSString *ns, void (^done)(NSString *_Nullable error))
{
  dispatch_async(dispatch_get_main_queue(), ^{
    NSSet<NSString *> *types = WKWebsiteDataStore.allWebsiteDataTypes;
    NSDate *since = NSDate.distantPast;
    if ([ns isEqualToString:@"app"]) {
      // Version 2: the default store of every type but cookies (pages before revision 9, and the fallback's pages, wrote
      // there; its cookies are the app's fetch jar), then the page store whole where this iOS has it.
      [WKWebsiteDataStore.defaultDataStore removeDataOfTypes:AstryxWebDataTypesWithoutCookies() modifiedSince:since completionHandler:^{
        if (@available(iOS 17.0, *)) {
          NSUUID *identifier = AstryxPageDataStoreIdentifier();
          // Only a store that exists is touched (making one for the removal would create what it then empties).
          [WKWebsiteDataStore fetchAllDataStoreIdentifiers:^(NSArray<NSUUID *> *identifiers) {
            if (![identifiers containsObject:identifier]) {
              done(nil);
              return;
            }
            [[WKWebsiteDataStore dataStoreForIdentifier:identifier] removeDataOfTypes:types modifiedSince:since completionHandler:^{
              done(nil);
            }];
          }];
          return;
        }
        AstryxWebPageStoreLogFallbackOnce();
        done(nil);
      }];
      return;
    }
    if (@available(iOS 17.0, *)) {
      NSUUID *identifier = AstryxWebsiteDataStoreIdentifier(ns);
      if (identifier == nil) {
        done(@"The runtime has no web data store");
        return;
      }
      // WebKit sets itself up when its first object is made (AstryxProjectNetworking.mm): the default store first, and
      // only a store that exists is touched (making one for the removal would create what it then empties).
      (void)[WKWebsiteDataStore defaultDataStore];
      [WKWebsiteDataStore fetchAllDataStoreIdentifiers:^(NSArray<NSUUID *> *identifiers) {
        if (![identifiers containsObject:identifier]) {
          done(nil);
          return;
        }
        [[WKWebsiteDataStore dataStoreForIdentifier:identifier] removeDataOfTypes:types modifiedSince:since completionHandler:^{
          done(nil);
        }];
      }];
      return;
    }
    // Before iOS 17 a project's web views use non-persistent stores: nothing is kept between views.
    done(nil);
  });
}

AstryxWebDataLifetime *AstryxWebDataSharedLifetime(void)
{
  static AstryxWebDataLifetime *shared;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    shared = [AstryxWebDataLifetime new];
    shared.schedule = ^(dispatch_block_t block) {
      dispatch_async(dispatch_get_main_queue(), block);
    };
    shared.clear = ^(NSString *ns, void (^done)(NSString *_Nullable)) {
      AstryxWebDataClearStore(ns, done);
    };
    shared.mark = ^(NSString *ns, BOOL pending) {
      AstryxWebDataWriteMark(ns, pending);
    };
  });
  return shared;
}

void AstryxWebDataViewOpened(NSString *ns)
{
  [AstryxWebDataSharedLifetime() viewOpenedInNamespace:ns ?: @"app"];
}

void AstryxWebDataViewClosed(NSString *ns)
{
  [AstryxWebDataSharedLifetime() viewClosedInNamespace:ns ?: @"app"];
}

static void AstryxWebDataSweepAtStart(void)
{
  NSArray<NSString *> *pending = AstryxWebDataPendingNamespaces();
  if (pending.count == 0) return;
  os_log_info(AstryxWebDataLog(), "web data start sweep: %lu runtime(s) ended with a shared-store web view open", (unsigned long)pending.count);
  [AstryxWebDataSharedLifetime() sweepPending:pending];
}

#pragma mark - The start hook

/** The start sweep's registration (a class of its own: React Native's module registration owns the module's +load). */
@interface AstryxWebDataStartup : NSObject
@end

@implementation AstryxWebDataStartup

+ (void)load
{
  // The start sweep, once the app has launched and before the engine mounts anything (a page could show only after
  // the JavaScript bundle ran); nothing happens for an app whose marks are clean.
  [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationDidFinishLaunchingNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
    AstryxWebDataSweepAtStart();
  }];
}

@end

#pragma mark - The service

static AstryxWebDataSeamResult *AstryxWebDataSeamResultMake(NSString *status, NSString *reason, NSString *message, NSNumber *_Nullable http, NSNumber *_Nullable images)
{
  return [[AstryxWebDataSeamResult alloc] initWithStatus:status reason:reason ?: @"" message:message ?: @"" isHttpCacheCleared:http isImageCacheCleared:images];
}

/** How long `clear`'s network-cache part (version 3) may take before what is still running reads as not emptied. */
static const NSTimeInterval kAstryxWebDataCacheBound = 5;

@implementation AstryxWebDataService {
  NSString * (^_namespaceProvider)(void);
  id _Nullable (^_imageLoaderProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider imageLoaderProvider:(id _Nullable (^)(void))imageLoaderProvider
{
  if (self = [super init]) {
    _namespaceProvider = [namespaceProvider copy];
    _imageLoaderProvider = [imageLoaderProvider copy];
  }
  return self;
}

- (AstryxWebDataSeamConstants *)constants
{
  return [[AstryxWebDataSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (void)clear:(AstryxWebDataSeamClearRequest *)request resolve:(void (^)(AstryxWebDataSeamResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  // Version 3: in the app's runtime the explicit clear (sign-out) also empties the runtime's network caches — the HTTP
  // cache its fetch, XMLHttpRequest, image downloads and AstryxFiles share, and the engine's decoded-image memory cache
  // (AstryxClearAppCaches, bounded) — beside the shared store, and says what it emptied. The policy's automatic clear
  // (the lifetime rule) stays the store's alone; a namespaced runtime's caches go with its data (clearProjectData).
  BOOL app = [ns isEqualToString:@"app"];
  id imageLoader = app ? _imageLoaderProvider() : nil;
  // The lifetime rule is main-thread state (AstryxWebView reports from the main thread); both parts report there.
  dispatch_async(dispatch_get_main_queue(), ^{
    __block NSInteger pending = app ? 2 : 1;
    __block NSString *storeError = nil;
    __block BOOL httpCleared = NO;
    __block BOOL imagesCleared = NO;
    void (^settle)(void) = ^{
      if (--pending > 0) return;
      NSNumber *http = app ? @(httpCleared) : nil;
      NSNumber *images = app ? @(imagesCleared) : nil;
      resolve(storeError == nil ? AstryxWebDataSeamResultMake(@"ok", @"", @"", http, images) : AstryxWebDataSeamResultMake(@"error", @"unavailable", storeError, http, images));
    };
    [AstryxWebDataSharedLifetime() clearNamespace:ns completion:^(NSString *_Nullable error) {
      storeError = error;
      settle();
    }];
    if (app) {
      AstryxClearAppCaches(imageLoader, kAstryxWebDataCacheBound, ^(BOOL http, BOOL images) {
        httpCleared = http;
        imagesCleared = images;
        settle();
      });
    }
  });
}

- (void)setPolicy:(AstryxWebDataSeamPolicyRequest *)request resolve:(void (^)(AstryxWebDataSeamResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  BOOL on = request.clearsWhenLastViewCloses;
  dispatch_async(dispatch_get_main_queue(), ^{
    [AstryxWebDataSharedLifetime() setPolicy:on forNamespace:ns];
    // A host where the launch notification never came (or came before this pod was loaded): the sweep runs here.
    if (on) {
      NSArray<NSString *> *pending = AstryxWebDataPendingNamespaces();
      if ([pending containsObject:ns]) [AstryxWebDataSharedLifetime() sweepPending:@[ ns ]];
    }
    resolve(AstryxWebDataSeamResultMake(@"ok", @"", @"", nil, nil));
  });
}

@end
