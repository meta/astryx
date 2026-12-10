// Copyright (c) Meta Platforms, Inc. and affiliates.

// The bundled-origin scheme handler (docs/architecture/web-bundled-origin.md): the path rules (nothing outside the
// declared folder, whatever the URL says), the closed media-type table, one `Range` header, the response headers, chunked
// streaming and a task WebKit stopped, the cross-bundle refusal, the byte route's answers (text, base64, file, stream)
// and its time bound, and the network block's rule list. A real WKWebView over a fixture folder closes the loop: a module
// page with a dynamic import, a fetch of a chunk, a secure context, and an https fetch that fails.
#import <XCTest/XCTest.h>
#import <WebKit/WebKit.h>

#import "AstryxWebBundleSchemeHandler.h"
#import "AstryxWebBundles.h"
#import "AstryxWebHardening.h"
#import "AstryxWebView.h"

/** A WKURLSchemeTask that records what the handler tells it. */
@interface AstryxRecordingSchemeTask : NSObject <WKURLSchemeTask>
@property (nonatomic, copy) NSURLRequest *request;
@property (nonatomic, strong, nullable) NSHTTPURLResponse *response;
@property (nonatomic, strong) NSMutableData *body;
@property (nonatomic) NSUInteger chunks;
@property (nonatomic) BOOL finished;
@property (nonatomic, strong, nullable) NSError *error;
@property (nonatomic, copy, nullable) void (^onReceiveData)(AstryxRecordingSchemeTask *task);
@end

@implementation AstryxRecordingSchemeTask
- (instancetype)initWithURL:(NSString *)url headers:(NSDictionary<NSString *, NSString *> *)headers
{
  if (self = [super init]) {
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:url]];
    [headers enumerateKeysAndObjectsUsingBlock:^(NSString *key, NSString *value, BOOL *stop) {
      [request setValue:value forHTTPHeaderField:key];
    }];
    _request = [request copy];
    _body = [NSMutableData data];
  }
  return self;
}
- (void)didReceiveResponse:(NSURLResponse *)response
{
  XCTAssertNil(_response, @"one response per task");
  XCTAssertFalse(_finished);
  _response = (NSHTTPURLResponse *)response;
}
- (void)didReceiveData:(NSData *)data
{
  XCTAssertNotNil(_response, @"data after the response");
  XCTAssertFalse(_finished);
  _chunks += 1;
  [_body appendData:data];
  if (_onReceiveData) _onReceiveData(self);
}
- (void)didFinish
{
  XCTAssertFalse(_finished);
  _finished = YES;
}
- (void)didFailWithError:(NSError *)error
{
  XCTAssertFalse(_finished);
  _error = error;
  _finished = YES;
}
- (NSString *)header:(NSString *)name
{
  return [_response valueForHTTPHeaderField:name];
}
@end

/** A script message handler that hands each message body to a block (the real page test's `window.astryx.postMessage`); it keeps the last message's frame info (revision 11: what the event's `origin` / `isMainFrame` come from). */
@interface AstryxTestMessageHandler : NSObject <WKScriptMessageHandler>
- (instancetype)initWithBlock:(void (^)(id body))block;
@property (nonatomic, copy, nullable) NSString *lastOrigin;
@property (nonatomic) BOOL lastIsMainFrame;
@end

@implementation AstryxTestMessageHandler {
  void (^_block)(id body);
}
- (instancetype)initWithBlock:(void (^)(id body))block
{
  if (self = [super init]) _block = [block copy];
  return self;
}
- (void)userContentController:(WKUserContentController *)userContentController didReceiveScriptMessage:(WKScriptMessage *)message
{
  self.lastOrigin = AstryxWebMessageOrigin(message.frameInfo.securityOrigin);
  self.lastIsMainFrame = message.frameInfo.isMainFrame;
  _block(message.body);
}
@end

/** Records a page's load outcome (the real-page tests): finished, failed, or its WebContent process gone. */
@interface AstryxSmokeNavigationDelegate : NSObject <WKNavigationDelegate>
@property (nonatomic) BOOL finished;
@property (nonatomic) BOOL terminated;
@property (nonatomic, strong, nullable) NSError *error;
@end

@implementation AstryxSmokeNavigationDelegate
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation
{
  self.finished = YES;
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView
{
  // WebKit killed or lost the page's WebContent process (memory pressure, a jetsam on a loaded simulator): the page's
  // script is gone with it, so no report will ever come from this view.
  self.terminated = YES;
}
- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  self.error = error;
}
- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  self.error = error;
}
@end

/** A handler that records every request's path and method (a probe run's evidence of what the page asked for). */
@interface AstryxProbeBundleHandler : AstryxWebBundleSchemeHandler
@property (nonatomic, readonly) NSMutableArray<NSString *> *requests;
@end

@implementation AstryxProbeBundleHandler
- (instancetype)initWithName:(NSString *)name root:(NSURL *)root namespace:(NSString *)ns
{
  if (self = [super initWithName:name root:root namespace:ns]) _requests = [NSMutableArray array];
  return self;
}
- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)task
{
  [_requests addObject:[NSString stringWithFormat:@"%@ %@", task.request.HTTPMethod ?: @"GET", task.request.URL.path ?: @""]];
  [super webView:webView startURLSchemeTask:task];
}
@end

@interface AstryxWebBundleSchemeHandlerTests : XCTestCase
@end

@implementation AstryxWebBundleSchemeHandlerTests {
  NSURL *_root;
  NSURL *_outside;
  WKWebView *_webView;
  AstryxWebBundleSchemeHandler *_handler;
  NSMutableArray<NSDictionary *> *_events;
}

