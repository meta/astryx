// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxProjectNetworking: cookies and credentials of one Preview project never reach another project or the app.
//
// - Jar: `app` keeps NSHTTPCookieStorage.sharedHTTPCookieStorage. A project namespace gets
//   +[NSHTTPCookieStorage sharedCookieStorageForGroupContainerIdentifier:] with an identifier derived from it: a
//   separate persistent jar in the app's container (the identifier names no shared app group, so nothing else reads it).
// - Sessions: a project's configuration carries that jar, its own URL cache (`Caches/AstryxHTTP/<namespace>`, the
//   capacities of the shared cache) and no credential store, so a URL credential or HTTP auth the app saved is never
//   offered for the project.
// - fetch, XMLHttpRequest and remote images in a project go through RCTNetworking; the project host builds the
//   project's RCTNetworking with AstryxProjectHTTPRequestHandler in place of RCTHTTPRequestHandler. It mirrors React
//   Native's handler (one session, delegate per task, progress, redirects) with the namespace's configuration, and
//   copies cookies on a redirect from the namespace's jar (React Native's reads the shared jar there). It also replaces
//   the Cookie header RCTNetworking itself builds from the app's jar for a credentialed request
//   (AstryxRequestWithProjectCookies).
// - Redirects (AstryxNetwork version 3; src/network/fetch.ts has the rule): `X-Astryx-Redirect: error|manual` (set by the
//   fetch wrapper) is removed from the request and kept per task. `follow` (default): at most 20 hops; a hop to another
//   origin keeps only the safe headers (Accept, Accept-Language, Accept-Encoding, User-Agent, Range, If-None-Match,
//   If-Modified-Since, Content-Type with a body) and the jar's cookies for the new URL when credentials are included; a
//   same-origin hop keeps every header, its Cookie re-made from the jar plus the project's own. `manual` delivers the 3xx
//   response itself; `error` fails the request at the first 3xx. An https → http hop fails in every mode.
// - TLS client certificates: a server that asks for one gets the namespace's certificate for its host from the
//   registered client certificate provider (AstryxPlatformRegistry.h), else none. Fetch, XMLHttpRequest and images (React Native loads remote images
//   through RCTNetworking) all come through this handler.
// - AstryxFiles' downloads and the web view use the same namespace state (AstryxSessionForNamespace,
//   AstryxWebsiteDataStoreIdentifier).
// - file:// requests in a project (fetch or XMLHttpRequest of a local file) go through AstryxProjectFileRequestHandler,
//   which reads only the temporary directory, the project's own AstryxFiles cache and the app's package: a project
//   cannot read the app's stored values or another project's cache by path.
// - The app's HTTP cache (docs/architecture/http-cache-policy.md): `app` gets the app runtime's own cache
//   (AstryxAppHTTPCache, under Caches/AstryxHTTP/app), which React Native's networking (handed to it through React
//   Native's session configuration provider, AstryxReactEngineHooks.mm), its image loader's downloads, the app identity's
//   handler and AstryxFiles' app downloads share. NSURLCache.sharedURLCache is never replaced: the app's own sessions
//   keep it. AstryxClearAppHTTPCache empties the app runtime's cache (AstryxWebData `clear`, version 3, with React
//   Native's decoded-image memory cache: AstryxClearAppCaches); Info.plist `AstryxHTTPCache` = `memory` makes it
//   memory-only. It is an AstryxGatedURLCache under either policy: each clear starts a new generation, and a response
//   whose request started before it is never stored, so nothing in flight at a clear lands in the cache afterwards.
#import "../AstryxCapabilityGate.h"
#import "../images/AstryxImagePipeline.h"
#import "AstryxProjectNetworking.h"
#import "AstryxStorageNamespace.h"
#import "AstryxPlatformRegistry.h"

#import <React/RCTFileRequestHandler.h>
#import <React/RCTNetworking.h>
#import <React/RCTURLRequestHandler.h>
#import <atomic>
#import <dlfcn.h>
#import <mutex>
#import <objc/message.h>
#import <objc/runtime.h>
#import <os/log.h>

static NSString *AstryxJarIdentifier(NSString *ns)
{
  return AstryxStoreIdentifier([@"cookies." stringByAppendingString:ns]);
}

NSHTTPCookieStorage *AstryxCookieStorageForNamespace(NSString *ns)
{
  if ([ns isEqualToString:@"app"]) return NSHTTPCookieStorage.sharedHTTPCookieStorage;
  // One instance per namespace for the process: each call of sharedCookieStorageForGroupContainerIdentifier: returns a
  // new object over the same file, and a cookie one instance received is not visible to another until it is persisted
  // (measured: a project's WebSocket handshake missed the cookie its fetch had just set).
  static NSMutableDictionary<NSString *, NSHTTPCookieStorage *> *jars;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    jars = [NSMutableDictionary new];
  });
  @synchronized(jars) {
    NSHTTPCookieStorage *jar = jars[ns];
    if (jar == nil) {
      jar = [NSHTTPCookieStorage sharedCookieStorageForGroupContainerIdentifier:AstryxJarIdentifier(ns)];
      jars[ns] = jar;
    }
    return jar;
  }
}

static NSURL *AstryxURLCacheDirectory(NSString *ns)
{
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  return [[caches URLByAppendingPathComponent:@"AstryxHTTP" isDirectory:YES] URLByAppendingPathComponent:ns isDirectory:YES];
}

NSURLSessionConfiguration *AstryxSessionConfigurationForNamespace(NSString *ns)
{
  NSURLSessionConfiguration *configuration = NSURLSessionConfiguration.defaultSessionConfiguration;
  configuration.HTTPShouldSetCookies = YES;
  configuration.HTTPCookieAcceptPolicy = NSHTTPCookieAcceptPolicyAlways;
  configuration.HTTPCookieStorage = AstryxCookieStorageForNamespace(ns);
  if ([ns isEqualToString:@"app"]) {
    configuration.URLCache = AstryxAppHTTPCache();
  } else {
    NSURLCache *shared = NSURLCache.sharedURLCache;
    configuration.URLCache = [[NSURLCache alloc] initWithMemoryCapacity:shared.memoryCapacity diskCapacity:shared.diskCapacity directoryURL:AstryxURLCacheDirectory(ns)];
    configuration.URLCredentialStorage = nil;
  }
  return configuration;
}

static NSMutableDictionary<NSString *, NSURLSession *> *AstryxDownloadSessions(void)
{
  static NSMutableDictionary<NSString *, NSURLSession *> *sessions;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    sessions = [NSMutableDictionary new];
  });
  return sessions;
}

