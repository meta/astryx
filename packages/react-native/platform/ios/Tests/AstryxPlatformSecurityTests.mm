// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest target of the pod (podspec test_spec `Tests`; scripts/ios-unit-tests.sh runs it on a simulator): the
// security-critical pure functions, with the vectors of the Android JVM tests (android/src/test/…) so the two platforms
// answer the same — the redirect rule, the public suffix list, log and result redaction, the sign-in state wrap and
// redirect namespaces, the storage namespace rule, a project's readable paths, identity host binding, and the one cookie
// rule (the jar's and the web view's session cookies).
#import <XCTest/XCTest.h>

#import "AstryxAuthRouting.h"
#import "AstryxFiles.h"
#import "AstryxStorageNamespace.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxCookieRules.h"
#import "AstryxCrossOriginRule.h"
#import "AstryxIconCache.h"
#import "AstryxLogRedaction.h"
#import "AstryxPermissions.h"
#import "AstryxProjectNetworking.h"
#import "AstryxPublicSuffix.h"
#import "AstryxStorageNamespace.h"

@interface AstryxPlatformSecurityTests : XCTestCase
@end

@implementation AstryxPlatformSecurityTests

#pragma mark Permissions (AstryxPermissionsModuleTest.kt)

- (void)testTheCameraIsNotDeclaredWithoutItsUsageString
{
  XCTAssertEqualObjects(AstryxPermissionNotDeclared, @"not-declared");
  XCTAssertFalse(AstryxCameraUsageDeclared(nil));
  XCTAssertFalse(AstryxCameraUsageDeclared(@{}));
  XCTAssertFalse(AstryxCameraUsageDeclared(@{@"NSCameraUsageDescription" : @""}));
  XCTAssertFalse(AstryxCameraUsageDeclared(@{@"NSCameraUsageDescription" : @"  "}));
  XCTAssertFalse(AstryxCameraUsageDeclared(@{@"NSCameraUsageDescription" : @YES}));
  XCTAssertTrue(AstryxCameraUsageDeclared(@{@"NSCameraUsageDescription" : @"Scan codes"}));
}

- (void)testTheMicrophoneIsNotDeclaredWithoutItsUsageString
{
  XCTAssertFalse(AstryxMicrophoneUsageDeclared(nil));
  XCTAssertFalse(AstryxMicrophoneUsageDeclared(@{@"NSCameraUsageDescription" : @"Scan codes"}));
  XCTAssertFalse(AstryxMicrophoneUsageDeclared(@{@"NSMicrophoneUsageDescription" : @" "}));
  XCTAssertTrue(AstryxMicrophoneUsageDeclared(@{@"NSMicrophoneUsageDescription" : @"Record sound with videos"}));
}

// The microphone is the app's: a Preview project's runtime is answered not-allowed for get and request, before any
// declaration check or prompt; an unknown name lists both known ones.
- (void)testAPreviewProjectMayNotUseTheMicrophone
{
  AstryxPermissionsService *project = [[AstryxPermissionsService alloc] initWithNamespaceProvider:^NSString * {
    return @"project-abc";
  }];
  __block NSMutableArray<AstryxPermissionsSeamPermissionResult *> *answers = [NSMutableArray new];
  AstryxPermissionsSeamPermissionRequest *microphone = [[AstryxPermissionsSeamPermissionRequest alloc] initWithName:@"microphone"];
  [project get:microphone resolve:^(AstryxPermissionsSeamPermissionResult *value) { [answers addObject:value]; } reject:^(NSString *code, NSString *message) { XCTFail(@"rejected"); }];
  [project request:microphone resolve:^(AstryxPermissionsSeamPermissionResult *value) { [answers addObject:value]; } reject:^(NSString *code, NSString *message) { XCTFail(@"rejected"); }];
  XCTAssertEqual(answers.count, 2u);
  for (AstryxPermissionsSeamPermissionResult *answer in answers) {
    XCTAssertEqualObjects(answer.status, @"error");
    XCTAssertEqualObjects(answer.reason, @"not-allowed");
  }
  [project get:[[AstryxPermissionsSeamPermissionRequest alloc] initWithName:@"location"] resolve:^(AstryxPermissionsSeamPermissionResult *value) { [answers addObject:value]; } reject:^(NSString *code, NSString *message) { XCTFail(@"rejected"); }];
  XCTAssertEqualObjects(answers.lastObject.reason, @"unknown-permission");
  XCTAssertEqualObjects(answers.lastObject.message, @"Known permissions: camera, microphone");
}

#pragma mark Redirect rule (AstryxCrossOriginRuleTest.kt)

- (void)testADownloadNeverSendsAHandSetOrigin
{
  XCTAssertFalse(AstryxDownloadHeaderAllowed(@"Origin"));
  XCTAssertFalse(AstryxDownloadHeaderAllowed(@" ORIGIN "));
  XCTAssertFalse(AstryxDownloadHeaderAllowed(@"origin"));
  XCTAssertFalse(AstryxDownloadHeaderAllowed(@""));
  XCTAssertTrue(AstryxDownloadHeaderAllowed(@"Accept"));
  XCTAssertTrue(AstryxDownloadHeaderAllowed(@"Origin-Agent"));
  XCTAssertFalse(AstryxDownloadHeaderAllowed(@"x-astryx-origin"), @"the internal mode header never reaches a server");
}

- (NSURLRequest *)requestTo:(NSString *)url
{
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:url]];
  NSDictionary *headers = @{@"Authorization" : @"Bearer t", @"Proxy-Authorization" : @"Basic p", @"Cookie" : @"sid=1", @"Accept" : @"application/pdf", @"Accept-Language" : @"en", @"User-Agent" : @"Astryx", @"Range" : @"bytes=0-", @"If-None-Match" : @"\"e\"", @"X-Api-Key" : @"k"};
  request.allHTTPHeaderFields = headers;
  return request;
}

- (NSURLRequest *)next:(NSURLRequest *)from status:(NSInteger)status to:(NSString *)location mode:(AstryxRedirectMode)mode hops:(NSInteger)hops refusal:(NSString **)refusal
{
  return AstryxRedirectNext(from, status, [NSURLRequest requestWithURL:[NSURL URLWithString:location]], mode, hops, refusal);
}

