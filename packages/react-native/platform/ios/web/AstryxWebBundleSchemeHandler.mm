// Copyright (c) Meta Platforms, Inc. and affiliates.

// The bundled-origin scheme handler (AstryxWebView revision 8; docs/architecture/web-bundled-origin.md). One instance per
// web view, bound to one registered bundle (its name and the folder's resolved root):
//
// - `astryx-bundle://<name>/<path>`: the file `<path>` names inside the folder — the URL's percent-decoded path split
//   on `/`, refusing an empty inner segment, `.`, `..`, a segment starting with a dot, a backslash or a control
//   character (Cc and Cf); `/` and a trailing slash mean that folder's `index.html`; the file's real path (symlinks
//   resolved) must start with the root's real path and be a regular file. Anything refused, missing or of an extension
//   outside the closed media-type table is 404 with no body. Every response: `Content-Type` from the table,
//   `Content-Length`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `Accept-Ranges: bytes`, never a
//   CORS header (an opaque-origin frame — a sandboxed one holding untrusted HTML — can read no answer); HTML documents
//   also carry the Content Security Policy ('self', blob:, data: and about: for frames; a hard requirement). One
//   `Range: bytes=…` header is answered 206 with `Content-Range` (WebKit's media loader seeks this way), an
//   unsatisfiable one 416, several ranges with the whole body. Files are read in 256 KB pieces on a utility queue and
//   handed to the task on the main thread, each hand-off guarded against a task WebKit stopped (speaking to one raises).
// - Another bundle's host: 403, no body, `X-Astryx-Error: cross-origin`. Another scheme: the task fails (unsupported URL).
// - `/_app/<path>`: the byte route — GET only (405 for anything else: the handler cannot tell which frame asked, so a
//   request never has a side effect; writes stay on the channel), no index mapping — AstryxWebBundles records the
//   task under a random id and emits the module's `onRequest` event; the app's `respond` streams the answer back
//   through the same guard (AstryxWebBundles.mm).
// - The network block: a WKContentRuleList blocking every http(s), ws(s), ftp and file load (one rule per scheme: the
//   parser takes no disjunction), compiled once per process
//   (AstryxWebView adds it to a bundle view's configuration before the first load and loads nothing without it).
#import "AstryxWebBundleSchemeHandler.h"
#import "AstryxWebBundles.h"

#import <limits.h>
#import <stdlib.h>

NSString *const AstryxWebBundleScheme = @"astryx-bundle";
NSString *const AstryxWebBundleAppRoutePrefix = @"/_app/";
NSString *const AstryxWebBundleErrorHeader = @"X-Astryx-Error";

/** Files stream in pieces of this size: bounded memory for a body of any size. */
static const NSUInteger kChunkSize = 256 * 1024;

