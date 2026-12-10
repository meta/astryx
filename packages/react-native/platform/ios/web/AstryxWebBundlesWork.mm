// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebBundles: bundled web folders a web view shows from a private origin (web view revision 8;
// docs/architecture/web-bundled-origin.md) and the byte route their pages read the app's own data over.
//
// - The registry: `register` resolves a folder of the app bundle once (`Bundle.main`'s folder reference, a directory)
//   and keeps name → root under the calling runtime's namespace (AstryxStorageNamespaceForModule); AstryxWebView
//   applies a bundle only when its own runtime registered it (AstryxWebBundleLookup). Re-registering replaces the
//   record for views mounted afterwards; a live view keeps the root its handler was made with.
// - The byte route: a page's `GET astryx-bundle://<name>/_app/<path>?<query>` reaches AstryxWebBundleRequestBegin
//   (from the view's scheme handler), which records the task under a random 128-bit id with the bundle's namespace and
//   emits `onRequest` on the module instance of that namespace (the runtime that registered the bundle). The app
//   answers once with `respond`: a UTF-8 `text`, one `base64` body, a `file` of the runtime's AstryxFiles cache
//   (`<Caches>/AstryxFiles/<namespace>/<name>`, streamed from disk with the request's Range cut here), or `isStream`
//   followed by `write` chunks and `end`. Every answer goes through the handler that received the request, so a task
//   WebKit stopped is never spoken to again. A request not answered within the time bound (30 s) is served 504 with
//   `X-Astryx-Error: timeout`, and a stream with no `write` or `end` for as long fails the task (an app that forgets
//   `end` cannot pin a task forever); an answer from another runtime, to an unknown, answered or stopped id, is
//   `no-request`. Only the app's own runtime registers folders of the host's bundle (a Preview project gets
//   `invalid-config`: it would otherwise serve the host's own files into its page).
//   Nothing is buffered beyond one chunk: there is no size cap of the platform's own.
// Main thread throughout (the module work's methods hop to it; WebKit calls the handler there). The work adopts the
// engine-neutral AstryxWebBundlesModule; React Native's Turbo Native Module holds it and forwards (AstryxWebBundles).
#import "AstryxWebBundles.h"
#import "AstryxWebBundlesWork.h"
#import "AstryxWebWarmPool.h"
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <Security/Security.h>
#import <math.h>
#import <os/log.h>

static const double kModuleVersion = 1;
static const NSTimeInterval kDefaultRequestTimeout = 30;

static os_log_t AstryxWebBundlesLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.exploration.platform", "web-bundles");
  });
  return log;
}

@interface AstryxWebBundleRecord ()
@property (nonatomic, copy, readwrite) NSString *name;
@property (nonatomic, copy, readwrite) NSURL *root;
@property (nonatomic, copy, readwrite) NSString *ns;
@end

@implementation AstryxWebBundleRecord
@end

#pragma mark - The registry

/** Registered bundles, `"<namespace>|<name>"` → record. */
static NSMutableDictionary<NSString *, AstryxWebBundleRecord *> *AstryxBundleTable(void)
{
  static NSMutableDictionary<NSString *, AstryxWebBundleRecord *> *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    table = [NSMutableDictionary new];
  });
  return table;
}

static NSString *AstryxBundleKey(NSString *name, NSString *ns)
{
  return [NSString stringWithFormat:@"%@|%@", ns, name];
}

AstryxWebBundleRecord *_Nullable AstryxWebBundleLookup(NSString *name, NSString *ns)
{
  NSMutableDictionary *table = AstryxBundleTable();
  @synchronized(table) {
    return table[AstryxBundleKey(name, ns)];
  }
}

BOOL AstryxWebBundleRegister(NSString *name, NSURL *root, NSString *ns)
{
  AstryxWebBundleRecord *record = [AstryxWebBundleRecord new];
  record.name = name;
  record.root = root;
  record.ns = ns;
  NSMutableDictionary *table = AstryxBundleTable();
  @synchronized(table) {
    NSString *key = AstryxBundleKey(name, ns);
    BOOL replaced = table[key] != nil;
    table[key] = record;
    if (replaced) {
      // Version 3: warm pages of the old folder are never handed out (a pool warms the new folder at its next prewarm).
      dispatch_async(dispatch_get_main_queue(), ^{
        AstryxWebWarmDropBundle(name, ns);
      });
    }
    return replaced;
  }
}

