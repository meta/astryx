// Copyright (c) Meta Platforms, Inc. and affiliates.

// The link long-press menu's rules on iOS (AstryxWebLinkMenu, AstryxWebView revision 10): the same cases as
// src/web/linkMenu.test.tsx — how a link is read, which schemes can get a menu at all, the matcher (schemes, hosts with
// `*.` subdomains never over a public suffix, whole-segment path prefixes), the parse of the prop's JSON (malformed
// entries left out, a malformed match fits nothing) and the order of the actions; and the Preview-project gate the view
// applies at every use (AstryxViewBelongsToProject, fail closed: a web view in a project's window offers no link menu
// even when the namespace resolver has no answer). The menu itself (a long press on a link in a WKWebView) is the
// simulator's check.
#import <XCTest/XCTest.h>
#import <WebKit/WebKit.h>

#import "AstryxPlatformRegistry.h"
#import "AstryxPublicSuffix.h"
#import "AstryxSceneWindows.h"
#import "AstryxWebLinkMenu.h"
#import "AstryxWebView.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

static NSString *const kLinkMenuProject = @"preview-project-a";

@interface AstryxWebLinkMenuTests : XCTestCase
@end

@implementation AstryxWebLinkMenuTests {
  AstryxNamespaceForView _savedResolver;
  NSString *_savedForced;
}

- (void)setUp
{
  [super setUp];
  _savedResolver = AstryxPlatformRegistry.shared.namespaceForView;
  _savedForced = AstryxPlatformRegistry.shared.forcedNamespaceForAppViews;
  AstryxPlatformRegistry.shared.forcedNamespaceForAppViews = nil;
}

- (void)tearDown
{
  AstryxPlatformRegistry.shared.namespaceForView = _savedResolver;
  AstryxPlatformRegistry.shared.forcedNamespaceForAppViews = _savedForced;
  [super tearDown];
}

- (void)testReadsALinkLikeTheJavaScript
{
  XCTAssertEqualObjects(AstryxWebLinkPartsOf(@"HTTPS://User:Pw@Docs.Example.COM:8443/A%2Fb/C?q=1#frag"), (@{@"scheme" : @"https", @"host" : @"docs.example.com", @"path" : @"/A%2Fb/C"}));
  XCTAssertEqualObjects(AstryxWebLinkPartsOf(@"https://example.com"), (@{@"scheme" : @"https", @"host" : @"example.com", @"path" : @"/"}));
  XCTAssertEqualObjects(AstryxWebLinkPartsOf(@"https://example.com?x"), (@{@"scheme" : @"https", @"host" : @"example.com", @"path" : @"/"}));
  XCTAssertEqualObjects(AstryxWebLinkPartsOf(@"http://[::1]:8080/x"), (@{@"scheme" : @"http", @"host" : @"[::1]", @"path" : @"/x"}));
  XCTAssertEqualObjects(AstryxWebLinkPartsOf(@"https://example.com@evil.example/"), (@{@"scheme" : @"https", @"host" : @"evil.example", @"path" : @"/"}));
  XCTAssertEqualObjects(AstryxWebLinkPartsOf(@"mailto:Someone@Example.com?subject=hi"), (@{@"scheme" : @"mailto", @"host" : @"", @"path" : @"Someone@Example.com"}));
  XCTAssertNil(AstryxWebLinkPartsOf(@"/relative/path"));
  XCTAssertNil(AstryxWebLinkPartsOf(@"example.com/x"));
  XCTAssertNil(AstryxWebLinkPartsOf(@" javascript:alert(1)"));
  XCTAssertNil(AstryxWebLinkPartsOf(@""));
  XCTAssertNil(AstryxWebLinkPartsOf(nil));
}

