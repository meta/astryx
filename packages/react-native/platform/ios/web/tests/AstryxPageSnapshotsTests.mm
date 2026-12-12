// Copyright (c) Meta Platforms, Inc. and affiliates.

// The inert page snapshot's pure pieces (ios/web/AstryxPageSnapshots.h), without a page: the CSP header, the content rule
// list, the web view configuration (non-persistent store, content JavaScript off, fraud warnings off, the handler on its
// own scheme), the navigation and challenge rules, the one-document scheme handler (the page once, everything else an
// empty 403, the CSP header on every answer), the picture's size and the platform limit, blankness, the cache name and
// the FIFO queue with cancellation. What a real page does (draws, runs nothing, loads nothing, keeps nothing) is the
// hosted suite's (tests/hosted/AstryxPageSnapshotsHostedTests.mm). The Android twins are the JVM tests.
#import <XCTest/XCTest.h>

#import "AstryxPageSnapshots.h"

/** A URL scheme task that records what the handler answered. */
@interface AstryxFakeSchemeTask : NSObject <WKURLSchemeTask>
@property (nonatomic, copy) NSURLRequest *request;
@property (nonatomic, strong, nullable) NSHTTPURLResponse *response;
@property (nonatomic, strong) NSMutableData *body;
@property (nonatomic) BOOL finished;
@end

@implementation AstryxFakeSchemeTask
- (instancetype)initWithURL:(NSString *)url
{
  if (self = [super init]) {
    _request = [NSURLRequest requestWithURL:[NSURL URLWithString:url]];
    _body = [NSMutableData new];
  }
  return self;
}
- (void)didReceiveResponse:(NSURLResponse *)response
{
  self.response = (NSHTTPURLResponse *)response;
}
- (void)didReceiveData:(NSData *)data
{
  [self.body appendData:data];
}
- (void)didFinish
{
  self.finished = YES;
}
- (void)didFailWithError:(NSError *)error
{
  self.finished = YES;
}
@end

@interface AstryxPageSnapshotsTests : XCTestCase
@end

@implementation AstryxPageSnapshotsTests