BOOL AstryxWebBundleIsName(NSString *_Nullable name)
{
  if (name == nil || name.length == 0 || name.length > 63) return NO;
  for (NSUInteger i = 0; i < name.length; i++) {
    unichar c = [name characterAtIndex:i];
    BOOL alnum = (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9');
    if (alnum) continue;
    if (c == '-' && i > 0 && i + 1 < name.length) continue;
    return NO;
  }
  return YES;
}

/** Whether a decoded path segment may be served: not empty, not `.`/`..`, no leading dot, no backslash, no Cc/Cf character. */
static BOOL AstryxSegmentAllowed(NSString *segment)
{
  if (segment.length == 0 || [segment isEqualToString:@"."] || [segment isEqualToString:@".."] || [segment hasPrefix:@"."]) return NO;
  if ([segment rangeOfString:@"\\"].location != NSNotFound) return NO;
  if ([segment rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location != NSNotFound) return NO;
  if ([segment rangeOfString:@"\0"].location != NSNotFound) return NO;
  return YES;
}

NSString *_Nullable AstryxWebBundleCheckedPath(NSURL *_Nullable url)
{
  if (url == nil || ![url.scheme.lowercaseString isEqualToString:AstryxWebBundleScheme]) return nil;
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  if (components == nil) return nil;
  NSString *encoded = components.percentEncodedPath ?: @"";
  if (encoded.length == 0 || [encoded isEqualToString:@"/"]) return @"/index.html";
  // Decoded as a whole, so a percent-encoded slash is a separator (and `%2e%2e` is `..`), then checked segment by segment.
  NSString *decoded = encoded.stringByRemovingPercentEncoding;
  if (decoded == nil || ![decoded hasPrefix:@"/"]) return nil;
  NSArray<NSString *> *parts = [[decoded substringFromIndex:1] componentsSeparatedByString:@"/"];
  // Under the byte route a trailing slash stays a trailing slash (the app sees the path as asked); in the folder it
  // means that folder's index.
  BOOL appRoute = parts.count > 1 && [parts[0] isEqualToString:@"_app"];
  NSMutableArray<NSString *> *segments = [NSMutableArray arrayWithCapacity:parts.count];
  for (NSUInteger i = 0; i < parts.count; i++) {
    NSString *segment = parts[i];
    if (segment.length == 0 && i + 1 == parts.count) {
      [segments addObject:appRoute ? @"" : @"index.html"];
      break;
    }
    if (!AstryxSegmentAllowed(segment)) return nil;
    [segments addObject:segment];
  }
  return [@"/" stringByAppendingString:[segments componentsJoinedByString:@"/"]];
}

/** The real path of `path` (symlinks and dot segments resolved), or nil when it does not exist. */
static NSString *_Nullable AstryxRealPath(NSString *path)
{
  char resolved[PATH_MAX];
  if (realpath(path.fileSystemRepresentation, resolved) == NULL) return nil;
  return [NSFileManager.defaultManager stringWithFileSystemRepresentation:resolved length:strlen(resolved)];
}

NSURL *_Nullable AstryxWebBundleResolveFile(NSURL *root, NSString *checkedPath)
{
  if (root == nil || checkedPath == nil || ![checkedPath hasPrefix:@"/"]) return nil;
  NSString *rootReal = AstryxRealPath(root.path);
  if (rootReal == nil) return nil;
  NSString *candidate = [rootReal stringByAppendingPathComponent:[checkedPath substringFromIndex:1]];
  NSString *fileReal = AstryxRealPath(candidate);
  if (fileReal == nil) return nil;
  if (![fileReal hasPrefix:[rootReal stringByAppendingString:@"/"]]) return nil;
  NSURL *file = [NSURL fileURLWithPath:fileReal isDirectory:NO];
  NSNumber *isRegular = nil;
  if (![file getResourceValue:&isRegular forKey:NSURLIsRegularFileKey error:nil] || !isRegular.boolValue) return nil;
  return file;
}

NSURL *_Nullable AstryxWebBundleResolveResource(NSString *_Nullable resource, NSString *ns, NSBundle *bundle)
{
  // Only the app's own runtime serves folders of the host app's bundle: a Preview project would otherwise read the
  // host's own files (its JavaScript bundle, its configuration) into its page.
  if (![ns isEqualToString:@"app"]) return nil;
  if (resource.length == 0 || [resource hasPrefix:@"/"]) return nil;
  for (NSString *segment in [resource componentsSeparatedByString:@"/"]) {
    if (!AstryxSegmentAllowed(segment)) return nil;
  }
  NSURL *resources = bundle.resourceURL;
  if (resources == nil) return nil;
  NSString *resourcesReal = AstryxRealPath(resources.path);
  if (resourcesReal == nil) return nil;
  NSString *folderReal = AstryxRealPath([resourcesReal stringByAppendingPathComponent:resource]);
  if (folderReal == nil || ![folderReal hasPrefix:[resourcesReal stringByAppendingString:@"/"]]) return nil;
  NSURL *folder = [NSURL fileURLWithPath:folderReal isDirectory:YES];
  NSNumber *isDirectory = nil;
  if (![folder getResourceValue:&isDirectory forKey:NSURLIsDirectoryKey error:nil] || !isDirectory.boolValue) return nil;
  return folder;
}

/** The closed media-type table: what a bundled web app ships (documents, scripts, styles, data, wasm, fonts, images, media, text). */
static NSDictionary<NSString *, NSString *> *AstryxMIMETable(void)
{
  static NSDictionary<NSString *, NSString *> *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    table = @{
      @"html" : @"text/html; charset=utf-8",
      @"htm" : @"text/html; charset=utf-8",
      @"js" : @"text/javascript; charset=utf-8",
      @"mjs" : @"text/javascript; charset=utf-8",
      @"css" : @"text/css; charset=utf-8",
      @"json" : @"application/json; charset=utf-8",
      @"map" : @"application/json; charset=utf-8",
      @"wasm" : @"application/wasm",
      @"svg" : @"image/svg+xml",
      @"png" : @"image/png",
      @"jpg" : @"image/jpeg",
      @"jpeg" : @"image/jpeg",
      @"gif" : @"image/gif",
      @"webp" : @"image/webp",
      @"avif" : @"image/avif",
      @"ico" : @"image/x-icon",
      @"woff" : @"font/woff",
      @"woff2" : @"font/woff2",
      @"ttf" : @"font/ttf",
      @"otf" : @"font/otf",
      @"txt" : @"text/plain; charset=utf-8",
      @"md" : @"text/markdown; charset=utf-8",
      @"xml" : @"application/xml; charset=utf-8",
      @"webmanifest" : @"application/manifest+json",
      @"mp4" : @"video/mp4",
      @"m4v" : @"video/mp4",
      @"webm" : @"video/webm",
      @"mp3" : @"audio/mpeg",
      @"m4a" : @"audio/mp4",
      @"ogg" : @"audio/ogg",
      @"wav" : @"audio/wav",
      @"pdf" : @"application/pdf",
      @"csv" : @"text/csv; charset=utf-8",
    };
  });
  return table;
}