/** The app runtime's delegate-less session (downloads, artwork): the app's jar and the app runtime's HTTP cache. */
static NSURLSession *AstryxAppSession(void)
{
  static NSURLSession *session;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    session = [NSURLSession sessionWithConfiguration:AstryxSessionConfigurationForNamespace(@"app")];
  });
  return session;
}

NSURLSession *AstryxSessionForNamespace(NSString *ns)
{
  if ([ns isEqualToString:@"app"]) return AstryxAppSession();
  NSMutableDictionary<NSString *, NSURLSession *> *sessions = AstryxDownloadSessions();
  @synchronized(sessions) {
    NSURLSession *session = sessions[ns];
    if (session == nil) {
      session = [NSURLSession sessionWithConfiguration:AstryxSessionConfigurationForNamespace(ns)];
      sessions[ns] = session;
    }
    return session;
  }
}

NSUInteger AstryxClearCookiesForNamespace(NSString *ns)
{
  NSHTTPCookieStorage *jar = AstryxCookieStorageForNamespace(ns);
  NSArray<NSHTTPCookie *> *cookies = jar.cookies ?: @[];
  for (NSHTTPCookie *cookie in cookies) [jar deleteCookie:cookie];
  return cookies.count;
}

NSUUID *_Nullable AstryxWebsiteDataStoreIdentifier(NSString *ns)
{
  if ([ns isEqualToString:@"app"]) return nil;
  // A name-based UUID (version 5 layout) from SHA-256 of the namespace: stable across launches, one per project.
  NSString *hex = AstryxSHA256Hex(AstryxStoreIdentifier([@"webdata." stringByAppendingString:ns]));
  uuid_t bytes;
  for (int i = 0; i < 16; i++) bytes[i] = (unsigned char)strtoul([[hex substringWithRange:NSMakeRange(i * 2, 2)] UTF8String], NULL, 16);
  bytes[6] = (bytes[6] & 0x0F) | 0x50;
  bytes[8] = (bytes[8] & 0x3F) | 0x80;
  return [[NSUUID alloc] initWithUUIDBytes:bytes];
}

NSUUID *AstryxPageDataStoreIdentifier(void)
{
  // The same layout as a project's identifier, from its OWN derivation domain (`webpages`, not the `webdata.<namespace>`
  // domain project identifiers come from), so no namespace string — not even one spelt `app-pages` — can map a project
  // store onto the page store: stable across launches, one per app.
  NSString *hex = AstryxSHA256Hex(AstryxStoreIdentifier(@"webpages.app"));
  uuid_t bytes;
  for (int i = 0; i < 16; i++) bytes[i] = (unsigned char)strtoul([[hex substringWithRange:NSMakeRange(i * 2, 2)] UTF8String], NULL, 16);
  bytes[6] = (bytes[6] & 0x0F) | 0x50;
  bytes[8] = (bytes[8] & 0x3F) | 0x80;
  return [[NSUUID alloc] initWithUUIDBytes:bytes];
}

BOOL AstryxPageDataStoreSupported(void)
{
  if (@available(iOS 17.0, *)) return YES;
  return NO;
}

@interface AstryxProjectHTTPRequestHandler (IdentityChange)
- (void)astryx_replaceSession;
@end

/** Each namespace's live request handlers (weak), for AstryxProjectNetworkingIdentityChanged. */
static NSMutableDictionary<NSString *, NSHashTable *> *AstryxHandlerRegistry(void)
{
  static NSMutableDictionary<NSString *, NSHashTable *> *registry;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    registry = [NSMutableDictionary new];
  });
  return registry;
}



void AstryxProjectNetworkingIdentityChanged(NSString *ns)
{
  // `app` only when its runtime presents certificates (the registered provider): its handler's session is replaced; its
  // downloads use the app runtime's delegate-less session (AstryxAppSession), which is never in the download registry and
  // never invalidated here.
  if (!AstryxClientCertificatesServeNamespace(ns)) return;
  NSArray *handlers;
  NSMutableDictionary<NSString *, NSHashTable *> *registry = AstryxHandlerRegistry();
  @synchronized(registry) {
    handlers = registry[ns].allObjects ?: @[];
  }
  for (AstryxProjectHTTPRequestHandler *handler in handlers) [handler astryx_replaceSession];
  NSMutableDictionary<NSString *, NSURLSession *> *downloads = AstryxDownloadSessions();
  NSURLSession *download;
  @synchronized(downloads) {
    download = downloads[ns];
    [downloads removeObjectForKey:ns];
  }
  [download finishTasksAndInvalidate];
}

#pragma mark - The app's HTTP cache: its policy and its clear

/** How long a clear of the app's network caches may take before it reports what is still running as not emptied. */
static const NSTimeInterval kAstryxAppCacheClearBound = 5;

AstryxHTTPCachePolicy AstryxHTTPCachePolicyFromPlistValue(id _Nullable value)
{
  if (![value isKindOfClass:NSString.class]) return AstryxHTTPCachePolicyDisk;
  NSString *text = [(NSString *)value stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet].lowercaseString;
  return [text isEqualToString:@"memory"] ? AstryxHTTPCachePolicyMemory : AstryxHTTPCachePolicyDisk;
}

AstryxHTTPCachePolicy AstryxHTTPCachePolicyFromInfoPlist(void)
{
  static AstryxHTTPCachePolicy policy;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    policy = AstryxHTTPCachePolicyFromPlistValue([NSBundle.mainBundle objectForInfoDictionaryKey:@"AstryxHTTPCache"]);
  });
  return policy;
}

/** The app's HTTP cache generation (AstryxClearAppHTTPCache starts the next). */
static std::atomic<NSUInteger> gAstryxAppCacheGeneration{0};
/** When the last clear started (CFAbsoluteTime; 0 before the first). */
static std::atomic<double> gAstryxAppCacheLastClear{0};
static const void *kAstryxCacheGenerationKey = &kAstryxCacheGenerationKey;
const NSTimeInterval kAstryxUnrecordedStraddleWindow = 60;

NSUInteger AstryxAppHTTPCacheGeneration(void)
{
  return gAstryxAppCacheGeneration.load();
}

BOOL AstryxCacheWriteAllowed(NSNumber *_Nullable startedIn, NSUInteger current, CFAbsoluteTime lastClear, CFAbsoluteTime now)
{
  if (startedIn != nil) return startedIn.unsignedIntegerValue == current;
  return current == 0 || now - lastClear > kAstryxUnrecordedStraddleWindow;
}

