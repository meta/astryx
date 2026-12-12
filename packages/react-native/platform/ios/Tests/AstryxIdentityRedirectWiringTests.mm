// Copyright (c) Meta Platforms, Inc. and affiliates.

// The identity-on-redirect wiring: the REAL client-certificate challenge handlers of the request
// handler (fetch/XHR/images/Flight) and of AstryxFiles' downloads, driven with constructed tasks and challenges. A task
// whose original request is on a public host gets no credential for a challenge from an identity host (the redirect
// case); one marked content-chosen (X-Astryx-No-Identity) gets none even on the identity host; one whose original request
// IS on the identity host gets the credential. The keychain answer is stood in for by a test provider.
#import <XCTest/XCTest.h>

#import "AstryxClientIdentityStore.h"
#import "AstryxFiles.h"
#import "AstryxProjectNetworking.h"

static NSString *const kIdentityHost = @"identity.example";
static NSString *const kPublicHost = @"public.example";

@interface AstryxChallengeAnswer : NSObject
@property (nonatomic) BOOL called;
@property (nonatomic) NSURLSessionAuthChallengeDisposition disposition;
@property (nonatomic, strong, nullable) NSURLCredential *credential;
@end

@implementation AstryxChallengeAnswer
@end

@interface AstryxIdentityRedirectWiringTests : XCTestCase
@end

@implementation AstryxIdentityRedirectWiringTests

- (void)setUp
{
  [super setUp];
  // The stand-in identity: any credential object for the identity host, none elsewhere.
  AstryxSetIdentityCredentialProviderForTesting(^NSURLCredential *_Nullable(NSString *ns, NSString *host) {
    return [host isEqualToString:kIdentityHost] ? [NSURLCredential credentialWithUser:@"identity" password:@"stand-in" persistence:NSURLCredentialPersistenceNone] : nil;
  });
}

- (void)tearDown
{
  AstryxSetIdentityCredentialProviderForTesting(nil);
  [super tearDown];
}

static NSURLSessionTask *TaskFor(NSString *url, NSDictionary<NSString *, NSString *> *_Nullable headers)
{
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:url]];
  [headers enumerateKeysAndObjectsUsingBlock:^(NSString *name, NSString *value, BOOL *stop) {
    [request setValue:value forHTTPHeaderField:name];
  }];
  // Never resumed: only its originalRequest matters to the handlers.
  return [[NSURLSession sharedSession] dataTaskWithRequest:request];
}

static NSURLAuthenticationChallenge *ClientCertificateChallengeFrom(NSString *host)
{
  NSURLProtectionSpace *space = [[NSURLProtectionSpace alloc] initWithHost:host port:443 protocol:NSURLProtectionSpaceHTTPS realm:nil authenticationMethod:NSURLAuthenticationMethodClientCertificate];
  return [[NSURLAuthenticationChallenge alloc] initWithProtectionSpace:space proposedCredential:nil previousFailureCount:0 failureResponse:nil error:nil sender:(id<NSURLAuthenticationChallengeSender>)[NSNull null]];
}

static AstryxChallengeAnswer *Drive(id<NSURLSessionTaskDelegate> delegate, NSURLSessionTask *task, NSURLAuthenticationChallenge *challenge)
{
  AstryxChallengeAnswer *answer = [AstryxChallengeAnswer new];
  answer.disposition = NSURLSessionAuthChallengeCancelAuthenticationChallenge;
  [delegate URLSession:[NSURLSession sharedSession] task:task didReceiveChallenge:challenge completionHandler:^(NSURLSessionAuthChallengeDisposition disposition, NSURLCredential *_Nullable credential) {
    answer.called = YES;
    answer.disposition = disposition;
    answer.credential = credential;
  }];
  return answer;
}

// ---- The request handler (every RCTNetworking request of a runtime) ----