- (void)testAnIdentityIsPresentedOnlyToTheHostTheAppAskedFor
{
  // The device identity never goes to a host a redirect led to, bound or not (every sink applies it).
  NSURL *original = [NSURL URLWithString:@"https://api.example.com/v1/thing?x=1"];
  XCTAssertTrue(AstryxIdentityPresentsAtHost(original, @"api.example.com", 443));
  XCTAssertTrue(AstryxIdentityPresentsAtHost(original, @"API.Example.com", 443), @"case-insensitive host");
  XCTAssertTrue(AstryxIdentityPresentsAtHost(original, @"api.example.com", 0), @"a challenge without a port");
  XCTAssertFalse(AstryxIdentityPresentsAtHost(original, @"login.other.example", 443), @"a redirect to another host");
  XCTAssertFalse(AstryxIdentityPresentsAtHost(original, @"docs.api.example.com", 443), @"a subdomain is another host");
  XCTAssertFalse(AstryxIdentityPresentsAtHost(original, @"api.example.com", 8443), @"another port is another origin");
  XCTAssertTrue(AstryxIdentityPresentsAtHost([NSURL URLWithString:@"https://api.example.com:8443/"], @"api.example.com", 8443));
  XCTAssertFalse(AstryxIdentityPresentsAtHost(nil, @"api.example.com", 443));
  XCTAssertFalse(AstryxIdentityPresentsAtHost(original, nil, 443));
  XCTAssertFalse(AstryxIdentityPresentsAtHost(original, @"", 443));
}

- (void)testOriginsCompareSchemeHostAndPort
{
  XCTAssertTrue(AstryxSameOrigin([NSURL URLWithString:@"https://a.example.com/x"], [NSURL URLWithString:@"https://A.example.com:443/y"]));
  XCTAssertFalse(AstryxSameOrigin([NSURL URLWithString:@"https://a.example.com"], [NSURL URLWithString:@"https://b.example.com"]));
  XCTAssertFalse(AstryxSameOrigin([NSURL URLWithString:@"https://a.example.com"], [NSURL URLWithString:@"https://a.example.com:8443"]));
  XCTAssertFalse(AstryxSameOrigin([NSURL URLWithString:@"http://a.example.com"], [NSURL URLWithString:@"https://a.example.com"]));
}

- (void)testSameOriginHopKeepsEveryHeader
{
  NSURLRequest *from = [self requestTo:@"https://files.example.com/a"];
  NSURLRequest *next = [self next:from status:302 to:@"https://files.example.com/b" mode:AstryxRedirectModeFollow hops:0 refusal:NULL];
  XCTAssertEqualObjects(next.allHTTPHeaderFields, from.allHTTPHeaderFields);
}

- (void)testCrossOriginHopDropsCredentialsAndUnsafeHeaders
{
  NSURLRequest *next = [self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"https://cdn.example.net/b" mode:AstryxRedirectModeFollow hops:0 refusal:NULL];
  NSArray *kept = [next.allHTTPHeaderFields.allKeys sortedArrayUsingSelector:@selector(compare:)];
  XCTAssertEqualObjects(kept, (@[ @"Accept", @"Accept-Language", @"If-None-Match", @"Range", @"User-Agent" ]));
}

- (void)testHttpsToHttpIsRefusedInEveryModeAndModesRefuseSooner
{
  for (NSNumber *mode in @[ @(AstryxRedirectModeFollow), @(AstryxRedirectModeSameOrigin), @(AstryxRedirectModeError) ]) {
    NSString *refusal = nil;
    XCTAssertNil([self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"http://files.example.com/b" mode:(AstryxRedirectMode)mode.integerValue hops:0 refusal:&refusal]);
    XCTAssertNotNil(refusal);
  }
  XCTAssertNil([self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"https://cdn.example.net/b" mode:AstryxRedirectModeSameOrigin hops:0 refusal:NULL]);
  XCTAssertNotNil([self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"https://files.example.com/b" mode:AstryxRedirectModeSameOrigin hops:0 refusal:NULL]);
  XCTAssertNil([self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"https://files.example.com/b" mode:AstryxRedirectModeError hops:0 refusal:NULL]);
  XCTAssertNotNil([self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"https://files.example.com/b" mode:AstryxRedirectModeFollow hops:19 refusal:NULL]);
  XCTAssertNil([self next:[self requestTo:@"https://files.example.com/a"] status:302 to:@"https://files.example.com/b" mode:AstryxRedirectModeFollow hops:20 refusal:NULL]);
  AstryxRedirectMode mode;
  XCTAssertTrue(AstryxRedirectModeFromString(nil, &mode));
  XCTAssertEqual(mode, AstryxRedirectModeFollow);
  XCTAssertFalse(AstryxRedirectModeFromString(@"manual", &mode));
}

- (void)testPostBecomesGetOn303AndOn301Or302
{
  for (NSNumber *status in @[ @301, @302, @303 ]) {
    NSMutableURLRequest *post = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:@"https://files.example.com/a"]];
    post.HTTPMethod = @"POST";
    post.HTTPBody = [@"{}" dataUsingEncoding:NSUTF8StringEncoding];
    post.allHTTPHeaderFields = @{@"Content-Type" : @"application/json", @"Accept" : @"*/*"};
    NSURLRequest *next = [self next:post status:status.integerValue to:@"https://files.example.com/b" mode:AstryxRedirectModeFollow hops:0 refusal:NULL];
    XCTAssertEqualObjects(next.HTTPMethod, @"GET");
    XCTAssertNil(next.HTTPBody);
    XCTAssertEqualObjects(next.allHTTPHeaderFields.allKeys, @[ @"Accept" ]);
  }
}

#pragma mark Public suffix list (AstryxPublicSuffixTest.kt)

