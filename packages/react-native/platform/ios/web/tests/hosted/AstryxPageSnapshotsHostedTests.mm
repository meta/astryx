// Copyright (c) Meta Platforms, Inc. and affiliates.

// The inert page snapshot on a real page (ios/web/AstryxPageSnapshots.mm), hosted (WebKit needs an app process): a page
// is pictured into the app's AstryxFiles cache under its deterministic name; an empty page is blank; nothing a page tries
// to run runs (inline script, event handlers, a javascript: frame, SVG onload — each would paint red); a page full of
// remote references reaches nothing (a loopback server counts every connection: 0, while the same page in a plain web
// view reaches it — the positive control — and a data: SVG image's external <image href> reaches nothing either); the
// default website data store and the app's WebKit folders are unchanged afterwards; cancelling a queued or running job,
// or an AstryxFiles clear during it, answers `cancelled` and leaves no file. These are the security proofs (a)–(d) of
// docs/architecture/inert-page-snapshot.md; scripts/page-snapshot-proofs.sh runs them and keeps the log.
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxFilesCache.h>
#import <UIKit/UIKit.h>
#import <arpa/inet.h>
#import <netinet/in.h>
#import <sys/socket.h>
#import <unistd.h>

#import "AstryxPageSnapshots.h"

/** A loopback HTTP server on 127.0.0.1 that counts connections and the request lines it read; answers every request 200. */
@interface AstryxLoopbackCounter : NSObject
@property (nonatomic, readonly) uint16_t port;
@property (atomic, readonly) NSInteger connections;
- (NSArray<NSString *> *)requestLines;
- (void)stop;
@end

@implementation AstryxLoopbackCounter {
  int _socket;
  NSMutableArray<NSString *> *_lines;
  BOOL _stopped;
}

- (instancetype)init
{
  if (self = [super init]) {
    _lines = [NSMutableArray new];
    _socket = socket(AF_INET, SOCK_STREAM, 0);
    int yes = 1;
    setsockopt(_socket, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof(yes));
    struct sockaddr_in address = {0};
    address.sin_len = sizeof(address);
    address.sin_family = AF_INET;
    address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    address.sin_port = 0;
    bind(_socket, (struct sockaddr *)&address, sizeof(address));
    listen(_socket, 64);
    socklen_t length = sizeof(address);
    getsockname(_socket, (struct sockaddr *)&address, &length);
    _port = ntohs(address.sin_port);
    int listener = _socket;
    __weak AstryxLoopbackCounter *weakSelf = self;
    [NSThread detachNewThreadWithBlock:^{
      while (true) {
        int client = accept(listener, NULL, NULL);
        if (client < 0) return;
        AstryxLoopbackCounter *counter = weakSelf;
        if (counter == nil) {
          close(client);
          return;
        }
        // Each client on its own thread with a read timeout: a socket that sends nothing (a preconnect) is counted as
        // an empty request line and never holds up the next one.
        struct timeval timeout = {2, 0};
        setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout));
        [NSThread detachNewThreadWithBlock:^{
          [counter accepted:client];
        }];
      }
    }];
  }
  return self;
}

- (void)accepted:(int)client
{
  @synchronized(self) {
    _connections += 1;
  }
  char buffer[4096];
  ssize_t read = recv(client, buffer, sizeof(buffer) - 1, 0);
  if (read > 0) {
    buffer[read] = 0;
    NSString *text = [NSString stringWithUTF8String:buffer] ?: @"";
    NSString *line = [text componentsSeparatedByString:@"\r\n"].firstObject ?: @"";
    @synchronized(self) {
      [_lines addObject:line];
    }
  }
  const char *answer = "HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok";
  send(client, answer, strlen(answer), 0);
  close(client);
}

- (NSArray<NSString *> *)requestLines
{
  @synchronized(self) {
    return [_lines copy];
  }
}

- (void)stop
{
  if (_stopped) return;
  _stopped = YES;
  shutdown(_socket, SHUT_RDWR);
  close(_socket);
}

- (void)dealloc
{
  [self stop];
}

@end

@interface AstryxPageSnapshotsHostedTests : XCTestCase <WKNavigationDelegate>
@end

