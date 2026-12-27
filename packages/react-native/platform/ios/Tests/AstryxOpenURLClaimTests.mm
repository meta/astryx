// Copyright (c) Meta Platforms, Inc. and affiliates.

// The registered URL claim (AstryxOpenURLClaim.h): the two calls an app's delegates make, the generated shell's app
// delegate making it, and core changing no method at run time.
#import <XCTest/XCTest.h>
#import <dlfcn.h>
#import <objc/runtime.h>

#import "AstryxAppDelegate.h"
#import "AstryxOpenURLClaim.h"
#import "AstryxPlatformRegistry.h"

// ---- Fakes ---------------------------------------------------------------------------------------------------------

@interface AstryxFakeOpenOptions : NSObject
@property (nonatomic, copy, nullable) NSString *sourceApplication;
@end
@implementation AstryxFakeOpenOptions
@end

/** Stands in for UIOpenURLContext (no public initializer): the claim reads only `URL` and `options.sourceApplication`. */
@interface AstryxFakeOpenContext : NSObject
@property (nonatomic, strong) NSURL *URL;
@property (nonatomic, strong) AstryxFakeOpenOptions *options;
@end
@implementation AstryxFakeOpenContext
+ (instancetype)with:(NSString *)url source:(nullable NSString *)source
{
  AstryxFakeOpenContext *context = [self new];
  context.URL = [NSURL URLWithString:url];
  context.options = [AstryxFakeOpenOptions new];
  context.options.sourceApplication = source;
  return context;
}
@end

/** The image (framework or binary) an implementation lives in: its last path component. */
static NSString *AstryxImageOf(IMP imp)
{
  Dl_info info;
  if (imp == NULL || dladdr((const void *)imp, &info) == 0 || info.dli_fname == NULL) return @"";
  return [@(info.dli_fname) lastPathComponent];
}

// ---- Tests ---------------------------------------------------------------------------------------------------------

@interface AstryxOpenURLClaimTests : XCTestCase
@end

@implementation AstryxOpenURLClaimTests {
  AstryxOpenURLClaimer _saved;
  NSMutableArray<NSString *> *_claims;
  NSMutableArray<NSString *> *_linked;
  id _observer;
}

- (void)setUp
{
  _claims = [NSMutableArray array];
  _linked = [NSMutableArray array];
  _saved = AstryxPlatformRegistry.shared.openURLClaimer;
  NSMutableArray<NSString *> *claims = _claims;
  // Claims `…://callback/…` (a callback the app is waiting for); records every call with its source application.
  AstryxPlatformRegistry.shared.openURLClaimer = ^BOOL(NSURL *url, NSString *source) {
    [claims addObject:[NSString stringWithFormat:@"%@ %@", url.absoluteString, source ?: @"-"]];
    return [url.host isEqualToString:@"callback"];
  };
  // What React Native's Linking announces for every URL RCTLinkingManager hands to JavaScript.
  NSMutableArray<NSString *> *linked = _linked;
  _observer = [NSNotificationCenter.defaultCenter addObserverForName:@"RCTOpenURLNotification" object:nil queue:nil usingBlock:^(NSNotification *note) {
    id url = note.userInfo[@"url"];
    if ([url isKindOfClass:[NSString class]]) [linked addObject:url];
  }];
}

- (void)tearDown
{
  [NSNotificationCenter.defaultCenter removeObserver:_observer];
  AstryxPlatformRegistry.shared.openURLClaimer = _saved;
}

- (BOOL)openInAppDelegate:(NSString *)url source:(nullable NSString *)source
{
  NSDictionary *options = source != nil ? @{UIApplicationOpenURLOptionsSourceApplicationKey : source} : @{};
  return [[AstryxAppDelegate new] application:UIApplication.sharedApplication openURL:[NSURL URLWithString:url] options:options];
}

- (void)testTheClaimAsksTheRegistryWithTheSourceApplication
{
  XCTAssertTrue(AstryxOpenURLClaimURL([NSURL URLWithString:@"astryx://callback/app?code=1"], @"com.apple.SafariViewService"));
  XCTAssertFalse(AstryxOpenURLClaimURL([NSURL URLWithString:@"astryx://catalog/button"], nil));
  XCTAssertEqualObjects(_claims, (@[@"astryx://callback/app?code=1 com.apple.SafariViewService", @"astryx://catalog/button -"]));
}

- (void)testUnclaimedContextsLeaveOutOnlyTheClaimedOnes
{
  AstryxFakeOpenContext *callback = [AstryxFakeOpenContext with:@"astryx://callback/app?state=s" source:@"com.apple.SafariViewService"];
  AstryxFakeOpenContext *link = [AstryxFakeOpenContext with:@"astryx://catalog/sheet" source:nil];
  NSSet *left = AstryxOpenURLUnclaimedContexts((NSSet *)[NSSet setWithObjects:callback, link, nil]);
  XCTAssertEqualObjects(left, [NSSet setWithObject:link]);
  XCTAssertTrue([_claims containsObject:@"astryx://callback/app?state=s com.apple.SafariViewService"]);
  XCTAssertEqual(AstryxOpenURLUnclaimedContexts((NSSet *)[NSSet setWithObject:callback]).count, 0u);
}

- (void)testWithoutAClaimerEveryURLPassesThrough
{
  AstryxPlatformRegistry.shared.openURLClaimer = nil;
  XCTAssertFalse(AstryxOpenURLClaimURL([NSURL URLWithString:@"astryx://callback/app"], nil));
  AstryxFakeOpenContext *callback = [AstryxFakeOpenContext with:@"astryx://callback/app" source:nil];
  XCTAssertEqual(AstryxOpenURLUnclaimedContexts((NSSet *)[NSSet setWithObject:callback]).count, 1u);
}

- (void)testTheShellAppDelegateSwallowsAClaimedURLBeforeLinking
{
  XCTAssertTrue([self openInAppDelegate:@"astryx://callback/app?code=1" source:@"com.apple.SafariViewService"]);
  XCTAssertEqualObjects(_claims, (@[@"astryx://callback/app?code=1 com.apple.SafariViewService"]));
  XCTAssertEqual(_linked.count, 0u, @"a claimed callback never reaches Linking");
}

- (void)testTheShellAppDelegateHandsEveryOtherURLToLinking
{
  XCTAssertTrue([self openInAppDelegate:@"astryx://catalog/button" source:nil]);
  XCTAssertEqualObjects(_claims, (@[@"astryx://catalog/button -"]));
  XCTAssertEqualObjects(_linked, (@[@"astryx://catalog/button"]));
}

- (void)testCoreChangesNoDelegateSetter
{
  // The delegate setters the removed interceptor replaced are UIKit's own, whatever Info.plist says.
  for (Class cls in @[[UIApplication class], [UIScene class]]) {
    IMP setter = method_getImplementation(class_getInstanceMethod(cls, @selector(setDelegate:)));
    XCTAssertEqualObjects(AstryxImageOf(setter), AstryxImageOf(method_getImplementation(class_getInstanceMethod(cls, @selector(delegate)))), @"%@ -setDelegate: lives where -delegate does", cls);
    XCTAssertFalse([AstryxImageOf(setter) isEqualToString:AstryxImageOf((IMP)AstryxOpenURLClaimURL)], @"%@ -setDelegate: is not core's", cls);
  }
}

@end