/** The package's table, read from its resources (the pod's resource bundle is not in a logic-test bundle); nil when the package carries none. */
static NSString *_Nullable AstryxPackageSuffixTable(void)
{
  NSString *here = [NSString stringWithUTF8String:__FILE__];
  NSString *file = [[[here stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"../../resources/public-suffix.txt"] stringByStandardizingPath];
  return [NSString stringWithContentsOfFile:file encoding:NSUTF8StringEncoding error:nil];
}

- (void)setUp
{
  // The package's table, or none (an empty table: the fail-safe rules) for a package without it.
  AstryxPublicSuffixUseTable(AstryxPackageSuffixTable() ?: @"");
}

- (void)tearDown
{
  AstryxPublicSuffixUseTable(nil);
}

- (void)testNoTableFailsSafeEveryNameIsItsOwnPublicSuffix
{
  AstryxPublicSuffixUseTable(@"");
  XCTAssertEqualObjects(AstryxPublicSuffixOf(@"www.example.com"), @"www.example.com");
  XCTAssertTrue(AstryxIsPublicSuffix(@"example.com"));
  XCTAssertTrue(AstryxIsPublicSuffix(@"co.uk"));
  XCTAssertNil(AstryxRegistrableDomain(@"www.example.com"));
  // Comments only (an unparsable or truncated file) is no table either.
  AstryxPublicSuffixUseTable(@"// List VERSION: x; COMMIT: y\n// nothing else\n");
  XCTAssertTrue(AstryxIsPublicSuffix(@"example.com"));
  XCTAssertEqualObjects(AstryxPublicSuffixListVersion(), @"");
}

- (void)testAPackageWithoutTheTableFailsSafe
{
  // A bundle without the resource (this test bundle carries no `AstryxPlatform_publicSuffix.bundle`): no text, no crash.
  NSBundle *empty = [NSBundle bundleWithPath:NSTemporaryDirectory()];
  XCTAssertNil(AstryxPublicSuffixBundledText(empty ?: [NSBundle bundleForClass:self.class]));
  AstryxPublicSuffixUseTable(@"");
  XCTAssertEqualObjects(AstryxPublicSuffixListVersion(), @"");
  // getDomainInfo's answer (AstryxNetworkService): the host is its own public suffix, nothing registrable.
  XCTAssertEqualObjects(AstryxPublicSuffixOf(@"www.example.com"), @"www.example.com");
  XCTAssertNil(AstryxRegistrableDomain(@"www.example.com"));
  XCTAssertNil(AstryxRegistrableDomain(@"someone.github.io"));
  // No wildcard over any base: every base is a public suffix.
  XCTAssertTrue(AstryxIsPublicSuffix(@"example.com"));
  XCTAssertTrue(AstryxIsPublicSuffix(@"example.co.uk"));
  // An invalid host is still no host.
  XCTAssertNil(AstryxPublicSuffixOf(@"a..b"));
}

- (void)testRegistrableDomainsFollowTheListsAlgorithm
{
  XCTSkipIf(AstryxPackageSuffixTable() == nil, @"the package carries no Public Suffix List (testAPackageWithoutTheTableFailsSafe)");
  XCTAssertTrue(AstryxPublicSuffixListVersion().length > 0);
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"www.example.com"), @"example.com");
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"a.b.example.co.uk"), @"example.co.uk");
  XCTAssertNil(AstryxRegistrableDomain(@"co.uk"));
  XCTAssertNil(AstryxRegistrableDomain(@"com"));
  XCTAssertNil(AstryxRegistrableDomain(@"test.kawasaki.jp"));
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"a.b.test.kawasaki.jp"), @"b.test.kawasaki.jp");
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"www.city.kawasaki.jp"), @"city.kawasaki.jp");
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"www.example.unlistedtld"), @"example.unlistedtld");
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"WWW.Example.COM."), @"example.com");
  XCTAssertTrue(AstryxIsPublicSuffix(@"anything.kawasaki.jp"));
  XCTAssertFalse(AstryxIsPublicSuffix(@"city.kawasaki.jp"));
  XCTAssertTrue(AstryxIsPublicSuffix(@""));
  // The private section is in the table (as browsers and Android's WebView read it): github.io is a public suffix.
  XCTAssertTrue(AstryxIsPublicSuffix(@"github.io"));
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"someone.github.io"), @"someone.github.io");
  XCTAssertEqualObjects(AstryxRegistrableDomain(@"a.someone.github.io"), @"someone.github.io");
  // ASCII host names only: Unicode, user info, a port or a path are no host (a wildcard over them is refused).
  XCTAssertNil(AstryxPublicSuffixOf(@"bücher.example"));
  XCTAssertNil(AstryxPublicSuffixOf(@"a@b.com"));
  XCTAssertNil(AstryxPublicSuffixOf(@"b.com:443"));
  XCTAssertTrue(AstryxIsPublicSuffix(@"例え.jp"));
}

#pragma mark Redaction (LogRedactionTest.kt)

- (void)testUrlsKeepOnlySchemeAndHostAndResultsDropPaths
{
  XCTAssertEqualObjects(AstryxLogURL(@"https://user:pw@media.example.com/a/b.mp4?sig=abc#t"), @"https://media.example.com");
  XCTAssertEqualObjects(AstryxLogURL(@""), @"(none)");
  XCTAssertEqualObjects(AstryxLogText(@"GET https://api.example.com:8443/v1/token?code=x failed"), @"GET https://api.example.com:8443 failed");
  XCTAssertEqualObjects(AstryxResultText(@"open failed: /data/user/0/org.example/cache/AstryxFiles/app/report.pdf (No such file or directory)"), @"open failed: …/report.pdf (No such file or directory)");
  XCTAssertEqualObjects(AstryxResultText(@"Failed to connect to https://api.example.com/path?token=secret"), @"Failed to connect to https://api.example.com");
  XCTAssertEqualObjects(AstryxResultText(nil), @"");
  XCTAssertEqualObjects(AstryxResultText(@"plain words / with a slash"), @"plain words / with a slash");
  XCTAssertEqualObjects(AstryxResultText(@"ratio 3/4 kept"), @"ratio 3/4 kept");
}

#pragma mark Sign-in routing

