// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNetwork's fetchUntrusted (ios/network/AstryxNetwork.mm) turns the JavaScript request into the service's typed
// request: every header the caller passed reaches the service, in order, and a request without headers carries none.
// The module reads the codegen'd optional header list once and keeps it alive while it walks it.
#import <XCTest/XCTest.h>

#import "AstryxNetworkService.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>

// Records the typed request the module hands on, and answers it at once.
@interface AstryxRecordingNetworkService : AstryxNetworkService
@property (nonatomic, strong, nullable) AstryxNetworkSeamUntrustedFetchRequest *received;
@end

@implementation AstryxRecordingNetworkService

- (void)fetchUntrusted:(AstryxNetworkSeamUntrustedFetchRequest *)request resolve:(void (^)(AstryxNetworkSeamUntrustedFetchResult *value))resolve reject:(AstryxSeamReject)reject
{
  self.received = request;
  resolve([[AstryxNetworkSeamUntrustedFetchResult alloc] initWithStatus:@"ok" reason:@"" message:@"" httpStatus:200 statusText:@"OK" headers:@[] url:request.url bodyBase64:@"" bytes:0]);
}

@end

@interface AstryxNetworkUntrustedHeadersTests : XCTestCase
@end

@implementation AstryxNetworkUntrustedHeadersTests

- (AstryxRecordingNetworkService *)send:(NSDictionary *)body
{
  id<NativeAstryxNetworkSpec> module = [NSClassFromString(@"AstryxNetwork") new];
  XCTAssertNotNil(module, @"the AstryxNetwork module is linked");
  AstryxRecordingNetworkService *service = [[AstryxRecordingNetworkService alloc] initWithNamespaceProvider:^NSString * {
    return @"";
  }];
  [(NSObject *)module setValue:service forKey:@"service"];
  JS::NativeAstryxNetwork::UntrustedFetchRequest request(body);
  XCTestExpectation *answered = [self expectationWithDescription:@"answered"];
  [module fetchUntrusted:request
      resolve:^(id result) {
        [answered fulfill];
      }
      reject:^(NSString *code, NSString *message, NSError *error) {
        XCTFail(@"rejected: %@ %@", code, message);
        [answered fulfill];
      }];
  [self waitForExpectations:@[ answered ] timeout:5];
  return service;
}

- (void)testEveryHeaderReachesTheServiceInOrder
{
  NSMutableArray *sent = [NSMutableArray array];
  // Built at run time, so each name and value is a fresh string the request alone owns.
  for (int index = 0; index < 32; index++) {
    [sent addObject:@{@"name" : [NSString stringWithFormat:@"X-Header-%d", index], @"value" : [NSString stringWithFormat:@"value %d", index]}];
  }
  AstryxRecordingNetworkService *service = [self send:@{@"url" : @"https://example.com/", @"method" : @"GET", @"headers" : [sent copy]}];
  NSArray<AstryxNetworkSeamUntrustedFetchHeader *> *headers = service.received.headers;
  XCTAssertEqual(headers.count, sent.count);
  [headers enumerateObjectsUsingBlock:^(AstryxNetworkSeamUntrustedFetchHeader *header, NSUInteger index, BOOL *stop) {
    XCTAssertEqualObjects(header.name, sent[index][@"name"]);
    XCTAssertEqualObjects(header.value, sent[index][@"value"]);
  }];
  XCTAssertEqualObjects(service.received.url, @"https://example.com/");
}

- (void)testARequestWithoutHeadersCarriesNone
{
  AstryxRecordingNetworkService *service = [self send:@{@"url" : @"https://example.com/"}];
  XCTAssertNotNil(service.received);
  XCTAssertNil(service.received.headers);
}

- (void)testAnEmptyHeaderListStaysEmpty
{
  AstryxRecordingNetworkService *service = [self send:@{@"url" : @"https://example.com/", @"headers" : @[]}];
  XCTAssertNotNil(service.received.headers);
  XCTAssertEqual(service.received.headers.count, 0u);
}

@end