void AstryxWebBundleRemove(NSString *name, NSString *ns)
{
  NSMutableDictionary *table = AstryxBundleTable();
  @synchronized(table) {
    [table removeObjectForKey:AstryxBundleKey(name, ns)];
  }
  // Version 3: the bundle's warm pages go with it.
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxWebWarmDropBundle(name, ns);
  });
}

#pragma mark - The byte route

typedef NS_ENUM(NSInteger, AstryxPendingState) {
  AstryxPendingWaiting,
  AstryxPendingStreaming,
};

/** One request of the byte route, from the page's load to the app's answer. */
@interface AstryxWebBundlePending : NSObject
@property (nonatomic, copy) NSString *requestId;
@property (nonatomic, strong) id<WKURLSchemeTask> task;
@property (nonatomic, weak) AstryxWebBundleSchemeHandler *handler;
@property (nonatomic, copy) NSString *ns;
@property (nonatomic, copy, nullable) NSString *rangeHeader;
@property (nonatomic) AstryxPendingState state;
/** Bumped when the request settles, so a timer that fires late does nothing. */
@property (nonatomic) NSUInteger generation;
@end

@implementation AstryxWebBundlePending
@end

/** Open requests by id (every namespace; each record carries its own). Main thread. */
static NSMutableDictionary<NSString *, AstryxWebBundlePending *> *AstryxPendingTable(void)
{
  static NSMutableDictionary<NSString *, AstryxWebBundlePending *> *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    table = [NSMutableDictionary new];
  });
  return table;
}

/** The module work of each namespace (weak), for its `onRequest` events. Main thread. */
static NSMapTable<NSString *, AstryxWebBundlesWork *> *AstryxEmitterTable(void)
{
  static NSMapTable<NSString *, AstryxWebBundlesWork *> *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    table = [NSMapTable strongToWeakObjectsMapTable];
  });
  return table;
}

typedef void (^AstryxWebBundleRequestSink)(NSDictionary<NSString *, id> *event);
/** Test-only: where request events go instead of the module's emitter. */
static AstryxWebBundleRequestSink sRequestSink;
/** Test-only: the time bound override (0: the default). */
static NSTimeInterval sRequestTimeoutOverride;

void AstryxWebBundleSetRequestSinkForTesting(void (^_Nullable sink)(NSDictionary<NSString *, id> *event))
{
  sRequestSink = [sink copy];
}

void AstryxWebBundleSetRequestTimeoutForTesting(NSTimeInterval seconds)
{
  sRequestTimeoutOverride = seconds;
}

static NSTimeInterval AstryxRequestTimeout(void)
{
  return sRequestTimeoutOverride > 0 ? sRequestTimeoutOverride : kDefaultRequestTimeout;
}

static NSString *AstryxRandomId(void)
{
  uint8_t bytes[16];
  if (SecRandomCopyBytes(kSecRandomDefault, sizeof(bytes), bytes) != errSecSuccess) arc4random_buf(bytes, sizeof(bytes));
  NSString *base64 = [[NSData dataWithBytes:bytes length:sizeof(bytes)] base64EncodedStringWithOptions:0];
  return [[[base64 stringByReplacingOccurrencesOfString:@"+" withString:@"-"] stringByReplacingOccurrencesOfString:@"/" withString:@"_"] stringByReplacingOccurrencesOfString:@"=" withString:@""];
}

static NSDictionary<NSString *, id> *AstryxResult(NSString *status, NSString *reason, NSString *message)
{
  return @{@"status" : status, @"reason" : reason ?: @"", @"message" : message ?: @""};
}

static NSDictionary<NSString *, id> *AstryxOK(void)
{
  return AstryxResult(@"ok", @"", @"");
}

static NSDictionary<NSString *, id> *AstryxNoRequest(void)
{
  return AstryxResult(@"error", @"no-request", @"No open request of this runtime has that id (answered, stopped or never asked).");
}