- (void)testStateWrapRoundTripsAndRefusesAnotherNonce
{
  NSData *nonce = AstryxAuthRandomBytes(16);
  NSData *other = AstryxAuthRandomBytes(16);
  NSString *wrapped = AstryxAuthWrapState(nonce, @"caller-state-0123456789");
  XCTAssertEqualObjects(AstryxAuthUnwrapState(nonce, wrapped), @"caller-state-0123456789");
  XCTAssertNil(AstryxAuthUnwrapState(other, wrapped));
  XCTAssertNil(AstryxAuthUnwrapState(nonce, @"not-base64url!"));
}

- (void)testRedirectNamespacesAndPkce
{
  XCTAssertEqualObjects(AstryxAuthRedirectURI(@"myapp-auth", @"preview-0123456789abcdef", @"/github"), @"myapp-auth://oauth/preview-0123456789abcdef/github");
  XCTAssertEqualObjects(AstryxAuthRedirectNamespace([NSURL URLWithString:@"myapp-auth://oauth/preview-0123456789abcdef/github?code=1"]), @"preview-0123456789abcdef");
  XCTAssertNil(AstryxAuthRedirectNamespace([NSURL URLWithString:@"myapp-auth://callback?code=1"]));
  // RFC 7636 appendix B.
  XCTAssertEqualObjects(AstryxAuthChallenge(@"dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), @"E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
}

- (void)testAProjectsCallbackMustNameItsOwnNamespace
{
  NSString *project = @"preview-0123456789abcdef";
  NSURL *appCallback = [NSURL URLWithString:@"astryx://callback?code=c&state=s"];
  // A start page that 302s to the provider with the app's redirect_uri: the callback names no namespace.
  XCTAssertEqualObjects(AstryxAuthCallbackOwnership(appCallback, project, YES, nil), @"redirect-not-owned");
  XCTAssertNil(AstryxAuthCallbackOwnership(appCallback, @"app", YES, nil));
  XCTAssertNil(AstryxAuthCallbackOwnership(appCallback, project, NO, nil), @"stateless: the app's host allowance");
  XCTAssertNil(AstryxAuthCallbackOwnership([NSURL URLWithString:@"astryx://oauth/preview-0123456789abcdef/cb?code=c"], project, YES, nil));
  XCTAssertEqualObjects(AstryxAuthCallbackOwnership([NSURL URLWithString:@"astryx://oauth/app/cb?code=c"], project, YES, nil), @"wrong-project");
  // A listed host passed at start: its callback is the flight's (the state round-trip still binds it).
  NSURL *sso = [NSURL URLWithString:@"astryx://__sso__?user_id=1&login_nonce=a&token_nonce=b&callback_state=s"];
  XCTAssertNil(AstryxAuthCallbackOwnership(sso, project, YES, @"__sso__"));
  XCTAssertEqualObjects(AstryxAuthCallbackOwnership(sso, project, YES, @"cert"), @"redirect-not-owned");
}

- (void)testAListedCallbackHostNeedsItsAuthorizeEndpointAndAClientOfTheProjectsOwn
{
  NSArray *entries = @[ @{@"host" : @"__sso__", @"authorize" : @[ @"https://login.example.com/acct/sso/" ], @"clientParameter" : @"app_id", @"ownClientIds" : @[ @"111", @"222" ]} ];
  NSDictionary *entry = AstryxAuthProjectHostEntry(entries, @"__SSO__");
  XCTAssertNotNil(entry);
  XCTAssertNil(AstryxAuthProjectHostEntry(entries, @"cert"));
  // (iii) the project's own client on the exact endpoint (delivered once: a flight settles once).
  XCTAssertNil(AstryxAuthProjectHostCondition(entry, @"https://login.example.com/acct/sso/?app_id=999&callback_state=s"));
  XCTAssertNil(AstryxAuthProjectHostCondition(entry, @"https://LOGIN.Example.com/acct/sso/?app_id=999"), @"the host folds");
  XCTAssertNil(AstryxAuthProjectHostCondition(entry, @"https://login.example.com:443/acct/sso/step?app_id=999"));
  // ASCII-only case folding: `app_ıd` (dotless i) is another name, so it does not collide.
  XCTAssertNil(AstryxAuthProjectHostCondition(entry, @"https://login.example.com/acct/sso/?app_id=999&app_%C4%B1d=222"));
  // (3m) accepted: an encoded name that decodes to the parameter itself; near names; an encoded ; in another value.
  for (NSString *query in @[ @"?app%5Fid=999", @"?app_id=999&appid=222", @"?app_id=999&app_id_x=222", @"?app_id=999&other=a%3Bb", @"?app_id=999&app_%C4%B1d=222" ]) {
    XCTAssertNil(AstryxAuthProjectHostCondition(entry, [@"https://login.example.com/acct/sso/" stringByAppendingString:query]), @"%@", query);
  }
  // A double-encoded dot segment stays literal after the one unreserved decode, as a single-decoding server reads it.
  XCTAssertNil(AstryxAuthProjectHostCondition(entry, @"https://login.example.com/acct/sso/%252e%252e/x?app_id=999"));
  // A provider whose client ids are strings: the entry's clientShape, matched whole.
  NSDictionary *named = @{@"host" : @"__sso__", @"authorize" : @"https://login.example.com/acct/sso/", @"clientShape" : @"[a-z][a-z0-9-]*", @"ownClientIds" : @[ @"app-client" ]};
  XCTAssertNil(AstryxAuthProjectHostCondition(named, @"https://login.example.com/acct/sso/?app_id=project-client"));
  XCTAssertNotNil(AstryxAuthProjectHostCondition(named, @"https://login.example.com/acct/sso/?app_id=App-Client"));
  XCTAssertNotNil(AstryxAuthProjectHostCondition(named, @"https://login.example.com/acct/sso/?app_id=app-client"));
  // A shape that does not compile on its own (an unbalanced group escaping the anchors) admits nothing.
  NSDictionary *escaping = @{@"host" : @"__sso__", @"authorize" : @"https://login.example.com/acct/sso/", @"clientShape" : @"222)|(.*", @"ownClientIds" : @[ @"222" ]};
  XCTAssertNotNil(AstryxAuthProjectHostCondition(escaping, @"https://login.example.com/acct/sso/?app_id=222x"));
  NSArray<NSString *> *refused = @[
    @"https://login.example.com/acct/sso/?app_id=222",                   // (i) the app's own client
    @"https://project.example/go?app_id=999",                              // (ii) a project page that redirects there
    @"https://login.example.com/acct/sso-evil/?app_id=999",              // not on a segment boundary
    @"https://0x7f000001/acct/sso/?app_id=999",                          // a numeric last label (WHATWG reads it as IPv4)
    @"https://login.example.1/acct/sso/?app_id=999",
    @"https://127.0.0.01/acct/sso/?app_id=999",                          // a dotted quad that is not canonical
    @"https://login.example.com/acct/sso/../l.php?u=x&app_id=999",       // (vi) dot segments, raw
    @"https://login.example.com/acct/sso/%2e%2e/l.php?app_id=999",       // … and encoded
    @"https://login.example.com/acct/sso/%2E./l.php?app_id=999",
    @"https://login.example.com/acct/sso/./x?app_id=999",
    @"https://login.example.com/acct/sso//x?app_id=999",                 // an empty segment
    @"https://login.example.com/acct/sso/%2fx?app_id=999",               // an encoded slash
    @"https://login.example.com/acct/sso/%5cx?app_id=999",               // an encoded backslash
    @"https://login.example.com/acct/sso/?app_id=999&app_id=222",        // (vii) the client twice
    @"https://login.example.com/acct/sso/?app_id=999&app%5Fid=222",      // … with an encoded name
    @"https://login.example.com/acct/sso/?app_id=999;app_id=222",        // a value that is not a plain identifier
    @"https://login.example.com/acct/sso/?App_Id=999",                   // the name is byte-exact: absent
    @"https://login.example.com/acct/sso/?app_id=999&app.id=222",       // (3m)/(3n): names a server may read as app_id, a raw ;
    @"https://login.example.com/acct/sso/?app_id=999&app+id=222",
    @"https://login.example.com/acct/sso/?app_id=999&app%20id=222",
    @"https://login.example.com/acct/sso/?app_id=999&app[id=222",
    @"https://login.example.com/acct/sso/?app_id=999&app%5Bid=222",
    @"https://login.example.com/acct/sso/?app_id=999&%20app_id=222",
    @"https://login.example.com/acct/sso/?app_id=999&+app_id=222",
    @"https://login.example.com/acct/sso/?app_id=999&%20app[id=222",
    @"https://login.example.com/acct/sso/?app_id=999&+app[id=222",
    @"https://login.example.com/acct/sso/?app_id=999&app_id[]=222",
    @"https://login.example.com/acct/sso/?app_id=999&app_id[0]=222",
    @"https://login.example.com/acct/sso/?app_id=999&app_id[x][y]=222",
    @"https://login.example.com/acct/sso/?app_id=999&App_Id=222",
    @"https://login.example.com/acct/sso/?app_id=999&app_id%00=222",
    @"https://login.example.com/acct/sso/?app_id=999&foo=x;app_id=222",
    @"https://login.example.com/acct/sso/?app_id=999#app.id=222",
    @"https://login.example.com/acct/sso/?app.id=999",
    @"https://login.example.com/acct/sso/?app_id=0222",                  // the app's id, not canonical (a lenient server reads 222)
    @"https://login.example.com/acct/sso/?app_id=222.0",
    @"https://login.example.com/acct/sso/?app_id=222x",
    @"https://login.example.com/acct/sso/?app_id=00",
    @"https://login.example.com/acct/sso/?request_uri=urn:x",            // (v) no client (PAR, JAR)
    @"https://login.example.com/acct/sso/?x=1#app_id=999",               // only in the fragment
    @"https://login.example.com/acct/sso/?app_id=999#app_id=222",        // … or also there
    @"https://login.example.com@evil.example/acct/sso/?app_id=999",      // user info
    @"https://login.example.com./acct/sso/?app_id=999",                  // a trailing dot
    @"https://login.example.com:0443/acct/sso/?app_id=999",              // a non-canonical port
    @"https://login.example.com:443a/acct/sso/?app_id=999",
    @"https://login.example.com:8443/acct/sso/?app_id=999",              // another port
    @"http://login.example.com/acct/sso/?app_id=999",                    // plain http
    @"https://login.example.com/acct/sso/ ?app_id=999",                  // whitespace
    @"https://login.example.com\\acct/sso/?app_id=999",                  // a backslash
    @"https://lögin.example.com/acct/sso/?app_id=999",                   // not ASCII
  ];
  for (NSString *url in refused) XCTAssertNotNil(AstryxAuthProjectHostCondition(entry, url), @"%@", url);
  // Plain http only to this device (a local stand-in), and then only that origin.
  NSDictionary *local = @{@"host" : @"__sso__", @"authorize" : @"http://localhost:8132/acct/mobile/sso/redirect/", @"ownClientIds" : @[ @"111" ]};
  XCTAssertNil(AstryxAuthProjectHostCondition(local, @"http://localhost:8132/acct/mobile/sso/redirect/?app_id=999"));
  XCTAssertNotNil(AstryxAuthProjectHostCondition(local, @"http://localhost:8133/acct/mobile/sso/redirect/?app_id=999"));
  XCTAssertNotNil(AstryxAuthProjectHostCondition(@{@"host" : @"__sso__", @"authorize" : @"http://sso.example.com/start", @"ownClientIds" : @[ @"111" ]}, @"http://sso.example.com/start?app_id=999"));
  // An incomplete entry admits nothing.
  XCTAssertNotNil(AstryxAuthProjectHostCondition(@{@"host" : @"__sso__", @"authorize" : @"https://login.example.com/acct/sso/"}, @"https://login.example.com/acct/sso/?app_id=999"));
}

#pragma mark Storage namespace (F1) and a project's readable files

- (void)testOnlyRegisteredBundlesAreProjects
{
  NSURL *project = [NSURL URLWithString:@"http://192.168.1.20:8081/apps/hello/index.bundle?platform=ios&dev=true"];
  NSURL *ota = [NSURL fileURLWithPath:@"/var/mobile/Containers/Data/Application/X/Library/updates/main.jsbundle"];
  XCTAssertEqualObjects(AstryxStorageNamespaceForBundleURL(ota), @"app");
  XCTAssertEqualObjects(AstryxStorageNamespaceForBundleURL(nil), @"app");
  NSString *before = AstryxStorageNamespaceLookup(project);
  XCTAssertTrue([before hasPrefix:@"preview-"]);
  XCTAssertTrue(AstryxRegisterPreviewBundleURL(project));
  XCTAssertFalse(AstryxRegisterPreviewBundleURL(ota), @"a URL an app runtime resolved as app is never a project");
  NSString *registered = AstryxStorageNamespaceForBundleURL([NSURL URLWithString:@"http://192.168.1.20:8081/apps/hello/index.bundle?platform=ios&dev=false&minify=true"]);
  XCTAssertEqualObjects(registered, before);
  XCTAssertEqual(registered.length, @"preview-".length + 16);
}

- (void)testAProjectsIconViewDrawsOnlyMasksItMayRead
{
  // AstryxIconSourceTest.kt's vectors: the app any mask; a project no remote mask and only files it may read.
  NSString *ns = @"preview-0123456789abcdef";
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  NSString *own = [[[caches URLByAppendingPathComponent:@"AstryxFiles"] URLByAppendingPathComponent:ns] URLByAppendingPathComponent:@"close.png"].path;
  NSString *app = [NSBundle.mainBundle.bundleURL URLByAppendingPathComponent:@"assets/close.png"].path;
  for (NSString *uri in @[ @"https://cdn.example.com/close.png", @"HTTP://10.0.2.2:8081/assets/close.png", app, [NSURL fileURLWithPath:app].absoluteString ]) {
    XCTAssertTrue([AstryxIconCache mayLoadURI:uri inNamespace:@"app"], @"%@", uri);
    XCTAssertTrue([AstryxIconCache mayLoadURI:uri inNamespace:nil], @"%@", uri);
    XCTAssertFalse([AstryxIconCache mayLoadURI:uri inNamespace:ns], @"%@", uri);
  }
  for (NSString *uri in @[ own, [NSURL fileURLWithPath:own].absoluteString, @"assets_icons_close", @"data:image/png;base64,iVBORw0KGgo=" ]) {
    XCTAssertTrue([AstryxIconCache mayLoadURI:uri inNamespace:ns], @"%@", uri);
  }
  // A bare name resolves inside the app package only: a relative traversal out of it draws nothing in a project.
  NSString *traversal = [NSString stringWithFormat:@"../../Library/Caches/AstryxFiles/%@/close.png", @"preview-fedcba9876543210"];
  for (NSString *uri in @[ @"../Info.plist", traversal ]) {
    XCTAssertFalse([AstryxIconCache mayLoadURI:uri inNamespace:ns], @"%@", uri);
    XCTAssertTrue([AstryxIconCache mayLoadURI:uri inNamespace:@"app"], @"%@", uri);
  }
}

// A project's AstryxFiles writes stay in its own namespace folder: a name with a path, a dot or an absolute path is
// refused, and the app's file names (the boundary probe's cached copy) land in the project's folder, never the app's.
// The app-shipped Preview projects rest on this (src/preview/bundled.ts writes the copy from the app's runtime only).
- (void)testAProjectsFileWritesStayInItsOwnNamespace
{
  // The module's spec methods are declared in its class extension (AstryxFiles.mm): reached through the protocol.
  id<NativeAstryxFilesSpec> files = (id<NativeAstryxFilesSpec>)[AstryxFiles new];
  NSString *ns = @"preview-0123456789abcdef";
  AstryxSetStorageNamespaceForModule(files, ns);
  for (NSString *name in @[ @"../app/astryx-bundled-boundary-probe.jsbundle", @"/var/tmp/astryx-bundled-boundary-probe.jsbundle", @".hidden", @"app/x", @".." ]) {
    __block NSDictionary *answer = nil;
    JS::NativeAstryxFiles::CacheWriteRequest request(@{@"name" : name, @"data" : @"x"});
    [files writeCache:request
              resolve:^(id result) {
                answer = result;
              }
               reject:^(NSString *code, NSString *message, NSError *error){
               }];
    XCTAssertEqualObjects(answer[@"reason"], @"invalid-name", @"%@", name);
  }
  __block NSDictionary *written = nil;
  JS::NativeAstryxFiles::CacheWriteRequest same(@{@"name" : @"astryx-bundled-boundary-probe.jsbundle", @"data" : @"x"});
  [files writeCache:same
            resolve:^(id result) {
              written = result;
            }
             reject:^(NSString *code, NSString *message, NSError *error){
             }];
  XCTAssertEqualObjects(written[@"status"], @"ok");
  NSString *uri = written[@"uri"];
  NSString *ownFolder = [NSString stringWithFormat:@"/AstryxFiles/%@/", ns];
  XCTAssertTrue([uri containsString:ownFolder], @"%@", uri);
  XCTAssertFalse([uri containsString:@"/AstryxFiles/app/"], @"%@", uri);
  if (uri.length > 0) [NSFileManager.defaultManager removeItemAtURL:[NSURL URLWithString:uri] error:nil];
}

- (void)testAProjectReadsOnlyItsOwnFiles
{
  NSString *ns = @"preview-0123456789abcdef";
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  NSURL *own = [[[caches URLByAppendingPathComponent:@"AstryxFiles"] URLByAppendingPathComponent:ns] URLByAppendingPathComponent:@"a.png"];
  NSURL *others = [[[caches URLByAppendingPathComponent:@"AstryxFiles"] URLByAppendingPathComponent:@"app"] URLByAppendingPathComponent:@"a.png"];
  NSURL *support = [[NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject URLByAppendingPathComponent:@"AstryxStorage/app/x.value"];
  XCTAssertTrue(AstryxNamespaceMayReadFile(ns, own));
  // A camera capture directly in tmp/ (its name a UUID); nothing else there, and nothing from the app package (R3 P1-1).
  NSString *tmp = NSTemporaryDirectory();
  NSString *uuid = NSUUID.UUID.UUIDString;
  XCTAssertTrue(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:[NSString stringWithFormat:@"astryx-camera-%@.jpg", uuid]]]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:@"photo.jpg"]]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:@"AstryxFiles-export/x/y"]]));
  XCTAssertTrue(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:[NSString stringWithFormat:@"AstryxFilePicker/%@/photo.heic", uuid]]]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:@"AstryxFilePicker/x/photo.heic"]]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:[NSString stringWithFormat:@"AstryxFilePicker/%@/a/b", uuid]]]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:[tmp stringByAppendingPathComponent:[NSString stringWithFormat:@"x/astryx-camera-%@.jpg", uuid]]]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSBundle.mainBundle.bundleURL URLByAppendingPathComponent:@"main.jsbundle"]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSBundle.mainBundle.bundleURL URLByAppendingPathComponent:@"Info.plist"]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [NSBundle.mainBundle.bundleURL URLByAppendingPathComponent:@"embedded.mobileprovision"]));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, others));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, support));
  XCTAssertFalse(AstryxNamespaceMayReadFile(ns, [own URLByAppendingPathComponent:@"../../app/a.png"]));
  XCTAssertTrue(AstryxNamespaceMayReadFile(@"app", support));
}