@implementation AstryxGatedURLCache

- (void)getCachedResponseForDataTask:(NSURLSessionDataTask *)dataTask completionHandler:(void (^)(NSCachedURLResponse *_Nullable))completionHandler
{
  // The generation the task starts in, recorded once (a redirect consults the cache again with the same task).
  if (dataTask != nil && objc_getAssociatedObject(dataTask, kAstryxCacheGenerationKey) == nil) {
    objc_setAssociatedObject(dataTask, kAstryxCacheGenerationKey, @(gAstryxAppCacheGeneration.load()), OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  }
  [super getCachedResponseForDataTask:dataTask completionHandler:completionHandler];
}

- (void)storeCachedResponse:(NSCachedURLResponse *)cachedResponse forDataTask:(NSURLSessionDataTask *)dataTask
{
  // A response whose request started before the last clear is never stored (the app still gets it: this is the cache's
  // write only).
  if (!AstryxCacheWriteAllowed(objc_getAssociatedObject(dataTask, kAstryxCacheGenerationKey), gAstryxAppCacheGeneration.load(), gAstryxAppCacheLastClear.load(), CFAbsoluteTimeGetCurrent())) return;
  [super storeCachedResponse:cachedResponse forDataTask:dataTask];
}

@end

NSURLCache *AstryxMakeAppHTTPCache(AstryxHTTPCachePolicy policy, NSURLCache *capacities, NSURL *_Nullable directoryURL)
{
  if (policy == AstryxHTTPCachePolicyMemory) {
    // The reference app's sessions are ephemeral: their cache is memory-only. The app's memory budget for responses
    // stays what it was at least (an ephemeral configuration's cache can be smaller, and NSURLCache keeps a response in
    // memory only when it is a small share of the capacity).
    NSUInteger ephemeral = NSURLSessionConfiguration.ephemeralSessionConfiguration.URLCache.memoryCapacity;
    return [[AstryxGatedURLCache alloc] initWithMemoryCapacity:MAX(capacities.memoryCapacity, ephemeral) diskCapacity:0 directoryURL:nil];
  }
  return [[AstryxGatedURLCache alloc] initWithMemoryCapacity:capacities.memoryCapacity diskCapacity:capacities.diskCapacity directoryURL:directoryURL];
}

NSURL *AstryxAppHTTPCacheDirectory(void)
{
  return AstryxURLCacheDirectory(@"app");
}

/** The app runtime's HTTP cache, made on first use (AstryxAppHTTPCache); XCTest may put another in its place. */
static NSURLCache *gAstryxAppHTTPCache;
static std::mutex gAstryxAppHTTPCacheMutex;

NSURLCache *AstryxAppHTTPCache(void)
{
  std::lock_guard<std::mutex> lock(gAstryxAppHTTPCacheMutex);
  if (gAstryxAppHTTPCache == nil) {
    gAstryxAppHTTPCache = AstryxMakeAppHTTPCache(AstryxHTTPCachePolicyFromInfoPlist(), NSURLCache.sharedURLCache, AstryxAppHTTPCacheDirectory());
  }
  return gAstryxAppHTTPCache;
}

void AstryxSetAppHTTPCacheForTesting(NSURLCache *_Nullable cache)
{
  std::lock_guard<std::mutex> lock(gAstryxAppHTTPCacheMutex);
  gAstryxAppHTTPCache = cache;
}

NSURLSessionConfiguration *AstryxAppReactNetworkingSessionConfiguration(void)
{
  // React Native's own defaults (RCTHTTPRequestHandler without a provider), with the app runtime's HTTP cache.
  NSURLSessionConfiguration *configuration = AstryxSessionConfigurationForNamespace(@"app");
  id wifiOnly = [NSBundle.mainBundle objectForInfoDictionaryKey:@"ReactNetworkForceWifiOnly"];
  if ([wifiOnly respondsToSelector:@selector(boolValue)]) configuration.allowsCellularAccess = ![wifiOnly boolValue];
  return configuration;
}

void AstryxRemoveHTTPCacheResidue(AstryxHTTPCachePolicy policy, NSURL *directory, void (^_Nullable done)(void))
{
  if (policy != AstryxHTTPCachePolicyMemory) {
    if (done != nil) done();
    return;
  }
  // Under memory nothing opens the disk store (disk capacity 0, no directory of its own), so it goes as files.
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    [NSFileManager.defaultManager removeItemAtURL:directory error:nil];
    if (done != nil) done();
  });
}

NSURL *AstryxHTTPCacheReleaseMarker(void)
{
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  return [[support URLByAppendingPathComponent:@"AstryxHTTP" isDirectory:YES] URLByAppendingPathComponent:@"shared-store-released" isDirectory:NO];
}

BOOL AstryxReleaseEarlierSharedHTTPCache(NSURL *marker, NSURLCache *shared)
{
  NSFileManager *files = NSFileManager.defaultManager;
  if ([files fileExistsAtPath:marker.path]) return NO;
  @try {
    [shared removeAllCachedResponses];
  } @catch (NSException *exception) {
    return NO;  // not recorded: the next launch tries again
  }
  [files createDirectoryAtURL:marker.URLByDeletingLastPathComponent withIntermediateDirectories:YES attributes:nil error:nil];
  if ([files createFileAtPath:marker.path contents:[NSData data] attributes:nil]) [marker setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nil];
  return YES;
}

/**
 * At process start: under the memory policy, an earlier launch's disk store of the app runtime's HTTP cache is emptied;
 * under either policy, once per installation, the shared store earlier versions filled through their replacement
 * (AstryxReleaseEarlierSharedHTTPCache). Nothing is installed: NSURLCache.sharedURLCache stays the app's.
 */
@interface AstryxHTTPCacheStartup : NSObject
@end

@implementation AstryxHTTPCacheStartup

+ (void)load
{
  AstryxRemoveHTTPCacheResidue(AstryxHTTPCachePolicyFromInfoPlist(), AstryxAppHTTPCacheDirectory(), nil);
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    if (AstryxReleaseEarlierSharedHTTPCache(AstryxHTTPCacheReleaseMarker(), NSURLCache.sharedURLCache)) {
      os_log_info(os_log_create("org.astryx.platform", "network"), "emptied the shared URL cache once: earlier platform versions cached the app runtime's responses there");
    }
  });
}

@end