- (void)testTheRequestHandlerPresentsTheIdentityOnlyForTheOriginalHost
{
  AstryxProjectHTTPRequestHandler *handler = [[AstryxProjectHTTPRequestHandler alloc] initWithNamespace:@"preview-0123456789abcdef"];
  id<NSURLSessionTaskDelegate> delegate = (id<NSURLSessionTaskDelegate>)handler;

  // Asked for the identity host: the credential.
  NSURLSessionTask *direct = TaskFor([NSString stringWithFormat:@"https://%@/api", kIdentityHost], nil);
  [handler astryx_registerTaskForTesting:direct noIdentity:NO];
  AstryxChallengeAnswer *presented = Drive(delegate, direct, ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertTrue(presented.called);
  XCTAssertEqual(presented.disposition, NSURLSessionAuthChallengeUseCredential);
  XCTAssertNotNil(presented.credential);

  // Asked for a public host, challenged by the identity host (a redirect led there): nothing.
  NSURLSessionTask *redirected = TaskFor([NSString stringWithFormat:@"https://%@/page", kPublicHost], nil);
  [handler astryx_registerTaskForTesting:redirected noIdentity:NO];
  AstryxChallengeAnswer *withheld = Drive(delegate, redirected, ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertTrue(withheld.called);
  XCTAssertEqual(withheld.disposition, NSURLSessionAuthChallengePerformDefaultHandling);
  XCTAssertNil(withheld.credential);

  // The same without any registered state (a task the handler has no record of): still nothing.
  AstryxChallengeAnswer *unknown = Drive(delegate, TaskFor([NSString stringWithFormat:@"https://%@/other", kPublicHost], nil), ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertEqual(unknown.disposition, NSURLSessionAuthChallengePerformDefaultHandling);
  XCTAssertNil(unknown.credential);
}

- (void)testTheRequestHandlerPresentsNothingForAContentChosenURLEvenOnTheIdentityHost
{
  AstryxProjectHTTPRequestHandler *handler = [[AstryxProjectHTTPRequestHandler alloc] initWithNamespace:@"preview-0123456789abcdef"];
  NSURLSessionTask *content = TaskFor([NSString stringWithFormat:@"https://%@/image.png", kIdentityHost], nil);
  [handler astryx_registerTaskForTesting:content noIdentity:YES];
  AstryxChallengeAnswer *answer = Drive((id<NSURLSessionTaskDelegate>)handler, content, ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertTrue(answer.called);
  XCTAssertEqual(answer.disposition, NSURLSessionAuthChallengePerformDefaultHandling);
  XCTAssertNil(answer.credential);
}

- (void)testTheRequestHandlerLeavesOtherChallengesToTheSystem
{
  AstryxProjectHTTPRequestHandler *handler = [[AstryxProjectHTTPRequestHandler alloc] initWithNamespace:@"preview-0123456789abcdef"];
  NSURLProtectionSpace *space = [[NSURLProtectionSpace alloc] initWithHost:kIdentityHost port:443 protocol:NSURLProtectionSpaceHTTPS realm:nil authenticationMethod:NSURLAuthenticationMethodServerTrust];
  NSURLAuthenticationChallenge *trust = [[NSURLAuthenticationChallenge alloc] initWithProtectionSpace:space proposedCredential:nil previousFailureCount:0 failureResponse:nil error:nil sender:(id<NSURLAuthenticationChallengeSender>)[NSNull null]];
  AstryxChallengeAnswer *answer = Drive((id<NSURLSessionTaskDelegate>)handler, TaskFor([NSString stringWithFormat:@"https://%@/", kIdentityHost], nil), trust);
  XCTAssertEqual(answer.disposition, NSURLSessionAuthChallengePerformDefaultHandling);
  XCTAssertNil(answer.credential);
}

// ---- AstryxFiles downloads ----

- (void)testFilesDownloadsPresentTheIdentityOnlyForTheOriginalHost
{
  NSString *ns = @"preview-0123456789abcdef"; // a project namespace: identities serve it without the app's Info.plist flag
  NSURLSessionTask *direct = TaskFor([NSString stringWithFormat:@"https://%@/report.pdf", kIdentityHost], nil);
  id<NSURLSessionTaskDelegate> delegate = AstryxFilesDownloadDelegateForTesting(direct, ns);
  AstryxChallengeAnswer *presented = Drive(delegate, direct, ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertTrue(presented.called);
  XCTAssertEqual(presented.disposition, NSURLSessionAuthChallengeUseCredential);
  XCTAssertNotNil(presented.credential);

  NSURLSessionTask *redirected = TaskFor([NSString stringWithFormat:@"https://%@/file", kPublicHost], nil);
  delegate = AstryxFilesDownloadDelegateForTesting(redirected, ns);
  AstryxChallengeAnswer *withheld = Drive(delegate, redirected, ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertTrue(withheld.called);
  XCTAssertEqual(withheld.disposition, NSURLSessionAuthChallengePerformDefaultHandling);
  XCTAssertNil(withheld.credential);

  // A port is part of the origin: the same host on another port gets nothing.
  NSURLSessionTask *otherPort = TaskFor([NSString stringWithFormat:@"https://%@:8443/file", kIdentityHost], nil);
  delegate = AstryxFilesDownloadDelegateForTesting(otherPort, ns);
  AstryxChallengeAnswer *port = Drive(delegate, otherPort, ClientCertificateChallengeFrom(kIdentityHost));
  XCTAssertEqual(port.disposition, NSURLSessionAuthChallengePerformDefaultHandling);
  XCTAssertNil(port.credential);
}

@end