#pragma mark Identity host binding (AstryxIdentityStoreTest.kt)

- (void)testHostBindingMatchesHostsAndSubdomainsOnly
{
  XCTAssertTrue(AstryxIdentityHostMatches(@"api.example.com", @[ @"api.example.com" ]));
  XCTAssertTrue(AstryxIdentityHostMatches(@"a.b.example.com", @[ @"*.example.com" ]));
  XCTAssertFalse(AstryxIdentityHostMatches(@"example.com", @[ @"*.example.com" ]));
  XCTAssertFalse(AstryxIdentityHostMatches(@"evilexample.com", @[ @"*.example.com" ]));
  // The app runtime's opt-in binds exact hosts only; a project keeps a registrable-domain wildcard.
  XCTAssertFalse(AstryxIdentityNamespaceMayBindPattern(@"app", @"*.example.com"));
  XCTAssertTrue(AstryxIdentityNamespaceMayBindPattern(@"app", @"api.example.com"));
  XCTAssertTrue(AstryxIdentityNamespaceMayBindPattern(@"preview-0123456789abcdef", @"*.example.com"));
}

#pragma mark - Project credentials: Origin, follow-up destinations, trust origins

- (void)testThePlatformOwnsOriginOnEveryProjectRequest
{
  // No mode, no Origin; self is the URL's origin (the port only when not the default); project the
  // recorded trust origin, none without one.
  NSURL *url = [NSURL URLWithString:@"https://app.example.com:8443/x"];
  XCTAssertNil(AstryxProjectRequestOrigin(url, nil, @"preview-0123456789abcdef"));
  XCTAssertNil(AstryxProjectRequestOrigin(url, @"other", @"preview-0123456789abcdef"));
  XCTAssertEqualObjects(AstryxProjectRequestOrigin(url, @"self", @"preview-0123456789abcdef"), @"https://app.example.com:8443");
  XCTAssertEqualObjects(AstryxProjectRequestOrigin([NSURL URLWithString:@"wss://h:443/s"], @"self", @"app"), @"https://h");
  XCTAssertNil(AstryxProjectRequestOrigin(url, @"project", @"preview-unrecorded00000"));
  AstryxSetPreviewTrustOrigin(@"preview-feedfacefeedface", @"http://127.0.0.1:8082");
  XCTAssertEqualObjects(AstryxProjectRequestOrigin(url, @"project", @"preview-feedfacefeedface"), @"http://127.0.0.1:8082");
  AstryxSetPreviewTrustOrigin(@"app", @"http://127.0.0.1:1");
  XCTAssertNil(AstryxPreviewTrustOriginForNamespace(@"app"), @"the app has no trust origin");
}