- (void)testTheCSPHeaderSandboxesAndAllowsOnlyDataImagesAndInlineStyles
{
  XCTAssertEqualObjects(AstryxPageSnapshotContentSecurityPolicy, @"sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
  XCTAssertFalse([AstryxPageSnapshotContentSecurityPolicy containsString:@"font-src"]);
  XCTAssertFalse([AstryxPageSnapshotContentSecurityPolicy containsString:@"script-src"]);
}

- (void)testTheRuleListBlocksEverythingButDataImagesAndThePage
{
  NSArray *rules = [NSJSONSerialization JSONObjectWithData:[AstryxPageSnapshotRuleListJSON() dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
  XCTAssertEqual(rules.count, 3u);
  XCTAssertEqualObjects(rules[0][@"trigger"], @{@"url-filter" : @".*"});
  XCTAssertEqualObjects(rules[0][@"action"][@"type"], @"block");
  XCTAssertEqualObjects(rules[1][@"trigger"][@"url-filter"], @"^data:image/");
  XCTAssertEqualObjects(rules[1][@"trigger"][@"resource-type"], @[ @"image" ]);
  XCTAssertEqualObjects(rules[1][@"action"][@"type"], @"ignore-previous-rules");
  XCTAssertEqualObjects(rules[2][@"trigger"][@"url-filter"], @"^astryx-snapshot://page/$");
  XCTAssertEqualObjects(rules[2][@"trigger"][@"resource-type"], @[ @"document" ]);
}

- (void)testTheConfigurationKeepsNothingRunsNothingAndLooksNothingUp
{
  AstryxPageSnapshotSchemeHandler *handler = [[AstryxPageSnapshotSchemeHandler alloc] initWithHTML:@"<p>x</p>"];
  WKWebViewConfiguration *configuration = AstryxPageSnapshotConfiguration(nil, handler);
  XCTAssertFalse(configuration.websiteDataStore.isPersistent);
  XCTAssertNotEqual(configuration.websiteDataStore, WKWebsiteDataStore.defaultDataStore);
  XCTAssertFalse(configuration.defaultWebpagePreferences.allowsContentJavaScript);
  XCTAssertFalse(configuration.preferences.javaScriptCanOpenWindowsAutomatically);
  // Safe Browsing / fraud warnings: their lookups would leave the device beside the handler (security condition 2).
  XCTAssertFalse(configuration.preferences.fraudulentWebsiteWarningEnabled);
  XCTAssertEqual(configuration.dataDetectorTypes, WKDataDetectorTypeNone);
  XCTAssertFalse(configuration.allowsInlineMediaPlayback);
  XCTAssertFalse(configuration.allowsAirPlayForMediaPlayback);
  XCTAssertFalse(configuration.allowsPictureInPictureMediaPlayback);
  XCTAssertEqual([configuration urlSchemeHandlerForURLScheme:AstryxPageSnapshotScheme], handler);
  XCTAssertNotEqualObjects(AstryxPageSnapshotScheme, @"astryx-bundle");
  // Nothing of the app's: no user scripts, no message handlers.
  XCTAssertEqual(configuration.userContentController.userScripts.count, 0u);
}

- (void)testEveryLinkStartTagIsRenamedSoNoResourceHintActs
{
  // The same vectors as Android (AstryxPageSnapshotRulesTest.everyLinkStartTagIsRenamedSoNoResourceHintActs).
  NSArray<NSArray<NSString *> *> *vectors = @[
    @[ @"<link rel=preconnect href=http://x>", @"<x-astryx-inert-link rel=preconnect href=http://x>" ],
    @[ @"<LINK rel=dns-prefetch>", @"<x-astryx-inert-link rel=dns-prefetch>" ],
    @[ @"<LiNk\trel=prefetch>", @"<x-astryx-inert-link\trel=prefetch>" ],
    @[ @"<link\nrel=preload>", @"<x-astryx-inert-link\nrel=preload>" ],
    @[ @"<link\frel=prerender>", @"<x-astryx-inert-link\frel=prerender>" ],
    @[ @"<link\rrel=stylesheet>", @"<x-astryx-inert-link\rrel=stylesheet>" ],
    @[ @"<link/rel=icon>", @"<x-astryx-inert-link/rel=icon>" ],
    @[ @"<link>", @"<x-astryx-inert-link>" ],
    @[ @"<p>a</p><link rel=a><link rel=b>", @"<p>a</p><x-astryx-inert-link rel=a><x-astryx-inert-link rel=b>" ],
    // Not a link start tag: unchanged.
    @[ @"<linkx rel=preconnect>", @"<linkx rel=preconnect>" ],
    @[ @"<links>", @"<links>" ],
    @[ @"</link>", @"</link>" ],
    @[ @"< link>", @"< link>" ],
    @[ @"<a href=link>link</a>", @"<a href=link>link</a>" ],
    @[ @"<lin\u212A rel=preconnect>", @"<lin\u212A rel=preconnect>" ],
    @[ @"<link", @"<link" ],
    @[ @"", @"" ],
  ];
  for (NSArray<NSString *> *vector in vectors) XCTAssertEqualObjects(AstryxPageSnapshotInertDocument(vector[0]), vector[1], @"%@", vector[0]);
  // The handler serves the inert document.
  AstryxPageSnapshotSchemeHandler *handler = [[AstryxPageSnapshotSchemeHandler alloc] initWithHTML:@"<link rel=preconnect href=http://x><p>x</p>"];
  AstryxFakeSchemeTask *task = [[AstryxFakeSchemeTask alloc] initWithURL:@"astryx-snapshot://page/"];
  [handler webView:(WKWebView *_Nonnull)nil startURLSchemeTask:task];
  XCTAssertEqualObjects([[NSString alloc] initWithData:task.body encoding:NSUTF8StringEncoding], @"<x-astryx-inert-link rel=preconnect href=http://x><p>x</p>");
}

- (void)testOnlyTheFirstMainFrameNavigationToThePageRuns
{
  NSURL *page = AstryxPageSnapshotPageURL();
  XCTAssertTrue(AstryxPageSnapshotAllowsNavigation(YES, YES, page));
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(NO, YES, page)); // a reload, a meta refresh to itself
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(YES, NO, page)); // a subframe
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(YES, YES, [NSURL URLWithString:@"https://example.com/"]));
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(YES, YES, [NSURL URLWithString:@"astryx-snapshot://page/other"]));
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(YES, YES, [NSURL URLWithString:@"data:text/html,<p>x</p>"]));
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(YES, YES, [NSURL URLWithString:@"about:blank"]));
  XCTAssertFalse(AstryxPageSnapshotAllowsNavigation(YES, YES, nil));
}

- (void)testEveryChallengeIsCancelled
{
  XCTAssertEqual(AstryxPageSnapshotChallengeDisposition(nil), NSURLSessionAuthChallengeCancelAuthenticationChallenge);
  for (NSString *method in @[ NSURLAuthenticationMethodClientCertificate, NSURLAuthenticationMethodServerTrust, NSURLAuthenticationMethodHTTPBasic, NSURLAuthenticationMethodHTTPDigest, NSURLAuthenticationMethodNTLM, NSURLAuthenticationMethodDefault ]) {
    NSURLProtectionSpace *space = [[NSURLProtectionSpace alloc] initWithHost:@"example.com" port:443 protocol:@"https" realm:nil authenticationMethod:method];
    NSURLAuthenticationChallenge *challenge = [[NSURLAuthenticationChallenge alloc] initWithProtectionSpace:space proposedCredential:nil previousFailureCount:0 failureResponse:nil error:nil sender:(id<NSURLAuthenticationChallengeSender>)self];
    XCTAssertEqual(AstryxPageSnapshotChallengeDisposition(challenge), NSURLSessionAuthChallengeCancelAuthenticationChallenge, @"%@", method);
  }
}