- (void)setUp
{
  [super setUp];
  NSFileManager *files = NSFileManager.defaultManager;
  NSURL *base = [files.temporaryDirectory URLByAppendingPathComponent:[NSString stringWithFormat:@"astryx-bundle-tests-%@", NSUUID.UUID.UUIDString] isDirectory:YES];
  _root = [base URLByAppendingPathComponent:@"ViewerHost" isDirectory:YES];
  _outside = [base URLByAppendingPathComponent:@"outside" isDirectory:YES];
  [files createDirectoryAtURL:[_root URLByAppendingPathComponent:@"c" isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil];
  [files createDirectoryAtURL:[_root URLByAppendingPathComponent:@"sub/deeper" isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil];
  [files createDirectoryAtURL:_outside withIntermediateDirectories:YES attributes:nil error:nil];
  [self write:@"<!doctype html><html><head><meta charset=\"utf-8\"><script>window.__messages = []; window.addEventListener('message', e => window.__messages.push(e.data));</script><link id=\"dns\" rel=\"dns-prefetch\" href=\"//canary.invalid\"><link id=\"pre\" rel=\"preconnect stylesheet\" href=\"https://canary2.invalid/x.css\"></head><body><iframe id=\"frame\" sandbox=\"allow-scripts\" srcdoc=\"<script>(async () => { let app = 'not-tried'; try { const r = await fetch('/_app/frame-probe'); app = 'read:' + r.status + ':' + (await r.text()); } catch (e) { app = 'unreadable'; } parent.postMessage(JSON.stringify({kind: 'srcdoc', frameApp: app, frameChannel: typeof window.astryx}), '*'); })();</script>\"></iframe><iframe id=\"served\" src=\"/_app/served.html\"></iframe><script type=\"module\" src=\"host.js\"></script></body></html>" to:@"index.html"];
  [self write:@"const parse = data => { try { return JSON.parse(data); } catch (_) { return null; } }; const waitFor = kind => new Promise(resolve => { const seen = (window.__messages || []).map(parse).find(d => d && d.kind === kind); if (seen) { resolve(seen); return; } const on = e => { const d = parse(e.data); if (d && d.kind === kind) { window.removeEventListener('message', on); resolve(d); } }; window.addEventListener('message', on); }); let stage = 'start'; const report = o => window.astryx.postMessage(JSON.stringify(o)); setTimeout(() => report({error: 'timeout', stage}), 25000); const frame = waitFor('srcdoc'); const served = waitFor('served'); import('./c/chunk-A.js').then(m => { stage = 'chunk'; return fetch('c/data.json').then(r => r.json()).then(async d => { stage = 'data'; const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('x')); let blocked = 'not-tried'; try { const r = await fetch('https://example.invalid/x'); blocked = 'loaded:' + r.status; } catch (e) { blocked = 'blocked'; } let app = 'not-tried'; try { const r = await fetch('/_app/ping?x=1'); app = r.status + ':' + (await r.text()); } catch (e) { app = 'unreadable'; } stage = 'frame'; const f = await frame; stage = 'served'; const s = await Promise.race([served, new Promise(r => setTimeout(() => r({kind: 'served', ran: false}), 1500))]); const el = document.getElementById('served'); let servedDoc = 'unknown'; try { servedDoc = el.contentDocument === null ? 'opaque' : 'reachable'; } catch (e) { servedDoc = 'opaque'; } let servedFrameOrigin = 'unknown'; try { servedFrameOrigin = el.contentWindow.location.href; } catch (e) { servedFrameOrigin = 'opaque'; } stage = 'report'; report({chunk: m.value, data: d.ok, secure: window.isSecureContext, digest: digest.byteLength, blocked, app, origin: location.origin, dns: document.getElementById('dns').rel, dnsControl: (document.querySelector('meta[http-equiv=\"x-dns-prefetch-control\"]') || {}).content, pre: document.getElementById('pre').rel, frameApp: f.frameApp, frameChannel: f.frameChannel, servedRan: s.ran !== false, servedDoc, servedFrameOrigin}); }); }).catch(e => report({error: String(e), stage}));" to:@"host.js"];
  [self write:@"export const value = 42;" to:@"c/chunk-A.js"];
  [self write:@"{\"ok\":true}" to:@"c/data.json"];
  [self write:@"body{color:red}" to:@"host.css"];
  [self write:@"<p>sub</p>" to:@"sub/index.html"];
  [self write:@"deep" to:@"sub/deeper/file.txt"];
  [self write:@"hidden" to:@".secret"];
  [self write:@"unknown kind" to:@"notes.unknownext"];
  NSMutableData *big = [NSMutableData dataWithLength:1024 * 1024 + 17];
  uint8_t *bytes = (uint8_t *)big.mutableBytes;
  for (NSUInteger i = 0; i < big.length; i++) bytes[i] = (uint8_t)(i % 251);
  [big writeToURL:[_root URLByAppendingPathComponent:@"a/font.woff2"] atomically:YES];
  [files createDirectoryAtURL:[_root URLByAppendingPathComponent:@"a" isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil];
  [big writeToURL:[_root URLByAppendingPathComponent:@"a/font.woff2"] atomically:YES];
  [@"outside the root" writeToURL:[_outside URLByAppendingPathComponent:@"secret.txt"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  // A symlink inside the folder that points outside it.
  [files createSymbolicLinkAtURL:[_root URLByAppendingPathComponent:@"escape.txt"] withDestinationURL:[_outside URLByAppendingPathComponent:@"secret.txt"] error:nil];
  [files createSymbolicLinkAtURL:[_root URLByAppendingPathComponent:@"escape-dir"] withDestinationURL:_outside error:nil];
  _handler = [[AstryxWebBundleSchemeHandler alloc] initWithName:@"viewer" root:_root namespace:@"app"];
  _events = [NSMutableArray array];
  NSMutableArray<NSDictionary *> *events = _events;
  AstryxWebBundleSetRequestSinkForTesting(^(NSDictionary *event) {
    [events addObject:event];
  });
}

- (void)tearDown
{
  AstryxWebBundleSetRequestSinkForTesting(nil);
  AstryxWebBundleSetNetworkBlockRulesForTesting(nil);
  [NSFileManager.defaultManager removeItemAtURL:_root.URLByDeletingLastPathComponent error:nil];
  // The web view goes whatever state it is in: a stalled WebContent process must not keep a navigation, a message
  // handler (the retain cycle through the user content controller) or the scheme handler alive past the test, which
  // is what hangs xcodebuild after a red real-page run.
  WKUserContentController *controller = _webView.configuration.userContentController;
  [controller removeAllUserScripts];
  [controller removeAllScriptMessageHandlers]; // every name and content world (by-name removal covers the page world only)
  [controller removeAllContentRuleLists];
  [self releaseWebView];
  [super tearDown];
}

/** Stops and releases the current web view (the configuration is left as is: a retry reuses it). */
- (void)releaseWebView
{
  WKWebView *webView = _webView;
  _webView = nil;
  if (webView == nil) return;
  [webView stopLoading];
  webView.navigationDelegate = nil;
  webView.UIDelegate = nil;
  [webView removeFromSuperview];
  // One turn of the run loop so WebKit's teardown messages go out before the next load or test.
  [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
}

- (void)write:(NSString *)text to:(NSString *)relative
{
  NSURL *file = [_root URLByAppendingPathComponent:relative];
  [NSFileManager.defaultManager createDirectoryAtURL:file.URLByDeletingLastPathComponent withIntermediateDirectories:YES attributes:nil error:nil];
  [text writeToURL:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
}

- (AstryxRecordingSchemeTask *)serve:(NSString *)url headers:(NSDictionary<NSString *, NSString *> *)headers
{
  AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:url headers:headers];
  [_handler webView:_webView startURLSchemeTask:task];
  [self waitFor:^BOOL {
    return task.finished;
  } timeout:5];
  return task;
}

- (AstryxRecordingSchemeTask *)serve:(NSString *)url
{
  return [self serve:url headers:@{}];
}

- (void)waitFor:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition() && [end timeIntervalSinceNow] > 0) [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
}

#pragma mark Pure rules

- (void)testBundleNamesAreDNSLabels
{
  for (NSString *name in @[ @"viewer", @"a", @"artifacts-viewer", @"v2", [@"" stringByPaddingToLength:63 withString:@"a" startingAtIndex:0] ]) XCTAssertTrue(AstryxWebBundleIsName(name), @"%@", name);
  for (NSString *name in @[ @"", @"Viewer", @"-viewer", @"viewer-", @"a.b", @"a_b", @"a b", @"a/b", [@"" stringByPaddingToLength:64 withString:@"a" startingAtIndex:0] ]) XCTAssertFalse(AstryxWebBundleIsName(name), @"%@", name);
  XCTAssertFalse(AstryxWebBundleIsName(nil));
}

- (void)testCheckedPathRefusesTraversalHiddenAndEmptySegmentsAndMapsFoldersToIndex
{
  NSDictionary<NSString *, NSString *> *accepted = @{
    @"astryx-bundle://viewer/" : @"/index.html",
    @"astryx-bundle://viewer" : @"/index.html",
    @"astryx-bundle://viewer/index.html" : @"/index.html",
    @"astryx-bundle://viewer/index.html?id=1&v=2" : @"/index.html",
    @"astryx-bundle://viewer/c/chunk-A.js" : @"/c/chunk-A.js",
    @"astryx-bundle://viewer/sub/" : @"/sub/index.html",
    @"astryx-bundle://viewer/a%20b/c.js" : @"/a b/c.js",
    @"astryx-bundle://viewer/sub/deeper/file.txt#frag" : @"/sub/deeper/file.txt",
  };
  [accepted enumerateKeysAndObjectsUsingBlock:^(NSString *url, NSString *expected, BOOL *stop) {
    XCTAssertEqualObjects(AstryxWebBundleCheckedPath([NSURL URLWithString:url]), expected, @"%@", url);
  }];
  for (NSString *url in @[
    @"astryx-bundle://viewer/../etc/passwd", @"astryx-bundle://viewer/a/../../b", @"astryx-bundle://viewer/%2e%2e/x", @"astryx-bundle://viewer/%2E%2E%2Fx",
    @"astryx-bundle://viewer/a%2F..%2Fb", @"astryx-bundle://viewer/./a", @"astryx-bundle://viewer/a//b", @"astryx-bundle://viewer/.secret",
    @"astryx-bundle://viewer/sub/.hidden/x", @"astryx-bundle://viewer/a%5Cb", @"astryx-bundle://viewer/a%00b", @"astryx-bundle://viewer/a%0Ab",
    @"astryx-bundle://viewer/a%7Fb", @"astryx-bundle://viewer/%E2%80%AEa", @"other-scheme://viewer/index.html",
  ]) {
    XCTAssertNil(AstryxWebBundleCheckedPath([NSURL URLWithString:url]), @"%@", url);
  }
}

- (void)testResolveFileStaysInsideTheRootAndServesRegularFilesOnly
{
  XCTAssertEqualObjects(AstryxWebBundleResolveFile(_root, @"/index.html").lastPathComponent, @"index.html");
  XCTAssertEqualObjects(AstryxWebBundleResolveFile(_root, @"/sub/deeper/file.txt").lastPathComponent, @"file.txt");
  XCTAssertNil(AstryxWebBundleResolveFile(_root, @"/escape.txt"), @"a symlink out of the root");
  XCTAssertNil(AstryxWebBundleResolveFile(_root, @"/escape-dir/secret.txt"), @"a directory symlink out of the root");
  XCTAssertNil(AstryxWebBundleResolveFile(_root, @"/sub"), @"a directory");
  XCTAssertNil(AstryxWebBundleResolveFile(_root, @"/missing.js"));
  XCTAssertNil(AstryxWebBundleResolveFile(_root, @"/../outside/secret.txt"));
}

- (void)testMIMETypesComeFromTheClosedTable
{
  NSDictionary<NSString *, NSString *> *expected = @{
    @"/index.html" : @"text/html; charset=utf-8", @"/host.js" : @"text/javascript; charset=utf-8", @"/m.mjs" : @"text/javascript; charset=utf-8",
    @"/host.css" : @"text/css; charset=utf-8", @"/d.json" : @"application/json; charset=utf-8", @"/a.wasm" : @"application/wasm", @"/f.woff2" : @"font/woff2",
    @"/f.woff" : @"font/woff", @"/f.ttf" : @"font/ttf", @"/i.svg" : @"image/svg+xml", @"/i.png" : @"image/png", @"/i.JPG" : @"image/jpeg", @"/v.mp4" : @"video/mp4",
    @"/a.mp3" : @"audio/mpeg", @"/t.txt" : @"text/plain; charset=utf-8", @"/s.map" : @"application/json; charset=utf-8", @"/m.webmanifest" : @"application/manifest+json",
    @"/d.pdf" : @"application/pdf",
  };
  [expected enumerateKeysAndObjectsUsingBlock:^(NSString *path, NSString *type, BOOL *stop) {
    XCTAssertEqualObjects(AstryxWebBundleMIMEType(path), type, @"%@", path);
  }];
  XCTAssertNil(AstryxWebBundleMIMEType(@"/notes.unknownext"));
  XCTAssertNil(AstryxWebBundleMIMEType(@"/noext"));
  XCTAssertNil(AstryxWebBundleMIMEType(@"/x.exe"));
  XCTAssertNil(AstryxWebBundleMIMEType(@"/x.html.bak"));
}

- (void)testRangeParsing
{
  AstryxWebBundleRange none = AstryxWebBundleParseRange(nil, 100);
  XCTAssertFalse(none.present);
  AstryxWebBundleRange whole = AstryxWebBundleParseRange(@"bytes=0-99", 100);
  XCTAssertTrue(whole.present && whole.valid && whole.satisfiable);
  XCTAssertEqual(whole.start, 0ULL);
  XCTAssertEqual(whole.end, 99ULL);
  AstryxWebBundleRange open = AstryxWebBundleParseRange(@"bytes=10-", 100);
  XCTAssertTrue(open.satisfiable);
  XCTAssertEqual(open.start, 10ULL);
  XCTAssertEqual(open.end, 99ULL);
  AstryxWebBundleRange suffix = AstryxWebBundleParseRange(@"bytes=-5", 100);
  XCTAssertTrue(suffix.satisfiable);
  XCTAssertEqual(suffix.start, 95ULL);
  XCTAssertEqual(suffix.end, 99ULL);
  AstryxWebBundleRange clipped = AstryxWebBundleParseRange(@"bytes=90-500", 100);
  XCTAssertTrue(clipped.satisfiable);
  XCTAssertEqual(clipped.end, 99ULL);
  AstryxWebBundleRange beyond = AstryxWebBundleParseRange(@"bytes=100-", 100);
  XCTAssertTrue(beyond.present && beyond.valid);
  XCTAssertFalse(beyond.satisfiable);
  AstryxWebBundleRange backwards = AstryxWebBundleParseRange(@"bytes=50-10", 100);
  XCTAssertFalse(backwards.valid);
  AstryxWebBundleRange multi = AstryxWebBundleParseRange(@"bytes=0-1,5-6", 100);
  XCTAssertTrue(multi.present);
  XCTAssertFalse(multi.valid);
  AstryxWebBundleRange units = AstryxWebBundleParseRange(@"items=0-1", 100);
  XCTAssertFalse(units.valid);
  AstryxWebBundleRange spaced = AstryxWebBundleParseRange(@"bytes = 0 - 9", 100);
  XCTAssertTrue(spaced.valid);
  XCTAssertEqual(spaced.end, 9ULL);
  AstryxWebBundleRange empty = AstryxWebBundleParseRange(@"bytes=0-", 0);
  XCTAssertFalse(empty.satisfiable);
}

#pragma mark Serving

- (void)testServesAFileWithTheHeadersAndNoStore
{
  AstryxRecordingSchemeTask *task = [self serve:@"astryx-bundle://viewer/c/chunk-A.js"];
  XCTAssertNil(task.error);
  XCTAssertEqual(task.response.statusCode, 200);
  XCTAssertEqualObjects([task header:@"Content-Type"], @"text/javascript; charset=utf-8");
  XCTAssertEqualObjects([task header:@"Content-Length"], @"24");
  XCTAssertEqualObjects([task header:@"X-Content-Type-Options"], @"nosniff");
  XCTAssertEqualObjects([task header:@"Cache-Control"], @"no-store");
  XCTAssertEqualObjects([task header:@"Accept-Ranges"], @"bytes");
  XCTAssertNil([task header:@"Content-Security-Policy"], @"only documents carry the policy");
  XCTAssertEqualObjects([[NSString alloc] initWithData:task.body encoding:NSUTF8StringEncoding], @"export const value = 42;");
}

- (void)testDocumentsCarryTheContentSecurityPolicyAndFoldersServeTheirIndex
{
  AstryxRecordingSchemeTask *page = [self serve:@"astryx-bundle://viewer/"];
  XCTAssertEqual(page.response.statusCode, 200);
  XCTAssertEqualObjects([page header:@"Content-Type"], @"text/html; charset=utf-8");
  NSString *policy = [page header:@"Content-Security-Policy"];
  XCTAssertNotNil(policy);
  XCTAssertTrue([policy containsString:@"default-src 'self' blob: data:"], @"%@", policy);
  XCTAssertTrue([policy containsString:@"connect-src 'self' blob: data:"], @"%@", policy);
  XCTAssertTrue([policy containsString:@"worker-src 'self' blob:"], @"%@", policy);
  XCTAssertFalse([policy containsString:@"http"], @"%@", policy);
  XCTAssertFalse([policy containsString:@"astryx-bundle:"], @"'self' names this bundle only, never the whole scheme: %@", policy);
  AstryxRecordingSchemeTask *sub = [self serve:@"astryx-bundle://viewer/sub/?x=1"];
  XCTAssertEqualObjects([[NSString alloc] initWithData:sub.body encoding:NSUTF8StringEncoding], @"<p>sub</p>");
}

- (void)testRefusedPathsAndUnknownTypesAre404WithNoBodyAndMissingFilesToo
{
  for (NSString *url in @[ @"astryx-bundle://viewer/../outside/secret.txt", @"astryx-bundle://viewer/escape.txt", @"astryx-bundle://viewer/escape-dir/secret.txt", @"astryx-bundle://viewer/.secret", @"astryx-bundle://viewer/notes.unknownext", @"astryx-bundle://viewer/missing.js", @"astryx-bundle://viewer/sub" ]) {
    AstryxRecordingSchemeTask *task = [self serve:url];
    XCTAssertEqual(task.response.statusCode, 404, @"%@", url);
    XCTAssertEqual(task.body.length, 0UL, @"%@", url);
    XCTAssertEqualObjects([task header:@"X-Content-Type-Options"], @"nosniff", @"%@", url);
    XCTAssertTrue(task.finished, @"%@", url);
  }
}

- (void)testAnotherBundlesHostIs403AndAnotherSchemeFails
{
  AstryxRecordingSchemeTask *other = [self serve:@"astryx-bundle://other/index.html"];
  XCTAssertEqual(other.response.statusCode, 403);
  XCTAssertEqual(other.body.length, 0UL);
  XCTAssertEqualObjects([other header:@"X-Astryx-Error"], @"cross-origin");
  AstryxRecordingSchemeTask *https = [self serve:@"https://viewer/index.html"];
  XCTAssertNotNil(https.error);
  XCTAssertNil(https.response);
}

- (void)testRangesOnAFileGive206WithContentRangeAnd416WhenUnsatisfiable
{
  AstryxRecordingSchemeTask *middle = [self serve:@"astryx-bundle://viewer/a/font.woff2" headers:@{@"Range" : @"bytes=100-299"}];
  XCTAssertEqual(middle.response.statusCode, 206);
  XCTAssertEqualObjects([middle header:@"Content-Range"], @"bytes 100-299/1048593");
  XCTAssertEqualObjects([middle header:@"Content-Length"], @"200");
  XCTAssertEqual(middle.body.length, 200UL);
  const uint8_t *bytes = (const uint8_t *)middle.body.bytes;
  XCTAssertEqual(bytes[0], (uint8_t)(100 % 251));
  XCTAssertEqual(bytes[199], (uint8_t)(299 % 251));
  AstryxRecordingSchemeTask *tail = [self serve:@"astryx-bundle://viewer/a/font.woff2" headers:@{@"Range" : @"bytes=-17"}];
  XCTAssertEqual(tail.response.statusCode, 206);
  XCTAssertEqualObjects([tail header:@"Content-Range"], @"bytes 1048576-1048592/1048593");
  XCTAssertEqual(tail.body.length, 17UL);
  AstryxRecordingSchemeTask *beyond = [self serve:@"astryx-bundle://viewer/a/font.woff2" headers:@{@"Range" : @"bytes=2000000-"}];
  XCTAssertEqual(beyond.response.statusCode, 416);
  XCTAssertEqualObjects([beyond header:@"Content-Range"], @"bytes */1048593");
  XCTAssertEqual(beyond.body.length, 0UL);
  AstryxRecordingSchemeTask *multi = [self serve:@"astryx-bundle://viewer/a/font.woff2" headers:@{@"Range" : @"bytes=0-1,5-6"}];
  XCTAssertEqual(multi.response.statusCode, 200, @"several ranges: the whole body");
  XCTAssertEqual(multi.body.length, 1048593UL);
}

- (void)testABigFileStreamsInChunksAndAStoppedTaskHearsNothingMore
{
  AstryxRecordingSchemeTask *whole = [self serve:@"astryx-bundle://viewer/a/font.woff2"];
  XCTAssertEqual(whole.response.statusCode, 200);
  XCTAssertEqual(whole.body.length, 1048593UL);
  XCTAssertGreaterThanOrEqual(whole.chunks, 4UL, @"256 KB reads");
  XCTAssertEqualObjects([whole header:@"Content-Length"], @"1048593");
  const uint8_t *bytes = (const uint8_t *)whole.body.bytes;
  XCTAssertEqual(bytes[1048592], (uint8_t)(1048592 % 251));

  AstryxRecordingSchemeTask *stopped = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/a/font.woff2" headers:@{}];
  __weak AstryxWebBundleSchemeHandler *handler = _handler;
  __weak WKWebView *webView = _webView;
  stopped.onReceiveData = ^(AstryxRecordingSchemeTask *task) {
    if (task.chunks == 1) [handler webView:webView stopURLSchemeTask:task];
  };
  [_handler webView:_webView startURLSchemeTask:stopped];
  [self waitFor:^BOOL {
    return NO;
  } timeout:0.5];
  XCTAssertEqual(stopped.chunks, 1UL, @"nothing after the stop");
  XCTAssertFalse(stopped.finished, @"a stopped task is never finished or failed by the handler");
}

#pragma mark The byte route

- (NSDictionary *)lastEvent
{
  return _events.lastObject;
}

- (void)testAppRoutePathsMatchTheSharedVectors
{
  // platform/test-vectors/web-bundles.json (the test spec's resources): read by Android's AstryxWebBundleRulesTest too,
  // so the path an app's onRequest handler receives — the part under /_app, leading slash kept, decoded once — is one
  // and the same on both platforms.
  NSURL *url = [[NSBundle bundleForClass:self.class] URLForResource:@"web-bundles" withExtension:@"json"];
  XCTAssertNotNil(url, @"the vectors are in the test bundle (podspec test.resources)");
  if (url == nil) return;
  NSDictionary *vectors = [NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfURL:url] options:0 error:nil];
  NSArray<NSDictionary *> *appRoute = vectors[@"appRoute"];
  XCTAssertGreaterThanOrEqual(appRoute.count, 5UL);
  for (NSDictionary *vector in appRoute) {
    NSUInteger before = _events.count;
    NSString *query = [vector[@"query"] length] > 0 ? [@"?" stringByAppendingString:vector[@"query"]] : @"";
    AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:[NSString stringWithFormat:@"astryx-bundle://viewer%@%@", vector[@"request"], query] headers:@{}];
    [_handler webView:_webView startURLSchemeTask:task];
    XCTAssertEqual(_events.count, before + 1, @"%@ reaches the app", vector[@"request"]);
    XCTAssertEqualObjects(self.lastEvent[@"path"], vector[@"path"], @"%@: %@", vector[@"request"], vector[@"why"]);
    XCTAssertEqualObjects(self.lastEvent[@"query"], vector[@"query"] ?: @"", @"%@", vector[@"request"]);
  }
  for (NSDictionary *vector in (NSArray<NSDictionary *> *)vectors[@"notAppRoute"]) {
    NSUInteger before = _events.count;
    AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:[NSString stringWithFormat:@"astryx-bundle://viewer%@", vector[@"request"]] headers:@{}];
    [_handler webView:_webView startURLSchemeTask:task];
    [self waitFor:^BOOL {
      return task.finished;
    } timeout:5];
    XCTAssertEqual(_events.count, before, @"%@ is not the byte route: %@", vector[@"request"], vector[@"why"]);
  }
}

- (void)testAppRouteEmitsOneEventWithTheCheckedPathQueryAndRange
{
  AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/bytes/id%201/v2/a%2Fb.png?x=1&y=../z" headers:@{@"Range" : @"bytes=10-19"}];
  [_handler webView:_webView startURLSchemeTask:task];
  XCTAssertEqual(_events.count, 1UL);
  NSDictionary *event = self.lastEvent;
  XCTAssertEqualObjects(event[@"name"], @"viewer");
  XCTAssertEqualObjects(event[@"path"], @"/bytes/id 1/v2/a/b.png", @"percent-decoded segments; an encoded slash is a separator too");
  XCTAssertEqualObjects(event[@"query"], @"x=1&y=../z");
  XCTAssertEqualObjects(event[@"hasRange"], @YES);
  XCTAssertEqualObjects(event[@"rangeStart"], @10);
  XCTAssertEqualObjects(event[@"rangeEnd"], @19);
  NSString *requestId = event[@"requestId"];
  XCTAssertGreaterThanOrEqual(requestId.length, 16UL);
  XCTAssertFalse(task.finished, @"waiting for the app");
  NSDictionary *answer = AstryxWebBundleRespond(@{@"requestId" : requestId, @"status" : @200, @"contentType" : @"image/png", @"base64" : [[@"png!" dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0]}, @"app");
  XCTAssertEqualObjects(answer[@"status"], @"ok");
  [self waitFor:^BOOL {
    return task.finished;
  } timeout:2];
  XCTAssertEqual(task.response.statusCode, 200);
  XCTAssertEqualObjects([task header:@"Content-Type"], @"image/png");
  XCTAssertEqualObjects([task header:@"Content-Length"], @"4");
  XCTAssertEqualObjects([task header:@"X-Content-Type-Options"], @"nosniff");
  XCTAssertEqualObjects([task header:@"Cache-Control"], @"no-store");
  XCTAssertEqualObjects([[NSString alloc] initWithData:task.body encoding:NSUTF8StringEncoding], @"png!");
  // A second answer is no-request.
  NSDictionary *again = AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"image/png", @"text" : @"x"}, @"app");
  XCTAssertEqualObjects(again[@"status"], @"error");
  XCTAssertEqualObjects(again[@"reason"], @"no-request");
}

- (void)testAppRouteIsReadOnlyAndKeepsATrailingSlash
{
  AstryxRecordingSchemeTask *post = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/save" headers:@{}];
  NSMutableURLRequest *request = [post.request mutableCopy];
  request.HTTPMethod = @"POST";
  request.HTTPBody = [@"x=1" dataUsingEncoding:NSUTF8StringEncoding];
  post.request = request;
  [_handler webView:_webView startURLSchemeTask:post];
  [self waitFor:^BOOL {
    return post.finished;
  } timeout:2];
  XCTAssertEqual(post.response.statusCode, 405, @"a request never has a side effect: GET only");
  XCTAssertEqualObjects([post header:@"X-Astryx-Error"], @"method");
  XCTAssertEqual(_events.count, 0UL, @"no event for a refused method");
  XCTAssertNil([post header:@"Access-Control-Allow-Origin"], @"never a CORS header");

  AstryxRecordingSchemeTask *folder = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/files/dir/" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:folder];
  XCTAssertEqualObjects(self.lastEvent[@"path"], @"/files/dir/", @"no index mapping under the byte route");
  AstryxRecordingSchemeTask *root = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:root];
  XCTAssertEqualObjects(self.lastEvent[@"path"], @"/");
  XCTAssertEqualObjects(AstryxWebBundleCheckedPath([NSURL URLWithString:@"astryx-bundle://viewer/_app"]), @"/_app", @"without the slash it is a folder file (none), not the route");
}