- (void)testOnlyNavigableSchemesGetAMenuWhateverTheMatcherSays
{
  for (NSString *href in @[ @"http://a.example/", @"HTTPS://a.example/", @"mailto:a@b.example", @"tel:1", @"sms:1" ]) XCTAssertTrue(AstryxWebLinkMenuLink(href), @"%@", href);
  NSDictionary *menu = AstryxWebLinkMenuParse(@"{\"actions\":[{\"id\":\"any\",\"title\":\"Any\"},{\"id\":\"named\",\"title\":\"Named\",\"match\":{\"schemes\":[\"javascript\",\"data\",\"blob\",\"file\",\"about\",\"vbscript\",\"view-source\",\"myapp\",\"intent\"]}}]}");
  for (NSString *href in @[ @"javascript:alert(1)", @"JavaScript:alert(1)", @"data:text/html,<p>x</p>", @"blob:https://a.example/uuid", @"file:///etc/hosts", @"about:blank", @"vbscript:x", @"view-source:https://a.example/", @"myapp://open", @"intent://x#Intent;end", @"/x" ]) {
    XCTAssertFalse(AstryxWebLinkMenuLink(href), @"%@", href);
    XCTAssertEqual(AstryxWebLinkMenuActionsFor(menu, href).count, 0u, @"%@", href);
  }
}

- (void)testHosts
{
  XCTAssertTrue(AstryxWebLinkHostMatches(@"Docs.Example.com", @"docs.example.com"));
  XCTAssertFalse(AstryxWebLinkHostMatches(@"example.com", @"docs.example.com"));
  // A wildcard needs the package's Public Suffix List: without it every base is a public suffix and none matches.
  BOOL table = AstryxPublicSuffixListVersion().length > 0;
  XCTAssertEqual(AstryxWebLinkHostMatches(@"*.example.com", @"docs.example.com"), table);
  XCTAssertEqual(AstryxWebLinkHostMatches(@"*.example.com", @"a.b.example.com"), table);
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*.example.com", @"example.com"));
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*.example.com", @"badexample.com"));
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*.example.com", @"example.com.evil.example"));
  // Never over a public suffix (the package's list), a single label or an empty label.
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*.com", @"example.com"));
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*.co.uk", @"example.co.uk"));
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*.localhost", @"a.localhost"));
  XCTAssertFalse(AstryxWebLinkHostMatches(@"*..example.com", @"a..example.com"));
  XCTAssertEqual(AstryxWebLinkHostMatches(@"*.example.co.uk", @"www.example.co.uk"), table);
  XCTAssertFalse(AstryxWebLinkHostMatches(@"a.example", @""));
}

- (void)testPathPrefixesByWholeSegments
{
  XCTAssertTrue(AstryxWebLinkPathMatches(@"/", @"/anything"));
  XCTAssertTrue(AstryxWebLinkPathMatches(@"/docs/", @"/docs/"));
  XCTAssertTrue(AstryxWebLinkPathMatches(@"/docs/", @"/docs/a"));
  XCTAssertTrue(AstryxWebLinkPathMatches(@"/docs/", @"/docs"));
  XCTAssertFalse(AstryxWebLinkPathMatches(@"/docs/", @"/docsx"));
  XCTAssertTrue(AstryxWebLinkPathMatches(@"/docs", @"/docs"));
  XCTAssertTrue(AstryxWebLinkPathMatches(@"/docs", @"/docs/a"));
  XCTAssertFalse(AstryxWebLinkPathMatches(@"/docs", @"/docsx"));
  XCTAssertFalse(AstryxWebLinkPathMatches(@"/Docs", @"/docs"));
  XCTAssertFalse(AstryxWebLinkPathMatches(@"docs", @"docs"));
  XCTAssertFalse(AstryxWebLinkPathMatches(@"", @"/"));
}