BOOL AstryxClearAppHTTPCache(NSTimeInterval bound)
{
  // A new generation first: a request already in flight stores nothing when it completes (AstryxGatedURLCache).
  gAstryxAppCacheLastClear.store(CFAbsoluteTimeGetCurrent());
  gAstryxAppCacheGeneration.fetch_add(1);
  NSURLCache *cache = AstryxAppHTTPCache();
  NSUInteger before = cache.currentDiskUsage;
  @try {
    [cache removeAllCachedResponses];
  } @catch (NSException *exception) {
    return NO;
  }
  // The cache empties its disk store on a queue of its own (measured: a lookup right after the call can still find an
  // entry), and the store's database keeps a floor after a removal (its file does not shrink), so neither "usage 0" nor
  // the call's return proves the entries gone. Wait (bounded) until it holds nothing in memory and its disk usage is 0,
  // or has dropped below what it was before the call and then held steady for two samples, or — a cache that held only
  // the floor (nothing to remove) — has not moved for eight samples (0.4 s).
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:MAX(bound, 0)];
  NSUInteger previous = NSUIntegerMax;
  NSInteger steady = 0;
  while (YES) {
    NSUInteger disk = cache.currentDiskUsage;
    steady = disk == previous ? steady + 1 : 0;
    previous = disk;
    if (cache.currentMemoryUsage == 0) {
      if (disk == 0) return YES;
      if (disk < before && steady >= 2) return YES;
      if (disk >= before && steady >= 8) return YES;
    }
    if (deadline.timeIntervalSinceNow <= 0) return NO;
    [NSThread sleepForTimeInterval:0.05];
  }
}

BOOL AstryxClearImageMemoryCache(id _Nullable imageLoader)
{
  // React Native's RCTImageLoader answers `imageCache` (an RCTImageCache unless the app set its own), and RCTImageCache
  // empties its decoded images with `clearCache` (as it does on a memory warning). By selector: this pod does not link
  // React Native's image library.
  SEL cacheSelector = NSSelectorFromString(@"imageCache");
  SEL clearSelector = NSSelectorFromString(@"clearCache");
  @try {
    if (imageLoader == nil || ![imageLoader respondsToSelector:cacheSelector]) return NO;
    id cache = ((id(*)(id, SEL))objc_msgSend)(imageLoader, cacheSelector);
    if (cache == nil || ![cache respondsToSelector:clearSelector]) return NO;
    ((void (*)(id, SEL))objc_msgSend)(cache, clearSelector);
    return YES;
  } @catch (NSException *exception) {
    return NO;
  }
}

void AstryxClearAppCaches(id _Nullable imageLoader, NSTimeInterval bound, void (^completion)(BOOL httpCacheCleared, BOOL imageCacheCleared))
{
  dispatch_async(dispatch_get_main_queue(), ^{
    // Main-queue state: the HTTP clear reports here, the bound settles whatever is still running.
    __block BOOL settled = NO;
    __block BOOL http = NO;
    BOOL images = AstryxClearImageMemoryCache(imageLoader);
    // The image view's own caches (AstryxImageView): its decoded pictures and its disk store.
    AstryxImagePipelineClearAppCaches();
    void (^settle)(void) = ^{
      if (settled) return;
      settled = YES;
      completion(http, images);
    };
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
      BOOL cleared = AstryxClearAppHTTPCache(bound);
      dispatch_async(dispatch_get_main_queue(), ^{
        http = cleared;
        settle();
      });
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(MAX(bound, 0) * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      settle();
    });
  });
}

// WebKit's data stores, reached by name: core does not link WebKit (it added ~30 ms and 164 images to every launch,
// iOS 26.2 simulator, for an app that shows no web view); the web capability links it. Its header is not imported (a
// framework header imported under Clang modules links the framework back in); these are the class methods used here,
// as the iOS SDK declares them on WKWebsiteDataStore.
@protocol AstryxWebsiteDataStoreClass <NSObject>
+ (id)defaultDataStore;
+ (void)fetchAllDataStoreIdentifiers:(void (^)(NSArray<NSUUID *> *))completionHandler;
+ (void)removeDataStoreForIdentifier:(NSUUID *)identifier completionHandler:(void (^)(NSError *_Nullable))completionHandler;
@end

/**
 * WKWebsiteDataStore: already present in an app with the web capability (which links WebKit); otherwise WebKit is
 * loaded here, once, so a project's stores left on disk by an earlier launch are still removed. Nil when WebKit cannot
 * be loaded.
 */
static Class<AstryxWebsiteDataStoreClass> AstryxWebsiteDataStoreClass(void)
{
  static Class cls;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    cls = NSClassFromString(@"WKWebsiteDataStore");
    if (cls == nil && dlopen("/System/Library/Frameworks/WebKit.framework/WebKit", RTLD_NOW | RTLD_GLOBAL) != NULL) {
      cls = NSClassFromString(@"WKWebsiteDataStore");
    }
  });
  return (Class<AstryxWebsiteDataStoreClass>)cls;
}

void AstryxClearNetworkStateForNamespaceWithCompletion(NSString *ns, void (^_Nullable completion)(NSString *_Nullable message))
{
  void (^done)(NSString *_Nullable) = ^(NSString *_Nullable message) {
    if (completion != nil) {
      dispatch_async(dispatch_get_main_queue(), ^{
        completion(message);
      });
    }
  };
  if ([ns isEqualToString:@"app"]) {
    // The app's HTTP cache only (the header says why: its jar and web store have clears of their own).
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
      done(AstryxClearAppHTTPCache(kAstryxAppCacheClearBound) ? nil : @"the app's HTTP cache was not emptied");
    });
    return;
  }
  AstryxClearCookiesForNamespace(ns);
  [NSFileManager.defaultManager removeItemAtURL:AstryxURLCacheDirectory(ns) error:nil];
  if (@available(iOS 17.0, *)) {
    NSUUID *identifier = AstryxWebsiteDataStoreIdentifier(ns);
    dispatch_async(dispatch_get_main_queue(), ^{
      Class<AstryxWebsiteDataStoreClass> WKWebsiteDataStore = AstryxWebsiteDataStoreClass();
      if (WKWebsiteDataStore == nil) {
        done(@"web view data not removed: WebKit is not available");
        return;
      }
      // WebKit sets itself up when its first object is made; the class methods alone do not. Removing a store in a
      // process that had not made one yet (no web view this launch) crashed inside WebKit (a null RunLoop, iOS 26
      // simulator), so the default store is made first, and only a store that exists is removed. The completion
      // follows the removal (Android waits for its profile deletion too).
      (void)[WKWebsiteDataStore defaultDataStore];
      [WKWebsiteDataStore fetchAllDataStoreIdentifiers:^(NSArray<NSUUID *> *identifiers) {
        if (![identifiers containsObject:identifier]) {
          done(nil);
          return;
        }
        [WKWebsiteDataStore removeDataStoreForIdentifier:identifier completionHandler:^(NSError *error) {
          // WebKit refuses while a web view of that store is alive: the caller says so instead of a silent `ok`.
          done(error != nil ? [NSString stringWithFormat:@"web view data not removed: %@", error.localizedDescription ?: @"in use"] : nil);
        }];
      }];
    });
  } else {
    done(nil);
  }
}

