// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest target of the pod (podspec test_spec `Tests`; scripts/ios-unit-tests.sh runs it on a simulator): the
// security-critical pure functions, with the vectors of the Android JVM tests (android/src/test/…) so the two platforms
// answer the same — the redirect rule, the public suffix list, log and result redaction, the storage namespace rule,
// a project's readable paths, client certificate host binding, and the one cookie rule (the jar's and the web view's
// session cookies).
#import <XCTest/XCTest.h>

#import "AstryxFiles.h"
#import "AstryxStorageNamespace.h"
#import "AstryxPlatformRegistry.h"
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

// The microphone is the app's: a hosted project's runtime is answered not-allowed for get and request, before any
// declaration check or prompt; an unknown name lists both known ones.
- (void)testAHostedProjectMayNotUseTheMicrophone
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
  XCTAssertTrue(AstryxClientCertificatePresentsAtHost(original, @"api.example.com", 443));
  XCTAssertTrue(AstryxClientCertificatePresentsAtHost(original, @"API.Example.com", 443), @"case-insensitive host");
  XCTAssertTrue(AstryxClientCertificatePresentsAtHost(original, @"api.example.com", 0), @"a challenge without a port");
  XCTAssertFalse(AstryxClientCertificatePresentsAtHost(original, @"login.other.example", 443), @"a redirect to another host");
  XCTAssertFalse(AstryxClientCertificatePresentsAtHost(original, @"docs.api.example.com", 443), @"a subdomain is another host");
  XCTAssertFalse(AstryxClientCertificatePresentsAtHost(original, @"api.example.com", 8443), @"another port is another origin");
  XCTAssertTrue(AstryxClientCertificatePresentsAtHost([NSURL URLWithString:@"https://api.example.com:8443/"], @"api.example.com", 8443));
  XCTAssertFalse(AstryxClientCertificatePresentsAtHost(nil, @"api.example.com", 443));
  XCTAssertFalse(AstryxClientCertificatePresentsAtHost(original, nil, 443));
  XCTAssertFalse(AstryxClientCertificatePresentsAtHost(original, @"", 443));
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


#pragma mark Storage namespace (F1) and a project's readable files

- (void)testOnlyRegisteredBundlesAreProjects
{
  NSURL *project = [NSURL URLWithString:@"http://192.168.1.20:8081/apps/hello/index.bundle?platform=ios&dev=true"];
  NSURL *ota = [NSURL fileURLWithPath:@"/var/mobile/Containers/Data/Application/X/Library/updates/main.jsbundle"];
  XCTAssertEqualObjects(AstryxStorageNamespaceForBundleURL(ota), @"app");
  XCTAssertEqualObjects(AstryxStorageNamespaceForBundleURL(nil), @"app");
  NSString *before = AstryxStorageNamespaceLookup(project);
  XCTAssertTrue([before hasPrefix:AstryxProjectNamespacePrefix]);
  XCTAssertTrue(AstryxRegisterProjectBundleURL(project));
  XCTAssertFalse(AstryxRegisterProjectBundleURL(ota), @"a URL an app runtime resolved as app is never a project");
  NSString *registered = AstryxStorageNamespaceForBundleURL([NSURL URLWithString:@"http://192.168.1.20:8081/apps/hello/index.bundle?platform=ios&dev=false&minify=true"]);
  XCTAssertEqualObjects(registered, before);
  XCTAssertEqual(registered.length, AstryxProjectNamespacePrefix.length + 16);
}

- (void)testAProjectsIconViewDrawsOnlyMasksItMayRead
{
  // AstryxIconSourceTest.kt's vectors: the app any mask; a project no remote mask and only files it may read.
  NSString *ns = @"project-0123456789abcdef";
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
  NSString *traversal = [NSString stringWithFormat:@"../../Library/Caches/AstryxFiles/%@/close.png", @"project-fedcba9876543210"];
  for (NSString *uri in @[ @"../Info.plist", traversal ]) {
    XCTAssertFalse([AstryxIconCache mayLoadURI:uri inNamespace:ns], @"%@", uri);
    XCTAssertTrue([AstryxIconCache mayLoadURI:uri inNamespace:@"app"], @"%@", uri);
  }
}

// A project's AstryxFiles writes stay in its own namespace folder: a name with a path, a dot or an absolute path is
// refused, and the app's file names (the boundary probe's cached copy) land in the project's folder, never the app's.
// The app-shipped hosted projects rest on this (src/preview/bundled.ts writes the copy from the app's runtime only).
- (void)testAProjectsFileWritesStayInItsOwnNamespace
{
  // The module's spec methods are declared in its class extension (AstryxFiles.mm): reached through the protocol.
  id<NativeAstryxFilesSpec> files = (id<NativeAstryxFilesSpec>)[AstryxFiles new];
  NSString *ns = @"project-0123456789abcdef";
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
  NSString *ns = @"project-0123456789abcdef";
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


#pragma mark - Project credentials: Origin, follow-up destinations, trust origins

- (void)testThePlatformOwnsOriginOnEveryProjectRequest
{
  // No mode, no Origin; self is the URL's origin (the port only when not the default); project the
  // recorded trust origin, none without one.
  NSURL *url = [NSURL URLWithString:@"https://app.example.com:8443/x"];
  XCTAssertNil(AstryxProjectRequestOrigin(url, nil, @"project-0123456789abcdef"));
  XCTAssertNil(AstryxProjectRequestOrigin(url, @"other", @"project-0123456789abcdef"));
  XCTAssertEqualObjects(AstryxProjectRequestOrigin(url, @"self", @"project-0123456789abcdef"), @"https://app.example.com:8443");
  XCTAssertEqualObjects(AstryxProjectRequestOrigin([NSURL URLWithString:@"wss://h:443/s"], @"self", @"app"), @"https://h");
  XCTAssertNil(AstryxProjectRequestOrigin(url, @"project", @"project-unrecorded00000"));
  AstryxSetProjectTrustOrigin(@"project-feedfacefeedface", @"http://127.0.0.1:8082");
  XCTAssertEqualObjects(AstryxProjectRequestOrigin(url, @"project", @"project-feedfacefeedface"), @"http://127.0.0.1:8082");
  AstryxSetProjectTrustOrigin(@"app", @"http://127.0.0.1:1");
  XCTAssertNil(AstryxProjectTrustOriginForNamespace(@"app"), @"the app has no trust origin");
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