- (void)testTheMenuHoldsTheFittingActionsInOrder
{
  NSDictionary *menu = AstryxWebLinkMenuParse(@"{\"title\":\"href\",\"actions\":["
                                               "{\"id\":\"open\",\"title\":\"Open\",\"image\":\"arrow.up.right\"},"
                                               "{\"id\":\"tab\",\"title\":\"Open in new tab\",\"match\":{\"schemes\":[\"HTTPS\"],\"hosts\":[\"*.Example.com\"],\"pathPrefix\":\"/a/\"}},"
                                               "{\"id\":\"mail\",\"title\":\"Copy address\",\"match\":{\"schemes\":[\"mailto\"]}},"
                                               "{\"id\":\"remove\",\"title\":\"Remove\",\"destructive\":true,\"match\":{\"hosts\":[\"admin.example.com\"]}}]}");
  NSArray *(^ids)(NSString *) = ^NSArray *(NSString *href) {
    return [AstryxWebLinkMenuActionsFor(menu, href) valueForKey:@"id"];
  };
  // The `*.Example.com` action needs the package's Public Suffix List (no wildcard matches without it).
  XCTAssertEqualObjects(ids(@"https://www.example.com/a/1"), AstryxPublicSuffixListVersion().length > 0 ? (@[ @"open", @"tab" ]) : (@[ @"open" ]));
  XCTAssertEqualObjects(ids(@"http://www.example.com/a/1"), (@[ @"open" ]));
  XCTAssertEqualObjects(ids(@"https://admin.example.com/b"), (@[ @"open", @"remove" ]));
  XCTAssertEqualObjects(ids(@"mailto:a@b.example"), (@[ @"open", @"mail" ]));
  XCTAssertEqualObjects(menu[@"title"], @"href");
  XCTAssertEqualObjects(AstryxWebLinkMenuActionsFor(menu, @"https://admin.example.com/")[1][@"destructive"], @YES);
  XCTAssertEqual(AstryxWebLinkMenuActionsFor(nil, @"https://a.example/").count, 0u);
}

- (void)testMalformedInputIsLeftOutAndAMalformedMatchFitsNothing
{
  XCTAssertNil(AstryxWebLinkMenuParse(nil));
  XCTAssertNil(AstryxWebLinkMenuParse(@""));
  XCTAssertNil(AstryxWebLinkMenuParse(@"not json"));
  XCTAssertNil(AstryxWebLinkMenuParse(@"{\"actions\":\"nope\"}"));
  XCTAssertNil(AstryxWebLinkMenuParse(@"{\"actions\":[]}"));
  NSDictionary *menu = AstryxWebLinkMenuParse(@"{\"title\":\"none\",\"actions\":[null,{\"id\":1,\"title\":\"x\"},{\"id\":\"\",\"title\":\"x\"},{\"id\":\"a\"},{\"id\":\"ok\",\"title\":\"\"},"
                                               "{\"id\":\"str\",\"title\":\"S\",\"match\":\"https\"},{\"id\":\"list\",\"title\":\"L\",\"match\":[\"https\"]},"
                                               "{\"id\":\"fields\",\"title\":\"F\",\"match\":{\"schemes\":\"https\",\"hosts\":\"a.example\",\"pathPrefix\":7}},"
                                               "{\"id\":\"empty\",\"title\":\"E\",\"match\":{\"schemes\":[]}}]}");
  XCTAssertEqualObjects(menu[@"title"], @"none");
  XCTAssertEqualObjects([menu[@"actions"] valueForKey:@"id"], (@[ @"ok", @"str", @"list", @"fields", @"empty" ]));
  XCTAssertEqualObjects([AstryxWebLinkMenuActionsFor(menu, @"https://a.example/") valueForKey:@"id"], (@[ @"ok" ]));
}