NSString *_Nullable AstryxWebBundleMIMEType(NSString *path)
{
  NSString *name = path.lastPathComponent;
  NSRange dot = [name rangeOfString:@"." options:NSBackwardsSearch];
  if (dot.location == NSNotFound || dot.location + 1 >= name.length) return nil;
  return AstryxMIMETable()[[name substringFromIndex:dot.location + 1].lowercaseString];
}

static BOOL AstryxParseUnsigned(NSString *text, unsigned long long *value)
{
  if (text.length == 0 || text.length > 18) return NO;
  unsigned long long result = 0;
  for (NSUInteger i = 0; i < text.length; i++) {
    unichar c = [text characterAtIndex:i];
    if (c < '0' || c > '9') return NO;
    result = result * 10 + (unsigned long long)(c - '0');
  }
  *value = result;
  return YES;
}

AstryxWebBundleRange AstryxWebBundleParseRange(NSString *_Nullable header, unsigned long long total)
{
  AstryxWebBundleRange range = {.present = NO, .valid = NO, .satisfiable = NO, .start = 0, .end = 0, .openEnd = NO, .suffix = NO};
  if (header == nil) return range;
  range.present = YES;
  NSString *trimmed = [header stringByReplacingOccurrencesOfString:@" " withString:@""];
  if (![trimmed.lowercaseString hasPrefix:@"bytes="]) return range;
  NSString *spec = [trimmed substringFromIndex:6];
  if ([spec rangeOfString:@","].location != NSNotFound) return range; // several ranges: the whole body
  NSRange dash = [spec rangeOfString:@"-"];
  if (dash.location == NSNotFound) return range;
  NSString *first = [spec substringToIndex:dash.location];
  NSString *last = [spec substringFromIndex:dash.location + 1];
  unsigned long long start = 0, end = 0;
  if (first.length == 0) {
    // bytes=-n: the last n bytes.
    unsigned long long suffix = 0;
    if (!AstryxParseUnsigned(last, &suffix) || suffix == 0) return range;
    range.valid = YES;
    range.suffix = YES;
    if (total == 0) return range;
    range.start = suffix >= total ? 0 : total - suffix;
    range.end = total - 1;
    range.satisfiable = YES;
    return range;
  }
  if (!AstryxParseUnsigned(first, &start)) return range;
  if (last.length == 0) {
    range.openEnd = YES;
    end = total == 0 ? 0 : total - 1;
  } else {
    if (!AstryxParseUnsigned(last, &end)) return range;
    if (end < start) return range;
  }
  range.valid = YES;
  if (total == 0 || start >= total) return range;
  range.start = start;
  range.end = MIN(end, total - 1);
  range.satisfiable = YES;
  return range;
}