- (void)testResourceFoldersResolveInsideTheBundlesResourcesForTheAppRuntimeOnly
{
  // A flat bundle in a temporary folder stands in for the app bundle (its resourceURL is the folder itself).
  NSURL *bundleDir = [_root.URLByDeletingLastPathComponent URLByAppendingPathComponent:@"App.bundle" isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:[bundleDir URLByAppendingPathComponent:@"web/viewer" isDirectory:YES] withIntermediateDirectories:YES attributes:nil error:nil];
  [@"x" writeToURL:[bundleDir URLByAppendingPathComponent:@"main.jsbundle"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
  [NSFileManager.defaultManager createSymbolicLinkAtURL:[bundleDir URLByAppendingPathComponent:@"escape"] withDestinationURL:_outside error:nil];
  NSBundle *bundle = [NSBundle bundleWithURL:bundleDir];
  XCTAssertNotNil(bundle);
  XCTAssertEqualObjects(AstryxWebBundleResolveResource(@"web/viewer", @"app", bundle).lastPathComponent, @"viewer");
  XCTAssertEqualObjects(AstryxWebBundleResolveResource(@"web", @"app", bundle).lastPathComponent, @"web");
  XCTAssertNil(AstryxWebBundleResolveResource(@"web/viewer", @"preview-0123456789abcdef", bundle), @"a Preview project never serves the host's folders");
  XCTAssertNil(AstryxWebBundleResolveResource(@"", @"app", bundle), @"the bundle root itself is never served");
  XCTAssertNil(AstryxWebBundleResolveResource(@".", @"app", bundle));
  XCTAssertNil(AstryxWebBundleResolveResource(@"web/..", @"app", bundle));
  XCTAssertNil(AstryxWebBundleResolveResource(@"../outside", @"app", bundle));
  XCTAssertNil(AstryxWebBundleResolveResource(@"/web/viewer", @"app", bundle));
  XCTAssertNil(AstryxWebBundleResolveResource(@"web//viewer", @"app", bundle));
  XCTAssertNil(AstryxWebBundleResolveResource(@"escape", @"app", bundle), @"a symlink out of the resources");
  XCTAssertNil(AstryxWebBundleResolveResource(@"main.jsbundle", @"app", bundle), @"a file, not a folder");
  XCTAssertNil(AstryxWebBundleResolveResource(@"missing", @"app", bundle));
  XCTAssertNil(AstryxWebBundleResolveResource(nil, @"app", bundle));
}

- (void)testEveryByteRouteAnswerIsSandboxedAndAMissingMainDocumentIsReported
{
  // An app-served HTML document on the byte route: `Content-Security-Policy: sandbox`, so framed or navigated to it has an
  // opaque origin and runs no script — never the bundle origin (no parent DOM, no channel, no readable byte route).
  AstryxRecordingSchemeTask *page = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/doc.html" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:page];
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : self.lastEvent[@"requestId"], @"contentType" : @"text/html", @"text" : @"<script>parent.document</script>"}, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return page.finished;
  } timeout:2];
  XCTAssertEqualObjects([page header:@"Content-Security-Policy"], @"sandbox");
  XCTAssertNil([page header:@"Access-Control-Allow-Origin"]);
  // Every answer of the route is sandboxed: a JSON body, and the errors (405; the 504 and no-listener 404 share the helper).
  AstryxRecordingSchemeTask *json = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/info" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:json];
  AstryxWebBundleRespond(@{@"requestId" : self.lastEvent[@"requestId"], @"contentType" : @"application/json", @"text" : @"{}", @"errorCode" : @"a-very-long-token-with-more-than-sixty-four-characters-in-it-which-is-fine-now-no-cap"}, @"app");
  [self waitFor:^BOOL {
    return json.finished;
  } timeout:2];
  XCTAssertEqualObjects([json header:@"Content-Security-Policy"], @"sandbox");
  XCTAssertEqualObjects([json header:@"X-Astryx-Error"], @"a-very-long-token-with-more-than-sixty-four-characters-in-it-which-is-fine-now-no-cap", @"a token has no length cap");
  AstryxRecordingSchemeTask *post = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/x" headers:@{}];
  NSMutableURLRequest *request = [post.request mutableCopy];
  request.HTTPMethod = @"POST";
  post.request = request;
  [_handler webView:_webView startURLSchemeTask:post];
  XCTAssertEqual(post.response.statusCode, 405);
  XCTAssertEqualObjects([post header:@"Content-Security-Policy"], @"sandbox");
  // Folder documents carry the page policy, never the sandbox.
  AstryxRecordingSchemeTask *index = [self serve:@"astryx-bundle://viewer/index.html"];
  XCTAssertTrue([[index header:@"Content-Security-Policy"] hasPrefix:@"default-src 'self'"], @"%@", [index header:@"Content-Security-Policy"]);

  // The view's own main document answered outside 2xx (a typo in bundlePath): the handler tells the view, which reports onError.
  __block NSURL *reportedURL = nil;
  __block NSInteger reportedStatus = 0;
  _handler.onMainDocumentStatus = ^(NSURL *url, NSInteger status) {
    reportedURL = url;
    reportedStatus = status;
  };
  AstryxRecordingSchemeTask *missing = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/indx.html" headers:@{}];
  NSMutableURLRequest *main = [missing.request mutableCopy];
  main.mainDocumentURL = main.URL;
  missing.request = main;
  [_handler webView:_webView startURLSchemeTask:missing];
  [self waitFor:^BOOL {
    return missing.finished;
  } timeout:2];
  XCTAssertEqual(missing.response.statusCode, 404);
  XCTAssertEqualObjects(reportedURL.absoluteString, @"astryx-bundle://viewer/indx.html");
  XCTAssertEqual(reportedStatus, 404L);
  // A subresource's 404 is the page's business: not reported.
  reportedURL = nil;
  AstryxRecordingSchemeTask *sub = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/c/missing.js" headers:@{}];
  NSMutableURLRequest *subRequest = [sub.request mutableCopy];
  subRequest.mainDocumentURL = [NSURL URLWithString:@"astryx-bundle://viewer/index.html"];
  sub.request = subRequest;
  [_handler webView:_webView startURLSchemeTask:sub];
  [self waitFor:^BOOL {
    return sub.finished;
  } timeout:2];
  XCTAssertNil(reportedURL);
  _handler.onMainDocumentStatus = nil;
}