/** Settles a request: out of the table, its timer disarmed. */
static void AstryxSettle(AstryxWebBundlePending *pending)
{
  pending.generation += 1;
  [AstryxPendingTable() removeObjectForKey:pending.requestId];
}

/**
 * The time bound: a request still waiting when it fires is served 504; a stream with no `write` or `end` since it was
 * armed fails its task (the response is out already). Re-armed by every `write`.
 */
static void AstryxArmTimeout(AstryxWebBundlePending *pending)
{
  pending.generation += 1;
  NSUInteger generation = pending.generation;
  __weak AstryxWebBundlePending *weakPending = pending;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxRequestTimeout() * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxWebBundlePending *strongPending = weakPending;
    if (strongPending == nil || strongPending.generation != generation) return;
    AstryxPendingState state = strongPending.state;
    AstryxSettle(strongPending);
    if (state == AstryxPendingWaiting) {
      os_log_info(AstryxWebBundlesLog(), "byte route: no answer within the time bound; 504");
      NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionaryWithDictionary:AstryxWebBundleAppRouteHeaders()];
      headers[AstryxWebBundleErrorHeader] = @"timeout";
      NSHTTPURLResponse *response = AstryxWebBundleResponse(strongPending.task.request.URL, 504, @"text/plain; charset=utf-8", @0, headers);
      [strongPending.handler deliverToTask:strongPending.task response:response body:nil];
    } else {
      os_log_info(AstryxWebBundlesLog(), "byte route: a stream idle past the time bound; failed");
      [strongPending.handler failStreamToTask:strongPending.task];
    }
  });
}

NSString *AstryxWebBundleRequestBegin(id<WKURLSchemeTask> task, AstryxWebBundleSchemeHandler *handler, NSString *name, NSString *ns, NSString *path, NSString *query, AstryxWebBundleRange range)
{
  AstryxWebBundlePending *pending = [AstryxWebBundlePending new];
  pending.requestId = AstryxRandomId();
  pending.task = task;
  pending.handler = handler;
  pending.ns = ns;
  pending.rangeHeader = [task.request valueForHTTPHeaderField:@"Range"];
  pending.state = AstryxPendingWaiting;
  AstryxPendingTable()[pending.requestId] = pending;
  // A suffix range (`bytes=-n`) needs the total the app knows: it rides as no range (a file body re-reads the header).
  BOOL hasRange = range.present && range.valid && !range.suffix;
  NSDictionary<NSString *, id> *event = @{
    @"requestId" : pending.requestId,
    @"name" : name,
    @"path" : path,
    @"query" : query ?: @"",
    @"hasRange" : @(hasRange),
    @"rangeStart" : @(hasRange ? (double)range.start : 0),
    @"rangeEnd" : @(hasRange && !range.openEnd ? (double)range.end : -1),
  };
  AstryxArmTimeout(pending);
  if (sRequestSink != nil) {
    sRequestSink(event);
  } else {
    AstryxWebBundlesWork *module = [AstryxEmitterTable() objectForKey:ns];
    if (module == nil) {
      // No module of that runtime is alive to answer (the runtime is gone, or never called register): nothing waits.
      AstryxSettle(pending);
      os_log_info(AstryxWebBundlesLog(), "byte route: no module for the bundle's runtime; 404");
      NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionaryWithDictionary:AstryxWebBundleAppRouteHeaders()];
      headers[AstryxWebBundleErrorHeader] = @"no-listener";
      [handler deliverToTask:task response:AstryxWebBundleResponse(task.request.URL, 404, @"text/plain; charset=utf-8", @0, headers) body:nil];
    } else {
      [module.eventSink onRequest:pending.requestId name:name path:path query:query ?: @"" hasRange:hasRange rangeStart:[event[@"rangeStart"] doubleValue] rangeEnd:[event[@"rangeEnd"] doubleValue]];
    }
  }
  return pending.requestId;
}

void AstryxWebBundleRequestStopped(id<WKURLSchemeTask> task)
{
  NSMutableDictionary<NSString *, AstryxWebBundlePending *> *table = AstryxPendingTable();
  for (NSString *requestId in [table allKeys]) {
    AstryxWebBundlePending *pending = table[requestId];
    if (pending.task == task) AstryxSettle(pending);
  }
}