NSString *AstryxWebBundleContentSecurityPolicy(void)
{
  // Everything the page loads, connects to or frames stays on its own origin ('self': this bundle, not another's) or
  // in-page (blob:, data:, about: for frames). Inline and eval are the page's own business (a bundled viewer renders
  // documents in sandboxed frames); the network stays closed whatever the page says, since no directive here names
  // http, https or ws — blob workers inherit this policy, so connect-src holds there too.
  // `form-action`/`base-uri`/`object-src` (the Android step A reviews, both platforms): no form posts or base retargeting
  // off the origin, no plugins — defence in depth under the navigation policy; form-action does not fall back to default-src.
  return @"default-src 'self' blob: data: 'unsafe-inline' 'unsafe-eval'; connect-src 'self' blob: data:; frame-src 'self' blob: data: about:; worker-src 'self' blob:; form-action 'self'; base-uri 'self'; object-src 'none'";
}

NSDictionary<NSString *, NSString *> *AstryxWebBundleAppRouteHeaders(void)
{
  return @{@"Content-Security-Policy" : @"sandbox"};
}

NSString *AstryxWebBundleNetworkBlockRules(void)
{
  // One rule per scheme: WebKit's content-blocker parser refuses a disjunction in `url-filter` ("Invalid or unsupported
  // regular expression" for `^(https?|wss?)://`, confirmed against WKContentRuleListStore on macOS 26 — the Swift
  // reference's one-rule form never compiled there either). Every resource type, every load.
  return @"[{\"trigger\":{\"url-filter\":\"^https?://\"},\"action\":{\"type\":\"block\"}},"
          "{\"trigger\":{\"url-filter\":\"^wss?://\"},\"action\":{\"type\":\"block\"}},"
          "{\"trigger\":{\"url-filter\":\"^ftp://\"},\"action\":{\"type\":\"block\"}},"
          "{\"trigger\":{\"url-filter\":\"^file://\"},\"action\":{\"type\":\"block\"}}]";
}

/**
 * The compiled rule list (one per process), the completions waiting for it, and whether the verdict is settled — a
 * list, or a compile error (the rules refused), is remembered as the process's verdict so every later view fails
 * closed the same way instead of retrying into a load; a transient error is not, so the next view compiles again.
 * `sRuleListOverride`: the test seam's rules (nil: the shipped rules).
 */
static WKContentRuleList *sRuleList;
static BOOL sRuleListCompiled;
static NSMutableArray<void (^)(WKContentRuleList *_Nullable)> *sRuleListWaiters;
static NSString *sRuleListOverride;

void AstryxWebBundleSetNetworkBlockRulesForTesting(NSString *_Nullable rules)
{
  NSCAssert(sRuleListWaiters == nil, @"AstryxWebBundleSetNetworkBlockRulesForTesting with a compile in flight");
  sRuleListOverride = [rules copy];
  sRuleList = nil;
  sRuleListCompiled = NO;
}

BOOL AstryxWebBundleRuleListErrorIsPermanent(NSError *_Nullable error)
{
  // The rules were refused: the same rules on the same WebKit fail again, so the verdict is kept. Anything else (the
  // store could not read or write, the content-blocker process was interrupted) may pass next time.
  return error != nil && [error.domain isEqualToString:WKErrorDomain] && error.code == WKErrorContentRuleListStoreCompileFailed;
}

void AstryxWebBundleNetworkBlockRuleList(void (^completion)(WKContentRuleList *_Nullable ruleList))
{
  if (sRuleListCompiled) {
    completion(sRuleList);
    return;
  }
  BOOL compiling = sRuleListWaiters != nil;
  if (sRuleListWaiters == nil) sRuleListWaiters = [NSMutableArray array];
  [sRuleListWaiters addObject:[completion copy]];
  if (compiling) return;
  NSString *rules = sRuleListOverride ?: AstryxWebBundleNetworkBlockRules();
  NSString *identifier = sRuleListOverride != nil ? @"astryx-bundle-no-network-test" : @"astryx-bundle-no-network";
  [WKContentRuleListStore.defaultStore compileContentRuleListForIdentifier:identifier
                                                    encodedContentRuleList:rules
                                                         completionHandler:^(WKContentRuleList *_Nullable list, NSError *_Nullable error) {
                                                           dispatch_async(dispatch_get_main_queue(), ^{
                                                             // Fail closed: an error, or no list without one, is nil for every caller waiting. A compile
                                                             // error is the verdict for the process; a transient one (or no list and no error) leaves the
                                                             // next view to compile again — closed either way, never a load without the block.
                                                             BOOL settled = error == nil ? list != nil : AstryxWebBundleRuleListErrorIsPermanent(error);
                                                             sRuleList = error == nil ? list : nil;
                                                             sRuleListCompiled = settled;
                                                             NSArray *waiters = [sRuleListWaiters copy];
                                                             sRuleListWaiters = nil;
                                                             for (void (^waiter)(WKContentRuleList *_Nullable) in waiters) waiter(sRuleList);
                                                           });
                                                         }];
}

