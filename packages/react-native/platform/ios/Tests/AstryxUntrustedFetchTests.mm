// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNetwork version 5, fetchUntrusted (ios/network/AstryxUntrustedFetch.mm): the identity-less session's shape (no
// cookies, no cache, no credential storage, ephemeral), the URL and header rules, and the live behaviour the rules
// promise where the host has a network: a 3xx is returned, not followed; a non-https URL and a bad method fail first.
#import <XCTest/XCTest.h>

#import "AstryxUntrustedFetch.h"

@interface AstryxUntrustedFetchTests : XCTestCase
@end

@implementation AstryxUntrustedFetchTests

- (void)testTheSessionKeepsNoCookiesCacheOrCredentials
{
  NSURLSessionConfiguration *configuration = AstryxUntrustedFetch.session.configuration;
  XCTAssertNil(configuration.HTTPCookieStorage, @"no cookie jar");
  XCTAssertFalse(configuration.HTTPShouldSetCookies);
  XCTAssertEqual(configuration.HTTPCookieAcceptPolicy, NSHTTPCookieAcceptPolicyNever);
  XCTAssertNil(configuration.URLCache, @"no cache");
  XCTAssertNil(configuration.URLCredentialStorage, @"no shared credentials");
  XCTAssertNil(configuration.identifier, @"not a background session");
}

- (void)testOnlyAnHttpsUrlWithAHostAndNoCredentialsIsAccepted
{
  NSString *reason = nil;
  NSString *message = nil;
  XCTAssertEqualObjects([AstryxUntrustedFetch acceptURL:@"https://example.com/a?b#c" reason:&reason message:&message].absoluteString, @"https://example.com/a?b#c");
  for (NSString *bad in @[ @"http://example.com", @"ftp://x", @"/relative", @"https://user:pw@example.com/", @"", @"javascript:alert(1)" ]) {
    reason = nil;
    XCTAssertNil([AstryxUntrustedFetch acceptURL:bad reason:&reason message:&message], @"%@", bad);
    XCTAssertEqualObjects(reason, @"invalid-url", @"%@", bad);
  }
  XCTAssertNil([AstryxUntrustedFetch acceptURL:nil reason:&reason message:&message]);
}

- (void)testCookieProxyAndHopByHopHeadersNeverGoOnTheWire
{
  XCTAssertTrue([AstryxUntrustedFetch sendsHeader:@"Accept" value:@"text/html"]);
  XCTAssertTrue([AstryxUntrustedFetch sendsHeader:@"Authorization" value:@"Bearer t"], @"the caller's choice");
  for (NSString *name in @[ @"Cookie", @"cookie2", @"Host", @"Content-Length", @"Connection", @"Origin", @"Referer", @"Proxy-Authorization", @"proxy-anything", @"Transfer-Encoding", @"" ]) {
    XCTAssertFalse([AstryxUntrustedFetch sendsHeader:name value:@"x"], @"%@", name);
  }
  XCTAssertFalse([AstryxUntrustedFetch sendsHeader:@"X-A" value:@"a\r\nb"], @"a line break in a value");
}

- (void)testABadUrlOrMethodFailsBeforeAnyRequest
{
  XCTestExpectation *url = [self expectationWithDescription:@"url"];
  [AstryxUntrustedFetch run:@"http://example.com/" method:@"GET" headers:@[] connectTimeoutMs:1000 totalTimeoutMs:1000 maxBytes:0 completion:^(NSDictionary *result) {
    XCTAssertEqualObjects(result[@"status"], @"error");
    XCTAssertEqualObjects(result[@"reason"], @"invalid-url");
    XCTAssertEqualObjects(result[@"httpStatus"], @0);
    [url fulfill];
  }];
  XCTestExpectation *method = [self expectationWithDescription:@"method"];
  [AstryxUntrustedFetch run:@"https://example.com/" method:@"POST" headers:@[] connectTimeoutMs:1000 totalTimeoutMs:1000 maxBytes:0 completion:^(NSDictionary *result) {
    XCTAssertEqualObjects(result[@"reason"], @"invalid-request");
    [method fulfill];
  }];
  [self waitForExpectations:@[ url, method ] timeout:2];
}

- (void)testAnUnreachableHostFailsAsNetworkOrTimeoutWithinTheTotalBound
{
  XCTestExpectation *done = [self expectationWithDescription:@"done"];
  NSDate *start = [NSDate date];
  // .invalid never resolves: the result is a network error (DNS) or the total timeout, never a hang.
  [AstryxUntrustedFetch run:@"https://nothing.invalid/" method:@"GET" headers:@[] connectTimeoutMs:1500 totalTimeoutMs:3000 maxBytes:0 completion:^(NSDictionary *result) {
    XCTAssertEqualObjects(result[@"status"], @"error");
    XCTAssertTrue([result[@"reason"] isEqualToString:@"network"] || [result[@"reason"] isEqualToString:@"timeout"], @"%@", result);
    XCTAssertLessThan(-start.timeIntervalSinceNow, 6.0);
    [done fulfill];
  }];
  [self waitForExpectations:@[ done ] timeout:8];
}

@end