void AstryxClearNetworkStateForNamespace(NSString *ns)
{
  AstryxClearNetworkStateForNamespaceWithCompletion(ns, nil);
}

#pragma mark - The project's HTTP request handler

/**
 * RCTNetworking builds a credentialed request's Cookie header itself, from NSHTTPCookieStorage.sharedHTTPCookieStorage
 * (the app's jar), then appends a Cookie header the caller passed. An explicit header wins over the session's jar, so
 * a project's fetch would carry the app's cookies. The app jar's part is replaced with this namespace's jar; a Cookie
 * header the project passed itself is kept.
 */
static NSURLRequest *AstryxRequestWithProjectCookies(NSURLRequest *request, NSString *ns)
{
  if (!request.HTTPShouldHandleCookies || request.URL == nil) return request;
  NSMutableURLRequest *scoped = [request mutableCopy];
  NSString *current = [request valueForHTTPHeaderField:@"Cookie"] ?: @"";
  NSString *app = [NSHTTPCookie requestHeaderFieldsWithCookies:[NSHTTPCookieStorage.sharedHTTPCookieStorage cookiesForURL:request.URL]][@"Cookie"] ?: @"";
  NSString *own = current;
  if (app.length > 0 && [current hasPrefix:app]) {
    own = [[current substringFromIndex:app.length] stringByTrimmingCharactersInSet:[NSCharacterSet characterSetWithCharactersInString:@",; "]];
  }
  NSString *jar = [NSHTTPCookie requestHeaderFieldsWithCookies:[AstryxCookieStorageForNamespace(ns) cookiesForURL:request.URL]][@"Cookie"] ?: @"";
  NSMutableArray<NSString *> *parts = [NSMutableArray array];
  if (jar.length > 0) [parts addObject:jar];
  if (own.length > 0) [parts addObject:own];
  [scoped setValue:(parts.count > 0 ? [parts componentsJoinedByString:@"; "] : nil) forHTTPHeaderField:@"Cookie"];
  return scoped;
}


/** One request's redirect state (main fields set at send, read on the delegate queue). */
@interface AstryxRedirectState : NSObject
@property (nonatomic) BOOL noIdentity;               // X-Astryx-No-Identity: a content-chosen URL — never a client certificate
@property (nonatomic, copy) NSString *mode;          // follow, error, manual
@property (nonatomic, copy) NSString *ownCookie;     // the Cookie header the project passed itself ('' if none)
@property (nonatomic) BOOL credentials;              // HTTPShouldHandleCookies (fetch credentials not 'omit')
@property (nonatomic) NSInteger hops;
@property (nonatomic) BOOL refused;                  // a redirect was refused: the next response fails the request
@property (nonatomic, copy) NSString *refusal;
@property (nonatomic, copy, nullable) NSString *originMode; // self, project (X-Astryx-Origin); nil: no Origin
@end

@implementation AstryxRedirectState
@end

static NSString *const kAstryxRedirectHeader = @"X-Astryx-Redirect";
/** Ask 21: a request whose URL content chose (the platform wrapper `untrustedRequestHeaders()` sets it): no client certificate at any host; stripped before the wire. */
static NSString *const kAstryxNoIdentityHeader = @"X-Astryx-No-Identity";
static NSString *const kAstryxOriginHeader = @"X-Astryx-Origin";

/**
 * The `Origin` a project's request carries (src/network/origin.ts): `self` the URL's own http(s) origin (ws → http,
 * wss → https; the port only when not the scheme's default), `project` the project's recorded trust origin (nil: none).
 */