#pragma mark - Responses

NSHTTPURLResponse *AstryxWebBundleResponse(NSURL *url, NSInteger status, NSString *type, NSNumber *_Nullable length, NSDictionary<NSString *, NSString *> *_Nullable extra)
{
  NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionary];
  headers[@"Content-Type"] = type;
  if (length != nil) headers[@"Content-Length"] = length.stringValue;
  headers[@"X-Content-Type-Options"] = @"nosniff";
  headers[@"Cache-Control"] = @"no-store";
  headers[@"Accept-Ranges"] = @"bytes";
  if (extra != nil) [headers addEntriesFromDictionary:extra];
  return [[NSHTTPURLResponse alloc] initWithURL:url statusCode:status HTTPVersion:@"HTTP/1.1" headerFields:headers];
}

/** Whether `type` names an HTML document (the Content Security Policy rides on those). */
static BOOL AstryxIsHTML(NSString *type)
{
  return [type.lowercaseString hasPrefix:@"text/html"];
}

@implementation AstryxWebBundleSchemeHandler {
  NSURL *_root;
  NSString *_ns;
  void (^_onMainDocumentStatus)(NSURL *url, NSInteger status);
  /** Tasks WebKit stopped, held weakly: nothing more is said to them (speaking to one raises); an entry goes with its task. */
  NSHashTable<id<WKURLSchemeTask>> *_stopped;
  dispatch_queue_t _reads;
}

- (instancetype)initWithName:(NSString *)name root:(NSURL *)root namespace:(NSString *)ns
{
  if (self = [super init]) {
    _name = [name copy];
    _origin = [NSString stringWithFormat:@"%@://%@", AstryxWebBundleScheme, name];
    _root = [root copy];
    _ns = [ns copy];
    _stopped = [NSHashTable weakObjectsHashTable];
    _reads = dispatch_queue_create("org.astryx.platform.web-bundle", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
  }
  return self;
}

- (void)setOnMainDocumentStatus:(void (^_Nullable)(NSURL *url, NSInteger status))onMainDocumentStatus
{
  _onMainDocumentStatus = [onMainDocumentStatus copy];
}

- (void (^_Nullable)(NSURL *, NSInteger))onMainDocumentStatus
{
  return _onMainDocumentStatus;
}

- (BOOL)isStopped:(id<WKURLSchemeTask>)task
{
  return [_stopped containsObject:task];
}

- (void)forget:(id<WKURLSchemeTask>)task
{
  [_stopped removeObject:task];
}

- (BOOL)isTaskLive:(id<WKURLSchemeTask>)task
{
  return ![self isStopped:task];
}

- (void)deliverToTask:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response body:(NSData *_Nullable)body
{
  [self answer:task response:response body:body];
}

- (void)deliverToTask:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response file:(NSURL *)file from:(unsigned long long)start to:(unsigned long long)end
{
  [self stream:task response:response file:file from:start to:end];
}

- (void)beginStreamToTask:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response
{
  if ([self isStopped:task]) return;
  [self noteMainDocumentStatus:response forTask:task];
  [task didReceiveResponse:response];
}

/**
 * A non-2xx answer to the view's own main document (the request's `mainDocumentURL` is its URL: the page the app asked
 * for, not a subresource) is told to the view (`onMainDocumentStatus`), so a typo in `bundlePath` reaches `onError`
 * instead of a blank page. Main thread.
 */
- (void)noteMainDocumentStatus:(NSHTTPURLResponse *)response forTask:(id<WKURLSchemeTask>)task
{
  NSURL *url = task.request.URL;
  NSURL *main = task.request.mainDocumentURL;
  if (url == nil || main == nil || ![main.absoluteString isEqualToString:url.absoluteString]) return;
  if (response.statusCode >= 200 && response.statusCode < 300) return;
  void (^report)(NSURL *, NSInteger) = _onMainDocumentStatus;
  if (report) report(url, response.statusCode);
}

- (void)appendToTask:(id<WKURLSchemeTask>)task data:(NSData *)data
{
  if ([self isStopped:task] || data.length == 0) return;
  [task didReceiveData:data];
}

- (void)endStreamToTask:(id<WKURLSchemeTask>)task
{
  if ([self isStopped:task]) {
    [self forget:task];
    return;
  }
  [task didFinish];
}

- (void)failStreamToTask:(id<WKURLSchemeTask>)task
{
  if ([self isStopped:task]) {
    [self forget:task];
    return;
  }
  [task didFailWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorTimedOut userInfo:nil]];
}