- (void)testAppRouteRefusesTraversalBeforeAnyEventAndOtherNamespacesCannotAnswer
{
  AstryxRecordingSchemeTask *bad = [self serve:@"astryx-bundle://viewer/_app/../index.html"];
  XCTAssertEqual(bad.response.statusCode, 404);
  XCTAssertEqual(_events.count, 0UL);
  AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/render-info" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:task];
  NSString *requestId = self.lastEvent[@"requestId"];
  NSDictionary *wrong = AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"application/json", @"text" : @"{}"}, @"preview-0123456789abcdef");
  XCTAssertEqualObjects(wrong[@"reason"], @"no-request", @"another runtime cannot answer the app's request");
  XCTAssertFalse(task.finished);
  NSDictionary *right = AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"application/json", @"text" : @"{\"a\":1}"}, @"app");
  XCTAssertEqualObjects(right[@"status"], @"ok");
  [self waitFor:^BOOL {
    return task.finished;
  } timeout:2];
  XCTAssertEqualObjects([task header:@"Content-Type"], @"application/json");
  XCTAssertEqualObjects([[NSString alloc] initWithData:task.body encoding:NSUTF8StringEncoding], @"{\"a\":1}");
  XCTAssertEqualObjects([task header:@"Content-Length"], @"7");
}

- (void)testAppRouteErrorStatusCarriesTheErrorHeaderAndContentRangeGives206
{
  AstryxRecordingSchemeTask *missing = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/bytes/x" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:missing];
  AstryxWebBundleRespond(@{@"requestId" : self.lastEvent[@"requestId"], @"status" : @404, @"contentType" : @"text/plain", @"text" : @"", @"errorCode" : @"not-found"}, @"app");
  [self waitFor:^BOOL {
    return missing.finished;
  } timeout:2];
  XCTAssertEqual(missing.response.statusCode, 404);
  XCTAssertEqualObjects([missing header:@"X-Astryx-Error"], @"not-found");

  AstryxRecordingSchemeTask *partial = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/media/v.mp4" headers:@{@"Range" : @"bytes=0-3"}];
  [_handler webView:_webView startURLSchemeTask:partial];
  AstryxWebBundleRespond(@{@"requestId" : self.lastEvent[@"requestId"], @"status" : @206, @"contentType" : @"video/mp4", @"base64" : [[@"abcd" dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0], @"contentRangeStart" : @0, @"contentRangeEnd" : @3, @"contentRangeTotal" : @100}, @"app");
  [self waitFor:^BOOL {
    return partial.finished;
  } timeout:2];
  XCTAssertEqual(partial.response.statusCode, 206);
  XCTAssertEqualObjects([partial header:@"Content-Range"], @"bytes 0-3/100");
  XCTAssertEqualObjects([partial header:@"Content-Length"], @"4");
  XCTAssertEqualObjects([partial header:@"Accept-Ranges"], @"bytes");
}

- (void)testAppRouteStreamsWriteChunksUntilEndAndRefusesBadBodies
{
  AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/stream" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:task];
  NSString *requestId = self.lastEvent[@"requestId"];
  NSDictionary *bad = AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain"}, @"app");
  XCTAssertEqualObjects(bad[@"reason"], @"invalid-config", @"no body kind");
  NSDictionary *two = AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"text" : @"a", @"base64" : @"YQ=="}, @"app");
  XCTAssertEqualObjects(two[@"reason"], @"invalid-config", @"two body kinds");
  XCTAssertFalse(task.finished);
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"isStream" : @YES}, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return task.response != nil;
  } timeout:2];
  XCTAssertEqual(task.response.statusCode, 200);
  XCTAssertNil([task header:@"Content-Length"], @"a stream has no length");
  XCTAssertEqualObjects(AstryxWebBundleWrite(requestId, [[@"hello " dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0], @"app")[@"status"], @"ok");
  XCTAssertEqualObjects(AstryxWebBundleWrite(requestId, [[@"world" dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0], @"app")[@"status"], @"ok");
  XCTAssertEqualObjects(AstryxWebBundleWrite(requestId, @"not base64!", @"app")[@"reason"], @"invalid-config");
  XCTAssertFalse(task.finished);
  XCTAssertEqualObjects(AstryxWebBundleEnd(requestId, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return task.finished;
  } timeout:2];
  XCTAssertEqualObjects([[NSString alloc] initWithData:task.body encoding:NSUTF8StringEncoding], @"hello world");
  XCTAssertEqual(task.chunks, 2UL);
  XCTAssertEqualObjects(AstryxWebBundleWrite(requestId, @"YQ==", @"app")[@"reason"], @"no-request");
  XCTAssertEqualObjects(AstryxWebBundleEnd(requestId, @"app")[@"reason"], @"no-request");
}

- (void)testAppRouteFileBodyStreamsACacheFileWithTheRequestsRangeCutNatively
{
  // The runtime's AstryxFiles cache: <Caches>/AstryxFiles/<namespace>/<name>.
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  NSURL *dir = [[caches URLByAppendingPathComponent:@"AstryxFiles" isDirectory:YES] URLByAppendingPathComponent:@"app" isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:nil];
  NSString *name = [NSString stringWithFormat:@"bundle-test-%@.bin", NSUUID.UUID.UUIDString];
  NSMutableData *data = [NSMutableData dataWithLength:300000];
  uint8_t *bytes = (uint8_t *)data.mutableBytes;
  for (NSUInteger i = 0; i < data.length; i++) bytes[i] = (uint8_t)(i % 199);
  [data writeToURL:[dir URLByAppendingPathComponent:name] atomically:YES];

  AstryxRecordingSchemeTask *ranged = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/media/x" headers:@{@"Range" : @"bytes=1000-1999"}];
  [_handler webView:_webView startURLSchemeTask:ranged];
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : self.lastEvent[@"requestId"], @"contentType" : @"application/octet-stream", @"file" : name}, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return ranged.finished;
  } timeout:5];
  XCTAssertEqual(ranged.response.statusCode, 206);
  XCTAssertEqualObjects([ranged header:@"Content-Range"], @"bytes 1000-1999/300000");
  XCTAssertEqual(ranged.body.length, 1000UL);
  XCTAssertEqual(((const uint8_t *)ranged.body.bytes)[0], (uint8_t)(1000 % 199));

  AstryxRecordingSchemeTask *whole = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/media/x" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:whole];
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : self.lastEvent[@"requestId"], @"contentType" : @"application/octet-stream", @"file" : name}, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return whole.finished;
  } timeout:5];
  XCTAssertEqual(whole.response.statusCode, 200);
  XCTAssertEqual(whole.body.length, 300000UL);
  XCTAssertEqualObjects([whole header:@"Content-Length"], @"300000");
  XCTAssertGreaterThanOrEqual(whole.chunks, 2UL);

  // A name that is a path, a hidden name, another namespace's file, and a missing file: not-found or invalid-config, nothing served.
  AstryxRecordingSchemeTask *escape = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/media/y" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:escape];
  NSString *requestId = self.lastEvent[@"requestId"];
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"file" : @"../other/x"}, @"app")[@"reason"], @"invalid-config");
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"file" : @".hidden"}, @"app")[@"reason"], @"invalid-config");
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"file" : @"no-such-file.bin"}, @"app")[@"reason"], @"not-found");
  XCTAssertFalse(escape.finished, @"the request stays open for a good answer");
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"status" : @404, @"contentType" : @"text/plain", @"text" : @""}, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return escape.finished;
  } timeout:2];
  [NSFileManager.defaultManager removeItemAtURL:[dir URLByAppendingPathComponent:name] error:nil];
}