- (void)testTheHandlerServesThePageOnceWithTheCSPAndRefusesEverythingElse
{
  AstryxPageSnapshotSchemeHandler *handler = [[AstryxPageSnapshotSchemeHandler alloc] initWithHTML:@"<h1>é</h1>"];
  AstryxFakeSchemeTask *page = [[AstryxFakeSchemeTask alloc] initWithURL:@"astryx-snapshot://page/"];
  [handler webView:(WKWebView *_Nonnull)nil startURLSchemeTask:page];
  XCTAssertTrue(page.finished);
  XCTAssertEqual(page.response.statusCode, 200);
  XCTAssertEqualObjects(page.response.allHeaderFields[@"Content-Security-Policy"], AstryxPageSnapshotContentSecurityPolicy);
  XCTAssertEqualObjects(page.response.allHeaderFields[@"Content-Type"], @"text/html; charset=utf-8");
  XCTAssertEqualObjects(page.response.allHeaderFields[@"X-Content-Type-Options"], @"nosniff");
  XCTAssertEqualObjects(page.response.allHeaderFields[@"Cache-Control"], @"no-store");
  XCTAssertEqualObjects(page.response.allHeaderFields[@"X-DNS-Prefetch-Control"], @"off");
  XCTAssertEqualObjects([[NSString alloc] initWithData:page.body encoding:NSUTF8StringEncoding], @"<h1>é</h1>");
  for (NSString *url in @[ @"astryx-snapshot://page/", @"astryx-snapshot://page/img.png", @"astryx-snapshot://other/", @"astryx-snapshot://page/?q=1" ]) {
    AstryxFakeSchemeTask *other = [[AstryxFakeSchemeTask alloc] initWithURL:url];
    [handler webView:(WKWebView *_Nonnull)nil startURLSchemeTask:other];
    XCTAssertTrue(other.finished, @"%@", url);
    XCTAssertEqual(other.response.statusCode, 403, @"%@", url);
    XCTAssertEqual(other.body.length, 0u, @"%@", url);
    XCTAssertEqualObjects(other.response.allHeaderFields[@"Content-Security-Policy"], AstryxPageSnapshotContentSecurityPolicy, @"%@", url);
  }
  XCTAssertEqual(handler.answered, 5u);
  XCTAssertEqual(handler.refused, 4u);
}

- (void)testColoursSizesAndTheLimit
{
  uint8_t rgb[3] = {0, 0, 0};
  XCTAssertTrue(AstryxPageSnapshotParseColour(@"#1a2B3c", rgb));
  XCTAssertEqual(rgb[0], 0x1a);
  XCTAssertEqual(rgb[1], 0x2b);
  XCTAssertEqual(rgb[2], 0x3c);
  for (NSString *bad in @[ @"", @"#fff", @"#ffffff80", @"ffffff", @"#gggggg", @"#ffff\u00e9f" ]) XCTAssertFalse(AstryxPageSnapshotParseColour(bad, rgb), @"%@", bad);
  XCTAssertFalse(AstryxPageSnapshotParseColour(nil, rgb));
  CGSize phone = AstryxPageSnapshotPixelSize(390, 292, 3, 0);
  XCTAssertEqual(phone.width, 1170);
  XCTAssertEqual(phone.height, 876);
  CGSize card = AstryxPageSnapshotPixelSize(390, 292, 3, 640);
  XCTAssertEqual(card.width, 640);
  XCTAssertEqual(card.height, 479);
  CGSize tall = AstryxPageSnapshotPixelSize(100, 400, 2, 640);
  XCTAssertEqual(tall.width, 160);
  XCTAssertEqual(tall.height, 640);
  CGSize tiny = AstryxPageSnapshotPixelSize(0.1, 0.1, 1, 0);
  XCTAssertEqual(tiny.width, 1);
  XCTAssertEqual(tiny.height, 1);
  XCTAssertNil(AstryxPageSnapshotSizeRefusal(CGSizeMake(16384, 16384)));
  NSString *refusal = AstryxPageSnapshotSizeRefusal(CGSizeMake(16385, 10));
  XCTAssertNotNil(refusal);
  XCTAssertTrue([refusal containsString:@"16384"]);
}