/** Answers `task` whole: the response, the body (when any) and the finish, unless WebKit stopped it. Main thread. */
- (void)answer:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response body:(NSData *_Nullable)body
{
  if ([self isStopped:task]) {
    [self forget:task];
    return;
  }
  [self noteMainDocumentStatus:response forTask:task];
  [task didReceiveResponse:response];
  if (body.length > 0) [task didReceiveData:body];
  [task didFinish];
}

- (void)answer:(id<WKURLSchemeTask>)task status:(NSInteger)status error:(NSString *_Nullable)code
{
  _refusedCount += 1;
  NSDictionary<NSString *, NSString *> *extra = code != nil ? @{AstryxWebBundleErrorHeader : code} : nil;
  [self answer:task response:AstryxWebBundleResponse(task.request.URL, status, @"text/plain; charset=utf-8", @0, extra) body:nil];
}

/**
 * Streams bytes `start`…`end` (inclusive) of `file` to `task` after `response`: 256 KB reads on the read queue, each
 * handed over on the main thread if the task was not stopped meanwhile.
 */
- (void)stream:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response file:(NSURL *)file from:(unsigned long long)start to:(unsigned long long)end
{
  if ([self isStopped:task]) {
    [self forget:task];
    return;
  }
  [self noteMainDocumentStatus:response forTask:task];
  [task didReceiveResponse:response];
  if (end < start) {
    [task didFinish];
    return;
  }
  __weak AstryxWebBundleSchemeHandler *weakSelf = self;
  dispatch_async(_reads, ^{
    NSFileHandle *handle = [NSFileHandle fileHandleForReadingAtPath:file.path];
    unsigned long long offset = start;
    BOOL failed = handle == nil;
    if (!failed) {
      @try {
        [handle seekToFileOffset:start];
      } @catch (NSException *exception) {
        failed = YES;
      }
    }
    while (!failed && offset <= end) {
      NSUInteger want = (NSUInteger)MIN((unsigned long long)kChunkSize, end - offset + 1);
      NSData *piece = nil;
      @try {
        piece = [handle readDataOfLength:want];
      } @catch (NSException *exception) {
        failed = YES;
        break;
      }
      if (piece.length == 0) {
        failed = YES;
        break;
      }
      offset += piece.length;
      __block BOOL stopped = NO;
      dispatch_sync(dispatch_get_main_queue(), ^{
        AstryxWebBundleSchemeHandler *strongSelf = weakSelf;
        if (strongSelf == nil || [strongSelf isStopped:task]) {
          [strongSelf forget:task];
          stopped = YES;
          return;
        }
        [task didReceiveData:piece];
      });
      if (stopped) {
        [handle closeFile];
        return;
      }
    }
    [handle closeFile];
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxWebBundleSchemeHandler *strongSelf = weakSelf;
      if (strongSelf == nil || [strongSelf isStopped:task]) {
        [strongSelf forget:task];
        return;
      }
      if (failed) {
        [task didFailWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorCannotOpenFile userInfo:nil]];
      } else {
        [task didFinish];
      }
    });
  });
}

