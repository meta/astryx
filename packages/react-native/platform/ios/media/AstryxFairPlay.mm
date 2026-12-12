// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxFairPlay.h.
#import "AstryxFairPlay.h"

#import <AstryxPlatform/AstryxProjectNetworking.h>

@implementation AstryxFairPlay {
  NSURL *_licenseURL;
  NSURL *_certificateURL;
  NSString *_contentId;
  NSDictionary<NSString *, NSString *> *_headers;
  void (^_failed)(NSString *);
  AVContentKeySession *_session;
  dispatch_queue_t _queue;
  NSData *_certificate;
  BOOL _reported;
}

- (instancetype)initWithLicenseURL:(NSURL *)licenseURL
                    certificateURL:(NSURL *)certificateURL
                         contentId:(NSString *)contentId
                           headers:(NSDictionary<NSString *, NSString *> *)headers
                            failed:(void (^)(NSString *))failed
{
  if (self = [super init]) {
    _licenseURL = licenseURL;
    _certificateURL = certificateURL;
    _contentId = [contentId copy];
    _headers = [headers copy];
    _failed = [failed copy];
    _queue = dispatch_queue_create("org.astryx.platform.fairplay", DISPATCH_QUEUE_SERIAL);
    _session = [AVContentKeySession contentKeySessionWithKeySystem:AVContentKeySystemFairPlayStreaming];
    [_session setDelegate:self queue:_queue];
  }
  return self;
}

- (void)attachAsset:(AVURLAsset *)asset
{
  [_session addContentKeyRecipient:asset];
}

- (void)contentKeySession:(AVContentKeySession *)session didProvideContentKeyRequest:(AVContentKeyRequest *)keyRequest
{
  [self answer:keyRequest];
}

- (void)contentKeySession:(AVContentKeySession *)session didProvideRenewingContentKeyRequest:(AVContentKeyRequest *)keyRequest
{
  [self answer:keyRequest];
}

- (void)contentKeySession:(AVContentKeySession *)session contentKeyRequest:(AVContentKeyRequest *)keyRequest didFailWithError:(NSError *)error
{
  [self fail:error.localizedDescription];
}

- (void)fail:(NSString *)message
{
  if (_reported) return;
  _reported = YES;
  void (^failed)(NSString *) = _failed;
  dispatch_async(dispatch_get_main_queue(), ^{
    failed([@"FairPlay: " stringByAppendingString:message ?: @"failed"]);
  });
}

/** One HTTP exchange on the session queue: the body, or nil after `fail`. */
- (void)fetch:(NSURLRequest *)request done:(void (^)(NSData *body))done
{
  [[AstryxSessionForNamespace(@"app") dataTaskWithRequest:request completionHandler:^(NSData *body, NSURLResponse *response, NSError *error) {
    NSInteger status = [response isKindOfClass:NSHTTPURLResponse.class] ? ((NSHTTPURLResponse *)response).statusCode : 0;
    dispatch_async(self->_queue, ^{
      if (error != nil || status < 200 || status >= 300 || body.length == 0) {
        [self fail:error.localizedDescription ?: [NSString stringWithFormat:@"%@ answered HTTP %ld", request.URL.host ?: @"the server", (long)status]];
        done(nil);
        return;
      }
      done(body);
    });
  }] resume];
}

- (void)answer:(AVContentKeyRequest *)keyRequest
{
  void (^withCertificate)(NSData *) = ^(NSData *certificate) {
    if (certificate == nil) {
      [keyRequest processContentKeyResponseError:[NSError errorWithDomain:AVFoundationErrorDomain code:AVErrorContentNotUpdated userInfo:nil]];
      return;
    }
    NSString *identifier = [keyRequest.identifier isKindOfClass:NSString.class] ? keyRequest.identifier : @"";
    NSString *contentId = self->_contentId.length > 0 ? self->_contentId : ([identifier hasPrefix:@"skd://"] ? [identifier substringFromIndex:6] : identifier);
    [keyRequest makeStreamingContentKeyRequestDataForApp:certificate
                                       contentIdentifier:[contentId dataUsingEncoding:NSUTF8StringEncoding]
                                                 options:@{AVContentKeyRequestProtocolVersionsKey : @[ @1 ]}
                                       completionHandler:^(NSData *spc, NSError *error) {
                                         if (spc == nil) {
                                           [self fail:error.localizedDescription];
                                           [keyRequest processContentKeyResponseError:error ?: [NSError errorWithDomain:AVFoundationErrorDomain code:AVErrorUnknown userInfo:nil]];
                                           return;
                                         }
                                         NSMutableURLRequest *license = [NSMutableURLRequest requestWithURL:self->_licenseURL];
                                         license.HTTPMethod = @"POST";
                                         license.HTTPBody = spc;
                                         [license setValue:@"application/octet-stream" forHTTPHeaderField:@"Content-Type"];
                                         [self->_headers enumerateKeysAndObjectsUsingBlock:^(NSString *name, NSString *value, BOOL *stop) {
                                           [license setValue:value forHTTPHeaderField:name];
                                         }];
                                         [self fetch:license done:^(NSData *ckc) {
                                           if (ckc == nil) {
                                             [keyRequest processContentKeyResponseError:[NSError errorWithDomain:AVFoundationErrorDomain code:AVErrorContentNotUpdated userInfo:nil]];
                                             return;
                                           }
                                           [keyRequest processContentKeyResponse:[AVContentKeyResponse contentKeyResponseWithFairPlayStreamingKeyResponseData:ckc]];
                                         }];
                                       }];
  };
  if (_certificate != nil) {
    withCertificate(_certificate);
    return;
  }
  [self fetch:[NSURLRequest requestWithURL:_certificateURL] done:^(NSData *certificate) {
    self->_certificate = certificate;
    withCertificate(certificate);
  }];
}

@end