@implementation AstryxPageSnapshotsHostedTests {
  XCTestExpectation *_controlLoaded;
}

static NSInteger gRequest;

/** Runs one snapshot in the app namespace and waits for its result. */
- (NSDictionary *)capture:(NSString *)html width:(double)width height:(double)height maxPixels:(double)maxPixels
{
  NSString *requestId = [NSString stringWithFormat:@"hosted-%ld", (long)++gRequest];
  __block NSDictionary *result = nil;
  XCTestExpectation *done = [self expectationWithDescription:requestId];
  XCTAssertTrue(AstryxPageSnapshotEnqueue(requestId, @"app", AstryxFilesCacheGeneration(@"app"), html, width, height, 2000, @"#ffffff", maxPixels, ^(NSDictionary *answer) {
    result = answer;
    [done fulfill];
  }));
  [self waitForExpectations:@[ done ] timeout:20];
  return result;
}

/** The picture's RGBA pixels (8-bit, sRGB). */
- (NSData *)pixelsOf:(NSString *)file width:(size_t *)width height:(size_t *)height
{
  UIImage *image = [UIImage imageWithContentsOfFile:[NSURL URLWithString:file].path];
  CGImageRef cg = image.CGImage;
  *width = CGImageGetWidth(cg);
  *height = CGImageGetHeight(cg);
  NSMutableData *data = [NSMutableData dataWithLength:*width * *height * 4];
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(data.mutableBytes, *width, *height, 8, *width * 4, space, (CGBitmapInfo)kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
  CGContextDrawImage(context, CGRectMake(0, 0, *width, *height), cg);
  CGContextRelease(context);
  CGColorSpaceRelease(space);
  return data;
}

/** How many pixels are clearly red (the colour every forbidden script would paint). */
- (NSUInteger)redPixelsIn:(NSString *)file
{
  size_t width = 0, height = 0;
  NSData *data = [self pixelsOf:file width:&width height:&height];
  const uint8_t *bytes = (const uint8_t *)data.bytes;
  NSUInteger red = 0;
  for (size_t index = 0; index < width * height; index++) {
    const uint8_t *pixel = bytes + index * 4;
    if (pixel[0] > 200 && pixel[1] < 60 && pixel[2] < 60) red += 1;
  }
  return red;
}

- (void)testTheRuleListCompiles
{
  XCTestExpectation *done = [self expectationWithDescription:@"compiled"];
  [WKContentRuleListStore.defaultStore compileContentRuleListForIdentifier:@"astryx.page-snapshot.hosted-test" encodedContentRuleList:AstryxPageSnapshotRuleListJSON() completionHandler:^(WKContentRuleList *list, NSError *error) {
    XCTAssertNotNil(list, @"%@", error);
    [WKContentRuleListStore.defaultStore removeContentRuleListForIdentifier:@"astryx.page-snapshot.hosted-test" completionHandler:^(NSError *ignored) {
      [done fulfill];
    }];
  }];
  [self waitForExpectations:@[ done ] timeout:20];
}

- (void)testAPageIsPicturedIntoTheCacheUnderItsName
{
  NSString *html = @"<!doctype html><html><body style=\"margin:0;background:#ff0000\"><h1>Hello</h1></body></html>";
  NSUInteger retriesBefore = AstryxPageSnapshotWindowedRetries();
  NSDictionary *result = [self capture:html width:390 height:292 maxPixels:640];
  XCTAssertEqualObjects(result[@"status"], @"ok", @"%@", result);
  // Review dc2682a0's required proof: the picture came from the WKWebView that was never added to a window (no retry in a
  // window was needed for a page with content).
  BOOL unwindowed = AstryxPageSnapshotWindowedRetries() == retriesBefore;
  NSLog(@"[page-snapshot-proof] unwindowed-paint: %@ (status %@, isBlank %@)", unwindowed ? @"PASS" : @"FAIL (painted only after the retry in a window)", result[@"status"], result[@"isBlank"]);
  XCTAssertTrue(unwindowed, @"the never-windowed WKWebView drew a blank picture; the retry in a window produced it");
  XCTAssertEqualObjects(result[@"name"], AstryxPageSnapshotName(html, 390, 292, @"#ffffff", 640));
  NSString *expected = [AstryxFilesCacheDirectoryForNamespace(@"app") URLByAppendingPathComponent:result[@"name"]].absoluteString;
  XCTAssertEqualObjects(result[@"file"], expected);
  XCTAssertEqual([result[@"width"] integerValue], 640);
  XCTAssertEqual([result[@"height"] integerValue], 479);
  XCTAssertEqualObjects(result[@"isBlank"], @NO);
  size_t width = 0, height = 0;
  [self pixelsOf:result[@"file"] width:&width height:&height];
  XCTAssertEqual(width, 640u);
  XCTAssertEqual(height, 479u);
  XCTAssertGreaterThan([self redPixelsIn:result[@"file"]], 640u * 479u / 2);
  // No temporary file left beside it.
  for (NSURL *url in [NSFileManager.defaultManager contentsOfDirectoryAtURL:AstryxFilesCacheDirectoryForNamespace(@"app") includingPropertiesForKeys:nil options:0 error:nil]) {
    XCTAssertFalse([url.lastPathComponent containsString:@".tmp-"], @"%@", url.lastPathComponent);
  }
}

- (void)testAnEmptyPageIsBlank
{
  NSDictionary *result = [self capture:@"<!doctype html><html><body></body></html>" width:120 height:90 maxPixels:0];
  XCTAssertEqualObjects(result[@"status"], @"ok", @"%@", result);
  XCTAssertEqualObjects(result[@"isBlank"], @YES);
}

- (void)testNothingTheContentTriesToRunRuns
{
  NSString *html = @"<!doctype html><html><head>"
                    "<script>document.documentElement.style.background='#ff0000';document.body&&(document.body.style.background='#ff0000');</script>"
                    "</head><body style=\"margin:0;background:#ffffff\" onload=\"document.body.style.background='#ff0000'\">"
                    "<img src=\"data:image/png;base64,AAAA\" onerror=\"document.body.style.background='#ff0000'\">"
                    "<svg width=\"10\" height=\"10\" onload=\"document.body.style.background='#ff0000'\"></svg>"
                    "<iframe src=\"javascript:parent.document.body.style.background='#ff0000'\"></iframe>"
                    "<meta http-equiv=\"refresh\" content=\"0;url=data:text/html,<body style=background:red>\">"
                    "<script>for(;;){}</script>"
                    "</body></html>";
  NSDictionary *result = [self capture:html width:200 height:150 maxPixels:0];
  XCTAssertEqualObjects(result[@"status"], @"ok", @"%@", result);
  XCTAssertEqual([self redPixelsIn:result[@"file"]], 0u);
}

/** The remote-reference page: every way HTML, CSS and SVG name another resource, all at the loopback counter. */
- (NSString *)remotePageFor:(uint16_t)port
{
  NSString *base = [NSString stringWithFormat:@"http://127.0.0.1:%u", port];
  NSString *svg = [NSString stringWithFormat:@"<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" width=\"20\" height=\"20\"><image href=\"%@/svg-image.png\" width=\"20\" height=\"20\"/><image xlink:href=\"%@/svg-xlink.png\" width=\"20\" height=\"20\"/></svg>", base, base];
  NSString *svgData = [[svg dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0];
  NSString *page = @"<!doctype html><html><head>"
                    "<base href=\"BASE/base/\">"
                    "<link rel=\"stylesheet\" href=\"BASE/style.css\">"
                    "<link rel=\"preload\" href=\"BASE/preload.js\" as=\"script\">"
                    "<link rel=\"prefetch\" href=\"BASE/prefetch\">"
                    "<link rel=\"preconnect\" href=\"BASE\">"
                    "<link rel=\"dns-prefetch\" href=\"BASE\">"
                    "<link rel=\"icon\" href=\"BASE/favicon.ico\">"
                    "<link rel=\"manifest\" href=\"BASE/manifest.json\">"
                    "<style>@import url(BASE/import.css); body{background:url(BASE/bg.png)} @font-face{font-family:x;src:url(BASE/font.woff2)} h1{font-family:x;cursor:url(BASE/cursor.png),auto} .m{mask:url(BASE/mask.svg)} .l{list-style:url(BASE/bullet.png)}</style>"
                    "<script src=\"BASE/script.js\"></script>"
                    "<script>fetch('BASE/fetch');new WebSocket('ws://127.0.0.1:PORT/ws');new EventSource('BASE/events');navigator.sendBeacon('BASE/beacon');new Image().src='BASE/js-image.png';</script>"
                    "</head><body><h1 class=\"m l\">Remote</h1>"
                    "<img src=\"BASE/img.png\"><img srcset=\"BASE/srcset.png 2x\"><picture><source srcset=\"BASE/picture.png\"><img src=\"BASE/picture-fallback.png\"></picture>"
                    "<img src=\"relative.png\"><img src=\"data:image/svg+xml;base64,SVGDATA\">"
                    "<iframe src=\"BASE/frame.html\"></iframe><iframe srcdoc=\"<img src='BASE/srcdoc.png'>\"></iframe>"
                    "<object data=\"BASE/object.svg\"></object><embed src=\"BASE/embed.svg\">"
                    "<video src=\"BASE/video.mp4\" poster=\"BASE/poster.png\" autoplay></video><audio src=\"BASE/audio.mp3\" autoplay></audio>"
                    "<svg width=\"10\" height=\"10\"><image href=\"BASE/inline-svg-image.png\"/><use href=\"BASE/sprite.svg#a\"/><filter id=\"f\"><feImage href=\"BASE/feimage.png\"/></filter></svg>"
                    "<form action=\"BASE/form\" method=\"post\"><input type=\"image\" src=\"BASE/input-image.png\"></form>"
                    "<a href=\"BASE/link\" ping=\"BASE/ping\">link</a>"
                    "<meta http-equiv=\"refresh\" content=\"0;url=BASE/refresh\">"
                    "</body></html>";
  page = [page stringByReplacingOccurrencesOfString:@"SVGDATA" withString:svgData];
  page = [page stringByReplacingOccurrencesOfString:@"PORT" withString:[NSString stringWithFormat:@"%u", port]];
  return [page stringByReplacingOccurrencesOfString:@"BASE" withString:base];
}

- (void)testAPageFullOfRemoteReferencesReachesNothing
{
  AstryxLoopbackCounter *counter = [AstryxLoopbackCounter new];
  NSString *html = [self remotePageFor:counter.port];
  NSDictionary *result = [self capture:html width:390 height:292 maxPixels:0];
  XCTAssertEqualObjects(result[@"status"], @"ok", @"%@", result);
  // Anything late (a deferred load) would arrive within this settle time.
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:2]];
  XCTAssertEqual(counter.connections, 0, @"%@", counter.requestLines);
  NSLog(@"[page-snapshot-proof] zero-network: %ld connections to 127.0.0.1:%u after the snapshot", (long)counter.connections, counter.port);

  // The positive control: the same page in a plain web view (the app's default configuration) reaches the server.
  WKWebView *control = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 390, 292) configuration:[WKWebViewConfiguration new]];
  control.navigationDelegate = self;
  _controlLoaded = [self expectationWithDescription:@"control"];
  [control loadHTMLString:html baseURL:[NSURL URLWithString:[NSString stringWithFormat:@"http://127.0.0.1:%u/", counter.port]]];
  // The control's load may never "finish" (an EventSource, autoplay media): its requests are what count, not the event.
  XCTWaiterResult controlResult = [XCTWaiter waitForExpectations:@[ _controlLoaded ] timeout:20];
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:2]];
  XCTAssertGreaterThan(counter.connections, 0);
  NSLog(@"[page-snapshot-proof] positive-control: %ld connections (%@; load finished: %@)", (long)counter.connections, [counter.requestLines componentsJoinedByString:@" | "], controlResult == XCTWaiterResultCompleted ? @"yes" : @"no");
  [counter stop];
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation
{
  [_controlLoaded fulfill];
  _controlLoaded = nil;
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  [_controlLoaded fulfill];
  _controlLoaded = nil;
}