- (void)testFollowUpDestinationsParseStrictlyAndMatchAtASegmentBoundary
{
  NSDictionary *prefix = AstryxAuthParseHTTPSLocation(@"https://idp.example.com/cert");
  XCTAssertEqualObjects(prefix[@"host"], @"idp.example.com");
  XCTAssertTrue(AstryxAuthURLUnderPrefix(@"https://idp.example.com/cert?redirect=astryx%3A%2F%2Fcert", prefix));
  XCTAssertTrue(AstryxAuthURLUnderPrefix(@"https://idp.example.com/cert/v2/x", prefix));
  XCTAssertFalse(AstryxAuthURLUnderPrefix(@"https://idp.example.com/cert-other", prefix));
  XCTAssertFalse(AstryxAuthURLUnderPrefix(@"https://idp.example.com:444/cert", prefix));
  XCTAssertFalse(AstryxAuthURLUnderPrefix(@"https://evil.example/cert", prefix));
  for (NSString *refused in @[ @"http://idp.example.com/cert", @"https://user@idp.example.com/", @"https://idp.example.com./",
                               @"https://127.0.0.1/", @"https://0x7f000001/", @"https://a.1/", @"https://idp.example.com/a/../b",
                               @"https://idp.example.com:0443/", @"https://idp.example.com/%2e%2e/x", @"https://idp.example.com\\x" ]) {
    XCTAssertNil(AstryxAuthParseHTTPSLocation(refused), @"%@", refused);
  }
  XCTAssertEqualObjects(AstryxAuthParseHTTPSLocation(@"https://localhost:8443/cert")[@"port"], @8443);
}

