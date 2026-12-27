// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web view's engine-neutral half (AstryxWebContentView) driven as an engine other than React Native drives it: this
// file is plain Objective-C (no C++), imports only UIKit, XCTest and the view's own header — so it also proves that
// header builds without React Native's — and goes through AstryxWebViewHost alone: props set, didUpdateProps, events to
// its own sink, the postMessage and reload commands. Real WKWebView in the test host's window.
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import "AstryxWebContentView.h"

/** An engine's event sink: records every event, in order. */
@interface AstryxWebEngineTestSink : NSObject <AstryxWebViewEvents>
@property (nonatomic, readonly) NSMutableArray<NSString *> *loads;
@property (nonatomic, readonly) NSMutableArray<NSString *> *messages;
@property (nonatomic, readonly) NSMutableArray<NSString *> *errors;
@end

@implementation AstryxWebEngineTestSink

- (instancetype)init
{
  if ((self = [super init])) {
    _loads = [NSMutableArray array];
    _messages = [NSMutableArray array];
    _errors = [NSMutableArray array];
  }
  return self;
}

- (void)onWebLoadStart:(NSString *)url {}
- (void)onWebLoad:(NSString *)url title:(NSString *)title { [_loads addObject:url]; }
- (void)onWebError:(NSString *)url reason:(NSString *)reason message:(NSString *)message { [_errors addObject:reason]; }
- (void)onWebProgress:(double)progress {}
- (void)onWebContentHeight:(double)height {}
- (void)onWebMessage:(NSString *)data origin:(NSString *)origin isMainFrame:(BOOL)isMainFrame { [_messages addObject:data]; }
- (void)onWebOpenExternal:(NSString *)url {}
- (void)onWebNavigationBlocked:(NSString *)url reason:(NSString *)reason {}
- (void)onWebLinkMenuAction:(NSString *)idValue href:(NSString *)href {}
- (void)onWebContentProcessEnded:(NSString *)url reason:(NSString *)reason willReload:(BOOL)willReload {}

@end

@interface AstryxWebContentViewEngineTests : XCTestCase
@end

@implementation AstryxWebContentViewEngineTests {
  UIWindow *_window;
  AstryxWebContentView *_view;
  AstryxWebEngineTestSink *_sink;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  XCTAssertNotNil(scene, @"the hosted tests run in a window scene");
  _window = [[UIWindow alloc] initWithWindowScene:scene];
  _window.rootViewController = [UIViewController new];
  [_window makeKeyAndVisible];
  _sink = [AstryxWebEngineTestSink new];
}

- (void)tearDown
{
  [_view removeFromSuperview];
  _view = nil;
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (BOOL)waitFor:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition() && [end timeIntervalSinceNow] > 0) {
    [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  }
  return condition();
}

- (void)testAnEngineDrivesTheViewThroughTheHostAlone
{
  // Made and driven with no React Native class: the sink before the first prop, the props, one didUpdateProps.
  _view = [[AstryxWebContentView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [_window.rootViewController.view addSubview:_view];
  id<AstryxWebViewHost> host = _view;
  host.eventSink = _sink;
  host.html = @"<!doctype html><html><body><p>engine</p><script>"
               "window.astryx.addListener(function (data) { window.astryx.postMessage('echo:' + data); });"
               "window.astryx.postMessage('hello');"
               "</script></body></html>";
  [host didUpdateProps];
  AstryxWebEngineTestSink *sink = _sink;
  XCTAssertTrue([self waitFor:^BOOL {
    return sink.loads.count == 1;
  } timeout:20], @"the page loads and the load reaches the engine's sink");
  XCTAssertTrue([self waitFor:^BOOL {
    return [sink.messages containsObject:@"hello"];
  } timeout:10], @"the page's message reaches the sink");
  XCTAssertEqual(sink.errors.count, 0u);
  XCTAssertNotNil(_view.webViewForTesting);

  // The commands: postMessage reaches the page (its listener answers), reload loads the page again.
  [host postMessage:@"ping"];
  XCTAssertTrue([self waitFor:^BOOL {
    return [sink.messages containsObject:@"echo:ping"];
  } timeout:10], @"postMessage reaches the page");
  [host reload];
  XCTAssertTrue([self waitFor:^BOOL {
    return sink.loads.count == 2;
  } timeout:20], @"reload loads the page again");
}

- (void)testWithoutASinkTheViewSendsNothingAndKeepsWorking
{
  _view = [[AstryxWebContentView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [_window.rootViewController.view addSubview:_view];
  _view.html = @"<!doctype html><html><body><p>no sink</p></body></html>";
  [_view didUpdateProps];
  AstryxWebContentView *view = _view;
  XCTAssertTrue([self waitFor:^BOOL {
    return view.loadEventsForTesting == 1;
  } timeout:20], @"the page loads with no sink set");
}

@end