/** Serves `file` (a regular file inside the root) for `task`, honouring one `Range` header. */
- (void)serveFile:(NSURL *)file type:(NSString *)type task:(id<WKURLSchemeTask>)task
{
  NSNumber *sizeValue = nil;
  [file getResourceValue:&sizeValue forKey:NSURLFileSizeKey error:nil];
  unsigned long long total = sizeValue.unsignedLongLongValue;
  NSURL *url = task.request.URL;
  NSMutableDictionary<NSString *, NSString *> *extra = [NSMutableDictionary dictionary];
  if (AstryxIsHTML(type)) extra[@"Content-Security-Policy"] = AstryxWebBundleContentSecurityPolicy();
  AstryxWebBundleRange range = AstryxWebBundleParseRange([task.request valueForHTTPHeaderField:@"Range"], total);
  if (range.present && range.valid && !range.satisfiable) {
    _refusedCount += 1;
    extra[@"Content-Range"] = [NSString stringWithFormat:@"bytes */%llu", total];
    [self answer:task response:AstryxWebBundleResponse(url, 416, type, @0, extra) body:nil];
    return;
  }
  _servedFileCount += 1;
  if (range.present && range.valid) {
    extra[@"Content-Range"] = [NSString stringWithFormat:@"bytes %llu-%llu/%llu", range.start, range.end, total];
    [self stream:task response:AstryxWebBundleResponse(url, 206, type, @(range.end - range.start + 1), extra) file:file from:range.start to:range.end];
    return;
  }
  if (total == 0) {
    [self answer:task response:AstryxWebBundleResponse(url, 200, type, @0, extra) body:nil];
    return;
  }
  [self stream:task response:AstryxWebBundleResponse(url, 200, type, @(total), extra) file:file from:0 to:total - 1];
}

#pragma mark WKURLSchemeHandler

- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)task
{
  NSURL *url = task.request.URL;
  if (url == nil || ![url.scheme.lowercaseString isEqualToString:AstryxWebBundleScheme]) {
    [task didFailWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorUnsupportedURL userInfo:nil]];
    return;
  }
  if (![url.host.lowercaseString isEqualToString:_name]) {
    // Another bundle's origin: this view's handler serves one bundle (a page cannot read another bundle's files).
    [self answer:task status:403 error:@"cross-origin"];
    return;
  }
  NSString *path = AstryxWebBundleCheckedPath(url);
  if (path == nil) {
    [self answer:task status:404 error:nil];
    return;
  }
  if ([path hasPrefix:AstryxWebBundleAppRoutePrefix]) {
    // The byte route: the app answers (AstryxWebBundles.mm). GET only: the handler cannot tell which frame asked, so a
    // request must never cause a side effect (writes go over the channel, main frame only).
    NSString *method = task.request.HTTPMethod.uppercaseString ?: @"GET";
    if (![method isEqualToString:@"GET"] && ![method isEqualToString:@"HEAD"]) {
      _refusedCount += 1;
      NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionaryWithDictionary:AstryxWebBundleAppRouteHeaders()];
      headers[AstryxWebBundleErrorHeader] = @"method";
      [self answer:task response:AstryxWebBundleResponse(url, 405, @"text/plain; charset=utf-8", @0, headers) body:nil];
      return;
    }
    // The path keeps its leading slash below `/_app`.
    NSString *appPath = [path substringFromIndex:AstryxWebBundleAppRoutePrefix.length - 1];
    NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
    NSString *query = components.percentEncodedQuery ?: @"";
    AstryxWebBundleRange range = AstryxWebBundleParseRange([task.request valueForHTTPHeaderField:@"Range"], ULLONG_MAX);
    AstryxWebBundleRequestBegin(task, self, _name, _ns, appPath, query, range);
    return;
  }
  NSURL *file = AstryxWebBundleResolveFile(_root, path);
  NSString *type = file != nil ? AstryxWebBundleMIMEType(path) : nil;
  if (file == nil || type == nil) {
    [self answer:task status:404 error:nil];
    return;
  }
  [self serveFile:file type:type task:task];
}

- (void)webView:(WKWebView *)webView stopURLSchemeTask:(id<WKURLSchemeTask>)task
{
  [_stopped addObject:task];
  AstryxWebBundleRequestStopped(task);
}

@end