#pragma mark - The one cookie rule (AstryxCookieRulesTest.kt)

/** `AstryxCookieCheck` for the jar's request with the JVM test's defaults (an https page, a token name, a secure, HttpOnly, lax cookie at `/`). */
static NSString *_Nullable JarCheck(NSString *url, NSString *name, NSString *value, NSString *path, NSString *domain, BOOL secure, NSString *sameSite)
{
  return AstryxCookieCheck(AstryxCookieURL(url), name, value, path, domain, secure, sameSite);
}

- (void)testTheJarsCookieRuleRefusesBadPartsPrefixesAndInsecureSecureCookies
{
  NSString *url = @"https://app.example.com/a";
  XCTAssertNil(JarCheck(url, @"session", @"abc", @"/", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(@"ftp://x.com/", @"session", @"abc", @"/", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"a b", @"abc", @"/", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"session", @"a;b", @"/", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"session", @"abc", @"x", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"session", @"abc", @"/", @"", NO, @"none"));
  XCTAssertNotNil(JarCheck(url, @"session", @"abc", @"/", @"other.com", YES, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"session", @"abc", @"/", @"com", YES, @"lax"));
  // A parent that is not a public suffix is allowed by the platform's table; without the table it fails closed.
  BOOL table = AstryxPublicSuffixListVersion().length > 0;
  XCTAssertEqual(table && !AstryxIsPublicSuffix(@"example.com"), JarCheck(url, @"session", @"abc", @"/", @"example.com", YES, @"lax") == nil);
  // RFC 6265bis prefixes and Secure (as Chromium's store enforces).
  XCTAssertNotNil(JarCheck(url, @"__Host-s", @"abc", @"/sub", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"__Host-s", @"abc", @"/", @"", NO, @"lax"));
  XCTAssertNotNil(JarCheck(url, @"__Secure-s", @"abc", @"/", @"", NO, @"lax"));
  XCTAssertNotNil(JarCheck(@"http://localhost/", @"__Host-s", @"abc", @"/a", @"", YES, @"lax"));
  XCTAssertNotNil(JarCheck(@"http://app.example.com/", @"session", @"abc", @"/", @"", YES, @"lax"));
  XCTAssertNil(JarCheck(@"http://127.0.0.1:9/", @"session", @"abc", @"/", @"", YES, @"lax"));
  XCTAssertNil(JarCheck(url, @"__host-s", @"abc", @"/", @"", YES, @"lax"));
  // IP hosts take no parent domain; the host itself is a host-only cookie.
  XCTAssertNotNil(JarCheck(@"https://1.2.3.4/", @"session", @"abc", @"/", @"2.3.4", YES, @"lax"));
  XCTAssertNotNil(JarCheck(@"https://[::1]/", @"session", @"abc", @"/", @"1]", YES, @"lax"));
  XCTAssertNil(JarCheck(@"https://app.example.com/", @"session", @"abc", @"/", @"app.example.com", YES, @"lax"));
}

/** `AstryxSessionCookieCheck` with the JVM test's defaults (page https://a.example/app/, cookie sid=v for a.example at /). */
static NSString *_Nullable SessionCheck(NSString *_Nullable page, NSString *name, NSString *value, NSString *domain, NSString *path)
{
  return AstryxSessionCookieCheck(page != nil ? [NSURL URLWithString:page] : nil, name, value, domain, path);
}

- (void)testSessionCookiesFollowTheOneCookieRule
{
  NSString *page = @"https://a.example/app/";
  XCTAssertNil(SessionCheck(page, @"sid", @"v", @"a.example", @"/"));
  XCTAssertNil(SessionCheck(nil, @"sid", @"v", @"a.example", @"/"), @"AstryxWebSessions.create: the cookie's own host stands in for the page");
  XCTAssertNil(SessionCheck(page, @"sid", @"", @"a.example", @"/"), @"cookie-octets may be empty, as in the jar");
  XCTAssertNil(SessionCheck(page, @"sid", [@"" stringByPaddingToLength:5000 withString:@"a" startingAtIndex:0], @"a.example", @"/"), @"no size cap of the platform's own");
  XCTAssertNil(SessionCheck(page, @"sid", @"v", @"a.example", @"/app/a b"), @"a path may hold a space");
  // The jar's rules the view's old flat rule lacked: the `__Host-` prefix and the cookie-octet set.
  XCTAssertNotNil(SessionCheck(page, @"__Host-s", @"v", @"a.example", @"/sub"));
  XCTAssertNil(SessionCheck(page, @"__Host-s", @"v", @"a.example", @"/"));
  XCTAssertNil(SessionCheck(page, @"__Secure-s", @"v", @"a.example", @"/sub"));
  for (NSString *value in @[ @"a\"b", @"a\\b", @"a;b", @"a,b", @"a b", @"a\nb" ]) {
    XCTAssertNotNil(SessionCheck(page, @"sid", value, @"a.example", @"/"), @"%@", value);
  }
  for (NSString *name in @[ @"", @"a=b", @"a b", @"a(b)" ]) {
    XCTAssertNotNil(SessionCheck(page, name, @"v", @"a.example", @"/"), @"%@", name);
  }
  for (NSString *path in @[ @"app", @"", @"/a;b" ]) {
    XCTAssertNotNil(SessionCheck(page, @"sid", @"v", @"a.example", path), @"%@", path);
  }
}

- (void)testSessionCookiesAreHostOnlyForExactlyTheHttpsPage
{
  NSString *page = @"https://a.example/app/";
  for (NSString *domain in @[ @"", @".a.example", @"a example", @"b.example", @"example" ]) {
    XCTAssertNotNil(SessionCheck(page, @"sid", @"v", domain, @"/"), @"%@", domain);
  }
  XCTAssertNil(SessionCheck(page, @"sid", @"v", @"A.Example", @"/"), @"compared lower-cased");
  for (NSString *refused in @[ @"http://a.example/", @"ftp://a.example/", @"nohost" ]) {
    XCTAssertNotNil(SessionCheck(refused, @"sid", @"v", @"a.example", @"/"), @"%@", refused);
  }
  XCTAssertNotNil(SessionCheck(@"http://localhost/", @"sid", @"v", @"localhost", @"/"), @"https only, no loopback exception for a page");
  XCTAssertNil(SessionCheck(@"https://a.example:8443/x", @"sid", @"v", @"a.example", @"/"));
  XCTAssertEqualObjects(SessionCheck(@"http://a.example/", @"sid", @"v", @"a.example", @"/"), @"Session cookies need an https page");
  XCTAssertEqualObjects(SessionCheck(page, @"sid", @"v", @"b.example", @"/"), @"domain: exactly the page's host");
}

@end