NSString *_Nullable AstryxProjectRequestOrigin(NSURL *url, NSString *_Nullable mode, NSString *ns)
{
  if ([mode.lowercaseString isEqualToString:@"project"]) return AstryxPreviewTrustOriginForNamespace(ns);
  if (![mode.lowercaseString isEqualToString:@"self"]) return nil; // no Origin unless asked
  NSString *scheme = url.scheme.lowercaseString ?: @"";
  if ([scheme isEqualToString:@"ws"]) scheme = @"http";
  if ([scheme isEqualToString:@"wss"]) scheme = @"https";
  if (!([scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"]) || url.host.length == 0) return nil;
  NSString *host = url.host.lowercaseString;
  if ([host containsString:@":"] && ![host hasPrefix:@"["]) host = [NSString stringWithFormat:@"[%@]", host];
  NSNumber *port = url.port;
  BOOL defaultPort = port == nil || ([scheme isEqualToString:@"https"] && port.integerValue == 443) || ([scheme isEqualToString:@"http"] && port.integerValue == 80);
  return defaultPort ? [NSString stringWithFormat:@"%@://%@", scheme, host] : [NSString stringWithFormat:@"%@://%@:%@", scheme, host, port];
}

/** `response` without `Set-Cookie` / `Set-Cookie2` (a project's JavaScript never sees them; the jar keeps them). */
static NSURLResponse *AstryxResponseWithoutSetCookie(NSURLResponse *response)
{
  if (![response isKindOfClass:NSHTTPURLResponse.class]) return response;
  NSHTTPURLResponse *http = (NSHTTPURLResponse *)response;
  NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionary];
  __block BOOL stripped = NO;
  [http.allHeaderFields enumerateKeysAndObjectsUsingBlock:^(id name, id value, BOOL *stop) {
    NSString *lower = [name description].lowercaseString;
    if ([lower isEqualToString:@"set-cookie"] || [lower isEqualToString:@"set-cookie2"]) {
      stripped = YES;
      return;
    }
    headers[[name description]] = [value description];
  }];
  if (!stripped) return response;
  return [[NSHTTPURLResponse alloc] initWithURL:http.URL ?: [NSURL URLWithString:@"about:blank"] statusCode:http.statusCode HTTPVersion:@"HTTP/1.1" headerFields:headers] ?: response;
}
static const NSInteger kAstryxMaxRedirects = 20;

static NSString *AstryxOrigin(NSURL *url)
{
  NSString *scheme = url.scheme.lowercaseString ?: @"";
  NSNumber *port = url.port ?: ([scheme isEqualToString:@"https"] ? @443 : [scheme isEqualToString:@"http"] ? @80 : @0);
  return [NSString stringWithFormat:@"%@://%@:%@", scheme, url.host.lowercaseString ?: @"", port];
}

/** Headers a cross-origin hop keeps (Content-Type only when the new request still has a body). */
static BOOL AstryxSafeAcrossOrigins(NSString *name, BOOL hasBody)
{
  NSString *lower = name.lowercaseString;
  if ([lower isEqualToString:@"content-type"]) return hasBody;
  return [@[ @"accept", @"accept-language", @"accept-encoding", @"user-agent", @"range", @"if-none-match", @"if-modified-since" ] containsObject:lower];
}

@interface AstryxProjectHTTPRequestHandler () <RCTURLRequestHandler, NSURLSessionDataDelegate>
@end

@implementation AstryxProjectHTTPRequestHandler {
  NSString *_namespace;
  NSMapTable *_delegates;
  NSMapTable<NSURLSessionTask *, AstryxRedirectState *> *_redirects;
  NSURLSession *_session;
  BOOL _invalidated;
  std::mutex _mutex;
}

@synthesize moduleRegistry = _moduleRegistry;

// Not exported (no RCT_EXPORT_MODULE): the project host hands it to the project's RCTNetworking directly, and the app's
// runtime never sees it.
+ (NSString *)moduleName
{
  return @"AstryxProjectHTTPRequestHandler";
}

- (instancetype)initWithNamespace:(NSString *)ns
{
  if (self = [super init]) {
    _namespace = [ns copy];
    NSMutableDictionary<NSString *, NSHashTable *> *registry = AstryxHandlerRegistry();
    @synchronized(registry) {
      NSHashTable *handlers = registry[_namespace];
      if (handlers == nil) registry[_namespace] = handlers = [NSHashTable weakObjectsHashTable];
      [handlers addObject:self];
    }
  }
  return self;
}

/**
 * The namespace's identities changed: later requests go to a new session (new connections, no resumed TLS session from
 * the old one); requests already running finish on the old session, which is then invalidated.
 */
- (void)astryx_replaceSession
{
  NSURLSession *old;
  {
    std::lock_guard<std::mutex> lock(_mutex);
    old = _session;
    _session = nil;
  }
  [old finishTasksAndInvalidate];
}

- (void)invalidate
{
  std::lock_guard<std::mutex> lock(_mutex);
  [_session invalidateAndCancel];
  _session = nil;
  _invalidated = YES;
}

- (BOOL)canHandleRequest:(NSURLRequest *)request
{
  NSString *scheme = request.URL.scheme.lowercaseString;
  return [scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"];
}

/** Above RCTHTTPRequestHandler (0), should both be present. */
- (float)handlerPriority
{
  return 1;
}

/**
 * A request the Preview policy refuses (`network: 'block'`, W2b): a task that never runs (so React Native can cancel it)
 * and a completion with the refusal on the Networking queue — React Native reports it as a failed fetch or XHR.
 */
static NSURLSessionDataTask *AstryxRefusedRequest(NSURLRequest *request, id<RCTURLRequestDelegate> delegate, dispatch_queue_t queue)
{
  static NSURLSession *never;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    never = [NSURLSession sessionWithConfiguration:NSURLSessionConfiguration.ephemeralSessionConfiguration];
  });
  NSURLSessionDataTask *task = [never dataTaskWithURL:request.URL ?: [NSURL URLWithString:@"about:blank"]];
  NSError *error = [NSError errorWithDomain:@"AstryxPreview" code:1 userInfo:@{NSLocalizedDescriptionKey : @"not-allowed: the network is not allowed for this Preview project"}];
  dispatch_async(queue ?: dispatch_get_main_queue(), ^{
    [delegate URLRequest:task didCompleteWithError:error];
  });
  return task;
}

- (id)sendRequest:(NSURLRequest *)request withDelegate:(id<RCTURLRequestDelegate>)delegate
{
  if (AstryxCapabilityBlocked(@"network", _namespace)) return AstryxRefusedRequest(request, delegate, [[_moduleRegistry moduleForName:"Networking"] methodQueue]);
  std::lock_guard<std::mutex> lock(_mutex);
  if (_invalidated) return nil;
  if (_session == nil) {
    NSOperationQueue *callbackQueue = [NSOperationQueue new];
    callbackQueue.maxConcurrentOperationCount = 1;
    callbackQueue.underlyingQueue = [[_moduleRegistry moduleForName:"Networking"] methodQueue];
    _session = [NSURLSession sessionWithConfiguration:AstryxSessionConfigurationForNamespace(_namespace) delegate:self delegateQueue:callbackQueue];
    // Kept across a replaced session (astryx_replaceSession): the old session's running tasks still report here.
    if (_delegates == nil) _delegates = [NSMapTable mapTableWithKeyOptions:NSPointerFunctionsStrongMemory valueOptions:NSPointerFunctionsStrongMemory];
  }
  if (_redirects == nil) _redirects = [NSMapTable mapTableWithKeyOptions:NSPointerFunctionsStrongMemory valueOptions:NSPointerFunctionsStrongMemory];
  AstryxRedirectState *state = [AstryxRedirectState new];
  NSString *mode = [request valueForHTTPHeaderField:kAstryxRedirectHeader].lowercaseString;
  state.mode = [mode isEqualToString:@"error"] || [mode isEqualToString:@"manual"] ? mode : @"follow";
  // Ask 21: a request the app marks as content-chosen (`untrustedRequestHeaders()`: an image whose URL came from a
  // message or an artifact) presents no identity at any host; the marker never goes on the wire.
  state.noIdentity = [request valueForHTTPHeaderField:kAstryxNoIdentityHeader] != nil;
  state.credentials = request.HTTPShouldHandleCookies;
  // Fetch/XMLHttpRequest send no Origin unless the request asks for one (`self` or `project`), as React
  // Native's own handler; a hand-set Origin is never sent.
  NSString *originMode = [request valueForHTTPHeaderField:kAstryxOriginHeader].lowercaseString;
  state.originMode = [@[ @"self", @"project" ] containsObject:originMode ?: @""] ? originMode : nil;
  NSMutableURLRequest *outgoing = [request mutableCopy];
  [outgoing setValue:nil forHTTPHeaderField:kAstryxRedirectHeader];
  [outgoing setValue:nil forHTTPHeaderField:kAstryxNoIdentityHeader];
  // The platform sets Origin (a hand-set one is dropped): none, the URL's own origin, or the project's recorded one.
  [outgoing setValue:nil forHTTPHeaderField:kAstryxOriginHeader];
  [outgoing setValue:AstryxProjectRequestOrigin(request.URL, state.originMode, _namespace) forHTTPHeaderField:@"Origin"];
  // The project's own Cookie part (RCTNetworking prepends the app jar's, which AstryxRequestWithProjectCookies drops).
  NSString *current = [request valueForHTTPHeaderField:@"Cookie"] ?: @"";
  NSString *app = request.HTTPShouldHandleCookies && request.URL != nil ? ([NSHTTPCookie requestHeaderFieldsWithCookies:[NSHTTPCookieStorage.sharedHTTPCookieStorage cookiesForURL:request.URL]][@"Cookie"] ?: @"") : @"";
  state.ownCookie = app.length > 0 && [current hasPrefix:app] ? [[current substringFromIndex:app.length] stringByTrimmingCharactersInSet:[NSCharacterSet characterSetWithCharactersInString:@",; "]] : current;
  NSURLSessionDataTask *task = [_session dataTaskWithRequest:AstryxRequestWithProjectCookies(outgoing, _namespace)];
  [_delegates setObject:delegate forKey:task];
  [_redirects setObject:state forKey:task];
  [task resume];
  return task;
}

- (void)cancelRequest:(NSURLSessionDataTask *)task
{
  {
    std::lock_guard<std::mutex> lock(_mutex);
    [_delegates removeObjectForKey:task];
    [_redirects removeObjectForKey:task];
  }
  [task cancel];
}

- (id<RCTURLRequestDelegate>)delegateForTask:(NSURLSessionTask *)task remove:(BOOL)remove
{
  std::lock_guard<std::mutex> lock(_mutex);
  id<RCTURLRequestDelegate> delegate = [_delegates objectForKey:task];
  if (remove) [_delegates removeObjectForKey:task];
  return delegate;
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didSendBodyData:(int64_t)bytesSent totalBytesSent:(int64_t)totalBytesSent totalBytesExpectedToSend:(int64_t)totalBytesExpectedToSend
{
  [[self delegateForTask:task remove:NO] URLRequest:task didSendDataWithProgress:totalBytesSent];
}

#if ASTRYX_TEST_SEAMS
- (void)astryx_registerTaskForTesting:(NSURLSessionTask *)task noIdentity:(BOOL)noIdentity
{
  std::lock_guard<std::mutex> lock(_mutex);
  if (_redirects == nil) _redirects = [NSMapTable mapTableWithKeyOptions:NSPointerFunctionsStrongMemory valueOptions:NSPointerFunctionsStrongMemory];
  AstryxRedirectState *state = [AstryxRedirectState new];
  state.mode = @"follow";
  state.noIdentity = noIdentity;
  [_redirects setObject:state forKey:task];
}
#endif

- (AstryxRedirectState *)redirectStateForTask:(NSURLSessionTask *)task
{
  std::lock_guard<std::mutex> lock(_mutex);
  return [_redirects objectForKey:task];
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request completionHandler:(void (^)(NSURLRequest *))completionHandler
{
  AstryxRedirectState *state = [self redirectStateForTask:task] ?: [AstryxRedirectState new];
  NSURL *from = task.currentRequest.URL ?: task.originalRequest.URL;
  if ([state.mode isEqualToString:@"manual"]) {
    completionHandler(nil); // the 3xx response is delivered as the request's response
    return;
  }
  NSString *refusal = nil;
  if ([state.mode isEqualToString:@"error"]) refusal = @"Redirect refused (redirect: 'error')";
  else if ([from.scheme.lowercaseString isEqualToString:@"https"] && [request.URL.scheme.lowercaseString isEqualToString:@"http"]) refusal = @"Redirect from https to http refused";
  else if (state.hops + 1 > kAstryxMaxRedirects) refusal = @"Too many redirects";
  if (refusal != nil) {
    state.refused = YES;
    state.refusal = refusal;
    completionHandler(nil); // the 3xx arrives next and fails the request (didReceiveResponse)
    return;
  }
  state.hops += 1;
  BOOL sameOrigin = from != nil && [AstryxOrigin(from) isEqualToString:AstryxOrigin(request.URL)];
  BOOL hasBody = request.HTTPBody != nil || request.HTTPBodyStream != nil;
  NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionary];
  [request.allHTTPHeaderFields enumerateKeysAndObjectsUsingBlock:^(NSString *name, NSString *value, BOOL *stop) {
    if ([name caseInsensitiveCompare:@"Cookie"] == NSOrderedSame || [name caseInsensitiveCompare:kAstryxRedirectHeader] == NSOrderedSame) return;
    if ([name caseInsensitiveCompare:@"Origin"] == NSOrderedSame || [name caseInsensitiveCompare:kAstryxOriginHeader] == NSOrderedSame) return;
    if (sameOrigin || AstryxSafeAcrossOrigins(name, hasBody)) headers[name] = value;
  }];
  NSString *origin = AstryxProjectRequestOrigin(request.URL, state.originMode, _namespace);
  if (origin != nil) headers[@"Origin"] = origin;
  NSMutableArray<NSString *> *cookieParts = [NSMutableArray array];
  if (state.credentials) {
    NSString *jar = [NSHTTPCookie requestHeaderFieldsWithCookies:[AstryxCookieStorageForNamespace(_namespace) cookiesForURL:request.URL]][@"Cookie"];
    if (jar.length > 0) [cookieParts addObject:jar];
  }
  if (sameOrigin && state.ownCookie.length > 0) [cookieParts addObject:state.ownCookie];
  if (cookieParts.count > 0) headers[@"Cookie"] = [cookieParts componentsJoinedByString:@"; "];
  NSMutableURLRequest *next = [request mutableCopy];
  next.allHTTPHeaderFields = headers;
  // With credentials the session still stores what the next hop sets (an explicit Cookie header wins over the jar on
  // the way out, so the header above is the whole of what is sent); without them nothing is sent or kept.
  next.HTTPShouldHandleCookies = state.credentials;
  completionHandler(next);
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didReceiveChallenge:(NSURLAuthenticationChallenge *)challenge completionHandler:(void (^)(NSURLSessionAuthChallengeDisposition, NSURLCredential *_Nullable))completionHandler
{
  // A server asking for a client certificate gets this namespace's certificate for its host from the registered
  // provider, else none; server trust and everything else take the system's default handling. Only the host the app's
  // code asked for (the task's original request): a host a redirect led to gets nothing
  // (AstryxClientCertificatePresentsAtHost: no device-certificate request through a redirect).
  if ([challenge.protectionSpace.authenticationMethod isEqualToString:NSURLAuthenticationMethodClientCertificate]) {
    if ([self redirectStateForTask:task].noIdentity || !AstryxClientCertificatePresentsAtHost(task.originalRequest.URL, challenge.protectionSpace.host, challenge.protectionSpace.port)) {
      completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
      return;
    }
    NSURLCredential *credential = AstryxClientCertificateCredential(_namespace, challenge.protectionSpace.host);
    completionHandler(credential != nil ? NSURLSessionAuthChallengeUseCredential : NSURLSessionAuthChallengePerformDefaultHandling, credential);
    return;
  }
  completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task didReceiveResponse:(NSURLResponse *)response completionHandler:(void (^)(NSURLSessionResponseDisposition))completionHandler
{
  AstryxRedirectState *state = [self redirectStateForTask:task];
  if (state.refused) {
    // A refused redirect fails the request with a network error (fetch: TypeError), never handing over the 3xx.
    id<RCTURLRequestDelegate> delegate = [self delegateForTask:task remove:YES];
    completionHandler(NSURLSessionResponseCancel);
    NSError *error = [NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorRedirectToNonExistentLocation userInfo:@{NSLocalizedDescriptionKey : state.refusal ?: @"Redirect refused"}];
    [delegate URLRequest:task didCompleteWithError:error];
    return;
  }
  // Set-Cookie stays native (the session's jar has stored it): never handed to the project, 3xx in `manual` mode included.
  [[self delegateForTask:task remove:NO] URLRequest:task didReceiveResponse:AstryxResponseWithoutSetCookie(response)];
  completionHandler(NSURLSessionResponseAllow);
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task didReceiveData:(NSData *)data
{
  [[self delegateForTask:task remove:NO] URLRequest:task didReceiveData:data];
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error
{
  [[self delegateForTask:task remove:YES] URLRequest:task didCompleteWithError:error];
  std::lock_guard<std::mutex> lock(_mutex);
  [_redirects removeObjectForKey:task];
}

@end

#pragma mark - The project's file:// request handler

@interface AstryxProjectFileRequestHandler () <RCTURLRequestHandler>
@end

@implementation AstryxProjectFileRequestHandler {
  NSString *_namespace;
  RCTFileRequestHandler *_inner;
}

+ (NSString *)moduleName
{
  return @"AstryxProjectFileRequestHandler";
}

- (instancetype)initWithNamespace:(NSString *)ns
{
  if (self = [super init]) {
    _namespace = [ns copy];
    _inner = [RCTFileRequestHandler new];
  }
  return self;
}

static NSString *AstryxStandardPath(NSURL *url)
{
  return url.URLByResolvingSymlinksInPath.URLByStandardizingPath.path ?: @"";
}

static BOOL AstryxPathInside(NSString *path, NSURL *root)
{
  NSString *base = AstryxStandardPath(root);
  if (base.length == 0) return NO;
  if ([path isEqualToString:base]) return YES;
  return [path hasPrefix:[base hasSuffix:@"/"] ? base : [base stringByAppendingString:@"/"]];
}

BOOL AstryxNamespaceMayReadFile(NSString *ns, NSURL *url)
{
  if ([ns isEqualToString:@"app"]) return YES;
  if (url == nil || !url.isFileURL) return NO;
  NSString *path = AstryxStandardPath(url);
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  NSURL *ownCache = [[caches URLByAppendingPathComponent:@"AstryxFiles" isDirectory:YES] URLByAppendingPathComponent:ns isDirectory:YES];
  if (AstryxPathInside(path, ownCache)) return YES;
  // In the temporary directory only what a project was handed, under names it cannot guess (R3 P1-1): a camera capture
  // (`astryx-camera-<uuid>.jpg`, AstryxCameraView) directly in tmp/, as on Android, and a file picker result
  // (`AstryxFilePicker/<uuid>/<name>`, the counterpart of the content:// URI Android's picker grants). Nothing else in
  // tmp/ (the app's share copies), and nothing from the app package (its JavaScript, provisioning profile,
  // Info.plist): a project's bundled images load through AstryxProjectAssetImageLoader from its own server.
  NSString *tmp = AstryxStandardPath([NSURL fileURLWithPath:NSTemporaryDirectory()]);
  NSString *name = path.lastPathComponent;
  NSString *parent = path.stringByDeletingLastPathComponent;
  static NSRegularExpression *capture;
  static NSRegularExpression *uuid;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    capture = [NSRegularExpression regularExpressionWithPattern:@"^astryx-camera-[0-9A-Fa-f-]{36}\\.jpg$" options:0 error:nil];
    uuid = [NSRegularExpression regularExpressionWithPattern:@"^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$" options:0 error:nil];
  });
  if ([parent isEqualToString:tmp]) return [capture numberOfMatchesInString:name options:0 range:NSMakeRange(0, name.length)] > 0;
  NSString *folder = parent.lastPathComponent;
  return name.length > 0 && [parent.stringByDeletingLastPathComponent isEqualToString:[tmp stringByAppendingPathComponent:@"AstryxFilePicker"]] && [uuid numberOfMatchesInString:folder options:0 range:NSMakeRange(0, folder.length)] > 0;
}

- (BOOL)canHandleRequest:(NSURLRequest *)request
{
  if (![_inner canHandleRequest:request]) return NO;
  return AstryxNamespaceMayReadFile(_namespace, request.URL);
}

- (id)sendRequest:(NSURLRequest *)request withDelegate:(id<RCTURLRequestDelegate>)delegate
{
  return [_inner sendRequest:request withDelegate:delegate];
}

- (void)cancelRequest:(id)requestToken
{
  [_inner cancelRequest:requestToken];
}

- (void)invalidate
{
  if ([_inner respondsToSelector:@selector(invalidate)]) [(id)_inner invalidate];
}

@end