- (void)testTheSharedProjectRuleFailsClosed
{
  UIView *plain = [UIView new];
  AstryxPlatformRegistry.shared.namespaceForView = nil;
  XCTAssertTrue(AstryxViewBelongsToProject(nil), @"nothing proves a nil view is the app's");
  XCTAssertFalse(AstryxViewBelongsToProject(plain), @"no resolver, no project window, boundary or host: the app's");
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return @"app"; };
  XCTAssertFalse(AstryxViewBelongsToProject(plain));
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return kLinkMenuProject; };
  XCTAssertTrue(AstryxViewBelongsToProject(plain));
  // The resolver has no answer: the window, the boundary or a project host decides.
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return nil; };
  AstryxProjectWindow *projectWindow = [[AstryxProjectWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *inProject = [UIView new];
  [projectWindow addSubview:inProject];
  XCTAssertTrue(AstryxViewBelongsToProject(inProject), @"fail closed in a project window");
  Class previewHost = NSClassFromString(@"AstryxPreviewHostView");
  XCTAssertNotNil(previewHost);
  UIView *host = [[previewHost alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *inHost = [UIView new];
  [host addSubview:inHost];
  XCTAssertTrue(AstryxViewBelongsToProject(inHost), @"fail closed inside a project host view");
  UIWindow *appWindow = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *inApp = [UIView new];
  [appWindow addSubview:inApp];
  XCTAssertFalse(AstryxViewBelongsToProject(inApp), @"the app's window");
}

- (void)testAnUnresolvedWebViewInAProjectWindowOffersNoLinkMenu
{
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *view) { return nil; };
  AstryxWebView *view = [[AstryxWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
  props->linkMenu = "{\"title\":\"href\",\"actions\":[{\"id\":\"tab\",\"title\":\"Open in new tab\"},{\"id\":\"copy\",\"title\":\"Copy link\"}]}";
  [view updateProps:props oldProps:nullptr];
  NSURL *link = [NSURL URLWithString:@"https://docs.example.com/a"];
  WKWebView *page = [view valueForKey:@"webView"];
  XCTAssertNotNil(page);
  // Props come before the window: outside every window the app's rule holds.
  XCTAssertEqualObjects([[view linkMenuActionsForURL:link] valueForKey:@"id"], (@[ @"tab", @"copy" ]));
  XCTAssertTrue(page.allowsLinkPreview);
  // Moved into a project's window with the resolver still silent: the inert configuration (no actions). Previews stay on
  // (every view: the back swipe), so the answer at the long press is the gate.
  AstryxProjectWindow *projectWindow = [[AstryxProjectWindow alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [projectWindow addSubview:view];
  XCTAssertEqual(view.window, projectWindow);
  XCTAssertEqual([view linkMenuActionsForURL:link].count, 0u, @"fail closed: a project's view gets the inert configuration");
  XCTAssertTrue(page.allowsLinkPreview);
  // Back in an app window: offered again.
  [view removeFromSuperview];
  UIWindow *appWindow = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [appWindow addSubview:view];
  XCTAssertEqual([view linkMenuActionsForURL:link].count, 2u);
  XCTAssertTrue(page.allowsLinkPreview);
  // A resolver that names a project: nothing, wherever the view is.
  AstryxPlatformRegistry.shared.namespaceForView = ^NSString *_Nullable(UIView *v) { return kLinkMenuProject; };
  XCTAssertEqual([view linkMenuActionsForURL:link].count, 0u);
  XCTAssertEqual([view linkMenuActionsForURL:nil].count, 0u);
}

/**
 * The back swipe over a web view: link previews stay on in every view, with or without a link menu,
 * at creation and after a reset. With them off WebKit turns on its long-press highlight recognizer, which begins at
 * touch-down and keeps UIKit's edge and content pops from starting for the whole touch (measured on the simulator, iOS
 * 27.0, in a plain UIKit app too); with them on that recognizer is off. A view without a menu answers every long press
 * with the inert configuration (no actions). The swipe itself is the simulator's check (uitests/WebBackSwipeUITests).
 */
- (void)testLinkPreviewsStayOnSoTheBackSwipeCanStart
{
  AstryxPlatformRegistry.shared.namespaceForView = nil;
  UIWindow *appWindow = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  AstryxWebView *view = [[AstryxWebView alloc] initWithFrame:CGRectMake(0, 0, 320, 480)];
  [appWindow addSubview:view];
  auto props = std::make_shared<facebook::react::AstryxWebViewProps>();
  [view updateProps:props oldProps:nullptr];
  WKWebView *page = [view valueForKey:@"webView"];
  XCTAssertNotNil(page);
  XCTAssertTrue(page.allowsLinkPreview, @"no link menu: previews still on");
  XCTAssertEqual([view linkMenuActionsForURL:[NSURL URLWithString:@"https://docs.example.com/a"]].count, 0u, @"no menu: the inert configuration");
  // WebKit's own highlight long press (found by its class name; a WebKit that renames it is covered by the simulator check).
  NSMutableArray<UIView *> *stack = [NSMutableArray arrayWithObject:page];
  while (stack.count > 0) {
    UIView *v = stack.lastObject;
    [stack removeLastObject];
    for (UIGestureRecognizer *recognizer in v.gestureRecognizers) {
      if ([NSStringFromClass(recognizer.class) containsString:@"HighlightLongPress"]) {
        XCTAssertFalse(recognizer.enabled, @"%@ would block the back swipe", recognizer);
      }
    }
    [stack addObjectsFromArray:v.subviews];
  }
  [view prepareForRecycle];
  XCTAssertTrue(page.allowsLinkPreview, @"a reset keeps previews on");
}

@end