/** Every file under a folder, relative, with its size (a listing to compare before and after). */
- (NSSet<NSString *> *)listingOf:(NSURL *)folder
{
  NSMutableSet *out = [NSMutableSet new];
  NSDirectoryEnumerator *walk = [NSFileManager.defaultManager enumeratorAtURL:folder includingPropertiesForKeys:@[ NSURLFileSizeKey ] options:0 errorHandler:nil];
  for (NSURL *url in walk) {
    NSNumber *size = nil;
    [url getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
    [out addObject:[NSString stringWithFormat:@"%@ %@", [url.path substringFromIndex:folder.path.length], size ?: @"-"]];
  }
  return out;
}

- (NSUInteger)defaultStoreRecords
{
  __block NSUInteger count = 0;
  XCTestExpectation *done = [self expectationWithDescription:@"records"];
  [WKWebsiteDataStore.defaultDataStore fetchDataRecordsOfTypes:WKWebsiteDataStore.allWebsiteDataTypes completionHandler:^(NSArray<WKWebsiteDataRecord *> *records) {
    count = records.count;
    [done fulfill];
  }];
  [self waitForExpectations:@[ done ] timeout:20];
  return count;
}

- (void)testNothingIsPersisted
{
  NSURL *library = [NSFileManager.defaultManager URLsForDirectory:NSLibraryDirectory inDomains:NSUserDomainMask].firstObject;
  NSArray<NSURL *> *folders = @[ [library URLByAppendingPathComponent:@"WebKit"], [library URLByAppendingPathComponent:@"Caches/WebKit"], [library URLByAppendingPathComponent:@"Cookies"], [library URLByAppendingPathComponent:@"HTTPStorages"] ];
  // A first snapshot compiles the fixed rule list into the module's own store (Caches/AstryxPageSnapshots): not page data.
  [self capture:@"<p>warm</p>" width:50 height:50 maxPixels:0];
  NSUInteger recordsBefore = [self defaultStoreRecords];
  NSMutableArray *before = [NSMutableArray new];
  for (NSURL *folder in folders) [before addObject:[self listingOf:folder]];
  NSString *html = @"<!doctype html><html><head><meta http-equiv=\"set-cookie\" content=\"a=b\"><script>document.cookie='c=d';localStorage.setItem('k','v');indexedDB.open('x');caches.open('y');</script></head><body><p>store</p></body></html>";
  NSDictionary *result = [self capture:html width:200 height:150 maxPixels:0];
  XCTAssertEqualObjects(result[@"status"], @"ok", @"%@", result);
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1]];
  XCTAssertEqual([self defaultStoreRecords], recordsBefore);
  for (NSUInteger index = 0; index < folders.count; index++) {
    NSSet *after = [self listingOf:folders[index]];
    XCTAssertEqualObjects(after, before[index], @"%@ changed", folders[index].lastPathComponent);
  }
  NSLog(@"[page-snapshot-proof] nothing-persisted: default store records %lu before and after; Library/WebKit, Caches/WebKit, Cookies, HTTPStorages listings unchanged", (unsigned long)recordsBefore);
}