- (void)testAppRouteStoppedTaskIsDroppedAndAnUnansweredOneTimesOutWith504
{
  AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/slow" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:task];
  NSString *requestId = self.lastEvent[@"requestId"];
  [_handler webView:_webView stopURLSchemeTask:task];
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"text" : @"late"}, @"app")[@"reason"], @"no-request");
  XCTAssertFalse(task.finished);
  XCTAssertNil(task.response);

  AstryxWebBundleSetRequestTimeoutForTesting(0.3);
  AstryxRecordingSchemeTask *slow = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/slow" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:slow];
  NSString *slowId = self.lastEvent[@"requestId"];
  [self waitFor:^BOOL {
    return slow.finished;
  } timeout:3];
  AstryxWebBundleSetRequestTimeoutForTesting(0);
  XCTAssertEqual(slow.response.statusCode, 504);
  XCTAssertEqualObjects([slow header:@"X-Astryx-Error"], @"timeout");
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : slowId, @"contentType" : @"text/plain", @"text" : @"late"}, @"app")[@"reason"], @"no-request");
}

- (void)testAStreamIdlePastTheTimeBoundFailsItsTaskAndAWriteReArmsIt
{
  AstryxWebBundleSetRequestTimeoutForTesting(0.3);
  AstryxRecordingSchemeTask *task = [[AstryxRecordingSchemeTask alloc] initWithURL:@"astryx-bundle://viewer/_app/stream" headers:@{}];
  [_handler webView:_webView startURLSchemeTask:task];
  NSString *requestId = self.lastEvent[@"requestId"];
  XCTAssertEqualObjects(AstryxWebBundleRespond(@{@"requestId" : requestId, @"contentType" : @"text/plain", @"isStream" : @YES}, @"app")[@"status"], @"ok");
  [self waitFor:^BOOL {
    return NO;
  } timeout:0.2];
  XCTAssertEqualObjects(AstryxWebBundleWrite(requestId, [[@"a" dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0], @"app")[@"status"], @"ok", @"a write within the bound re-arms it");
  [self waitFor:^BOOL {
    return NO;
  } timeout:0.2];
  XCTAssertFalse(task.finished, @"still within the re-armed bound");
  [self waitFor:^BOOL {
    return task.finished;
  } timeout:2];
  AstryxWebBundleSetRequestTimeoutForTesting(0);
  XCTAssertTrue(task.finished);
  XCTAssertNotNil(task.error, @"an abandoned stream fails the task");
  XCTAssertEqual(task.error.code, NSURLErrorTimedOut);
  XCTAssertEqualObjects(AstryxWebBundleEnd(requestId, @"app")[@"reason"], @"no-request");
}

#pragma mark The channel

- (void)testTheChannelTakesMainFrameMessagesOfThePagesOwnOriginOnly
{
  NSString *home = @"astryx-bundle://viewer";
  // Revision 11: the serialized origin the message event carries; opaque → "null".
  XCTAssertEqualObjects(AstryxWebMessageOrigin(nil), @"null");
  XCTAssertTrue(AstryxWebChannelAccepts(YES, home, home, @[], NO));
  XCTAssertFalse(AstryxWebChannelAccepts(NO, home, home, @[], NO), @"a subframe of the page's own origin is dropped");
  XCTAssertFalse(AstryxWebChannelAccepts(NO, nil, home, @[], NO), @"a sandboxed (opaque-origin) frame is dropped");
  XCTAssertFalse(AstryxWebChannelAccepts(YES, nil, home, @[], NO), @"an opaque origin in the main frame (a data: page) is dropped");
  XCTAssertFalse(AstryxWebChannelAccepts(YES, @"astryx-bundle://other", home, @[], NO), @"another bundle's origin is dropped");
  XCTAssertFalse(AstryxWebChannelAccepts(YES, @"https://example.com", home, @[], NO));
  XCTAssertTrue(AstryxWebChannelAccepts(YES, @"https://docs.example.com", @"https://example.com", @[ @"https://docs.example.com" ], NO), @"an allowed origin");
  XCTAssertFalse(AstryxWebChannelAccepts(NO, @"https://docs.example.com", @"https://example.com", @[ @"https://docs.example.com" ], NO));
  // An inline document without a base: its opaque origin, main frame only.
  XCTAssertTrue(AstryxWebChannelAccepts(YES, nil, nil, @[], YES));
  XCTAssertFalse(AstryxWebChannelAccepts(NO, nil, nil, @[], YES));
  XCTAssertFalse(AstryxWebChannelAccepts(YES, @"https://example.com", nil, @[], YES));
  // Nothing loaded yet: nothing accepted.
  XCTAssertFalse(AstryxWebChannelAccepts(YES, nil, nil, @[], NO));
  XCTAssertFalse(AstryxWebChannelAccepts(YES, @"https://example.com", nil, nil, NO));
  // A bundle page: the view passes an empty list whatever `allowedOrigins` said (AstryxWebView.mm, revision 8), so a
  // listed remote origin is not admitted.
  XCTAssertFalse(AstryxWebChannelAccepts(YES, @"https://docs.example.com", home, @[], NO), @"a bundle view admits only its own origin");
}

#pragma mark The network block

/** The reference app's one-rule form (a disjunction in `url-filter`) does not compile on this WebKit; the split rules do. Evidence for the owner (the lane report); the platform ships the four-rule list. */
- (void)testADisjunctionInTheURLFilterDoesNotCompileOnThisWebKitAndTheSplitRulesDo
{
  NSString *disjunction = @"[{\"trigger\":{\"url-filter\":\"^(https?|wss?)://\"},\"action\":{\"type\":\"block\"}}]";
  NSString *split = @"[{\"trigger\":{\"url-filter\":\"^https?://\"},\"action\":{\"type\":\"block\"}},{\"trigger\":{\"url-filter\":\"^wss?://\"},\"action\":{\"type\":\"block\"}}]";
  __block NSString *verdictDisjunction = nil, *verdictSplit = nil;
  XCTestExpectation *one = [self expectationWithDescription:@"disjunction"], *two = [self expectationWithDescription:@"split"];
  [WKContentRuleListStore.defaultStore compileContentRuleListForIdentifier:[@"astryx-probe-disjunction-" stringByAppendingString:NSUUID.UUID.UUIDString] encodedContentRuleList:disjunction completionHandler:^(WKContentRuleList *list, NSError *error) {
    verdictDisjunction = list != nil ? @"COMPILED" : [NSString stringWithFormat:@"FAILED: %@ %@", error.domain, error.userInfo[NSHelpAnchorErrorKey] ?: error.localizedDescription];
    [one fulfill];
  }];
  [WKContentRuleListStore.defaultStore compileContentRuleListForIdentifier:[@"astryx-probe-split-" stringByAppendingString:NSUUID.UUID.UUIDString] encodedContentRuleList:split completionHandler:^(WKContentRuleList *list, NSError *error) {
    verdictSplit = list != nil ? @"COMPILED" : [NSString stringWithFormat:@"FAILED: %@", error];
    [two fulfill];
  }];
  [self waitForExpectations:@[ one, two ] timeout:20];
  NSLog(@"[rule list probe] iOS %@: disjunction `^(https?|wss?)://` → %@; split → %@", UIDevice.currentDevice.systemVersion, verdictDisjunction, verdictSplit);
  XCTAssertEqualObjects(verdictSplit, @"COMPILED");
  XCTAssertTrue([verdictDisjunction hasPrefix:@"FAILED: WKErrorDomain"], @"%@", verdictDisjunction);
}

- (void)testTheRuleListCompilesAndBlocksWebSchemes
{
  XCTestExpectation *compiled = [self expectationWithDescription:@"rule list"];
  __block WKContentRuleList *list = nil;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    list = ruleList;
    [compiled fulfill];
  });
  [self waitForExpectations:@[ compiled ] timeout:10];
  XCTAssertNotNil(list, @"the rule list must compile: without it a bundle view loads nothing (fail closed) — a failed compile is not a block");
  XCTAssertEqualObjects(list.identifier, @"astryx-bundle-no-network");
  NSString *rules = AstryxWebBundleNetworkBlockRules();
  NSArray *parsed = [NSJSONSerialization JSONObjectWithData:[rules dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
  XCTAssertEqual(parsed.count, 4UL, @"one rule per scheme (WebKit's parser takes no disjunction): %@", rules);
  NSMutableArray *filters = [NSMutableArray array];
  for (NSDictionary *rule in parsed) {
    [filters addObject:rule[@"trigger"][@"url-filter"]];
    XCTAssertEqualObjects(rule[@"action"][@"type"], @"block");
    XCTAssertNil(rule[@"trigger"][@"resource-type"], @"every resource type");
  }
  XCTAssertEqualObjects(filters, (@[ @"^https?://", @"^wss?://", @"^ftp://", @"^file://" ]));
  XCTAssertFalse([rules containsString:@"|"], @"no disjunction anywhere in the rules");
}

/** A rule list that does not compile closes every bundle view: the first caller gets nil, so does the next (the verdict is kept for the process, never retried into a load), and only the shipped rules compile again. */
- (void)testARuleListThatDoesNotCompileFailsClosedForEveryCallerUntilReset
{
  // The reference app's shape, which WebKit refuses (the probe above); any unparsable JSON behaves the same.
  AstryxWebBundleSetNetworkBlockRulesForTesting(@"[{\"trigger\":{\"url-filter\":\"^(https?|wss?|ftp|file)://\"},\"action\":{\"type\":\"block\"}}]");
  XCTestExpectation *first = [self expectationWithDescription:@"first caller"];
  __block BOOL firstCalled = NO, firstNil = NO;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    firstCalled = YES;
    firstNil = ruleList == nil;
    [first fulfill];
  });
  [self waitForExpectations:@[ first ] timeout:10];
  XCTAssertTrue(firstCalled && firstNil, @"a list that does not compile answers nil: the view loads nothing and reports `error`");
  // The second caller is answered at once with the same nil: no second compile, no fail-open retry.
  __block BOOL secondAnswered = NO, secondNil = NO;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    secondAnswered = YES;
    secondNil = ruleList == nil;
  });
  XCTAssertTrue(secondAnswered, @"the remembered verdict answers synchronously");
  XCTAssertTrue(secondNil, @"the failure is remembered for the process");
  // Malformed JSON closes the same way.
  AstryxWebBundleSetNetworkBlockRulesForTesting(@"not json");
  XCTestExpectation *malformed = [self expectationWithDescription:@"malformed"];
  __block BOOL malformedNil = NO;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    malformedNil = ruleList == nil;
    [malformed fulfill];
  });
  [self waitForExpectations:@[ malformed ] timeout:10];
  XCTAssertTrue(malformedNil);
  // Back to the shipped rules: they compile.
  AstryxWebBundleSetNetworkBlockRulesForTesting(nil);
  XCTestExpectation *shipped = [self expectationWithDescription:@"shipped"];
  __block WKContentRuleList *list = nil;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    list = ruleList;
    [shipped fulfill];
  });
  [self waitForExpectations:@[ shipped ] timeout:10];
  XCTAssertNotNil(list);
  XCTAssertEqualObjects(list.identifier, @"astryx-bundle-no-network");
}