/** The pending request `requestId` of the runtime `ns`, or nil. */
static AstryxWebBundlePending *_Nullable AstryxPendingFor(NSString *_Nullable requestId, NSString *ns)
{
  if (requestId.length == 0) return nil;
  AstryxWebBundlePending *pending = AstryxPendingTable()[requestId];
  if (pending == nil || ![pending.ns isEqualToString:ns]) return nil;
  if (pending.handler == nil || ![pending.handler isTaskLive:pending.task]) {
    AstryxSettle(pending);
    return nil;
  }
  return pending;
}

static NSNumber *_Nullable AstryxNumber(id value)
{
  return [value isKindOfClass:NSNumber.class] ? value : nil;
}

static NSString *_Nullable AstryxString(id value)
{
  return [value isKindOfClass:NSString.class] ? value : nil;
}

/** A cache file name as AstryxFiles takes it: a name, not a path, not hidden. */
static BOOL AstryxCacheNameValid(NSString *_Nullable name)
{
  return name.length > 0 && [name rangeOfString:@"/"].location == NSNotFound && [name rangeOfString:@"\\"].location == NSNotFound && ![name hasPrefix:@"."] && [name rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location == NSNotFound;
}

/** The runtime's AstryxFiles cache folder (`<Caches>/AstryxFiles/<namespace>/`, the files module's convention). */
static NSURL *AstryxCacheDirectory(NSString *ns)
{
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  return [[caches URLByAppendingPathComponent:@"AstryxFiles" isDirectory:YES] URLByAppendingPathComponent:ns isDirectory:YES];
}

NSDictionary<NSString *, id> *AstryxWebBundleRespond(NSDictionary<NSString *, id> *request, NSString *ns)
{
  AstryxWebBundlePending *pending = AstryxPendingFor(AstryxString(request[@"requestId"]), ns);
  if (pending == nil || pending.state != AstryxPendingWaiting) return AstryxNoRequest();
  NSString *contentType = AstryxString(request[@"contentType"]);
  if (contentType.length == 0 || [contentType rangeOfString:@"/"].location == NSNotFound || [contentType rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location != NSNotFound) {
    return AstryxResult(@"error", @"invalid-config", @"contentType is a media type (type/subtype).");
  }
  NSString *text = AstryxString(request[@"text"]);
  NSString *base64 = AstryxString(request[@"base64"]);
  NSString *file = AstryxString(request[@"file"]);
  BOOL isStream = [AstryxNumber(request[@"isStream"]) boolValue];
  NSInteger kinds = (text != nil) + (base64 != nil) + (file != nil) + (isStream ? 1 : 0);
  if (kinds != 1) return AstryxResult(@"error", @"invalid-config", @"body is exactly one of text, base64, file or isStream.");
  NSNumber *statusValue = AstryxNumber(request[@"status"]);
  NSInteger status = statusValue != nil ? statusValue.integerValue : 200;
  if (status < 200 || status > 599) return AstryxResult(@"error", @"invalid-config", @"status is an HTTP status from 200 to 599.");
  NSNumber *rangeStart = AstryxNumber(request[@"contentRangeStart"]), *rangeEnd = AstryxNumber(request[@"contentRangeEnd"]), *rangeTotal = AstryxNumber(request[@"contentRangeTotal"]);
  NSInteger given = (rangeStart != nil) + (rangeEnd != nil) + (rangeTotal != nil);
  if (given != 0 && given != 3) return AstryxResult(@"error", @"invalid-config", @"contentRange needs start, end and total.");
  // Every byte-route answer is sandboxed: an app-served document — stored HTML, framed or navigated to — gets an
  // opaque origin, so it can never run as the bundle origin (no parent DOM, no channel, no readable byte route).
  NSMutableDictionary<NSString *, NSString *> *extra = [NSMutableDictionary dictionaryWithDictionary:AstryxWebBundleAppRouteHeaders()];
  NSString *errorCode = AstryxString(request[@"errorCode"]);
  if (errorCode.length > 0) {
    // A token: letters, digits, - _ . (no length cap of the platform's own).
    if ([errorCode rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_."].invertedSet].location != NSNotFound) {
      return AstryxResult(@"error", @"invalid-config", @"errorCode is a token (letters, digits, - _ .).");
    }
    extra[AstryxWebBundleErrorHeader] = errorCode;
  }
  if (given == 3) {
    double start = rangeStart.doubleValue, end = rangeEnd.doubleValue, total = rangeTotal.doubleValue;
    if (start < 0 || end < start || total <= end || start != floor(start) || end != floor(end) || total != floor(total)) {
      return AstryxResult(@"error", @"invalid-config", @"contentRange is {start, end, total} with 0 ≤ start ≤ end < total.");
    }
    extra[@"Content-Range"] = [NSString stringWithFormat:@"bytes %llu-%llu/%llu", (unsigned long long)start, (unsigned long long)end, (unsigned long long)total];
    if (statusValue == nil) status = 206;
  }
  NSURL *url = pending.task.request.URL;
  AstryxWebBundleSchemeHandler *handler = pending.handler;
  if (file != nil) {
    if (!AstryxCacheNameValid(file)) return AstryxResult(@"error", @"invalid-config", @"file is an AstryxFiles cache name: no path separators, not starting with a dot.");
    // The folder route's one rule for the cache file too: real path strictly inside the runtime's cache folder and a
    // regular file, so a link in the cache (AstryxFiles writes none) can never point the route outside it.
    NSURL *fileURL = AstryxWebBundleResolveFile(AstryxCacheDirectory(ns), [@"/" stringByAppendingString:file]);
    NSNumber *size = nil;
    if (fileURL == nil || ![fileURL getResourceValue:&size forKey:NSURLFileSizeKey error:nil]) {
      return AstryxResult(@"error", @"not-found", @"No such file in this runtime's cache.");
    }
    unsigned long long total = size.unsignedLongLongValue;
    AstryxSettle(pending);
    AstryxWebBundleRange range = AstryxWebBundleParseRange(pending.rangeHeader, total);
    if (given == 0 && range.present && range.valid && !range.satisfiable) {
      extra[@"Content-Range"] = [NSString stringWithFormat:@"bytes */%llu", total];
      [handler deliverToTask:pending.task response:AstryxWebBundleResponse(url, 416, contentType, @0, extra) body:nil];
      return AstryxOK();
    }
    if (given == 0 && range.present && range.valid) {
      extra[@"Content-Range"] = [NSString stringWithFormat:@"bytes %llu-%llu/%llu", range.start, range.end, total];
      [handler deliverToTask:pending.task response:AstryxWebBundleResponse(url, statusValue != nil ? status : 206, contentType, @(range.end - range.start + 1), extra) file:fileURL from:range.start to:range.end];
      return AstryxOK();
    }
    if (total == 0) {
      [handler deliverToTask:pending.task response:AstryxWebBundleResponse(url, status, contentType, @0, extra) body:nil];
      return AstryxOK();
    }
    [handler deliverToTask:pending.task response:AstryxWebBundleResponse(url, status, contentType, @(total), extra) file:fileURL from:0 to:total - 1];
    return AstryxOK();
  }
  if (isStream) {
    pending.state = AstryxPendingStreaming;
    AstryxArmTimeout(pending); // the idle bound: a write re-arms it, end settles it
    [handler beginStreamToTask:pending.task response:AstryxWebBundleResponse(url, status, contentType, nil, extra)];
    return AstryxOK();
  }
  NSData *body = nil;
  if (text != nil) {
    body = [text dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
  } else {
    body = base64.length == 0 ? [NSData data] : [[NSData alloc] initWithBase64EncodedString:base64 options:0];
    if (body == nil) return AstryxResult(@"error", @"invalid-config", @"base64 did not decode.");
  }
  AstryxSettle(pending);
  [handler deliverToTask:pending.task response:AstryxWebBundleResponse(url, status, contentType, @(body.length), extra) body:body];
  return AstryxOK();
}

NSDictionary<NSString *, id> *AstryxWebBundleWrite(NSString *requestId, NSString *base64, NSString *ns)
{
  AstryxWebBundlePending *pending = AstryxPendingFor(requestId, ns);
  if (pending == nil || pending.state != AstryxPendingStreaming) return AstryxNoRequest();
  NSData *chunk = base64.length == 0 ? [NSData data] : [[NSData alloc] initWithBase64EncodedString:base64 options:0];
  if (chunk == nil) return AstryxResult(@"error", @"invalid-config", @"base64 did not decode.");
  AstryxArmTimeout(pending);
  [pending.handler appendToTask:pending.task data:chunk];
  return AstryxOK();
}

NSDictionary<NSString *, id> *AstryxWebBundleEnd(NSString *requestId, NSString *ns)
{
  AstryxWebBundlePending *pending = AstryxPendingFor(requestId, ns);
  if (pending == nil || pending.state != AstryxPendingStreaming) return AstryxNoRequest();
  AstryxSettle(pending);
  [pending.handler endStreamToTask:pending.task];
  return AstryxOK();
}

#pragma mark - The module's work

static AstryxWebBundlesSeamWebBundleResult *AstryxBundleResult(NSDictionary<NSString *, id> *answer)
{
  return [[AstryxWebBundlesSeamWebBundleResult alloc] initWithStatus:answer[@"status"] ?: @"" reason:answer[@"reason"] ?: @"" message:answer[@"message"] ?: @""];
}

static AstryxWebBundlesSeamWebBundleRegisterResult *AstryxRegisterResult(NSString *status, NSString *origin, BOOL isReplaced, NSString *reason, NSString *message)
{
  return [[AstryxWebBundlesSeamWebBundleRegisterResult alloc] initWithStatus:status origin:origin isReplaced:isReplaced reason:reason message:message];
}

@implementation AstryxWebBundlesWork {
  NSString * (^_storageNamespace)(void);
  /** Version 3: the namespace this module made warm pools in (nil: none), released when the runtime goes. */
  NSString *_warmNamespace;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithStorageNamespace:(NSString * (^)(void))storageNamespace
{
  if (self = [super init]) {
    _storageNamespace = [storageNamespace copy];
  }
  return self;
}

- (AstryxWebBundlesSeamConstants *)constants
{
  return [[AstryxWebBundlesSeamConstants alloc] initWithVersion:kModuleVersion];
}

/** This work is the one of its runtime that `onRequest` events for that runtime's bundles go to. Main thread. */
- (void)recordEmitterForNamespace:(NSString *)ns
{
  [AstryxEmitterTable() setObject:self forKey:ns];
}

- (void)register:(AstryxWebBundlesSeamWebBundleRegisterRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundleRegisterResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *name = request.name ?: @"";
  NSString *resource = request.resource ?: @"";
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    if (!AstryxWebBundleIsName(name)) {
      resolve(AstryxRegisterResult(@"error", @"", NO, @"invalid-config", @"A bundle name is a DNS label: lower-case letters, digits and hyphens, 1–63 characters."));
      return;
    }
    if (resource.length == 0 || [resource hasPrefix:@"/"] || [resource rangeOfString:@"\\"].location != NSNotFound || [resource hasPrefix:@"."]) {
      resolve(AstryxRegisterResult(@"error", @"", NO, @"invalid-config", @"folder.resource is a relative path inside the app bundle's resources."));
      return;
    }
    if (![ns isEqualToString:@"app"]) {
      // A Preview project never serves the host app's bundle folders (a later folder kind may serve its own data).
      resolve(AstryxRegisterResult(@"error", @"", NO, @"invalid-config", @"Only the app's own runtime registers folders of the app bundle."));
      return;
    }
    NSURL *root = AstryxWebBundleResolveResource(resource, ns, NSBundle.mainBundle);
    if (root == nil) {
      resolve(AstryxRegisterResult(@"error", @"", NO, @"not-found", @"No such folder inside the app bundle's resources (the shell generator's resources key places one)."));
      return;
    }
    [self recordEmitterForNamespace:ns];
    BOOL replaced = AstryxWebBundleRegister(name, root, ns);
    os_log_info(AstryxWebBundlesLog(), "bundle registered: %{public}@ (%{public}@)", name, replaced ? @"replaced" : @"new");
    resolve(AstryxRegisterResult(@"ok", [NSString stringWithFormat:@"%@://%@", AstryxWebBundleScheme, name], replaced, @"", @""));
  });
}

- (void)remove:(AstryxWebBundlesSeamWebBundleNameRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundleResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *name = request.name ?: @"";
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    if (!AstryxWebBundleIsName(name)) {
      resolve(AstryxBundleResult(AstryxResult(@"error", @"invalid-config", @"A bundle name is a DNS label.")));
      return;
    }
    AstryxWebBundleRemove(name, ns);
    resolve(AstryxBundleResult(AstryxOK()));
  });
}

- (void)respond:(AstryxWebBundlesSeamWebBundleRespondRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundleResult *))resolve reject:(AstryxSeamReject)reject
{
  NSMutableDictionary<NSString *, id> *plain = [NSMutableDictionary dictionary];
  plain[@"requestId"] = request.requestId ?: @"";
  plain[@"contentType"] = request.contentType ?: @"";
  if (request.status != nil) plain[@"status"] = request.status;
  if (request.text != nil) plain[@"text"] = request.text;
  if (request.base64 != nil) plain[@"base64"] = request.base64;
  if (request.file != nil) plain[@"file"] = request.file;
  if (request.isStream != nil) plain[@"isStream"] = request.isStream;
  if (request.contentRangeStart != nil) plain[@"contentRangeStart"] = request.contentRangeStart;
  if (request.contentRangeEnd != nil) plain[@"contentRangeEnd"] = request.contentRangeEnd;
  if (request.contentRangeTotal != nil) plain[@"contentRangeTotal"] = request.contentRangeTotal;
  if (request.errorCode != nil) plain[@"errorCode"] = request.errorCode;
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    resolve(AstryxBundleResult(AstryxWebBundleRespond(plain, ns)));
  });
}