- (void)testAClearWhileAJobWaitsInTheQueueDrawsNothing
{
  // A sign-out's clear while a capture waits behind another: the waiting job never draws and leaves no file.
  NSString *front = [NSString stringWithFormat:@"hosted-front-%ld", (long)++gRequest];
  NSString *waiting = [NSString stringWithFormat:@"hosted-waiting-%ld", (long)++gRequest];
  __block NSDictionary *a = nil, *b = nil;
  XCTestExpectation *doneA = [self expectationWithDescription:@"front"];
  XCTestExpectation *doneB = [self expectationWithDescription:@"waiting"];
  NSString *htmlB = @"<p>queued behind, cleared while waiting</p>";
  XCTAssertTrue(AstryxPageSnapshotEnqueue(front, @"app", AstryxFilesCacheGeneration(@"app"), @"<p>front</p>", 100, 100, 2000, @"#ffffff", 0, ^(NSDictionary *r) {
    a = r;
    [doneA fulfill];
  }));
  XCTAssertTrue(AstryxPageSnapshotEnqueue(waiting, @"app", AstryxFilesCacheGeneration(@"app"), htmlB, 100, 100, 2000, @"#ffffff", 0, ^(NSDictionary *r) {
    b = r;
    [doneB fulfill];
  }));
  AstryxFilesBumpCacheGeneration(@"app");
  [self waitForExpectations:@[ doneA, doneB ] timeout:20];
  XCTAssertEqualObjects(a[@"status"], @"cancelled");
  XCTAssertEqualObjects(b[@"status"], @"cancelled");
  XCTAssertEqualObjects(b[@"message"], @"The cache was cleared before the picture was made");
  NSURL *file = [AstryxFilesCacheDirectoryForNamespace(@"app") URLByAppendingPathComponent:AstryxPageSnapshotName(htmlB, 100, 100, @"#ffffff", 0)];
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:file.path]);
}