/** Which compile errors are the process's verdict: the rules refused (WKErrorContentRuleListStoreCompileFailed); a store or process error is transient and the next view compiles again. */
- (void)testOnlyARefusedRuleListIsRememberedForTheProcess
{
  XCTAssertTrue(AstryxWebBundleRuleListErrorIsPermanent([NSError errorWithDomain:WKErrorDomain code:WKErrorContentRuleListStoreCompileFailed userInfo:nil]));
  XCTAssertFalse(AstryxWebBundleRuleListErrorIsPermanent([NSError errorWithDomain:WKErrorDomain code:WKErrorContentRuleListStoreLookUpFailed userInfo:nil]));
  XCTAssertFalse(AstryxWebBundleRuleListErrorIsPermanent([NSError errorWithDomain:WKErrorDomain code:WKErrorWebContentProcessTerminated userInfo:nil]));
  XCTAssertFalse(AstryxWebBundleRuleListErrorIsPermanent([NSError errorWithDomain:NSCocoaErrorDomain code:NSFileReadNoSuchFileError userInfo:nil]));
  XCTAssertFalse(AstryxWebBundleRuleListErrorIsPermanent(nil));
}

/** Every rule the shipped list carries compiles on its own too (so a future edit that breaks one rule is named, not hidden in the whole list's verdict). */
- (void)testEachShippedRuleCompilesOnItsOwn
{
  NSArray *parsed = [NSJSONSerialization JSONObjectWithData:[AstryxWebBundleNetworkBlockRules() dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
  XCTAssertEqual(parsed.count, 4UL);
  NSMutableArray<XCTestExpectation *> *expectations = [NSMutableArray array];
  for (NSDictionary *rule in parsed) {
    NSString *filter = rule[@"trigger"][@"url-filter"];
    XCTestExpectation *one = [self expectationWithDescription:filter];
    [expectations addObject:one];
    NSString *json = [[NSString alloc] initWithData:[NSJSONSerialization dataWithJSONObject:@[ rule ] options:0 error:nil] encoding:NSUTF8StringEncoding];
    [WKContentRuleListStore.defaultStore compileContentRuleListForIdentifier:[@"astryx-probe-rule-" stringByAppendingString:NSUUID.UUID.UUIDString] encodedContentRuleList:json completionHandler:^(WKContentRuleList *list, NSError *error) {
      XCTAssertNotNil(list, @"rule %@ compiles: %@", filter, error);
      [one fulfill];
    }];
  }
  [self waitForExpectations:expectations timeout:20];
}

#pragma mark A real code-split folder (opt-in)

/**
 * With `ASTRYX_BUNDLE_SMOKE_FOLDER` set to a code-split web folder on this machine (a viewer build: index.html, module
 * chunks, fonts), the handler serves it to a real WKWebView: the page's module graph loads through the scheme handler,
 * nothing reaches a network, and every served response carried the headers. Skipped without the variable (the folder is
 * not part of the repository).
 */
/**
 * Opt-in (ASTRYX_BUNDLE_PROBE_FOLDER = a copy of a web viewer page): the consumer's risk checks on WebKit's custom
 * scheme — the page boots and posts `ready` through a ReactNativeWebView shim, a module worker of the bundle origin starts,
 * a woff2 under /excalidraw-assets/fonts is served, and (a known gap) the `.figtree` fonts are refused by the closed MIME
 * table. Evidence is logged as `[viewer probe]`; the assertions are the platform's own promises (served files, a 404 for
 * an unknown extension), not the viewer's behaviour.
 */
- (void)testTheArtifactsViewerFolderBootsAndItsWorkersAndFontsLoad
{
  NSString *folder = NSProcessInfo.processInfo.environment[@"ASTRYX_BUNDLE_PROBE_FOLDER"];
  if (folder.length == 0) {
    XCTSkip(@"ASTRYX_BUNDLE_PROBE_FOLDER not set");
  }
  BOOL isDirectory = NO;
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:folder isDirectory:&isDirectory] && isDirectory, @"%@", folder);
  AstryxProbeBundleHandler *handler = [[AstryxProbeBundleHandler alloc] initWithName:@"viewer" root:[NSURL fileURLWithPath:folder isDirectory:YES] namespace:@"app"];
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
  configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  [configuration setURLSchemeHandler:handler forURLScheme:AstryxWebBundleScheme];
  XCTestExpectation *compiled = [self expectationWithDescription:@"rule list"];
  __block WKContentRuleList *list = nil;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    list = ruleList;
    [compiled fulfill];
  });
  [self waitForExpectations:@[ compiled ] timeout:10];
  XCTAssertNotNil(list);
  if (list == nil) return;
  [configuration.userContentController addContentRuleList:list];
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:AstryxWebHardeningSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO]];
  // The host app's channel as the viewer expects it (window.ReactNativeWebView.postMessage), plus console capture.
  NSMutableArray *posted = [NSMutableArray array];
  AstryxTestMessageHandler *messages = [[AstryxTestMessageHandler alloc] initWithBlock:^(id body) {
    [posted addObject:body ?: NSNull.null];
  }];
  [configuration.userContentController addScriptMessageHandler:messages name:@"astryxTest"];
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:@"window.ReactNativeWebView = {postMessage: m => window.webkit.messageHandlers.astryxTest.postMessage(String(m))}; for (const level of ['error', 'warn']) { const original = console[level].bind(console); console[level] = (...args) => { try { window.webkit.messageHandlers.astryxTest.postMessage(JSON.stringify({__console: level, text: args.map(a => String(a && a.stack || a)).join(' ').slice(0, 400)})); } catch (e) {} original(...args); }; } window.addEventListener('error', e => { try { window.webkit.messageHandlers.astryxTest.postMessage(JSON.stringify({__console: 'uncaught', text: String(e.message).slice(0, 400), source: String(e.filename)})); } catch (_) {} });" injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
  AstryxSmokeNavigationDelegate *navigation = [AstryxSmokeNavigationDelegate new];
  _webView = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 390, 844) configuration:configuration];
  _webView.navigationDelegate = navigation;
  [_webView loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"astryx-bundle://viewer/index.html"]]];
  [self waitFor:^BOOL {
    return navigation.finished || navigation.error != nil;
  } timeout:30];
  XCTAssertNil(navigation.error, @"%@", navigation.error);
  // Boot: the page posts {method: 'ready'} (or logs) through the shim.
  [self waitFor:^BOOL {
    for (id body in posted) if ([body isKindOfClass:NSString.class] && [body containsString:@"\"ready\""]) return YES;
    return NO;
  } timeout:20];
  // The probes, from inside the page.
  XCTestExpectation *probed = [self expectationWithDescription:@"probes"];
  __block NSDictionary *report = nil;
  // callAsyncJavaScript runs the text as a function body: the promise must be returned for the result to be its value.
  NSString *probe = @"return (async () => { const out = {origin: location.origin, secure: window.isSecureContext, scripts: document.scripts.length, styles: document.styleSheets.length, readyState: document.readyState}; "
                     "try { const r = await fetch('/excalidraw-assets/fonts/Assistant/Assistant-Bold.woff2'); out.woff2 = {status: r.status, type: r.headers.get('content-type'), bytes: (await r.arrayBuffer()).byteLength}; } catch (e) { out.woff2 = 'threw:' + e; } "
                     "try { const r = await fetch('/a/Figtree-Regular-SK3X5U3D.figtree'); out.figtree = {status: r.status, error: r.headers.get('x-astryx-error')}; } catch (e) { out.figtree = 'threw:' + e; } "
                     "out.worker = await new Promise(resolve => { let w; const t = setTimeout(() => resolve({state: 'no-event-4s'}), 4000); try { w = new Worker(new URL('./c/delimited-text-worker.js', 'astryx-bundle://viewer/'), {type: 'module'}); } catch (e) { clearTimeout(t); resolve({state: 'constructor-threw', message: String(e)}); return; } w.onerror = e => { clearTimeout(t); resolve({state: 'error', message: String(e.message), file: String(e.filename), line: e.lineno}); }; w.onmessage = e => { clearTimeout(t); resolve({state: 'message', data: JSON.stringify(e.data).slice(0, 200)}); }; try { w.postMessage({}); } catch (e) { clearTimeout(t); resolve({state: 'postMessage-threw', message: String(e)}); } }); "
                     "out.blobWorker = await new Promise(resolve => { const t = setTimeout(() => resolve('no-event-3s'), 3000); try { const w = new Worker(URL.createObjectURL(new Blob(['self.postMessage(\"hi\")'], {type: 'text/javascript'}))); w.onmessage = () => { clearTimeout(t); resolve('message'); }; w.onerror = e => { clearTimeout(t); resolve('error:' + e.message); }; } catch (e) { clearTimeout(t); resolve('threw:' + e); } }); "
                     "try { await document.fonts.ready; out.fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i).slice(0, 12); out.fontsFailed = [...document.fonts].filter(f => f.status === 'error').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i).slice(0, 12); } catch (e) { out.fonts = 'threw:' + e; } "
                     "out.hasStart = typeof window.__artifactsStart; if (typeof window.__artifactsStart === 'function') { window.__artifactsKeyed = 1; try { window.__artifactsStart({id: 'probe'}); out.started = true; } catch (e) { out.started = 'threw:' + e; } } "
                     "return JSON.stringify(out); })()";
  [_webView callAsyncJavaScript:probe arguments:@{} inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id result, NSError *error) {
    NSData *data = [result isKindOfClass:NSString.class] ? [(NSString *)result dataUsingEncoding:NSUTF8StringEncoding] : nil;
    report = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    if (error) report = @{@"error" : error.description};
    [probed fulfill];
  }];
  [self waitForExpectations:@[ probed ] timeout:30];
  // After __artifactsStart, the page should ask the host for renderInfo.
  [self waitFor:^BOOL {
    for (id body in posted) if ([body isKindOfClass:NSString.class] && [body containsString:@"renderInfo"]) return YES;
    return NO;
  } timeout:8];
  NSMutableArray *refused = [NSMutableArray array];
  NSLog(@"[viewer probe] served=%lu refused=%lu requests=%lu", (unsigned long)handler.servedFileCount, (unsigned long)handler.refusedCount, (unsigned long)handler.requests.count);
  NSLog(@"[viewer probe] report=%@", report);
  NSLog(@"[viewer probe] posted(%lu)=%@", (unsigned long)posted.count, [posted subarrayWithRange:NSMakeRange(0, MIN(posted.count, 40))]);
  NSLog(@"[viewer probe] requests=%@", handler.requests);
  (void)refused;
  XCTAssertNotNil(report);
  XCTAssertEqualObjects(report[@"origin"], @"astryx-bundle://viewer");
  XCTAssertEqualObjects(report[@"secure"], @YES);
  XCTAssertGreaterThan(handler.servedFileCount, 3UL, @"the page, its stylesheet and scripts came through the handler");
  XCTAssertEqualObjects(report[@"woff2"][@"status"], @200, @"a woff2 under /excalidraw-assets/fonts is served: %@", report[@"woff2"]);
  XCTAssertEqualObjects(report[@"woff2"][@"type"], @"font/woff2");
  XCTAssertEqualObjects(report[@"figtree"][@"status"], @404, @"an unknown extension is refused by the closed MIME table (the viewer renames .figtree → .ttf): %@", report[@"figtree"]);
  XCTAssertTrue([handler.requests containsObject:@"GET /c/delimited-text-worker.js"], @"the module worker's script was requested from the bundle origin: %@", handler.requests);
}