- (void)testBlankIsEveryPixelTheBackgroundWithinColourMatching
{
  uint8_t white[3] = {255, 255, 255};
  uint8_t pixels[2 * 2 * 4];
  memset(pixels, 255, sizeof(pixels));
  XCTAssertTrue(AstryxPageSnapshotIsBlank(pixels, 2, 2, 8, white));
  pixels[4] = 253; // within 2
  XCTAssertTrue(AstryxPageSnapshotIsBlank(pixels, 2, 2, 8, white));
  pixels[13] = 0; // one channel of the last pixel
  XCTAssertFalse(AstryxPageSnapshotIsBlank(pixels, 2, 2, 8, white));
}

- (void)testTheNameIsDeterministicAndCoversEveryInput
{
  NSString *name = AstryxPageSnapshotName(@"<p>x</p>", 390, 292, @"#ffffff", 640);
  XCTAssertTrue([name hasPrefix:@"page-snapshot-"]);
  XCTAssertTrue([name hasSuffix:@".png"]);
  XCTAssertEqual(name.length, @"page-snapshot-".length + 64 + 4);
  XCTAssertEqualObjects(name, AstryxPageSnapshotName(@"<p>x</p>", 390, 292, @"#FFFFFF", 640));
  NSSet *others = [NSSet setWithArray:@[
    name, AstryxPageSnapshotName(@"<p>y</p>", 390, 292, @"#ffffff", 640), AstryxPageSnapshotName(@"<p>x</p>", 391, 292, @"#ffffff", 640),
    AstryxPageSnapshotName(@"<p>x</p>", 390, 293, @"#ffffff", 640), AstryxPageSnapshotName(@"<p>x</p>", 390, 292, @"#000000", 640),
    AstryxPageSnapshotName(@"<p>x</p>", 390, 292, @"#ffffff", 0)
  ]];
  XCTAssertEqual(others.count, 6u);
  // The same bytes as Android hashes (AstryxPageSnapshotRulesTest): the same inputs, the same name on both platforms.
  XCTAssertEqualObjects(name, @"page-snapshot-c1232dc56bcf60ca246e3f8c5a1c8743f7f1ac56f74cff40942fcc137e953f18.png");
  XCTAssertEqualObjects(AstryxPageSnapshotName(@"<h1>\u00e9</h1>", 100.5, 0.1, @"#1A2B3C", 0), @"page-snapshot-f884e28abd4823aef4054b3368c55804d75df59edfe39ac95bbe7d6813b31c31.png");
}

- (void)testTheQueueRunsOneAtATimeInOrderAndCancels
{
  AstryxPageSnapshotQueue *queue = [AstryxPageSnapshotQueue new];
  NSMutableArray<NSString *> *started = [NSMutableArray new];
  XCTAssertTrue([queue enqueue:@"a" start:^{ [started addObject:@"a"]; }]);
  XCTAssertTrue([queue enqueue:@"b" start:^{ [started addObject:@"b"]; }]);
  XCTAssertTrue([queue enqueue:@"c" start:^{ [started addObject:@"c"]; }]);
  XCTAssertFalse([queue enqueue:@"a" start:^{ [started addObject:@"a2"]; }]);
  XCTAssertFalse([queue enqueue:@"b" start:^{ [started addObject:@"b2"]; }]);
  XCTAssertEqualObjects(started, @[ @"a" ]);
  XCTAssertEqualObjects(queue.running, @"a");
  XCTAssertEqual(queue.waiting, 2u);
  BOOL running = YES;
  XCTAssertTrue([queue cancel:@"b" wasRunning:&running]); // queued: leaves, never starts
  XCTAssertFalse(running);
  XCTAssertTrue([queue cancel:@"a" wasRunning:&running]); // running: the caller stops it
  XCTAssertTrue(running);
  XCTAssertFalse([queue cancel:@"zz" wasRunning:&running]);
  [queue finish:@"c"]; // not running: nothing
  XCTAssertEqualObjects(queue.running, @"a");
  [queue finish:@"a"];
  XCTAssertEqualObjects(started, (@[ @"a", @"c" ]));
  XCTAssertEqualObjects(queue.running, @"c");
  [queue finish:@"c"];
  XCTAssertNil(queue.running);
  XCTAssertEqual(queue.waiting, 0u);
}

// NSURLAuthenticationChallengeSender (the fake challenges' sender; never called).
- (void)useCredential:(NSURLCredential *)credential forAuthenticationChallenge:(NSURLAuthenticationChallenge *)challenge
{
}
- (void)continueWithoutCredentialForAuthenticationChallenge:(NSURLAuthenticationChallenge *)challenge
{
}
- (void)cancelAuthenticationChallenge:(NSURLAuthenticationChallenge *)challenge
{
}

@end