- (void)testCancellingAQueuedOrRunningJobOrAClearLeavesNoFile
{
  NSString *first = [NSString stringWithFormat:@"hosted-cancel-a-%ld", (long)++gRequest];
  NSString *second = [NSString stringWithFormat:@"hosted-cancel-b-%ld", (long)++gRequest];
  NSString *third = [NSString stringWithFormat:@"hosted-clear-%ld", (long)++gRequest];
  __block NSDictionary *a = nil, *b = nil, *c = nil;
  XCTestExpectation *doneA = [self expectationWithDescription:@"a"];
  XCTestExpectation *doneB = [self expectationWithDescription:@"b"];
  XCTestExpectation *doneC = [self expectationWithDescription:@"c"];
  NSString *htmlA = @"<p>cancel running</p>";
  NSString *htmlB = @"<p>cancel queued</p>";
  NSString *htmlC = @"<p>cleared</p>";
  XCTAssertTrue(AstryxPageSnapshotEnqueue(first, @"app", AstryxFilesCacheGeneration(@"app"), htmlA, 100, 100, 2000, @"#ffffff", 0, ^(NSDictionary *r) {
    a = r;
    [doneA fulfill];
  }));
  XCTAssertTrue(AstryxPageSnapshotEnqueue(second, @"app", AstryxFilesCacheGeneration(@"app"), htmlB, 100, 100, 2000, @"#ffffff", 0, ^(NSDictionary *r) {
    b = r;
    [doneB fulfill];
  }));
  XCTAssertTrue(AstryxPageSnapshotCancel(second)); // queued behind the first
  XCTAssertTrue(AstryxPageSnapshotCancel(first));  // running
  XCTAssertFalse(AstryxPageSnapshotCancel(@"no-such-job"));
  [self waitForExpectations:@[ doneA, doneB ] timeout:20];
  XCTAssertEqualObjects(a[@"status"], @"cancelled");
  XCTAssertEqualObjects(b[@"status"], @"cancelled");
  XCTAssertTrue(AstryxPageSnapshotEnqueue(third, @"app", AstryxFilesCacheGeneration(@"app"), htmlC, 100, 100, 2000, @"#ffffff", 0, ^(NSDictionary *r) {
    c = r;
    [doneC fulfill];
  }));
  AstryxFilesBumpCacheGeneration(@"app"); // a sign-out's AstryxFiles clear while it runs
  [self waitForExpectations:@[ doneC ] timeout:20];
  XCTAssertEqualObjects(c[@"status"], @"cancelled");
  NSURL *folder = AstryxFilesCacheDirectoryForNamespace(@"app");
  for (NSString *html in @[ htmlA, htmlB, htmlC ]) {
    NSURL *file = [folder URLByAppendingPathComponent:AstryxPageSnapshotName(html, 100, 100, @"#ffffff", 0)];
    XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:file.path], @"%@", file.lastPathComponent);
  }
  for (NSURL *url in [NSFileManager.defaultManager contentsOfDirectoryAtURL:folder includingPropertiesForKeys:nil options:0 error:nil]) {
    XCTAssertFalse([url.lastPathComponent containsString:@".tmp-"], @"%@", url.lastPathComponent);
  }
}

@end