/**
 * The WebRTC report of a bundle page whose sandboxed srcdoc frame (`allow-scripts`, no `allow-same-origin`) reads
 * `typeof RTCPeerConnection` / `webkitRTCPeerConnection` directly, tries to read them from an about:blank frame it
 * creates (as `frames[0]` and through `contentWindow`, in the same task), and creates nested frames that run their own
 * script — a `srcdoc` frame, a `data:` frame and a `blob:` frame — each reporting its own typeofs and the hardening
 * marker to the top page. `privateHardening` switches WebKit's peer-connection preferences off as the Info.plist opt-in
 * would (the test seam); `switched` lists what this WebKit responded to. The report is keyed by frame: `frame`,
 * `nestedSrcdoc`, `nestedData`, `nestedBlob` (a nested frame that never ran is absent).
 */
- (NSDictionary *)webRTCReportWithPrivateHardening:(BOOL)privateHardening switched:(NSArray<NSString *> **)switched
{
  // The page: a collector of frame reports, and the sandboxed frame with its probes (single quotes only inside the
  // attribute; the nested script's closing tag is split so the srcdoc document's parser does not end the outer script).
  const char *page = R"HTML(<!doctype html><html><head><meta charset="utf-8"></head><body>
<script>window.addEventListener('message', function (e) { window.astryx.postMessage(String(e.data)); });</script>
<iframe sandbox="allow-scripts" srcdoc="<body><script>(function () {
  var r = {kind: 'frame', direct: typeof RTCPeerConnection, directWebkit: typeof webkitRTCPeerConnection, frameOrigin: location.origin, hardened: !!window.__astryxHardened};
  var f = document.createElement('iframe'); document.body.appendChild(f);
  try { var w = frames[0]; r.blank = typeof w.RTCPeerConnection; } catch (e) { r.blank = 'threw:' + e.name; }
  try { r.blankViaElement = typeof f.contentWindow.RTCPeerConnection; } catch (e) { r.blankViaElement = 'threw:' + e.name; }
  try { f.contentDocument.write('x'); r.blankWrite = 'wrote'; } catch (e) { r.blankWrite = 'threw:' + e.name; }
  var nested = function (kind) { return '<script>top.postMessage(JSON.stringify({kind: \'' + kind + '\', rtc: typeof RTCPeerConnection, webkit: typeof webkitRTCPeerConnection, dataChannel: typeof RTCDataChannel, hardened: !!window.__astryxHardened, origin: location.origin}), \'*\');<\/script>'; };
  var a = document.createElement('iframe'); a.srcdoc = nested('nestedSrcdoc'); document.body.appendChild(a);
  var b = document.createElement('iframe'); b.src = 'data:text/html,' + encodeURIComponent(nested('nestedData')); document.body.appendChild(b);
  try { var c = document.createElement('iframe'); c.src = URL.createObjectURL(new Blob([nested('nestedBlob')], {type: 'text/html'})); document.body.appendChild(c); r.blobUrl = 'created'; } catch (e) { r.blobUrl = 'threw:' + e.name; }
  parent.postMessage(JSON.stringify(r), '*');
})();</script></body>"></iframe>
</body></html>)HTML";
  [self write:[NSString stringWithUTF8String:page] to:@"rtc.html"];
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
  configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  [configuration setURLSchemeHandler:_handler forURLScheme:AstryxWebBundleScheme];
#if ASTRYX_TEST_SEAMS
  AstryxWebSetPrivateHardeningForTesting(@(privateHardening));
  NSArray<NSString *> *off = AstryxWebHardenPreferences(configuration.preferences);
  AstryxWebSetPrivateHardeningForTesting(nil);
#else
  // Without the test seams (a pod install not for the XCTests) only the app's own configuration applies.
  NSArray<NSString *> *off = privateHardening ? @[] : AstryxWebHardenPreferences(configuration.preferences);
#endif
  if (switched) *switched = off;
  XCTestExpectation *compiled = [self expectationWithDescription:@"rule list"];
  __block WKContentRuleList *list = nil;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    list = ruleList;
    [compiled fulfill];
  });
  [self waitForExpectations:@[ compiled ] timeout:10];
  XCTAssertNotNil(list);
  if (list == nil) return nil;
  [configuration.userContentController addContentRuleList:list];
  // As AstryxWebView builds a bundle view: the hardening script in every frame at document start.
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:AstryxWebHardeningSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO]];
  NSMutableDictionary *report = [NSMutableDictionary dictionary];
  AstryxTestMessageHandler *messages = [[AstryxTestMessageHandler alloc] initWithBlock:^(id body) {
    NSData *data = [body isKindOfClass:NSString.class] ? [(NSString *)body dataUsingEncoding:NSUTF8StringEncoding] : nil;
    NSDictionary *one = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    if ([one isKindOfClass:NSDictionary.class] && [one[@"kind"] isKindOfClass:NSString.class]) report[one[@"kind"]] = one;
  }];
  [configuration.userContentController addScriptMessageHandler:messages name:@"astryxTest"];
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:@"window.astryx = {postMessage: m => window.webkit.messageHandlers.astryxTest.postMessage(m)};" injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
  _webView = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480) configuration:configuration];
  [_webView loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"astryx-bundle://viewer/rtc.html"]]];
  [self waitFor:^BOOL {
    return report[@"frame"] != nil && report[@"nestedSrcdoc"] != nil && report[@"nestedData"] != nil && report[@"nestedBlob"] != nil;
  } timeout:8];
  return report;
}

/**
 * Security's proof for the bundled viewer's artifact frames: inside a sandboxed srcdoc frame of a bundle page, WebRTC is
 * gone — directly, unreachable in a fresh about:blank frame (an opaque origin cannot read another), and gone in nested
 * frames that run their own script — in both configurations: the document-start hardening script alone (the default),
 * and with the app's `AstryxWebViewPrivateHardening` opt-in (WebKit's switches).
 */
- (void)testWebRTCIsAbsentInsideSandboxedFramesOfABundlePageInBothHardeningConfigurations
{
  for (NSNumber *optIn in @[ @NO, @YES ]) {
    NSArray<NSString *> *switched = nil;
    NSDictionary *report = [self webRTCReportWithPrivateHardening:optIn.boolValue switched:&switched];
    NSLog(@"[webrtc probe] %@ switched=%@ report=%@", optIn.boolValue ? @"private hardening" : @"default (script only)", switched, report);
    if (optIn.boolValue) XCTAssertGreaterThan(switched.count, 0UL, @"this WebKit responded to at least one peer-connection switch");
    else XCTAssertEqualObjects(switched, @[], @"without the opt-in no private switch is touched");
    NSDictionary *frame = report[@"frame"];
    XCTAssertNotNil(frame, @"the sandboxed frame reported");
    XCTAssertEqualObjects(frame[@"frameOrigin"], @"null", @"an opaque origin (sandbox without allow-same-origin)");
    XCTAssertEqualObjects(frame[@"hardened"], @YES, @"the hardening script ran in the sandboxed frame");
    XCTAssertEqualObjects(frame[@"direct"], @"undefined", @"RTCPeerConnection in the sandboxed frame");
    XCTAssertEqualObjects(frame[@"directWebkit"], @"undefined", @"webkitRTCPeerConnection in the sandboxed frame");
    // A fresh about:blank frame: unreachable from an opaque origin (WebKit: a SecurityError, both frames sandboxed
    // without allow-same-origin) — as frames[0], through contentWindow, and for a document.write.
    XCTAssertEqualObjects(frame[@"blank"], @"threw:SecurityError", @"%@", frame[@"blank"]);
    XCTAssertEqualObjects(frame[@"blankViaElement"], @"threw:SecurityError", @"%@", frame[@"blankViaElement"]);
    // `contentDocument` of the unreachable frame is null, so the write is a TypeError: unreachable either way.
    XCTAssertTrue([frame[@"blankWrite"] isEqualToString:@"threw:SecurityError"] || [frame[@"blankWrite"] isEqualToString:@"threw:TypeError"], @"%@", frame[@"blankWrite"]);
    // Nested frames that run their own script: each that ran is hardened and has no WebRTC.
    for (NSString *kind in @[ @"nestedSrcdoc", @"nestedData", @"nestedBlob" ]) {
      NSDictionary *nested = report[kind];
      if (nested == nil) {
        NSLog(@"[webrtc probe] %@ did not run (blocked or not loaded)", kind);
        continue;
      }
      XCTAssertEqualObjects(nested[@"origin"], @"null", @"%@ is an opaque origin", kind);
      XCTAssertEqualObjects(nested[@"hardened"], @YES, @"%@ got the hardening script", kind);
      XCTAssertEqualObjects(nested[@"rtc"], @"undefined", @"%@: RTCPeerConnection", kind);
      XCTAssertEqualObjects(nested[@"webkit"], @"undefined", @"%@: webkitRTCPeerConnection", kind);
      XCTAssertEqualObjects(nested[@"dataChannel"], @"undefined", @"%@: RTCDataChannel", kind);
    }
    XCTAssertNotNil(report[@"nestedSrcdoc"], @"a nested srcdoc frame runs script (inherits allow-scripts): it must have reported");
    [_webView removeFromSuperview];
    _webView = nil;
  }
}