- (void)write:(AstryxWebBundlesSeamWebBundleWriteRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundleResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *requestId = request.requestId ?: @"";
  NSString *base64 = request.base64 ?: @"";
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    resolve(AstryxBundleResult(AstryxWebBundleWrite(requestId, base64, ns)));
  });
}

- (void)end:(AstryxWebBundlesSeamWebBundleRequestIdRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundleResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *requestId = request.requestId ?: @"";
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    resolve(AstryxBundleResult(AstryxWebBundleEnd(requestId, ns)));
  });
}

- (void)prewarm:(AstryxWebBundlesSeamWebBundlePrewarmRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundlePrewarmResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *name = request.name ?: @"";
  NSString *path = request.path ?: @"";
  double count = request.count;
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    if (!(count >= 1) || count != floor(count) || count > (double)NSIntegerMax) {
      resolve([[AstryxWebBundlesSeamWebBundlePrewarmResult alloc] initWithStatus:@"error" poolId:@"" reason:@"invalid-config" message:@"count is a whole number of pages, 1 or more."]);
      return;
    }
    self->_warmNamespace = ns;
    NSDictionary<NSString *, id> *answer = AstryxWebWarmPrewarm(name, path, (NSInteger)count, ns);
    resolve([[AstryxWebBundlesSeamWebBundlePrewarmResult alloc] initWithStatus:answer[@"status"] ?: @"" poolId:answer[@"poolId"] ?: @"" reason:answer[@"reason"] ?: @"" message:answer[@"message"] ?: @""]);
  });
}

- (void)invalidate
{
  NSString *ns = _warmNamespace;
  if (ns == nil) return;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxWebWarmReleaseRuntime(ns);
  });
}

- (void)releaseWarm:(AstryxWebBundlesSeamWebBundleReleaseWarmRequest *)request resolve:(void (^)(AstryxWebBundlesSeamWebBundleResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *poolId = request.poolId ?: @"";
  NSString *ns = _storageNamespace();
  dispatch_async(dispatch_get_main_queue(), ^{
    resolve(AstryxBundleResult(AstryxWebWarmRelease(poolId, ns)));
  });
}

@end