- (void)testARealCodeSplitFolderLoadsThroughTheHandlerWithoutANetwork
{
  NSString *folder = NSProcessInfo.processInfo.environment[@"ASTRYX_BUNDLE_SMOKE_FOLDER"];
  if (folder.length == 0) {
    XCTSkip(@"ASTRYX_BUNDLE_SMOKE_FOLDER not set");
  }
  BOOL isDirectory = NO;
  XCTAssertTrue([NSFileManager.defaultManager fileExistsAtPath:folder isDirectory:&isDirectory] && isDirectory, @"%@", folder);
  AstryxWebBundleSchemeHandler *handler = [[AstryxWebBundleSchemeHandler alloc] initWithName:@"smoke" root:[NSURL fileURLWithPath:folder isDirectory:YES] namespace:@"app"];
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
  configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  [configuration setURLSchemeHandler:handler forURLScheme:AstryxWebBundleScheme];
  XCTestExpectation *compiled = [self expectationWithDescription:@"rule list"];
  __block WKContentRuleList *list = nil;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    list = ruleList;
    [compiled fulfill];
  });
  [self waitForExpectations:@[ compiled ] timeout:10];
  XCTAssertNotNil(list, @"the rule list compiles (a failed compile would make the view load nothing, which must not pass as a block)");
  if (list == nil) return;
  [configuration.userContentController addContentRuleList:list];
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:AstryxWebHardeningSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO]];
  AstryxSmokeNavigationDelegate *navigation = [AstryxSmokeNavigationDelegate new];
  _webView = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 390, 844) configuration:configuration];
  _webView.navigationDelegate = navigation;
  [_webView loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"astryx-bundle://smoke/index.html"]]];
  [self waitFor:^BOOL {
    return navigation.finished || navigation.error != nil;
  } timeout:30];
  XCTAssertNil(navigation.error, @"the page loaded");
  XCTAssertTrue(navigation.finished);
  // Let the module graph settle (dynamic imports, fonts), then read the page's state. WebKit records no resource-timing
  // entries for custom-scheme loads, so the handler's own counters are the evidence of what was served.
  [self waitFor:^BOOL {
    return NO;
  } timeout:6];
  XCTestExpectation *read = [self expectationWithDescription:@"page state"];
  __block NSDictionary *report = nil;
  [_webView evaluateJavaScript:@"(() => JSON.stringify({scripts: document.scripts.length, styles: document.styleSheets.length, bodyChildren: document.body ? document.body.children.length : -1, root: !!document.getElementById('root'), rootChildren: (document.getElementById('root') || {children: []}).children.length, fonts: document.fonts ? document.fonts.size : -1, secure: window.isSecureContext, origin: location.origin, offOriginTiming: performance.getEntriesByType('resource').filter(e => !e.name.startsWith('astryx-bundle://smoke/')).map(e => e.name)}))()" completionHandler:^(id result, NSError *error) {
    NSData *data = [result isKindOfClass:NSString.class] ? [(NSString *)result dataUsingEncoding:NSUTF8StringEncoding] : nil;
    report = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    [read fulfill];
  }];
  [self waitForExpectations:@[ read ] timeout:10];
  XCTAssertNotNil(report);
  NSLog(@"[bundle smoke] served=%lu refused=%lu page=%@", (unsigned long)handler.servedFileCount, (unsigned long)handler.refusedCount, report);
  XCTAssertGreaterThanOrEqual(handler.servedFileCount, 3UL, @"the page, its stylesheet and at least one module chunk came through the handler");
  XCTAssertEqualObjects(report[@"offOriginTiming"], @[], @"no resource of another origin was timed");
  XCTAssertEqualObjects(report[@"secure"], @YES);
  XCTAssertEqualObjects(report[@"origin"], @"astryx-bundle://smoke");
  XCTAssertEqualObjects(report[@"root"], @YES, @"the viewer's host page has its root");
}

#pragma mark A real page

- (void)testARealPageLoadsItsModuleChunkAndDataIsASecureContextAndCannotReachTheWeb
{
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
  configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  [configuration setURLSchemeHandler:_handler forURLScheme:AstryxWebBundleScheme];
  XCTestExpectation *compiled = [self expectationWithDescription:@"rule list"];
  __block WKContentRuleList *list = nil;
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    list = ruleList;
    [compiled fulfill];
  });
  [self waitForExpectations:@[ compiled ] timeout:10];
  XCTAssertNotNil(list, @"the rule list compiles (a failed compile would make the view load nothing, which must not pass as a block)");
  if (list == nil) return;
  [configuration.userContentController addContentRuleList:list];
  __block NSDictionary *message = nil;
  AstryxTestMessageHandler *handler = [[AstryxTestMessageHandler alloc] initWithBlock:^(id body) {
    NSData *data = [body isKindOfClass:NSString.class] ? [(NSString *)body dataUsingEncoding:NSUTF8StringEncoding] : nil;
    message = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
  }];
  [configuration.userContentController addScriptMessageHandler:handler name:@"astryxTest"];
  // As AstryxWebView builds a bundle view: the hardening script in every frame (no preconnect or dns-prefetch tokens), the channel in the main frame only.
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:AstryxWebHardeningSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO]];
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:@"window.astryx = {postMessage: m => window.webkit.messageHandlers.astryxTest.postMessage(m)};" injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
  // The app's side of the byte route: every request answered at once with a text naming its path.
  __block NSInteger servedRequests = 0;
  AstryxWebBundleSetRequestSinkForTesting(^(NSDictionary *event) {
    if ([event[@"path"] isEqualToString:@"/served.html"]) {
      servedRequests += 1;
      // An app-served HTML document, framed by the page: it tries the parent's DOM, the byte route and the channel.
      NSString *document = @"<!doctype html><script>(async () => { let p = 'not-tried'; try { p = parent.document.title === undefined ? 'read' : 'read'; } catch (e) { p = 'blocked'; } let a = 'not-tried'; try { const r = await fetch('/_app/served-probe'); a = 'read:' + r.status; } catch (e) { a = 'unreadable'; } parent.postMessage(JSON.stringify({kind: 'served', parent: p, app: a, channel: typeof window.astryx, origin: location.origin}), '*'); })();</script>";
      AstryxWebBundleRespond(@{@"requestId" : event[@"requestId"], @"contentType" : @"text/html", @"text" : document}, @"app");
      return;
    }
    AstryxWebBundleRespond(@{@"requestId" : event[@"requestId"], @"contentType" : @"text/plain", @"text" : [NSString stringWithFormat:@"pong %@?%@", event[@"path"], event[@"query"]]}, @"app");
  });
  // The load, with a WebContent watch: on a loaded simulator WebKit can lose or stall the page's WebContent process, so
  // the page's report never comes (not even its own stage-timeout report, which a live page sends at 25 s). That is a
  // host condition, not a finding about the bundle origin: the first attempt waits a load-tolerant 30 s, and a view whose
  // process terminated, whose navigation failed, or that stayed silent for the whole bound is torn down and the load
  // retried ONCE on a fresh WKWebView (same configuration, handler and files). What the test proves is unchanged: the
  // asserts below run on whichever attempt's report arrived, and two silent attempts fail as before.
  NSURL *pageURL = [NSURL URLWithString:@"astryx-bundle://viewer/index.html"];
  AstryxSmokeNavigationDelegate *navigation = nil;
  for (NSInteger attempt = 1; attempt <= 2 && message == nil; attempt++) {
    if (attempt > 1) {
      NSLog(@"[real page] WebContent stalled/terminated on attempt %ld (terminated=%d error=%@ served=%lu): retrying once on a fresh WKWebView", (long)(attempt - 1), navigation.terminated, navigation.error.localizedDescription, (unsigned long)_handler.servedFileCount);
      [self releaseWebView];
      servedRequests = 0;
    }
    navigation = [AstryxSmokeNavigationDelegate new];
    _webView = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480) configuration:configuration];
    _webView.navigationDelegate = navigation;
    [_webView loadRequest:[NSURLRequest requestWithURL:pageURL]];
    AstryxSmokeNavigationDelegate *watched = navigation;
    [self waitFor:^BOOL {
      return message != nil || watched.terminated || watched.error != nil;
    } timeout:30];
    if (message == nil && (navigation.terminated || navigation.error != nil)) continue; // retry at once
  }
  if (message == nil) NSLog(@"[real page] WebContent stalled/terminated on both attempts (terminated=%d error=%@)", navigation.terminated, navigation.error.localizedDescription);
  NSLog(@"[real page] served=%lu refused=%lu message=%@", (unsigned long)_handler.servedFileCount, (unsigned long)_handler.refusedCount, message);
  XCTAssertNotNil(message, @"the page's script ran and reported");
  XCTAssertNil(message[@"error"], @"the page's script failed at stage %@: %@", message[@"stage"], message[@"error"]);
  XCTAssertEqualObjects(message[@"chunk"], @42, @"dynamic import() of a chunk");
  XCTAssertEqualObjects(message[@"data"], @YES, @"fetch of a same-origin file");
  XCTAssertEqualObjects(message[@"secure"], @YES, @"a custom scheme handled by a scheme handler is a secure context");
  XCTAssertEqualObjects(message[@"digest"], @32, @"crypto.subtle works");
  XCTAssertEqualObjects(message[@"blocked"], @"blocked", @"an https fetch fails");
  XCTAssertEqualObjects(message[@"origin"], @"astryx-bundle://viewer");
  // Revision 11: what the view's onWebMessage carries beside the data — the engine's frame info for this very message.
  XCTAssertEqualObjects(handler.lastOrigin, @"astryx-bundle://viewer", @"the sender's origin, from WebKit's frame info");
  XCTAssertTrue(handler.lastIsMainFrame, @"the sender is the main frame");
  XCTAssertEqualObjects(message[@"app"], @"200:pong /ping?x=1", @"the main frame reads the app's answer on the byte route");
  XCTAssertEqualObjects(message[@"frameApp"], @"unreadable", @"a sandboxed (opaque-origin) frame cannot read a byte-route answer: no CORS header");
  XCTAssertEqualObjects(message[@"frameChannel"], @"undefined", @"the channel is injected in the main frame only");
  // An app-served HTML document on the byte route (`Content-Security-Policy: sandbox`, no tokens) framed by the page: it
  // was fetched through the route, yet it runs no script at all (its probe never posts), and its origin is opaque — the
  // page cannot reach its document or location, so it cannot reach the page's either.
  XCTAssertEqual(servedRequests, 1, @"the framed document came through the byte route");
  XCTAssertEqualObjects(message[@"servedRan"], @NO, @"a byte-route document runs no script (sandbox without tokens)");
  XCTAssertEqualObjects(message[@"servedDoc"], @"opaque", @"its document is not reachable from the page: an opaque origin");
  XCTAssertEqualObjects(message[@"servedFrameOrigin"], @"opaque", @"nor its location");
  // DNS: the hardening script turns the page's DNS prefetching off (a meta the page sees) and neutralises preconnect
  // (the token renamed, the rest of the rel kept); WebKit prefetches DNS only for http: documents anyway (from memory:
  // Document::initDNSPrefetch), and web.privateHardening switches preconnect off at the WebKit level — the residual is
  // documented in the lane's report, not proven here (a unit test sees no lookups).
  XCTAssertEqualObjects(message[@"dnsControl"], @"off", @"x-dns-prefetch-control: off");
  XCTAssertEqualObjects(message[@"dns"], @"dns-prefetch", @"the link stays, the document's prefetching is off");
  XCTAssertEqualObjects(message[@"pre"], @"blocked-preconnect stylesheet", @"the preconnect token neutralised, the rest kept");
}

@end
